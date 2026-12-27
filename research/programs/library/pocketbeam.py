"""Pocketbeam from Python for this study: runs with a start bunch of one's own, parts out of their places, what the screens show, and where electrons are lost.
One process, one beamline (machine file text to use_machine, before the first run)."""
import ctypes, os, numpy as np
M = 0.51099895069; C = 0.299792458; SCR = ('YAG1', 'YAG2', 'YAG3', 'YAG4', 'YAG5', 'YAG7'); KEYS = ('dx_mm', 'dy_mm', 'dz_mm', 'roll_mrad', 'pitch_mrad', 'yaw_mrad')
PART = {**{f'L{i}': i for i in range(1, 7)}, **{n: 7 + i for i, n in enumerate(('SolBF', 'SolM', 'SolL1', 'SolL2', 'SolL4'))}, **{f'DQ{i}': 100 + i for i in range(1, 11)},
        **{n: 201 + i for i, n in enumerate([f'DT{j}' for j in range(1, 11)] + ['DT12', 'ET2'])}}
L = ctypes.CDLL(os.environ.get('FAST_TWIN_LIBRARY', './libfast_twin.so')); z, d, v, i32 = ctypes.c_size_t, ctypes.c_double, ctypes.c_void_p, ctypes.c_int
for f, r, a in (('ft_knobs', z, ()), ('ft_name', ctypes.c_uint8, (z, z)), ('ft_start', d, (z,)), ('ft_new', v, (v, z, i32)), ('ft_new_from', v, (v, v, z, i32)), ('ft_machine', i32, (ctypes.c_char_p, z)),
                ('ft_own_field', None, (v, z, i32)), ('ft_misalign', i32, (v, z) + (d,) * 6), ('ft_step', d, (v, z)), ('ft_stats', None, (v, v)), ('ft_seen', None, (v, v, v)), ('ft_particles', None, (v, z, v)), ('ft_free', None, (v,))):
    getattr(L, f).restype, getattr(L, f).argtypes = r, a
NAMES = []
for i in range(L.ft_knobs()):
    s = ''; j = 0
    while c := L.ft_name(i, j): s += chr(c); j += 1
    NAMES.append(s)
START = {n: L.ft_start(i) for i, n in enumerate(NAMES)}
def use_machine(text):
    if L.ft_machine(b := text.encode(), len(b)): raise ValueError('machine file')
def moments(p, n0):
    """x, y [mm], x', y' [mrad], t [ps] from the mean, energy [keV] from the mean and the mean energy K [MeV] -> what is wanted of it"""
    x, y, a, b, t, e, K = p; r = dict(kept=len(x) / n0)
    if len(x) < 20: return r
    g = (K + e * 1e-3) / M + 1; P = np.sqrt(g * g - 1); uz = P / np.sqrt(1 + (a * a + b * b) * 1e-6)
    r.update(x=x.mean(), y=y.mean(), sx=x.std(), sy=y.std(), K=K, dK=e.std(), L=t.std())
    for u, q, s in ((x, a, 'x'), (y, b, 'y')):
        c = np.cov(u, q * 1e-3 * uz, bias=True); r['e' + s] = np.sqrt(max(np.linalg.det(c), 0)) * 1e3
        c = np.cov(u, q, bias=True); h = np.sqrt(max(np.linalg.det(c), 0)); r['a' + s] = -c[0, 1] / h; r['b' + s] = c[0, 0] / h; r['g' + s] = c[1, 1] / h
    return {k: float(w) for k, w in r.items()}
def run(k, n=2000, mis=None, rows=None, grid=1, after=True, rough=False, beams=(), stop=None):
    """-> {screen: moments}, seen (6 x [x, y, sx, sy] as the screens show it), lost (mm), beams {screen: electrons as moments() takes them}"""
    u = set(k) - set(START)
    if u: raise KeyError(u)
    q = np.array([float(k.get(a, START[a])) for a in NAMES])
    if rows is None: r = L.ft_new(q.ctypes, n, int(rough))
    else: rows = np.ascontiguousarray(rows, 'f8'); n = len(rows); r = L.ft_new_from(q.ctypes, rows.ctypes, n, int(rough))
    try:
        L.ft_own_field(r, grid, int(after))
        for p, m in (mis or {}).items():
            if not L.ft_misalign(r, PART[p], *(float(m.get(a, 0.)) for a in KEYS)): raise KeyError(p)
        # stop: the last screen that is wanted; the run ends when all are 0.3 m behind it
        to = dict(YAG1=2990., YAG2=6293., YAG3=9525.).get(stop); far = 2. if to is None else (to + 300.) / 11372.85; f = 0.
        while f < min(far, 1.): f = L.ft_step(r, 1000 if to is None else 10)
        s, seen, lost = np.empty((6, 11)), np.empty((6, 4)), np.empty(n); L.ft_stats(r, s.ctypes); L.ft_seen(r, seen.ctypes, lost.ctypes)
        o = dict(seen=seen, lost=lost, beams={}, at={})
        for i, c in enumerate(SCR):
            p = np.empty((n, 6)); L.ft_particles(r, i, p.ctypes); p = p[np.isfinite(p[:, 0])].T; b = (*p, s[i, 9]); o['at'][c] = moments(b, n)
            if c in beams: o['beams'][c] = b
        return o
    finally: L.ft_free(r)
