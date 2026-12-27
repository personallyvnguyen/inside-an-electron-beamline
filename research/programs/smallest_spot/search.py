"""search.py OUT WORKERS METHODS CHARGES BUDGET SEEDS [MAGNETS] [LIMIT]: the ten settings before YAG4 searched, the magnets behind solved inside for every one of them.
One line of JSON for every source tried (every try is kept). Methods: random (Sobol), cma, gp (Gaussian process, trained as it goes), de (differential evolution), whole (CMA-ES over all settings at once, no split)."""
import sys, os, json, time, pathlib, multiprocessing as mp, numpy as np, fast, inner
KN = {"laser_sigma_mm": (.3, 2.5), "laser_length_ps": (2, 20), "SolBF_current": (450, 650), "Gun_phid": (-30, 20), "SolM_current": (200, 500), "L1_phid": (-30, 30), "SolL1_current": (0, 350), "L2_phid": (-30, 30), "SolL2_current": (0, 350), "SolL4_current": (0, 350)}
NAMES = list(KN); LO, HI = np.array(list(KN.values()), float).T; d = len(NAMES)
START = (np.array([1.875, 6, 551.823, 1.5, 399.205, 0, 3.614, 0, 1.397, .991]) - LO) / (HI - LO)
def knobs(u, q): return {"charge_pC": q, **dict(zip(NAMES, (LO + np.clip(u[:d], 0, 1) * (HI - LO)).tolist()))}
def cost(j, r, s): return min(j, 5.) + 5 * max(0, .97 - s[0] / r.n)
def ev(a):
    u, q, which, lim, warm, seed, n, rough = a; t = time.time(); k = knobs(u, q); r = fast.Run(k, n, rough); s = r.stats()[3]; t1 = time.time() - t; o = dict(u=[round(float(x), 5) for x in u], y4=[float("%.5g" % x) for x in s], env=round(r.env, 3), s1=round(t1, 2))
    if not s[0] > .5 * n: return o | dict(j=9., c=9.)
    if len(u) > d: K = inner.full((np.array(u[d:]) * 2 - 1) * lim, inner.SETS[which]); j = inner.J(r.again(K, 1, 24), n); return o | dict(j=j, c=cost(j, r, s), q=K.tolist())
    log = []; b = inner.quick(r, which, lim, seed, (), log=log, near=1); L = np.array(log)[:, 0]
    return o | dict(j=b["j"], j0=b["j0"], c=cost(b["j"], r, s), q=[round(x, 4) for x in b["q"]], q0=[round(x, 4) for x in b["q0"]], tries=len(L), spread=np.percentile(L, [0, 25, 50, 75, 100]).round(4).tolist(), s=round(time.time() - t, 2))
class GP:
    """Matern 5/2 with a length for each setting, on the logarithm of the cost; its lengths from the likelihood"""
    def __init__(s): s.p = np.r_[np.zeros(d) - .5, 0., -3.]
    def K(s, A, B, p): r = np.sqrt(5 * np.maximum((((A[:, None] - B[None]) * np.exp(-p[:d])) ** 2).sum(-1), 1e-18)); return np.exp(p[d]) * (1 + r + r * r / 3) * np.exp(-r)
    def fit(s, X, y, again=True):
        from scipy.optimize import minimize
        s.X, s.m, s.sd = X, y.mean(), y.std() + 1e-9; s.y = (y - s.m) / s.sd
        def nll(p):
            try: L = np.linalg.cholesky(s.K(X, X, p) + np.exp(p[-1]) * np.eye(len(X)) + 1e-8 * np.eye(len(X)))
            except np.linalg.LinAlgError: return 1e6
            a = np.linalg.solve(L, s.y); return .5 * a @ a + np.log(np.diag(L)).sum() + .05 * ((p[:d] + .3) ** 2).sum()
        if again: s.p = minimize(nll, s.p, method="L-BFGS-B", bounds=[(-3, 2.5)] * d + [(-3, 4), (-9, 0)], options=dict(maxiter=12)).x
        s.L = np.linalg.cholesky(s.K(X, X, s.p) + (np.exp(s.p[-1]) + 1e-8) * np.eye(len(X))); s.a = np.linalg.solve(s.L.T, np.linalg.solve(s.L, s.y)); return s
    def at(s, Z): k = s.K(Z, s.X, s.p); v = np.linalg.solve(s.L, k.T); return k @ s.a, np.sqrt(np.maximum(np.exp(s.p[d]) - (v * v).sum(0), 1e-10))
