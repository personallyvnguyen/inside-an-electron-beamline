"""ladder.py OUT GOAL CHARGE SEED ROUNDS BATCH [CROWD]: the search by the ladder. Each round the quick Pocketbeam (bin/find: many starts down its slopes), adjusted by a lesson learned from the runs of the slower one so far
(a Gaussian process on the logarithm of the ratio), names the most promising settings; the slower one (2,000 macroparticles, smallest_spot/'s judge) computes BATCH of them. Every run is kept: one line of JSON."""
import sys, os, json, time, subprocess, multiprocessing as mp, numpy as np, search, fast, inner
from scipy.optimize import minimize
NAMES, LO, HI = search.NAMES, search.LO, search.HI; d = len(NAMES); QK = ["DQ4_K1", "DQ5_K1", "DQ6_K1", "DQ7_K1"]
def judge(a):
    """the slower one's answer: the spot as search.ev has it, or the emittance or the tube"""
    u, q, seed, goal, v1, k1, q1 = a; t = time.time()
    if goal == "spot": o = search.ev((u, q, "4", 10., [], seed, 2000, 1)); o["y"] = o["c"]
    else:
        r = fast.Run(search.knobs(np.array(u), q), 2000, 1); s = r.stats()[3]; o = dict(u=[round(float(x), 5) for x in u], y4=[float("%.5g" % x) for x in s], env=round(r.env, 3))
        o["y"] = float(np.sqrt(s[6] * s[7])) * (1 + 5 * max(0, .97 - s[0] / r.n)) if s[0] > .5 * r.n else 50.
    return o | dict(v1=v1, c1=k1, sec=round(time.time() - t, 2))
class Lesson:
    def __init__(s): s.p = np.r_[np.zeros(d) + .3, np.log(.3), np.log(.05)]
    def K(s, A, B, p): return np.exp(2 * p[d] - .5 * (((A[:, None] - B[None]) / np.exp(p[:d])) ** 2).sum(-1))
    def fit(s, X, y):
        s.X = X; s.m = float(np.median(y)); z = y - s.m
        def nll(p):
            try: L = np.linalg.cholesky(s.K(X, X, p) + np.exp(2 * p[-1]) * np.eye(len(X)))
            except np.linalg.LinAlgError: return 1e6
            a = np.linalg.solve(L, z); return .5 * a @ a + np.log(np.diag(L)).sum() + .3 * ((p[:d] - .3) ** 2).sum() + .5 * (p[d] + 1.2) ** 2
        s.p = minimize(nll, s.p, method="L-BFGS-B", bounds=[(-2, 2)] * d + [(-4, 1), (-4, 0)], options=dict(maxiter=20)).x; C = s.K(X, X, s.p) + np.exp(2 * s.p[-1]) * np.eye(len(X)); s.L = np.linalg.cholesky(C); s.a = np.linalg.solve(C, z); return s
    def unsure(s, Z): v = np.linalg.solve(s.L, s.K(Z, s.X, s.p).T); return np.sqrt(np.maximum(np.exp(2 * s.p[d]) - (v * v).sum(0), 1e-10))
    def write(s, f):
        with open(f, "w") as h:
            for n, a, b, l in zip(NAMES, LO, HI, np.exp(s.p[:d])): h.write(f"knob {n} {a} {b} {l}\n")
            h.write(f"mean {s.m}\n"); w = s.a * np.exp(2 * s.p[d])
            for x, v in zip(s.X, w): h.write("at %.10g " % v + " ".join("%.6f" % c for c in x) + "\n")
