"""split.py WAY: the independent repeats of the splitting (data/count/split.WAY.*.jsonl): share of the settings under 1 mm that get under each size: mean of the repeats and its standard error"""
import sys, glob, json, numpy as np
def under(w):
    """{size: [share in each repeat]}, always from the level nearest above the size"""
    R = {}
    if w == "centred" and glob.glob("m3/out/mc3.json"):  # from the matrix products: 225 billion settings, each third its own draw
        for f in sorted(glob.glob("m3/out/mc[123].json")):
            j = json.load(open(f)); p = np.array(j["plain"], float); q = np.array(j["full"], float).reshape(100, 101); n = q.sum(1); c = np.cumsum((p[:, None] * q[:, :100] / np.maximum(n, 1)[:, None]).sum(0)); e = np.log(1e-3) + np.arange(1, 101) / 20 * np.log(10); g = c > 0; at = lambda t: float(np.exp(np.interp(np.log(t), e[g], np.log(c[g]))))
            for t in (1.0, .7, .5, .3, .2, .15, .1, .07, .05): R.setdefault(t, []).append(at(t) / at(1.))
        return R
    for f in sorted(glob.glob(f"data/count/split.{w}.*.jsonl")):
        J = [json.loads(l) for l in open(f)][1:]; got = {}
        for j in J:
            for t, s in j["under"]: got[t] = s     # later levels lie closer
        for t, s in got.items(): R.setdefault(t, []).append(s)
    return R
if __name__ == "__main__":
    for w in sys.argv[1:]:
        for t, s in under(w).items(): s = np.array(s); print(w, t, len(s), f"{s.mean():.3e} +- {s.std(ddof=1)/len(s)**.5 if len(s)>1 else float('nan'):.1e}")
