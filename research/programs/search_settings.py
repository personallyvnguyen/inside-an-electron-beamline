"""Searches the best settings with our small tracker: python3 search_settings.py OUT WORKERS GOALS CHARGES

For example: python3 search_settings.py out 8 structure,emittance 2000. The goals are in goals.py. An evolution strategy (CMA-ES)
starts from three places with coarse steps, then goes on from the best of each with fine steps. Every setting tried is kept.
Winners are candidates: run them again in RF-Track (run_rftrack.py).
"""

import sys, json, time, pathlib, multiprocessing as mp
import numpy as np, beam_numbers as beam, goals as g

# how many rounds of 20 settings, coarse and fine; ROUNDS=4,2 for a quick look
ROUNDS = [int(x) for x in __import__("os").environ.get("ROUNDS", "110,25").split(",")]


def ev(a):
    k, n, rough = a
    return beam.number(k, n, rough)


def cma(goal, q, pool, x0, sig, lam, gens, seed, n, rough, log):
    ks = g.G[goal][1]
    lo, hi = np.array([g.lim(goal, k) for k in ks], float).T
    d = len(ks)
    R = np.random.default_rng(seed)
    mu = lam // 2
    w = np.log(mu + 0.5) - np.log(np.arange(1, mu + 1))
    w /= w.sum()
    me = 1 / (w**2).sum()
    cc, cs = (4 + me / d) / (d + 4 + 2 * me / d), (me + 2) / (d + me + 5)
    c1 = 2 / ((d + 1.3) ** 2 + me)
    cm = min(1 - c1, 2 * (me - 2 + 1 / me) / ((d + 2) ** 2 + me))
    ds = 1 + cs + 2 * max(0, np.sqrt((me - 1) / (d + 1)) - 1)
    m = (np.array([x0[k] for k in ks]) - lo) / (hi - lo)
    C = np.eye(d)
    pc = ps = np.zeros(d)
    chi = np.sqrt(d) * (1 - 1 / (4 * d) + 1 / (21 * d * d))
    best = (1e9,)
    for t in range(gens):
        D, B = np.linalg.eigh(C)
        D = np.sqrt(np.maximum(D, 1e-14))
        y = (R.standard_normal((lam, d)) * D) @ B.T
        x = m + sig * y
        c = np.clip(x, 0, 1)
        S = [{"charge_pC": q, **dict(zip(ks, (lo + v * (hi - lo)).tolist()))} for v in c]
        O = pool.map(ev, [(s, n, rough) for s in S], chunksize=1)
        f = np.array([g.cost(goal, o) for o in O])
        for s, o, v in zip(S, O, f):
            log.append((goal, q, seed, n, rough, float(v), s, o))
        i = f.argmin()
        best = min(best, (float(f[i]), S[i]), key=lambda b: b[0])
        o = np.argsort(f + 50 * ((x - c) ** 2).sum(1) * max(np.ptp(np.sort(f)[:mu]), 1e-3))
        y = y[o[:mu]]
        dy = w @ y
        m = np.clip(m + sig * dy, 0, 1)
        ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * me) * (B @ ((B.T @ dy) / D))
        h = np.linalg.norm(ps) / np.sqrt(1 - (1 - cs) ** (2 * t + 2)) < (1.4 + 2 / (d + 1)) * chi
        pc = (1 - cc) * pc + h * np.sqrt(cc * (2 - cc) * me) * dy
        C = (1 - c1 - cm) * C + c1 * np.outer(pc, pc) + cm * (y.T * w) @ y
        sig = min(sig * np.exp(cs / ds * (np.linalg.norm(ps) / chi - 1)), 0.5)
        if sig * D.max() < 2e-4:
            break
    return best


if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    W = int(sys.argv[2])
    print("workers", W, flush=True)
    with mp.Pool(W) as pool:
        for goal in sys.argv[3].split(","):
            for q in map(float, sys.argv[4].split(",")):
                f = out / f"{goal}_{q:.0f}.json"
                if f.exists():
                    continue
                t0 = time.time()
                log = []
                res = []
                lam = 20
                for seed in (1, 2, 3):
                    R = np.random.default_rng(100 + seed)
                    ks = g.G[goal][1]
                    x0 = (
                        g.START
                        if seed == 1
                        else {k: np.interp(0.2 + 0.6 * R.random(), (0, 1), g.lim(goal, k)) for k in ks}
                    )
                    a = cma(
                        goal,
                        q,
                        pool,
                        x0,
                        0.25,
                        lam,
                        ROUNDS[0] if len(ks) > 10 else ROUNDS[0] * 6 // 11,
                        seed,
                        1000,
                        1,
                        log,
                    )
                    b = cma(
                        goal,
                        q,
                        pool,
                        a[1],
                        0.04,
                        lam,
                        ROUNDS[1] if len(ks) > 10 else ROUNDS[1] * 3 // 5,
                        seed,
                        2000,
                        0,
                        log,
                    )
                    res.append((*b, a[0]))
                res.sort(key=lambda r: r[0])
                s0 = {"charge_pC": q}
                names = sorted({a for l in log for a in l[7]})
                kn = sorted({a for l in log for a in l[6]})
                np.savez_compressed(
                    out / f"{goal}_{q:.0f}.npz",
                    names=names,
                    knobs=kn,
                    k=np.array([[l[6][a] for a in kn] for l in log], "f4"),
                    o=np.array([[l[7].get(a, np.nan) for a in names] for l in log], "f4"),
                    meta=np.array([l[2:6] for l in log], "f4"),
                )
                f.write_text(
                    json.dumps(
                        dict(
                            goal=goal,
                            q=q,
                            tries=len(log),
                            seconds=round(time.time() - t0),
                            start=beam.number(s0),
                            best=[dict(cost=c, k=k, o=beam.number(k), rough=r) for c, k, r in res],
                        )
                    )
                )
                print(
                    "@@",
                    goal,
                    q,
                    len(log),
                    round(time.time() - t0),
                    "start",
                    round(g.cost(goal, beam.number(s0)), 4),
                    "best",
                    [round(r[0], 4) for r in res],
                    flush=True,
                )
