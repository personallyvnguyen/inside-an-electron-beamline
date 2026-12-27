"""leads.py WAY: which settings lead to which size: for settings whose spot is under each goal, how they lie along each knob's range (1 = as often as by chance), and the pairs of knobs that must fit together (mutual information in the good settings beyond what each knob alone says)"""
import sys, glob, json, numpy as np
sys.path.insert(0, "."); from share import load; from strata import rows
def good(w, goal, d):
    """good settings, evenly spread over all that good: the even draws' own hits if there are 3,000, else the splitting's level just above, cut to the goal"""
    H = [rows(f, d) for f in glob.glob(f"data/count/{w}.[0-9]*.hits")]; H = np.concatenate(H); H = H[H[:, d + 1] < goal]
    if len(H) >= 3000: return H, "even"
    P = []
    for f in glob.glob(f"data/count/split.{w}.*.jsonl"):
        J = [json.loads(l) for l in open(f)][1:]; b = max((i for i, j in enumerate(J) if j["level"] >= goal), default=None)
        if b is not None: r = rows(f[:-6] + f".level{b}", d); P.append(r[r[:, d + 1] < goal])
    P = np.concatenate(P) if P else np.zeros((0, d + 4)); return (P, "splitting") if len(P) > len(H) else (H, "even")
def mi(a, b, n=6):
    h = np.histogram2d(a, b, bins=n, range=((0, 1), (0, 1)))[0]; t = h.sum(); p = h / t; q = p.sum(1, keepdims=True) * p.sum(0, keepdims=True); return float((p * np.log(np.where(p > 0, p / q, 1))).sum() - (n - 1) ** 2 / (2 * t))
if __name__ == "__main__":
    w = sys.argv[1]; r = load(w); K = r["knobs"]; d = len(K); out = {}
    for goal in (1, .3, .1):
        G, how = good(w, goal, d)
        if len(G) < 300: print(goal, "only", len(G)); continue
        U = G[:, :d]; H = np.stack([np.histogram(U[:, j], bins=20, range=(0, 1))[0] for j in range(d)]) / len(U) * 20; inf = (H / 20 * np.log(np.maximum(H, 1e-3))).sum(1) - 19 / (2 * len(U)); o = np.argsort(-inf)
        M = sorted(((mi(U[:, i], U[:, j]), K[i][0], K[j][0]) for i in range(d) for j in range(i)), reverse=True)[:8]
        out[goal] = dict(n=len(G), how=how, knobs={K[j][0]: [round(float(x), 2) for x in H[j]] for j in range(d)}, order=[K[j][0] for j in o], weight=[round(float(inf[j]), 4) for j in o], pairs=[(round(m, 3), a, b) for m, a, b in M])
        print(f"under {goal} mm: {len(G)} settings ({how}); strongest", [(K[j][0], round(float(inf[j]), 3)) for j in o[:12]]); print("   pairs", out[goal]["pairs"][:6])
    json.dump(out, open(f"data/leads_{w}.json", "w"))
