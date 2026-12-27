"""anyline.py OUT METHOD GOAL CHARGE SEED BUDGET [MACHINE]: the search on any beamline given as a machine file; nothing in it knows which one. Free: ten settings before the fourth screen and, for the spot and the tube, the four magnets DQ4 to DQ7.
METHOD ladder: the quick Pocketbeam names the settings, with a correction learned from what the slower one said so far. cma, random: the slower one alone. The judge is always one whole run of the slower one (2,000 macroparticles, pipe 15 mm, push all along)."""
import sys, os, json, time, subprocess, numpy as np, search, ladder
EV = os.environ["ENVELOPE"]; NAMES = search.NAMES + ladder.QK; LO, HI = np.r_[search.LO, [-10.] * 4], np.r_[search.HI, [10.] * 4]; ALL = json.load(open("names.json")); START = np.array(json.load(open("start.json")), float); W = int(os.environ.get("LANES", 1))
def judge(U, q, goal, mach, slow=True):
    """the slower one's answers (or, not slow, the quick one's) for places U: what is wanted, more if electrons are lost, and the part kept"""
    X = np.tile(START, (len(U), 1)); X[:, 0] = q
    for i, n in enumerate(NAMES[:U.shape[1]]): X[:, ALL.index(n)] = LO[i] + U[:, i] * (HI[i] - LO[i])
    r = subprocess.run([EV] + (["tracker=2000"] if slow else ["pipe=15"]) + ["after_yag4=1", f"threads={W}"] + [f"machine={mach or 'pipe-15.txt'}"], input=X.astype("<f8").tobytes(), capture_output=True); B = np.nan_to_num(np.frombuffer(r.stdout).reshape(-1, 86)[:, :84].reshape(-1, 6, 14), nan=50.)
    j = 3 if goal == "emittance" else 5; v = np.sqrt(np.maximum(B[:, 3, 3] * B[:, 3, 4], 1e-9)) if goal == "emittance" else np.sqrt((B[:, 5, 1] ** 2 + B[:, 5, 2] ** 2) / 2); kept = np.where(B[:, j, 0] > 1, 0, B[:, j, 0]); return np.where(kept > .5, np.minimum(v, 20) * (1 + 5 * np.maximum(0, .97 - kept)), 50.), kept
def quick(goal, q, mach, tmp, starts, first, begin, les, near=None, step=1., d=14):
    lo, hi = LO[:d], HI[:d]
    if near is not None: c, w = lo + near * (hi - lo), step * (hi - lo); lo, hi = np.maximum(lo, c - w), np.minimum(hi, c + w); begin = [((c - lo) / np.maximum(hi - lo, 1e-9)).clip(0, 1)]
    a = [os.environ["FIND"], f"goal={goal}", f"starts={starts}", f"from={first}", f"threads={W}", "crowd=1.0", f"charge_pC={q}"] + ([f"machine={mach}"] if mach else []) + [f"{n}={x}:{y}" for n, x, y in zip(NAMES, lo, hi)] + (["most=40"] if near is not None else [])
    if len(begin): open(tmp + ".begin", "w").write("\n".join(" ".join("%.6f" % x for x in b) for b in begin) + "\n"); a.append(f"begin={tmp}.begin")
    if les: les.write(tmp + ".lesson"); a.append(f"lesson={tmp}.lesson")
    R = []
    for l in subprocess.run(a, capture_output=True, text=True).stdout.splitlines():
        w = l.split(); k = dict(x.split("=") for x in w if "=" in x)
        if w[0] != "NaN" and float(w[0]) < 50: R.append((float(w[0]), float(w[1]), [(float(k[n]) - a) / (b - a) for n, a, b in zip(NAMES, LO[:d], HI[:d])]))
    return np.array([r[0] for r in R]), np.array([r[1] for r in R]), np.array([r[2] for r in R])
