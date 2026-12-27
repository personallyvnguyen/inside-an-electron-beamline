"""Three settings against each other, as sweep.py and fit.py do one. grid.py run OUT | grid.py fit OUT PACKDIR [R RV ranks...]
The grid is one long list of beams; its strengths over that list are few smooth functions (RV), and each of those a small sum of products of
functions of one setting each. So the page works out three short rows, one small product, and goes on as with a sweep. Tested at 200 settings drawn between."""
import json, os, sys, time, gzip, pathlib, multiprocessing as mp
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.stats import qmc
import sweep as S, fit as F
AX = [("SolM_current", 280, 500, 25, ""), ("SolBF_current", 450, 650, 9, ""), ("charge_pC", 50, 3000, 13, "sqrt")]; TEST = 200; NAME = "SolM_SolBF_charge"; P, N = S.P, S.N
to = lambda v, m: np.sqrt(v) if m else v; back = lambda v, m: v ** 2 if m else v
axes = [np.linspace(to(a, m), to(b, m), n) for _, a, b, n, m in AX]; dims = [len(a) for a in axes]; G = int(np.prod(dims))
def settings():
    g = np.stack(np.meshgrid(*axes, indexing="ij"), -1).reshape(-1, 3); t = qmc.Sobol(3, seed=5).random(TEST); t = np.array([a[0] for a in axes]) + t * np.array([a[-1] - a[0] for a in axes]); return np.concatenate([g, t])
def job(a):
    j, x, path = a; e, s, t = S.one((path, None, j, x)); return j, e, t
if sys.argv[1] == "run":
    out = pathlib.Path(sys.argv[2]); U = settings(); n = len(U); X = np.tile(S.start, (n, 1)); path = str(out / f"{NAME}.npy"); f = out / f"{NAME}.env.npy"
    for i, (k, *_, m) in enumerate(AX): X[:, S.names.index(k)] = back(U[:, i], m)
    if not f.exists(): np.lib.format.open_memmap(path, mode="w+", dtype=np.float32, shape=(n, P, N, 6)); np.save(f, np.full((n, 10, 160), np.nan))
    E = np.load(f, mmap_mode="r+"); todo = [j for j in np.random.default_rng(1).permutation(n) if np.isnan(E[j, 0, 80])]; t0 = time.time(); print("to do", len(todo), flush=True)
    with mp.Pool(int(os.environ.get("BOXLANE_GOT", 1))) as pool:
        for i, (j, e, t) in enumerate(pool.imap_unordered(job, [(j, X[j], path) for j in todo])):
            E[j] = np.nan_to_num(e)
            if i % 250 == 0: print(i, round(time.time() - t0), "s", flush=True)
    print("runs done", round(time.time() - t0), "s")
def tucker(T, ranks):  # T (a, b, q, f): bases of the three settings and the core
    B = []
    for i, r in enumerate(ranks): M = np.moveaxis(T, i, 0).reshape(T.shape[i], -1); e, u = np.linalg.eigh(M @ M.T); B.append(u[:, ::-1][:, :r] * T.shape[i] ** .5)
    return B, np.einsum("abqf,ai,bj,qk->ijkf", T, *[b / b.shape[0] for b in B], optimize=True)