def evolve(x0, sig, ask, left, G, l=12):
    """the last stretch, with the slower one alone: an evolution strategy (CMA-ES) from the best place so far; `ask` answers a list of places, `left` says how many runs remain"""
    D_ = len(x0); mu = l // 2; w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); me = 1 / (w ** 2).sum(); cc, cs = (4 + me / D_) / (D_ + 4 + 2 * me / D_), (me + 2) / (D_ + me + 5); c1 = 2 / ((D_ + 1.3) ** 2 + me); cm = min(1 - c1, 2 * (me - 2 + 1 / me) / ((D_ + 2) ** 2 + me)); chi = np.sqrt(D_) * (1 - 1 / (4 * D_) + 1 / (21 * D_ * D_)); C = np.eye(D_); pc = ps = np.zeros(D_); m = np.array(x0, float); t = 0
    while left() >= l:
        D, B = np.linalg.eigh(C); D = np.sqrt(np.maximum(D, 1e-14)); y = (G.standard_normal((l, D_)) * D) @ B.T; x = m + sig * y; F = np.log(ask([np.clip(v, 0, 1) for v in x])) + 2 * ((x - np.clip(x, 0, 1)) ** 2).sum(1); o = np.argsort(F); y = y[o[:mu]]; dy = w @ y; m = np.clip(m + sig * dy, 0, 1)
        ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * me) * (B @ ((B.T @ dy) / D)); h = np.linalg.norm(ps) / np.sqrt(1 - (1 - cs) ** (2 * t + 2)) < (1.4 + 2 / (D_ + 1)) * chi; pc = (1 - cc) * pc + h * np.sqrt(cc * (2 - cc) * me) * dy; C = (1 - c1 - cm) * C + c1 * np.outer(pc, pc) + cm * (y.T * w) @ y; sig = min(sig * np.exp(cs / (1 + cs) * (np.linalg.norm(ps) / chi - 1)), .3); t += 1
def box(u, step): c = LO + np.array(u) * (HI - LO); w = step * (HI - LO); return np.maximum(LO, c - w), np.minimum(HI, c + w)
def quick(goal, q, crowd, tmp, seed, i, starts, W, begin, lesson, near=None, step=1.):
    a = [os.environ["FIND"], f"goal={goal}", f"starts={starts}", f"from={100000 * seed + i * 5000}", f"threads={W}", f"crowd={crowd}", f"charge_pC={q}"] + [f"{n}={x}:{y}" for n, x, y in zip(NAMES, *(box(near[0], step) if near else (LO, HI)))] + ([f"{n}=-10:10" for n in QK] if goal != "emittance" else [])
    if near: a[3] = f"from={100000 * seed + i * 5000 + 2500}"; a.append("most=40"); begin = [[.5] * d + near[1]]
    if begin: open(tmp + ".begin", "w").write("\n".join(" ".join("%.6f" % x for x in b) for b in begin) + "\n"); a.append(f"begin={tmp}.begin")
    if lesson: lesson.write(tmp + ".lesson"); a.append(f"lesson={tmp}.lesson")
    r = subprocess.run(a, capture_output=True, text=True); R = []
    for l in r.stdout.splitlines():
        w = l.split(); k = dict(x.split("=") for x in w if "=" in x)
        if w[0] == "NaN" or float(w[0]) > 50: continue
        R.append((float(w[0]), float(w[1]), np.array([(float(k[n]) - a) / (b - a) for n, a, b in zip(NAMES, LO, HI)]), [float(k[n]) for n in QK] if goal != "emittance" else []))
    return R, r.stderr.strip()
