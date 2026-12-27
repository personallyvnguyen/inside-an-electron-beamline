"""For one beam at YAG4: the four-pole magnets that make the smallest spot at YAG7. J = sqrt((sx^2+sy^2)/2) mm, which is the geometric mean only
when the spot is round and larger otherwise. Without the push first (about 1 ms a try, whole range), then with it from the best few."""
import numpy as np
SETS = {"4": [3, 4, 5, 6], "7": list(range(7)), "10": list(range(10))}
def full(v, I): q = np.zeros(10); q[I] = v; return q
def J(s, n):
    k = s[5][0] / n
    if not k > .5: return 50.
    return float(np.sqrt((s[5][4] ** 2 + s[5][5] ** 2) / 2)) + 20 * max(0, .97 - k)
def cma(f, x0, sig, lam, gens, R, lim, tol=2e-3):
    d = len(x0); mu = lam // 2; w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); me = 1 / (w ** 2).sum()
    cc, cs = (4 + me / d) / (d + 4 + 2 * me / d), (me + 2) / (d + me + 5); c1 = 2 / ((d + 1.3) ** 2 + me); cm = min(1 - c1, 2 * (me - 2 + 1 / me) / ((d + 2) ** 2 + me)); ds = 1 + cs
    m = np.array(x0, float); C = np.eye(d); pc = ps = np.zeros(d); chi = np.sqrt(d) * (1 - 1 / (4 * d) + 1 / (21 * d * d)); best = (1e9, m)
    for t in range(gens):
        D, B = np.linalg.eigh(C); D = np.sqrt(np.maximum(D, 1e-14)); y = (R.standard_normal((lam, d)) * D) @ B.T; x = m + sig * y; c = np.clip(x, -lim, lim)
        F = np.array([f(v) for v in c]); i = F.argmin()
        if F[i] < best[0]: best = (float(F[i]), c[i])
        o = np.argsort(F + .1 * ((x - c) ** 2).sum(1)); y = y[o[:mu]]; dy = w @ y; m = np.clip(m + sig * dy, -lim, lim)
        ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * me) * (B @ ((B.T @ dy) / D)); h = np.linalg.norm(ps) / np.sqrt(1 - (1 - cs) ** (2 * t + 2)) < (1.4 + 2 / (d + 1)) * chi
        pc = (1 - cc) * pc + h * np.sqrt(cc * (2 - cc) * me) * dy; C = (1 - c1 - cm) * C + c1 * np.outer(pc, pc) + cm * (y.T * w) @ y; sig *= np.exp(cs / ds * (np.linalg.norm(ps) / chi - 1))
        if sig * D.max() < tol: break
    return best
def best(r, which="4", lim=16., seed=0, warm=(), push=True, starts=3, near=2, gens=(40, 14), kicks=24, log=None):
    """-> dict: without (J without push, K1s), with_ (J with push, K1s)"""
    I = SETS[which]; d = len(I); R = np.random.default_rng(seed); n = r.n; lam = 8 + 2 * (d > 4) * 3
    f0 = lambda v: J(r.again(full(v, I), 1, 0), n)
    def f1(v):
        s = r.again(full(v, I), 1, kicks); j = J(s, n)
        if log is not None: log.append((j, *v))
        return j
    X = R.uniform(-1, 1, (150 * d, d)) * lim * R.choice([.3, .6, 1.], (150 * d, 1)); F = np.array([f0(x) for x in X]); o = np.argsort(F); P = []
    for i in o:
        if len(P) >= starts: break
        if all(np.linalg.norm(X[i] - p) > .15 * lim for p in P): P.append(X[i])
    A = sorted([cma(f0, x, .06 * lim, 2 * lam, gens[0], R, lim) for x in P] + [cma(f0, np.array(w)[I], .03 * lim, lam, 20, R, lim) for w in warm], key=lambda b: b[0]); res = dict(j0=A[0][0], q0=full(A[0][1], I).tolist())
    if not push: return res
    S = [np.array(w)[I] for w in warm] + [a[1] for a in A]; V = [f1(s) for s in S]; o = np.argsort(V)[:near]
    B = min((cma(f1, S[i], .025 * lim, lam, gens[1], R, lim) for i in o), key=lambda b: b[0]); b = min(range(len(V)), key=lambda i: V[i])
    if V[b] < B[0]: B = (V[b], S[b])
    return res | dict(j=B[0], q=full(B[1], I).tolist())