if sys.argv[1] == "fit":
    out = pathlib.Path(sys.argv[2]); R, RV, RZ, ra, rb, rq, L = [int(x) for x in sys.argv[4:]] or [40, 30, 36, 14, 7, 9, 16]; D = np.load(out / f"{NAME}.npy", mmap_mode="r"); E = np.nan_to_num(np.load(out / f"{NAME}.env.npy")); U0 = settings(); z = np.array([S.l.ft_plane_at(q) for q in range(P)]) / 1000
    def got(j):
        d = np.array(D[j], np.float64)[None]; lost = np.isnan(d[..., 0])
        for c in (4, 5): d[..., c] -= np.nanmean(d[..., c], 2, keepdims=True)
        return F.filled(d, z)[0][0], lost[0]
    w = np.zeros((P, 6)); gram = np.zeros((N, N)); lost = 0
    pick = range(0, G, 3)
    for j in pick: d, l = got(j); w += (d ** 2).mean(1); lost = max(lost, int(l[-1].sum()))
    w = 1 / np.sqrt(w / len(pick))
    for j in pick: m = (got(j)[0] * w[:, None]).transpose(1, 0, 2).reshape(N, -1); gram += m @ m.T
    e, u = np.linalg.eigh(gram); U = u[:, ::-1][:, :R] * N ** .5
    K = np.zeros((G, R, P, 6), np.float32)
    for j in range(G): K[j] = np.einsum("nr,znc->rzc", U / N, got(j)[0] * w[:, None], optimize=True)
    M = K.reshape(G, -1).astype(np.float64); e, v = np.linalg.eigh(M @ M.T); V = v[:, ::-1][:, :RV] * G ** .5; C = np.einsum("gv,grzc->vrzc", V / G, K, optimize=True)
    UZ, H = [], []
    for c in range(6): m = C[..., c].reshape(-1, P); e, q = np.linalg.eigh(m.T @ m); q = q[:, ::-1][:, :RZ] * P ** .5; UZ.append(q); H.append(np.einsum("vrz,zb->rvb", C[..., c], q / P))
    UZ, H = np.array(UZ), np.array(H); sr, sz, sv = np.sqrt((H ** 2).sum((0, 2, 3)) / 6), np.sqrt((H ** 2).sum((1, 2))), np.sqrt((H ** 2).sum((0, 1, 3)) / 6)
    Bs, core = tucker(V.reshape(*dims, RV), (ra, rb, rq)); parts = dict(U=F.qs(U, .004 / sr[None]), UZ=F.qs(UZ, .0012 / np.maximum(sz, 1e-3)[:, None, :]), G=F.qs(H, .0002), VC=F.qs(core, np.broadcast_to(.0004 / np.maximum(sv, 1e-3), core.shape)))
    pos = [0, 1, 4, 5, 6, 7, 8]; EL = E.copy(); EL[:, pos] = np.log(np.maximum(E[:, pos], 1e-6)); EV, T = [], []
    for c in range(10): u, s, vt = np.linalg.svd(EL[:G, c], full_matrices=False); T.append(u[:, :L] * s[:L]); EV.append(vt[:L])
    T, EV = np.concatenate(T, 1), np.array(EV); top = np.abs(T).max(0); top[top == 0] = 1; Be, ec = tucker((T / top).reshape(*dims, -1), (min(ra + 6, dims[0]), dims[1], dims[2])); EV = EV * top.reshape(10, L, 1)
    size = np.abs(EV).max(2).reshape(-1); parts.update(EC=F.qs(ec, np.broadcast_to(.0003 / np.maximum(size, 1e-3), ec.shape)), EV=F.qs(EV, .0003 * np.where(np.isin(np.arange(10), (2, 3)), .05, 1)[:, None, None]))
    for i in range(3):
        for n, B in ((f"B{i}", Bs[i]), (f"F{i}", Be[i])): parts[n] = F.q16(B, 0); parts[n + "d"] = F.q16(CubicSpline(axes[i], B).derivative()(axes[i]), 0)
    g = {n: a.astype(float) * s for n, (a, s) in parts.items()}; Z6 = np.einsum("czb,crvb->czrv", g["UZ"], g["G"]) / w.T[:, :, None, None]; dev, num = [], []
    for j in range(G, G + TEST):
        p = U0[j]; r1 = [CubicSpline(axes[i], g[f"B{i}"])(p[i]) for i in range(3)]; r2 = [CubicSpline(axes[i], g[f"F{i}"])(p[i]) for i in range(3)]; f = np.einsum("ijkf,i,j,k->f", g["VC"], *r1); el = np.einsum("cl,clz->cz", np.einsum("ijkf,i,j,k->f", g["EC"], *r2).reshape(10, L), g["EV"]); el[pos] = np.exp(el[pos])
        x = np.einsum("czr,nr->znc", np.einsum("czrv,v->czr", Z6, f), g["U"], optimize=True); t, l = got(j); ok = ~l; rms = np.array([t[q][ok[q]].std(0) for q in range(P)]); dev.append([np.sqrt(((x[q] - t[q])[ok[q]] ** 2).mean(0)) / (rms[q] + 1e-9) for q in range(5, P)]); num.append(np.abs(el[pos] / E[j][pos] - 1)[:, 3:])
    dev, num = np.array(dev), np.array(num); pc = lambda a, d: [round(100 * float(q), d) for q in (np.median(a), np.percentile(a, 90), np.percentile(a, 99), a.max())]
    err = dict(particles={c: pc(dev[:, :, i], 2) for i, c in enumerate(F.C)}, numbers={n: pc(num[:, i], 3) for i, n in enumerate(["rms_x", "rms_y", "energy", "emit_x", "emit_y", "length", "spread"])}, tested=TEST)
    nums = lambda a: [float(f"{x:.6g}") for x in np.asarray(a).ravel()]
    h = dict(knobs=[a[0] for a in AX], maps=[a[4] for a in AX], axes=[nums(a) for a in axes], z=nums(z), weight=nums(w), lines=L, points=160, lost=lost, error=err, parts=[dict(name=n, shape=list(a.shape), of=list(s.shape), steps=nums(s)) for n, (a, s) in parts.items()])
    head = json.dumps(h, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4); pk = gzip.compress(np.uint32(len(head)).tobytes() + head + b"".join(a.tobytes()[0::2] + a.tobytes()[1::2] for a, _ in parts.values()), 9, mtime=0)
    d = pathlib.Path(sys.argv[3]); d.mkdir(exist_ok=True); (d / f"{NAME}.pack").write_bytes(pk); print(json.dumps(dict(R=R, RV=RV, RZ=RZ, ranks=[ra, rb, rq, L], kB=round(len(pk) / 1000), each={n: round(len(gzip.compress(a.tobytes()[0::2] + a.tobytes()[1::2])) / 1000, 1) for n, (a, _) in parts.items()}, lost=lost, error=err)))
