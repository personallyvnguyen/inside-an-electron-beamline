"""refine.py OUT WORKERS CHARGES: for the zone 1 settings already found, the quads again with the electrons' own push after YAG4 (zone2.py), 10,000 particles at the end."""
import sys, json, pathlib, multiprocessing as mp
import numpy as np, beam, zone2 as z
LIMIT = 3.  # largest |K1| tried [1/m2]
QN = [f"DQ{i}_K1" for i in range(1, 11)]
def obj(goal, a5, a7, n):
    if goal == "spot7": return np.sqrt(a7[:, 0].std() * a7[:, 1].std())
    r = beam.reach(a5, .3 if goal == "structure" else 1.0, n); return r[int(.95 * n) - 1]
def cma(f, d, x0, sig, lam, gens, R):
    mu = lam // 2; w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); me = 1 / (w ** 2).sum()
    cc, cs = (4 + me / d) / (d + 4 + 2 * me / d), (me + 2) / (d + me + 5); c1 = 2 / ((d + 1.3) ** 2 + me); cm = min(1 - c1, 2 * (me - 2 + 1 / me) / ((d + 2) ** 2 + me)); ds = 1 + cs
    m = x0.copy(); C = np.eye(d); pc = ps = np.zeros(d); chi = np.sqrt(d) * (1 - 1 / (4 * d)); best = (1e9, m)
    for t in range(gens):
        D, B = np.linalg.eigh(C); D = np.sqrt(np.maximum(D, 1e-14)); y = (R.standard_normal((lam, d)) * D) @ B.T; x = m + sig * y; c = np.clip(x, -LIMIT, LIMIT)
        v = np.array([f(q) for q in c]); i = v.argmin(); best = min(best, (float(v[i]), c[i]), key=lambda b: b[0]); o = np.argsort(v + .1 * ((x - c) ** 2).sum(1)); y = y[o[:mu]]; dy = w @ y; m = np.clip(m + sig * dy, -LIMIT, LIMIT)
        ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * me) * (B @ ((B.T @ dy) / D)); pc = (1 - cc) * pc + np.sqrt(cc * (2 - cc) * me) * dy
        C = (1 - c1 - cm) * C + c1 * np.outer(pc, pc) + cm * (y.T * w) @ y; sig = min(sig * np.exp(cs / ds * (np.linalg.norm(ps) / chi - 1)), 2)
    return best
def one(a):
    out, goal, q, name, k, seed = a; f = out / f"{goal}_{q:.0f}_{name}_{seed}.json"
    if f.exists(): return f.name, 0
    k = {**{x: 0. for x in QN}, **k}; r4 = beam.track(k, 10000)[0]; p = r4["YAG4"]; n = 1500; s = p[:n]; R = np.random.default_rng(seed); d = 10 if goal == "spot7" else 7
    full = lambda v: np.r_[v, np.zeros(10 - d)]
    x0 = np.array([k[x] for x in QN])[:d] if seed == 0 else R.uniform(-2, 2, d)
    g = lambda ds, m, u: lambda v: obj(goal, *z.run(u, full(v), q, ds), m)
    b = cma(g(.25, 500, p[:500]), d, x0, 1.0 if seed else .5, 14, 120, R); b = cma(g(.12, n, s), d, b[1], .15, 14, 50, R)
    kk = {**k, **dict(zip(QN, map(float, full(b[1]))))}
    a5, a7 = z.run(p, full(b[1]), q, .05); o5, o7 = z.run(p, full(b[1]), q, .05, False); t = beam.track(kk, 10000)[0]
    st = np.array([k[x] for x in QN]); w5, w7 = z.run(p, st, q, .05)
    d_ = dict(goal=goal, q=q, name=name, k=kk, push=obj(goal, a5, a7, 10000), nopush=obj(goal, o5, o7, 10000), tracker=obj(goal, t["YAG5"], t["YAG7"], 10000), beforequads=obj(goal, w5, w7, 10000),
              o=beam.numbers({**{x: r4[x] for x in beam.SCR[:4]}, "YAG5": a5, "YAG7": a7}, 0, 10000))
    f.write_text(json.dumps(d_)); return f.name, {x: round(float(d_[x]), 4) for x in ("push", "nopush", "tracker", "beforequads")}
if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1]); J = []; O = out.parent / "opt"
    for q in map(float, sys.argv[3].split(",")):
        for goal in ("structure", "spot7"):
            J += [(out, goal, q, "todayquads", {"charge_pC": q}, s) for s in (1, 2, 3)]
            for src in ("structure", "emittance", "spot7"):
                f = O / f"{src}_{q:.0f}.json"
                if f.exists(): J += [(out, goal, q, f"{src}{i}", b["k"], s) for i, b in enumerate(json.load(open(f))["best"][:2]) for s in (0, 1, 2)]
    with mp.Pool(int(sys.argv[2])) as p:
        for r in p.imap_unordered(one, J, chunksize=1): print("@@", *r, flush=True)