import zones
def beam_rows(r):
    p = r.at(3); p = p[np.isfinite(p).all(1)]; p[:, 5] = p[:, 5] * 1e-3 + r.stats()[3][9]; return p
class Formula:
    """the same without the push, for many settings at once: rms vectors and their exact gradient by differences"""
    def __init__(s, p, I, nb=6):
        s.B = zones.bins(p, nb); s.I = I; s.R = []
        for c in (2, 5):
            C = np.stack([np.stack([s.B[:, c], s.B[:, c + 1]], -1), np.stack([s.B[:, c + 1], s.B[:, c + 2]], -1)], -2) * (s.B[:, 0] / 2)[:, None, None]; w, V = np.linalg.eigh(C); s.R.append(V * np.sqrt(np.maximum(w, 0))[:, None, :])
    def v(s, K):
        o = []
        for sg, R in zip((1, -1), s.R): a, b = zones.matrix(K, s.B[:, 1], sg, s.I); o.append(a[..., None] * R[None, :, 0] + b[..., None] * R[None, :, 1])
        return np.concatenate(o, 1).reshape(len(K), -1)
    def down(s, K, lim, steps=25):
        """Levenberg and Marquardt from many starts at once"""
        n, dd = K.shape; v = s.v(K); f = (v * v).sum(1); mu = np.full(n, 1e-2); e = 1e-4
        for _ in range(steps):
            G = np.stack([(s.v(K + e * np.eye(dd)[j]) - v) / e for j in range(dd)], -1); A = np.einsum("nki,nkj->nij", G, G); b = np.einsum("nki,nk->ni", G, v)
            st = np.linalg.solve(A + (mu * np.trace(A, axis1=1, axis2=2) / dd)[:, None, None] * np.eye(dd), b[..., None])[..., 0]; K2 = np.clip(K - st, -lim, lim); v2 = s.v(K2); f2 = (v2 * v2).sum(1); ok = f2 < f
            K = np.where(ok[:, None], K2, K); v = np.where(ok[:, None], v2, v); f = np.where(ok, f2, f); mu = np.clip(np.where(ok, mu * .2, mu * 6), 1e-7, 1e3)
        return np.sqrt(f), K
def newton(r, q, I, lim, kicks, log, steps=5, e=.02):
    """Gauss and Newton on every electron's place at YAG7, with the push"""
    n = r.n; q = np.array(q, float); d = len(q)
    def at(x):
        s = r.again(full(x, I), 1, kicks); p = r.at(5)[:, :2]; m = np.isfinite(p).all(1); p = np.where(m[:, None], p, 0) - np.where(m[:, None], p, 0).sum(0) / max(m.sum(), 1); j = J(s, n); log.append((j, *x)); return np.where(m[:, None], p, 0).ravel() / np.sqrt(2 * max(m.sum(), 1)), j
    v, j = at(q); mu = 1e-3
    for _ in range(steps):
        sg = np.where(q > lim - 2 * e, -1, 1); G = np.stack([(at(q + e * sg[i] * np.eye(d)[i])[0] - v) / (e * sg[i]) for i in range(d)], 1); A = G.T @ G; b = G.T @ v; was = j
        for _ in range(3):
            q2 = np.clip(q - np.linalg.solve(A + mu * np.trace(A) / d * np.eye(d), b), -lim, lim); v2, j2 = at(q2)
            if j2 < j: q, v, j = q2, v2, j2; mu = max(mu * .2, 1e-7); break
            mu *= 15
        if j > was * (1 - 3e-3): break
    return j, q
def quick(r, which="4", lim=10., seed=0, warm=(), kicks=16, log=None, near=2):
    I = SETS[which]; d = len(I); R = np.random.default_rng(seed); F = Formula(beam_rows(r), I); log = [] if log is None else log
    X = R.uniform(-lim, lim, (4000 * (1 + (d > 4)), d)); f = np.sqrt((F.v(X) ** 2).sum(1)); X = X[np.argsort(f)[:60]]; f, X = F.down(X, lim); o = np.argsort(f); S = [np.array(w)[I] for w in warm]
    for i in o:
        if len(S) >= near + len(warm): break
        if all(np.linalg.norm(X[i] - p) > .4 for p in S): S.append(X[i])
    B = min((newton(r, s, I, lim, kicks, log) for s in S), key=lambda b: b[0])
    return dict(j=float(B[0]), q=full(B[1], I).tolist(), j0=float(f[o[0]]), q0=full(X[o[0]], I).tolist())
