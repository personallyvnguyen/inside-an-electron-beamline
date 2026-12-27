"""sectioned.py: Pocketbeam (the tracker with tracker-sections.patch) in sections. sec1: cathode to YAG1, sec2: a stored beam at YAG1 to YAG4, sec3: one at YAG4 to YAG7 with the push.
A beam is (n, 6): x y [mm] ux uy uz [m c] t [mm/c], NaN: lost. Pipe: 25 mm to YAG4, 15 mm behind it (assumed). n0: how many started"""
import ctypes, os, numpy as np
M = .51099895069; C = .299792458; SCR = ("YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"); Z = dict(YAG1=2990.1388, YAG2=6292.85, YAG3=9525., YAG4=11372.85, YAG5=11372.85 + 5111.75, YAG7=11372.85 + 6419.85)
QN = [f"DQ{i}_K1" for i in range(1, 11)]; _l = None; YAG = 25.
def lib():
    global _l
    if _l is None:
        l = ctypes.CDLL(os.environ["FAST_TWIN_LIBRARY"]); i, d, v, c = ctypes.c_size_t, ctypes.c_double, ctypes.c_void_p, ctypes.c_int
        for f, r, a in (("ft_knobs", i, ()), ("ft_name", ctypes.c_uint8, (i, i)), ("ft_start", d, (i,)), ("ft_new", v, (v, i, c)), ("ft_new_from", v, (v, v, i, c)), ("ft_step", d, (v, i)), ("ft_own_field", None, (v, i, c)), ("ft_envelope", None, (v, c, i, v)),
                        ("ft_free", None, (v,)), ("ft_stop", None, (v, d)), ("ft_raw", None, (v, i, v)), ("ft_seen", None, (v, v, v)), ("ft_again", None, (v, v, i, i)), ("ft_load", None, (v, v)), ("ft_pipe", None, (d, d))): getattr(l, f).restype, getattr(l, f).argtypes = r, a
        l.names = []
        for k in range(l.ft_knobs()):
            s, j = "", 0
            while x := l.ft_name(k, j): s += chr(x); j += 1
            l.names.append(s)
        l.start = np.array([l.ft_start(k) for k in range(l.ft_knobs())]); _l = l
    return _l
def knobs(k):
    l = lib(); v = l.start.copy()
    for a, b in k.items(): v[l.names.index(a)] = b
    return v
class Run:
    """to: YAG1, YAG4 or YAG7; start: a beam at YAG1 (n0 electrons at the cathode, with their losses)"""
    def __init__(s, k, n=2000, grid=1, rough=0, to="YAG4", start=None, kicks=128, pipe=(25., 15.)):
        s.l = l = lib(); l.ft_pipe(*pipe); s.n0 = n; s.id = np.arange(n); s.lost = np.full(n, np.nan); k = {"charge_pC": 2000., **k}
        if start is not None:
            s.n0 = n = len(start); a = start[np.isfinite(start[:, 0])]; s.id = np.flatnonzero(np.isfinite(start[:, 0])); g = np.sqrt(1 + (a[:, 2:5] ** 2).sum(1)); T = a[:, 5].mean(); d = (T - a[:, 5]) / g
            r = np.ascontiguousarray(np.c_[a[:, 0] + d * a[:, 2], a[:, 2], a[:, 1] + d * a[:, 3], a[:, 3], Z["YAG1"] + d * a[:, 4], a[:, 4], np.full(len(a), T)]); k["charge_pC"] = k["charge_pC"] * len(a) / n
            v = knobs(k); s.m = len(a); s.r = l.ft_new_from(v.ctypes, r.ctypes, len(a), rough)
        else: v = knobs(k); s.m = n; s.r = l.ft_new(v.ctypes, n, rough)
        if to == "YAG1": l.ft_stop(s.r, Z["YAG1"] + 1)
        l.ft_own_field(s.r, grid, 0); s.grid = grid
        while l.ft_step(s.r, 500) < 1 and not (to == "YAG1" and s.done()): pass
        s.start = start; s.first = 1 if start is not None else 0
        if to == "YAG7": s.again([k.get(q, 0.) for q in QN], grid, kicks)
    def done(s): return np.isfinite(s.raw(0)[:, 0]).sum() + np.isfinite(s.where()).sum() >= s.m
    def raw(s, i): p = np.empty((s.m, 6)); s.l.ft_raw(s.r, i, p.ctypes); return p
    def beam(s, i):
        if isinstance(i, str): i = SCR.index(i)
        o = np.full((s.n0, 6), np.nan); o[s.id] = s.raw(i); return o
    def where(s): o = np.empty(s.m); s.l.ft_seen(s.r, np.empty((6, 4)).ctypes, o.ctypes); return o
    def again(s, q, grid=None, kicks=128): q = np.asarray(q, float); s.l.ft_again(s.r, q.ctypes, grid or s.grid, kicks); return s
    def env(s, two=0, m=240): e = np.empty((10, m)); s.l.ft_envelope(s.r, two, m, e.ctypes); return e
    def __del__(s):
        if getattr(s, "r", None): s.l.ft_free(s.r)
def loaded(b, Q, pipe=(25., 15.)):
    """a run whose beam at YAG4 is b, ready for again(); Q: the charge at the cathode"""
    ok = np.isfinite(b[:, 0]); a = np.ascontiguousarray(b[ok]); s = Run.__new__(Run); s.l = l = lib(); l.ft_pipe(*pipe); s.n0 = len(b); s.id = np.flatnonzero(ok); s.m = len(a); s.grid = 1
    r = np.zeros((len(a), 7)); r[:, 4] = -1; v = knobs(dict(charge_pC=Q * len(a) / len(b))); s.r = l.ft_new_from(v.ctypes, r.ctypes, len(a), 1)  # never stepped
    l.ft_load(s.r, a.ctypes); return s
def moments(b, core=None):
    """numbers of a beam: sizes mm, normalized rms emittance mm mrad (all arriving electrons), Twiss (beta gamma: m, 1/m), length ps, energy MeV, spread keV; kept: of all that started; fit: in the screen's 25 mm"""
    a = b[np.isfinite(b[:, 0])]; o = dict(kept=len(a) / len(b))
    if len(a) < 20: return o
    x, y, ux, uy, uz, t = a.T; K = (np.sqrt(1 + ux**2 + uy**2 + uz**2) - 1) * M; o.update(fit=float((np.hypot(x, y) < YAG).sum() / len(b)), x=x.mean(), y=y.mean(), sx=x.std(), sy=y.std(), r95=np.quantile(np.hypot(x, y), .95), rmax=np.hypot(x, y).max(), L=t.std() / C, K=K.mean(), dK=K.std() * 1e3)
    for q, p, s in ((x, ux, "x"), (y, uy, "y")):
        o["e" + s] = np.sqrt(max(np.linalg.det(np.cov(q, p, bias=True)), 0)) * 1e3; c = np.cov(q, p / uz, bias=True); g = np.sqrt(max(np.linalg.det(c), 1e-30)); o["a" + s] = -c[0, 1] / g; o["b" + s] = c[0, 0] / g * 1e-3; o["g" + s] = c[1, 1] / g * 1e3
    o["e"] = np.sqrt(o["ex"] * o["ey"]); return {k: float(v) for k, v in o.items()}