if __name__ == "__main__":
    out, goal, q, seed, rounds, batch = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6]); crowd = float(sys.argv[7]) if len(sys.argv) > 7 else 1.; W = int(os.environ.get("LANES", 1)); H = []; les = None; t0 = time.time(); G = np.random.default_rng(seed)
    with mp.Pool(W) as pool, open(out, "w") as f:
        calm = 0
        for i in range(rounds):
            # when five rounds have brought nothing, the quick one has said what it can
            if len(H) > 60 and calm >= 5:
                top = min(H, key=lambda h: h["y"]); print(f"round {i}: on with the slower one alone from {top['y']:.4f}", flush=True)
                def ask(X):
                    r = pool.map(judge, [(u, q, 1000 * seed + len(H) + n, goal, None, 0., top["q1"]) for n, u in enumerate(X)], chunksize=1)
                    for o in r: o |= dict(i=len(H), round=-1, goal=goal, Q=q, seed=seed, quick_s=0, at=round(time.time() - t0, 1), workers=W, q1=[]); H.append(o); f.write(json.dumps(o) + "\n")
                    f.flush(); b = min(H, key=lambda h: h["y"]); print(f"{len(H)} runs, {time.time()-t0:.0f} s, best {b['y']:.4f} (run {b['i']})", flush=True); return np.array([o["y"] for o in r])
                evolve(top["u"], .06, ask, lambda: rounds * batch - len(H), G); break
            t = time.time(); top = sorted(H, key=lambda h: h["y"])[:6]; begin = [list(h["u"]) + ([(x + 10) / 20 for x in h["q1"]] if goal != "emittance" else []) for h in top]
            if i == 0: step = .12; was = 1e9
            else: now = top[0]["y"]; step = min(step * 1.5, .3) if now < was * .998 else max(step * .7, .01); was = now
            R, say = quick(goal, q, crowd, out, seed, i, 512 if i == 0 else 128, W, begin, les); wide = len(R)
            if H: h = top[0]; R2, s2 = quick(goal, q, crowd, out, seed, i, 64, W, [], les, (list(h["u"]), [(x + 10) / 20 for x in h["q1"]] if goal != "emittance" else []), step); R = R + R2; say += f"; near the best, +-{step:.3f}: " + s2
            tq = time.time() - t; U = np.array([r[2] for r in R]); c = np.array([r[0] for r in R]); X = np.array([h["u"] for h in H]) if H else np.zeros((0, d)); pick = []
            sd = les.unsure(U) if les else np.zeros(len(U))
            while len(pick) < min(batch, len(R)):
                beta = (0, 1, 2)[len(pick) % 3]; P = np.concatenate([X, U[pick]]) if pick or len(X) else np.zeros((0, d)); far = np.abs(U[:, None] - P[None]).max(-1).min(1) if len(P) else np.ones(len(U)); s = c - beta * sd + np.where(far < (.004 if len(pick) % 2 else .02), 1e3, 0) + np.where((np.arange(len(c)) >= wide) == (len(pick) % 2 == 1), 0, 500 if H else 0); j = int(np.argmin(s))
                if s[j] > 900: break
                pick.append(j)
            C = [(R[j][2], R[j][1], R[j][0], R[j][3]) for j in pick]
            if H:  # two of the eight: a step from the best at random, near the quick one's value there
                h = top[0]; b = np.array(h["u"])
                for n in (6, 7):
                    if n < len(C): u = np.clip(b + step * G.standard_normal(d) * (G.random(d) < .5), 0, 1); C[n] = (u, None, 0., h["q1"])
            r = pool.map(judge, [(c[0], q, 1000 * seed + len(H) + n, goal, c[1], c[2], c[3]) for n, c in enumerate(C)], chunksize=1)
            for o, cc in zip(r, C): o |= dict(i=len(H), round=i, goal=goal, Q=q, seed=seed, quick_s=round(tq, 2), at=round(time.time() - t0, 1), workers=W, q1=[float(x) for x in (o['q'][3:7] if cc[1] is None and o.get('q') else cc[3])]); H.append(o); f.write(json.dumps(o) + "\n")
            f.flush(); y = np.array([h["y"] for h in H]); g = np.array([h["v1"] is not None for h in H]); v = np.array([h["v1"] or 1. for h in H]); les = Lesson().fit(np.array([h["u"] for h in H])[g], np.minimum(np.log(y / v), 3.)[g]); b = min(H, key=lambda h: h["y"]); calm = 0 if b["i"] >= len(H) - len(r) else calm + 1
            print(f"{goal} {q:.0f} pC seed {seed} round {i}: {len(H)} runs, {time.time()-t0:.0f} s on {W}, best {b['y']:.4f} (run {b['i']}), this round {[round(o['y'], 4) for o in r]}; {say}", flush=True)