if __name__ == "__main__":
    out, m, goal, q, seed, budget = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6]); mach = sys.argv[7] if len(sys.argv) > 7 else ""; d = 10 if goal == "emittance" else 14; G = np.random.default_rng(100 + seed); t0 = time.time(); f = open(out, "w"); X, Y, V = np.zeros((0, d)), np.zeros(0), np.zeros(0); tj = tq = 0.
    def run(U, v=None):
        global X, Y, V, tj
        U = np.clip(np.array(U, float), 0, 1)[:budget - len(Y)]; t = time.time(); y, kept = judge(U, q, goal, mach); tj += time.time() - t; v = np.full(len(U), np.nan) if v is None else v[:len(U)]
        for u, a, b, c in zip(U, y, kept, v): f.write(json.dumps(dict(i=len(Y), u=[round(float(x), 5) for x in u], y=float("%.5g" % a), kept=round(float(b), 4), v=None if np.isnan(c) else float("%.5g" % c), at=round(time.time() - t0, 1), judge_s=round(tj, 1), quick_s=round(tq, 1), workers=W)) + "\n"); X, Y, V = np.r_[X, [u]], np.r_[Y, a], np.r_[V, c]
        f.flush(); return y
    if m == "ladder":
        ladder.d, ladder.NAMES, ladder.LO, ladder.HI = d, NAMES[:d], LO[:d], HI[:d]; les = None; step = .1; was = 1e9; i = 0
        while len(Y) < budget:
            t = time.time(); top = np.argsort(Y)[:5]; c, v, U = quick(goal, q, mach, out, 512 if i == 0 else 96, 100000 * seed + 5000 * i, X[top], les, d=d); wide = len(c)
            if len(Y):
                b = Y.min(); step = min(step * 1.5, .3) if b < was * .998 else max(step * .7, .01); was = b
                c2, v2, U2 = quick(goal, q, mach, out, 48, 100000 * seed + 5000 * i + 2500, [], les, X[top[0]], step, d); c, v, U = np.r_[c, c2], np.r_[v, v2], np.concatenate([U, U2])
            tq += time.time() - t; sd = les.unsure(U) if les else np.zeros(len(U)); pick = []
            while len(pick) < min(8, len(c)):
                P = np.concatenate([X, U[pick]]); far = np.abs(U[:, None] - P[None]).max(-1).min(1) if len(P) else np.ones(len(U)); loc = len(pick) % 2; s = c - (0, 0, 1, .5)[len(pick) % 4] * sd + np.where(far < (.001 if loc else .02), 1e3, 0) + (np.where((np.arange(len(c)) >= wide) == bool(loc), 0, 500) if len(Y) else 0); j = int(np.argmin(s))
                if s[j] > 900: break
                pick.append(j)
            U, v = U[pick], v[pick]
            if len(Y):  # two of the eight: a step from the best at random, so that the lesson also hears of what the quick one does not see
                Z = np.clip(X[np.argmin(Y)] + step * G.standard_normal((2, d)) * (G.random((2, d)) < .5), 0, 1); t = time.time(); z = judge(Z, q, goal, mach, False)[0]; tq += time.time() - t; U, v = np.concatenate([U[:6], Z]), np.r_[v[:6], z]
            run(U, v); g = np.argsort(Y)[:120]; les = ladder.Lesson(); les.fit(X[g], np.minimum(np.log(Y[g] / V[g]), 3.)); i += 1
    elif m == "random":
        while len(Y) < budget: run(G.random((32, d)))
    else:
        while len(Y) < budget:
            l, mm, sig, C, pc, ps = 12, (search.START[:10] if len(Y) == 0 and seed == 1 and not mach else G.uniform(.25, .75, 10)), .22, np.eye(d), np.zeros(d), np.zeros(d); mm = np.r_[mm, G.uniform(.35, .65, d - 10)]; mu = l // 2; w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); me = 1 / (w ** 2).sum()
            cc, cs = (4 + me / d) / (d + 4 + 2 * me / d), (me + 2) / (d + me + 5); c1 = 2 / ((d + 1.3) ** 2 + me); cm = min(1 - c1, 2 * (me - 2 + 1 / me) / ((d + 2) ** 2 + me)); chi = np.sqrt(d) * (1 - 1 / (4 * d) + 1 / (21 * d * d)); k = 0; old = []
            while len(Y) < budget:
                D, B = np.linalg.eigh(C); D = np.sqrt(np.maximum(D, 1e-14)); y = (G.standard_normal((l, d)) * D) @ B.T; x = mm + sig * y; F = run(x)
                if len(F) < l: break
                F = np.log(F) + 2 * ((x - np.clip(x, 0, 1)) ** 2).sum(1); o = np.argsort(F); y = y[o[:mu]]; dy = w @ y; mm = np.clip(mm + sig * dy, 0, 1); ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * me) * (B @ ((B.T @ dy) / D)); h = np.linalg.norm(ps) / np.sqrt(1 - (1 - cs) ** (2 * k + 2)) < (1.4 + 2 / (d + 1)) * chi
                pc = (1 - cc) * pc + h * np.sqrt(cc * (2 - cc) * me) * dy; C = (1 - c1 - cm) * C + c1 * np.outer(pc, pc) + cm * (y.T * w) @ y; sig = min(sig * np.exp(cs / (1 + cs) * (np.linalg.norm(ps) / chi - 1)), .4); k += 1; old.append(F.min())
                if sig * D.max() < 2e-3 or (len(old) > 40 and min(old[-15:]) > min(old[:-15]) - 2e-3): break
    b = int(np.argmin(Y)); print(f"@@ {m} {goal} {q:.0f} pC seed {seed} {mach.split('/')[-1] or 'argonne'}: best {Y[b]:.4f} at run {b}; best after 8 16 50 100 200 400 800: {[round(float(Y[:n].min()), 4) for n in (8, 16, 50, 100, 200, 400, 800) if n <= len(Y)]}; {len(Y)} runs, {time.time()-t0:.0f} s on {W} (judge {tj:.0f}, quick {tq:.0f}); {dict((n, round(float(LO[i] + X[b][i] * (HI[i] - LO[i])), 3)) for i, n in enumerate(NAMES[:d]))}", flush=True)