def search(pool, W, f, m, q, budget, seed, which, lim, n=2000, rough=1):
    from scipy.stats import qmc, norm
    R = np.random.default_rng(1000 * seed + 7); H = []; t0 = time.time(); dim = d + (len(inner.SETS[which]) if m == "whole" else 0)
    def run(U):
        U = [np.clip(u, 0, 1) for u in U][:budget - len(H)]; g = sorted((h for h in H if h.get("q")), key=lambda h: h["c"])[:1]; w = [h["q"] for h in g] if m not in ("random", "whole") else []
        r = pool.map(ev, [(u, q, which, lim, w, seed * 100000 + len(H) + i, n, rough) for i, u in enumerate(U)], chunksize=1)
        for o in r: o |= dict(m=m, Q=q, seed=seed, i=len(H), which=which, lim=lim); H.append(o); f.write(json.dumps(o) + "\n")
        f.flush(); return np.array([o["c"] for o in r])
    sob = qmc.Sobol(dim, seed=seed)
    if m == "random":
        while len(H) < budget: run(sob.random(16))
    elif m in ("cma", "whole"):
        lam = 12 if m == "cma" else 14; x0 = START if seed == 1 else np.full(d, .5) + R.uniform(-.25, .25, d); x0 = np.r_[x0, R.uniform(.35, .65, dim - d)]; big = 1
        while len(H) < budget:
            C = np.eye(dim); pc = ps = np.zeros(dim); mm = x0.copy(); sig = .22; l = int(lam * big); mu = l // 2; w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); me = 1 / (w ** 2).sum(); D_ = dim
            cc, cs = (4 + me / D_) / (D_ + 4 + 2 * me / D_), (me + 2) / (D_ + me + 5); c1 = 2 / ((D_ + 1.3) ** 2 + me); cm = min(1 - c1, 2 * (me - 2 + 1 / me) / ((D_ + 2) ** 2 + me)); ds = 1 + cs; chi = np.sqrt(D_) * (1 - 1 / (4 * D_) + 1 / (21 * D_ * D_)); t = 0; old = []
            while len(H) < budget:
                D, B = np.linalg.eigh(C); D = np.sqrt(np.maximum(D, 1e-14)); y = (R.standard_normal((l, dim)) * D) @ B.T; x = mm + sig * y; F = run(x)
                if len(F) < l: break
                F = np.log(F) + 2 * ((x - np.clip(x, 0, 1)) ** 2).sum(1); o = np.argsort(F); y = y[o[:mu]]; dy = w @ y; mm = np.clip(mm + sig * dy, 0, 1)
                ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * me) * (B @ ((B.T @ dy) / D)); h = np.linalg.norm(ps) / np.sqrt(1 - (1 - cs) ** (2 * t + 2)) < (1.4 + 2 / (D_ + 1)) * chi
                pc = (1 - cc) * pc + h * np.sqrt(cc * (2 - cc) * me) * dy; C = (1 - c1 - cm) * C + c1 * np.outer(pc, pc) + cm * (y.T * w) @ y; sig = min(sig * np.exp(cs / ds * (np.linalg.norm(ps) / chi - 1)), .4); t += 1; old.append(F.min())
                if sig * D.max() < 4e-3 or (len(old) > 30 and min(old[-12:]) > min(old[:-12]) - 2e-3): break
            x0 = R.random(dim); big *= 1.5
    elif m == "filter":  # starts: the best places of the quick calculation (wide.sh), then CMA-ES in the tracker from the three best of them
        P = []
        for l in open(os.path.join(os.environ.get("STARTS", "."), f"find_{q:.0f}.txt")):
            v = dict(x.split("=") for x in l.split() if "=" in x); u = (np.array([float(v[a]) for a in NAMES]) - LO) / (HI - LO)
            if len(P) < budget // 5 and all(np.abs(u - p).max() > .08 for p in P): P.append(u)
        F = run(P); best = [P[i] for i in np.argsort(F)[:3]]
        for z in range(3):
            stop = len(H) + (budget - len(H)) // (3 - z); C = np.eye(dim); pc = ps = np.zeros(dim); mm = best[z].copy(); sig = .07; l = 12; mu = 6; w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); me = 1 / (w ** 2).sum(); D_ = dim
            cc, cs = (4 + me / D_) / (D_ + 4 + 2 * me / D_), (me + 2) / (D_ + me + 5); c1 = 2 / ((D_ + 1.3) ** 2 + me); cm = min(1 - c1, 2 * (me - 2 + 1 / me) / ((D_ + 2) ** 2 + me)); ds = 1 + cs; chi = np.sqrt(D_) * (1 - 1 / (4 * D_) + 1 / (21 * D_ * D_)); t = 0
            while len(H) < stop:
                D, B = np.linalg.eigh(C); D = np.sqrt(np.maximum(D, 1e-14)); y = (R.standard_normal((l, dim)) * D) @ B.T; x = mm + sig * y; F = run(x)
                if len(F) < l: break
                F = np.log(F) + 2 * ((x - np.clip(x, 0, 1)) ** 2).sum(1); o = np.argsort(F); y = y[o[:mu]]; dy = w @ y; mm = np.clip(mm + sig * dy, 0, 1)
                ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * me) * (B @ ((B.T @ dy) / D)); h = np.linalg.norm(ps) / np.sqrt(1 - (1 - cs) ** (2 * t + 2)) < (1.4 + 2 / (D_ + 1)) * chi
                pc = (1 - cc) * pc + h * np.sqrt(cc * (2 - cc) * me) * dy; C = (1 - c1 - cm) * C + c1 * np.outer(pc, pc) + cm * (y.T * w) @ y; sig = min(sig * np.exp(cs / ds * (np.linalg.norm(ps) / chi - 1)), .3); t += 1
    elif m == "de":
        P = sob.random(32); F = run(P)
        while len(H) < budget:
            b = P[np.argsort(F)[:6]]; V = []
            for i in range(len(P)): a, c = P[R.choice(len(P), 2, replace=False)]; k = R.uniform(.4, .9); v = P[i] + k * (b[R.integers(6)] - P[i]) + k * (a - c); V.append(np.where(R.random(dim) < .8, np.where((v < 0) | (v > 1), (P[i] + np.clip(v, 0, 1)) / 2, v), P[i]))
            G = run(V)
            for i, g in enumerate(G):
                if g < F[i]: P[i], F[i] = V[i], g
    elif m == "gp":
        run(np.vstack([START, sob.random(47)])); g = GP(); k = 0
        while len(H) < budget:
            X = np.array([h["u"] for h in H]); y = np.log(np.array([h["c"] for h in H])); y = np.minimum(y, np.median(y) + 1.); keep = np.argsort(y)[:350]
            if len(X) > 500: X, y = X[keep], y[keep]
            g.fit(X, y, k % 4 == 0); k += 1; top = X[np.argsort(y)[:12]]; N = []
            for b in range(8):
                Z = np.vstack([R.random((1500, d)), np.clip(top[R.integers(len(top), size=2500)] + R.standard_normal((2500, d)) * 10 ** R.uniform(-2.7, -.6, (2500, 1)) * (R.random((2500, d)) < R.uniform(.2, 1, (2500, 1))), 0, 1)])
                mu, sd = g.at(Z); beta = (0, 1, 2, .5)[b % 4]; e = g.y.min() - mu; ei = e * norm.cdf(e / sd) + sd * norm.pdf(e / sd); z = Z[np.argmax(ei) if b % 2 == 0 else np.argmin(mu - beta * sd)]; N.append(z)
                p = g.p; g.fit(np.vstack([g.X, z]), np.r_[g.y * g.sd + g.m, (g.at(z[None])[0][0]) * g.sd + g.m], False)
            run(N)
    b = min(H, key=lambda h: h["c"]); print("@@ %s %.0f pC seed %d magnets %s K1<=%.0f: %d sources in %.0f s, J %.4f (no push %.4f) %s q %s y4 e %.2f dK %.0f L %.2f size %.2f kept %.3f env %.1f; best after 50,100,200,400: %s" % (m, q, seed, which, lim, len(H), time.time() - t0, b["j"], b.get("j0", 0), {a: round(v, 2) for a, v in knobs(b["u"], q).items()}, [round(x, 2) for x in b["q"] if x], b["y4"][6], b["y4"][10], b["y4"][8], b["y4"][4], b["y4"][0] / n, b["env"], [round(min(h["c"] for h in H[:i]), 4) for i in (50, 100, 200, 400)]), flush=True)
if __name__ == "__main__":
    out, W, ms, qs, budget, seeds = pathlib.Path(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split(","), sys.argv[4].split(","), int(sys.argv[5]), sys.argv[6].split(","); which = sys.argv[7] if len(sys.argv) > 7 else "4"; lim = float(sys.argv[8]) if len(sys.argv) > 8 else 10.
    pipe = sys.argv[9] if len(sys.argv) > 9 else ""
    if pipe: os.environ["PIPE_MM"] = pipe
    W = max(1, min(W, int(os.environ.get("LANES", W))))
    with mp.Pool(W) as pool:
        for s in seeds:
            for q in map(float, qs):
                for m in ms:
                    f = out / f"{m}_{q:.0f}_{s}_{which}_{lim:.0f}{"p" + pipe if pipe else ""}.jsonl"
                    if f.exists() and sum(1 for _ in open(f)) >= budget: continue
                    with open(f, "w") as h: search(pool, W, h, m, q, budget, int(s), which, lim)
