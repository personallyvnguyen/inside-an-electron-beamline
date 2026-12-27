"""bnb.py OUT CASES LIMIT TOL: the smallest spot the four magnets DQ4 to DQ7 can make of ONE beam at YAG4, proven by cutting (branch and bound), without the push.
v(K): the beam's rms vector at YAG7, 2 planes by the momentum bins by 2, |v|^2 = (sx^2 + sy^2)/2. In a box of half widths h about c
v(K) = v + G t + r with |r| <= 1/2 sum h_i h_j H_ij, H from majorants (every lens replaced by its entire series with positive terms, taken at the largest |K|).
|v + G t| >= (u.v - sum h_j |G_j.u|) / |u| for ANY u: so the bound holds whatever u is; u is taken near the box's best point."""
import sys, json, time, pathlib, numpy as np, zones as z
I = [3, 4, 5, 6]
def lens3(k, l):
    """entries (a, b, c) [m11 = m22 = a, m12 = b, m21 = c] of a lens and their first and second derivatives by k, exact; focusing k > 0"""
    x = -k * l * l; T = np.ones_like(x); S = [[0, 0, 0] for _ in range(3)]  # series in x: C = sum x^n/(2n)!, S = sum x^n/(2n+1)!
    N = 14; c = [1 / float(np.prod(np.arange(1, 2 * n + 1, dtype=float))) for n in range(N)]; s = [1 / float(np.prod(np.arange(1, 2 * n + 2, dtype=float))) for n in range(N)]
    def ser(co):
        r = []
        for d in range(3):
            v = 0 * x
            for n in range(N - 1, d - 1, -1): v = v * x + co[n] * np.prod([n - i for i in range(d)], initial=1.)
            r.append(v)
        return r
    C, D = ser(c), ser(s); q = -l * l
    a = [C[0], C[1] * q, C[2] * q * q]; b = [l * D[0], l * D[1] * q, l * D[2] * q * q]
    # c = x/l * S: derivative by x: (S + x S')/l, (2 S' + x S'')/l
    e = [x / l * D[0], (D[0] + x * D[1]) / l * q, (2 * D[1] + x * D[2]) / l * q * q]
    return a, b, e
def jet(K, d, sign, major=False):
    """M11, M12 at YAG7 (N, bins), their gradients (N, bins, 4) and, if `major`, second derivatives' bounds (N, bins, 4, 4)"""
    L = []; Z = 0.
    for j, i in enumerate(I):
        s, l = z.Q[i]; dd = d[None]; k = (-np.abs(K[:, j:j + 1]) * dd) if major else sign * K[:, j:j + 1] * dd; f = lens3(k, l); g = []
        for o in range(3):
            w = dd ** o * (1 if major or o != 1 else sign); a, b, c = (np.abs(f[e][o]) * w if major else f[e][o] * w for e in range(3)); g.append(np.stack([a, b, c, a], -1).reshape(*a.shape, 2, 2))
        L.append((np.array([[1, s - Z], [0, 1.]]), g)); Z = s + l
    E = np.array([[1, z.END - Z], [0, 1.]])
    def prod(o):
        m = np.eye(2)
        for j in range(4): m = L[j][1][o[j]] @ (L[j][0] @ m)
        return (E @ m)[..., 0, :]
    if not major: return prod([0] * 4), np.stack([prod([int(a == j) for a in range(4)]) for j in range(4)], -1)
    H = np.zeros((*K.shape[:1], len(d), 2, 4, 4))
    for i in range(4):
        for j in range(i, 4): o = [0] * 4; o[i] += 1; o[j] += 1; H[..., i, j] = H[..., j, i] = prod(o)
    return H
