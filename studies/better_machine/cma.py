import numpy as np
def cma(f, x0, sig, lam, gens, seed, stop=1e-3):
    """minimum of f(list of points in 0..1) by an evolution strategy (CMA-ES)"""
    d = len(x0); R = np.random.default_rng(seed); mu = lam // 2; w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); me = 1 / (w ** 2).sum()
    cc, cs = (4 + me / d) / (d + 4 + 2 * me / d), (me + 2) / (d + me + 5); c1 = 2 / ((d + 1.3) ** 2 + me); cm = min(1 - c1, 2 * (me - 2 + 1 / me) / ((d + 2) ** 2 + me))
    m = np.array(x0, float); C = np.eye(d); pc = ps = np.zeros(d); chi = np.sqrt(d) * (1 - 1 / (4 * d)); best = (1e9, m)
    for t in range(gens):
        D, B = np.linalg.eigh(C); D = np.sqrt(np.maximum(D, 1e-14)); y = (R.standard_normal((lam, d)) * D) @ B.T; x = m + sig * y; c = np.clip(x, 0, 1)
        v = np.array(f(c)); i = v.argmin(); best = min(best, (float(v[i]), c[i]), key=lambda b: b[0])
        o = np.argsort(v * (1 + 10 * ((x - c) ** 2).sum(1))); y = y[o[:mu]]; dy = w @ y; m = np.clip(m + sig * dy, 0, 1)
        ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * me) * (B @ ((B.T @ dy) / D)); pc = (1 - cc) * pc + np.sqrt(cc * (2 - cc) * me) * dy
        C = (1 - c1 - cm) * C + c1 * np.outer(pc, pc) + cm * (y.T * w) @ y; sig = min(sig * np.exp(cs / (1 + cs) * (np.linalg.norm(ps) / chi - 1)), .5)
        if sig * D.max() < stop: break
    return best
