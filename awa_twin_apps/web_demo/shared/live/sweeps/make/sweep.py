"""Sweeps of one knob each, every macroparticle kept: sweep.py OUT KNOB[:lo:hi] ... ; PLACES (65) even places over the range, everything else at the start.
OUT/KNOB.npy (places, 96 planes, n, 6 of ft_particles) float32; OUT/KNOB.npz: at (values), z (planes, m), env (places, 10, 160), stats (places, 6, 11), start, s (seconds a run)."""
import ctypes, json, os, sys, time, pathlib, multiprocessing as mp
import numpy as np
N, P = 2000, 96
l = ctypes.CDLL(os.environ["FAST_TWIN_LIBRARY"]); i, d, v, c = ctypes.c_size_t, ctypes.c_double, ctypes.c_void_p, ctypes.c_int
for f, r, a in (("ft_knobs", i, ()), ("ft_name", ctypes.c_uint8, (i, i)), ("ft_start", d, (i,)), ("ft_new", v, (v, i, c)), ("ft_own_field", None, (v, i, c)), ("ft_step", d, (v, i)), ("ft_stats", None, (v, v)),
                ("ft_keep_planes", i, (v,)), ("ft_plane_at", d, (i,)), ("ft_plane", None, (v, i, v)), ("ft_envelope", None, (v, c, i, v)), ("ft_free", None, (v,))):
    getattr(l, f).restype, getattr(l, f).argtypes = r, a
names = []
for k in range(l.ft_knobs()):
    s, j = "", 0
    while ch := l.ft_name(k, j): s += chr(ch); j += 1
    names.append(s)
start = np.array([l.ft_start(k) for k in range(len(names))])
def one(a):
    path, shape, j, x = a; t = time.time(); x = np.ascontiguousarray(x, float); r = l.ft_new(x.ctypes, N, 0); l.ft_own_field(r, 1, 0); assert l.ft_keep_planes(r) == P
    while l.ft_step(r, 1000) < 1: pass
    m = np.lib.format.open_memmap(path, mode="r+"); p = np.empty((N, 6))
    for q in range(P): l.ft_plane(r, q, p.ctypes); m[j, q] = p
    e, s = np.empty((10, 160)), np.empty((6, 11)); l.ft_envelope(r, 0, 160, e.ctypes); l.ft_stats(r, s.ctypes); l.ft_free(r); return e, s, time.time() - t
if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); W = int(os.environ.get("BOXLANE_GOT", 1)); K = int(os.environ.get("PLACES", 65))
    with mp.Pool(W) as pool:
        for w in sys.argv[2:]:
            k, lo, hi = w.split(":"); g = out / f"{k}.npz"
            if g.exists(): continue
            t0 = time.time()
            root = k == 'charge_pC'; at = np.linspace(float(lo) ** .5, float(hi) ** .5, K) ** 2 if root else np.linspace(float(lo), float(hi), K); X = np.tile(start, (K, 1)); X[:, names.index(k)] = at; path = str(out / f"{k}.npy"); shape = (K, P, N, 6)
            np.lib.format.open_memmap(path, mode="w+", dtype=np.float32, shape=shape); r = pool.map(one, [(path, shape, j, x) for j, x in enumerate(X)], chunksize=1)
            np.savez(g, at=at, map='sqrt' if root else '', z=np.array([l.ft_plane_at(q) for q in range(P)]) / 1000, env=np.array([q[0] for q in r]), stats=np.array([q[1] for q in r]), start=start, names=names, s=np.array([q[2] for q in r]))
            print(k, "median seconds a run", round(float(np.median([q[2] for q in r])), 2), "lost at YAG4 at most", int(max(np.isnan(np.load(path, mmap_mode="r")[j, -1, :, 0]).sum() for j in range(K))), "all", round(time.time() - t0), "s", flush=True)