class Beam:
    def __init__(s, B):
        s.B = B; s.R = []  # square roots of the bins' moments, weight and the 1/2 in
        for c in (2, 5):
            C = np.stack([np.stack([B[:, c], B[:, c + 1]], -1), np.stack([B[:, c + 1], B[:, c + 2]], -1)], -2) * (B[:, 0] / 2)[:, None, None]; w, V = np.linalg.eigh(C); s.R.append(V * np.sqrt(np.maximum(w, 0))[:, None, :])
    def low(s, c, h):
        """lower bound and the value at the best point found inside, for boxes c, h (N, 4)"""
        v, G, r2 = [], [], 0; km = np.abs(c) + h; hh = h[:, :, None] * h[:, None, :]
        Hm = jet(km, s.B[:, 1], 1, True)
        for sg, R in zip((1, -1), s.R):
            m, g = jet(c, s.B[:, 1], sg); v.append(np.einsum("nbi,bik->nbk", m, R)); G.append(np.einsum("nbij,bik->nbkj", g, R))
            # |R^T m''| <= sum_i |row i of R| |m''_i|
            q = np.einsum("nmiab,nab->nmi", Hm, hh) / 2; r2 = r2 + ((q * np.linalg.norm(R, axis=2)[None]).sum(2) ** 2).sum(1)
        n = len(c); v = np.concatenate(v, 1).reshape(n, -1); G = np.concatenate(G, 1).reshape(n, -1, 4); Gh = G * h[:, None]; A = np.einsum("nki,nkj->nij", Gh, Gh); b = np.einsum("nki,nk->ni", Gh, v); t = np.zeros((n, 4)); y = t; L = np.trace(A, axis1=1, axis2=2)[:, None] + 1e-12
        for it in range(60): t2 = np.clip(y - (np.einsum("nij,nj->ni", A, y) + b) / L, -1, 1); y = t2 + it / (it + 3) * (t2 - t); t = t2
        u = v + np.einsum("nkj,nj->nk", Gh, t); lo = ((u * v).sum(1) - np.abs(np.einsum("nkj,nk->nj", Gh, u)).sum(1)) / np.maximum(np.linalg.norm(u, axis=1), 1e-12) - np.sqrt(r2)
        return lo, c + t * h
    def J(s, K): a, b = z.spot2(K, s.B, I); return np.sqrt((a + b) / 2)
def solve(B, lim, tol=.02, most=4e7, top=None, say=None, seconds=3000):
    b = Beam(B); R = np.random.default_rng(1); X = R.uniform(-lim, lim, (40000, 4)); F = b.J(X); X = X[np.argsort(F)[:200]]; up = F.min() if top is None else top; best = X[0]; sig = lim * .05
    for it in range(400):
        Y = np.clip(X + sig * R.standard_normal(X.shape), -lim, lim); f, g = b.J(Y), b.J(X); X[f < g] = Y[f < g]; sig *= .975
        m = np.minimum(f, g)
        if m.min() < up: up = float(m.min()); best = X[np.argmin(b.J(X))]
    n0 = 4; e = (np.arange(n0) + .5) / n0 * 2 * lim - lim; c = np.stack(np.meshgrid(e, e, e, e, indexing="ij"), -1).reshape(-1, 4); h = np.full(c.shape, lim / n0); done = 0; low = np.inf; t0 = time.time(); lv = 0; left = [1.]; lows = []
    while len(c):
        lo, at = [], []
        for i in range(0, len(c), 4000): a, p = b.low(c[i:i + 4000], h[i:i + 4000]); lo.append(a); at.append(p)
        lo, at = np.concatenate(lo), np.concatenate(at); f = b.J(at)
        if f.min() < up: up = float(f.min()); best = at[f.argmin()]
        done += len(c); k = lo < up * (1 - tol); low = min(low, lo[~k].min() if (~k).any() else np.inf); vol = float(np.prod(h[k] / lim, axis=1).sum()); left.append(vol); lv += 1
        if say: say(f"level {lv} boxes {len(c)} left {k.sum()} part of the space left {vol:.2e} best {up:.5f} t {time.time()-t0:.0f}")
        c, h, l = c[k], h[k], lo[k]
        if not len(c): break
        if done > most or time.time() - t0 > seconds: low = min(low, l.min()); break
        # the side whose second-order part or slope matters most: the widest in turn
        j = np.argmax(h * (1 + 1e-9 * np.arange(4)), 1); n = np.arange(len(c)); h[n, j] /= 2; d = np.zeros_like(c); d[n, j] = h[n, j]; c = np.concatenate([c - d, c + d]); h = np.concatenate([h, h])
    return dict(best=up, at=np.asarray(best).tolist(), proven=float(min(low, up)), boxes=done, left=left, seconds=time.time() - t0)
def bunch(f):
    d = np.load(f)["p"]; return np.stack([d[:, 0], d[:, 2], d[:, 1], d[:, 3], d[:, 4] / .299792458, np.hypot(d[:, 5], z.M) - z.M], 1)
if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1]); r = {}
    for c in sys.argv[2].split(","):
        for lim in map(float, sys.argv[3].split(",")):
            p = bunch(f"{c}.npz"); r[f"{c}/{lim:.0f}"] = a = solve(z.bins(p, 6), lim, float(sys.argv[4]), say=lambda t: print("  ", t, flush=True)); print("@@", c, lim, {k: v for k, v in a.items() if k != "left"}, flush=True); (out / "bnb.json").write_text(json.dumps(r))
