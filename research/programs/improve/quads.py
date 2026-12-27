"""quads.py OUT WORKERS SECONDS: how narrow a tube of 0.3 m (centre 4.6 m after YAG4, an ASSUMED place) the beam passes, with stronger quads,
a permanent-magnet triplet right before the tube, and all six linacs. The bunch pushes itself on after YAG4 (zone2.py); the ordinary quads are confirmed in the tracker."""
import sys, json, time, pathlib, multiprocessing as mp
import numpy as np, beam, cma, zone2 as z
T0 = time.time(); OUT = pathlib.Path(sys.argv[1]) / "quads"; W = int(sys.argv[2]); LIMIT = float(sys.argv[3]); QS = list(z.Q)
PMQ = [(4.05, .03), (4.18, .06), (4.34, .03)]; QN = [f"DQ{i}_K1" for i in range(1, 8)]
def r95(p, n): r = beam.reach(p, .3, n); return float(r[int(.95 * n) - 1])
def one(a):
    q, six, lim, pmq, seed = a; name = f"{q}_{'six' if six else 'four'}_{'pmq' if pmq else 'k'}{lim}_{seed}"; f = OUT / f"{name}.json"
    if f.exists(): return
    if time.time() - T0 > LIMIT - 150: return name, "later"
    k = {**json.load(open("structure.json"))[q], **{x: 0. for x in QN}}
    if six: k |= {"L4_P_actual": 1., "L6_P_actual": 1.}
    p = beam.track(k, 10000, 0, 2)[0]["YAG4"]; z.Q[4:7] = PMQ if pmq else QS[4:7]
    L = np.array([3.] * 4 + [lim] * 3) if pmq else np.array([lim] * 7); K = lambda x: np.r_[(2 * x - 1) * L, 0, 0, 0]
    g = lambda ds, n: lambda X: [r95(z.run(p[:n], K(x), float(q), ds)[0], n) for x in X]
    x0 = np.full(7, .5) if seed == 0 else np.random.default_rng(seed).uniform(.1, .9, 7)
    b = cma.cma(g(.25, 500), x0, .3, 14, 110, seed); b = cma.cma(g(.1, 1500), b[1], .06, 14, 50, seed)
    v = K(b[1]); a5 = z.run(p, v, float(q), .04)[0]; o5 = z.run(p, v, float(q), .04, False)[0]; r = dict(name=name, q=q, six=six, lim=lim, pmq=pmq, k1=v.tolist(), r95=r95(a5, 10000), nopush=r95(o5, 10000), K=float(p[:, 5].mean()), L=float(p[:, 4].std()))
    s = p[:, :4]; c = np.cov(np.stack([p[:, 0], p[:, 2] * np.sqrt((p[:, 5] / beam.M + 1) ** 2 - 1)]), bias=True); r["ex"] = float(np.sqrt(np.linalg.det(c)))
    if not pmq: r["tracker"] = r95(beam.track({**k, **dict(zip(QN, v[:7]))}, 10000, 0, 2, 1)[0]["YAG5"], 10000)
    f.write_text(json.dumps(r)); return name, {a: round(b, 3) for a, b in r.items() if isinstance(b, float)}
if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    J = [(q, six, lim, pmq, s) for q in ("2000", "1000") for s in (0, 1) for six, lim, pmq in ((0, 3., 0), (0, 12., 0), (1, 3., 0), (1, 12., 0), (0, 500., 1), (1, 500., 1))]
    with mp.Pool(W) as p:
        for r in p.imap_unordered(one, J, chunksize=1):
            if r: print("@@", *r, round(time.time() - T0), flush=True)
    print("ALL DONE" if len(list(OUT.glob("*.json"))) == len(J) else "run again", flush=True)
