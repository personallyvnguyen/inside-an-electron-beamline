"""The tracker (with tracker-sections.patch) with a second part (YAG4 to YAG7) that can be run again and again for other four-pole magnets, with the electrons' own push (3D grid)."""
import ctypes, os, numpy as np, beam
from ctypes import c_size_t as S, c_void_p as V
PIPE = float(os.environ.get("PIPE", 15))  # radius along the whole line [mm]: assumed
QN = [f"DQ{i}_K1" for i in range(1, 11)]
class Run:
    def __init__(s, k, n=2000, rough=0):
        s.l = beam.lib(); s.l.ft_again.argtypes = (V, V, S, S); s.l.ft_again.restype = None; s.n = n; s.l.ft_pipe.argtypes = (ctypes.c_double, ctypes.c_double); s.l.ft_pipe.restype = None; s.l.ft_pipe(PIPE, PIPE)
        v = s.l.start.copy()
        for a, b in k.items(): v[s.l.names.index(a)] = b
        s.r = s.l.ft_new(v.ctypes, n, rough)
        while s.l.ft_step(s.r, 1000) < 1: pass
        e = np.empty((10, 160)); s.l.ft_envelope(s.r, 0, 160, e.ctypes); s.env = float(np.nanmax(e[:2]))
    def stats(s): o = np.empty((6, 11)); s.l.ft_stats(s.r, o.ctypes); return o
    def again(s, q, grid=1, kicks=64):
        q = np.asarray(q, float); s.l.ft_again(s.r, q.ctypes, grid, kicks); return s.stats()
    def at(s, i): p = np.empty((s.n, 6)); s.l.ft_particles(s.r, i, p.ctypes); return p
    def env2(s): e = np.empty((10, 90)); s.l.ft_envelope(s.r, 1, 90, e.ctypes); return e
    def __del__(s):
        if getattr(s, "r", None): s.l.ft_free(s.r)
def loaded(a, q):
    """A Run whose beam at YAG4 is a: rows x y [mm] px py pz [MeV/c] t [mm/c], as RF-Track gives it (lost ones left out by the caller; the charge q [pC] is that of all rows)"""
    n = len(a); r = Run({"charge_pC": q}, n, 1); b = np.ascontiguousarray(a, float).copy(); b[:, 2:5] /= beam.M; r.l.ft_load.argtypes = (V, V); r.l.ft_load.restype = None; r.l.ft_load(r.r, b.ctypes); return r
