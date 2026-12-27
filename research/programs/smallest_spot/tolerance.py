"""tolerance.py OUT WORKERS LIST.json: settings again with our tracker at 10,000 particles in fine steps, the push on a grid twice as fine, and with errors: each setting off by a random part (rms 0.1 or 1 percent;
phases by 0.1 or 1 degree), 24 draws, the magnets behind YAG4 alone or everything."""
import sys, os, json, pathlib, multiprocessing as mp, numpy as np, fast, inner
def J(s): return float(np.sqrt((s[5][4] ** 2 + s[5][5] ** 2) / 2))
def one(a):
    h, what, e, i = a; k = dict(h["k"]); q = np.array(h["q"]); R = np.random.default_rng(i + 1)
    if what == "steps": r = fast.Run(k, 10000, 0); s = r.again(q, 2, 64); return h["id"], what, e, i, [J(s), float(s[5][4]), float(s[5][5]), s[5][0] / 1e4, s[3][6], s[3][10], s[3][8], J(r.again(q, 4, 128))], None
    if what == "magnets": r = fast.Run(k, 10000, 1); return h["id"], what, e, i, [J(r.again(q * (1 + e * R.standard_normal(10)), 1, 32)) for _ in range(24)], None
    for n in k:
        if n != "charge_pC" or 1: k[n] = k[n] + 100 * e * R.standard_normal() if "phid" in n else k[n] * (1 + e * R.standard_normal())
    r = fast.Run(k, 4000, 1); s = r.again(q * (1 + e * R.standard_normal(10)), 1, 32); return h["id"], what, e, i, [J(s)], inner.quick(r, "4", 10., 1, (), 16, None, 1)["j"]
if __name__ == "__main__":
    out = pathlib.Path(sys.argv[1]); L = json.load(open(sys.argv[3])); f = out / (pathlib.Path(sys.argv[3]).stem + ".json"); res = []; T = []
    for h in L: T += [(h, "steps", 0, 0), (h, "magnets", .001, 0), (h, "magnets", .01, 0)] + [(h, "all", e, i) for e in (.001, .01) for i in range(24)]
    with mp.Pool(int(os.environ.get("LANES", sys.argv[2]))) as P:
        for r in P.imap(one, T): res.append(r); f.write_text(json.dumps(res))
    for h in L:
        g = lambda w, e, n=4: np.concatenate([np.atleast_1d(r[n]) for r in res if r[0] == h["id"] and r[1] == w and r[2] == e])
        s = g("steps", 0); print("@@", h["id"], "fine J %.4f (%.4f x %.4f) kept %.3f eps %.2f dK %.0f L %.2f, grid twice finer %.4f" % tuple(s), "| magnets 0.1%%: %.4f (90 of 100 below %.4f), 1%%: %.4f (%.4f)" % sum(((np.median(g("magnets", e)), np.quantile(g("magnets", e), .9)) for e in (.001, .01)), ()), "| all 0.1%%: %.4f (%.4f), 1%%: %.4f (%.4f)" % sum(((np.median(g("all", e)), np.quantile(g("all", e), .9)) for e in (.001, .01)), ()), "| 1%% and magnets set again %.4f" % np.median(g("all", .01, 5)), flush=True)
