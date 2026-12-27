"""pic.py OUT: numbers behind the page's pictures: electrons at YAG4 today and at the new settings, wake against bunch length and against bore."""
import json, sys, numpy as np, beam, wake as w
o = json.load(open("rf.json")); r = {}
for n in ("today_2000", "new_2000_1"):
    k = next(j["k"] for j in o if j["id"] == n); p = beam.track(k, 10000, 0, 2)[0]["YAG4"]
    x, s = p[:, 0] - p[:, 0].mean(), p[:, 2] - p[:, 2].mean(); r[n] = dict(x=np.round(x[:900], 3).tolist(), a=np.round((s - x * (x @ s) / (x @ x))[:900], 4).tolist(), sx=float(x.std()), sa=float((s - x * (x @ s) / (x @ x)).std()))
def top(a, e, st, q=2e-9): return max((w.behind(w.modes(a, a + d, e, 14), q, st)[1] / 1e6, d * 1e3) for d in np.geomspace(.03, 1.5, 20) * a)
r["length"] = [(st, top(1e-3, 3.81, st * 1e-12)[0], top(1e-3, 9.8, st * 1e-12)[0]) for st in (.4, .55, .7, .9, 1.2, 1.6, 2, 2.4, 2.75, 3.2)]
r["bore"] = [(2 * a, top(a * 1e-3, 3.81, 2.75e-12)[0]) for a in (.5, .7, 1, 1.5, 2.2, 3, 4.5, 6, 8.8)]
r["material"] = [(n, e, *top(1e-3, e, 2.75e-12)) for n, e in (("quartz", 3.81), ("cordierite", 4.76), ("diamond", 5.7), ("alumina", 9.8), ("dense ceramic", 20.))]
json.dump(r, open(sys.argv[1], "w"))
