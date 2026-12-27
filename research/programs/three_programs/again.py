"""again.py OUT LIST.json: DQ4 to DQ7 set again for a beam at YAG4 (rule of smallest_spot/: at least 0.9656 of all start electrons at YAG7, K1 up to 10, pipe 15 mm). The search is hold.py's (Pocketbeam's quick second part);
the numbers that count are Impact-T's: every candidate goes through it from YAG4, with the push. job: id, beam (npz), key, n (electrons at the start), Q"""
import sys, os, json, pathlib, numpy as np
import fast, inner, line
out = pathlib.Path(sys.argv[1]); I = [3, 4, 5, 6]; (out / "again").mkdir(exist_ok=True)
for h in json.load(open(sys.argv[2])):
    f = out / "again" / (h["id"] + ".json")
    if f.exists(): continue
    d = np.load(h["beam"]); a = d["YAG4"].copy(); a[:, 5] -= a[:, 5].mean(); n = h["n"]; q = h["Q"] * len(a) / n; R = fast.loaded(a, q); F = inner.Formula(inner.beam_rows(R), I); r = np.random.default_rng(3); X = r.uniform(-10, 10, (20000, 4)); X = X[np.argsort((F.v(X)**2).sum(1))[:300]]; fv, X = F.down(X, 10.)
    def g(v): s = R.again(inner.full(v, I), 1, 24); k = s[5][0] / n; return float(np.sqrt((s[5][4]**2 + s[5][5]**2) / 2)) + 3 * max(0, h.get("least", .9675) - k)
    P = []; L = []
    for k in np.argsort(fv):
        if len(P) < 40 and fv[k] < 3 * fv.min() and all(np.linalg.norm(X[k] - p) > .4 for p in P): P.append(X[k])
    P = sorted(P, key=g)[:4]; T = [("as_set", np.array(h["q"])[I], None)] + [(f"again{i}", *inner.cma(g, p, .12, 12, 45, r, 10., 1e-3)[::-1]) for i, p in enumerate(P)]
    for nm, k, c in T:
        j = dict(id=f"{h['id']}_{nm}", set=h["set"], start=[h["beam"], "YAG4", n], q=inner.full(k, I).tolist(), Q=h["Q"], h2=h.get("h2", 1.), grid=h.get("grid", (32, 32, 64)), save=0); o, _ = line.job(j, quiet=True); s = R.again(inner.full(k, I), 1, 64)[5]
        L.append(dict(name=nm, q=j["q"], at=o["at"]["YAG7"], kept=o["kept"]["YAG7"], pocketbeam=[float(s[4]), float(s[5]), float(s[0] / n)])); v = L[-1]; print("@@", h["id"], nm, np.round(k, 4).tolist(), "Impact-T %.5f x %.5f J %.5f kept %.4f | Pocketbeam's second part %.5f x %.5f kept %.4f" % (v["at"]["sx"], v["at"]["sy"], v["at"]["J"], v["kept"], *v["pocketbeam"]), flush=True)
    ok = [v for v in L if v["kept"] >= .9656]; b = min(ok, key=lambda v: v["at"]["J"]) if ok else None
    if b:  # the winner once more, finer
        o, _ = line.job(dict(id=h["id"] + "_fine", set=h["set"], start=[h["beam"], "YAG4", n], q=b["q"], Q=h["Q"], h2=h.get("h2", 1.) / 2, grid=(64, 64, 128), save=0), quiet=True); b["finer"] = o["at"]["YAG7"]; b["finer_kept"] = o["kept"]["YAG7"]
    f.write_text(json.dumps(dict(job=h, all=L, best=b))); print("@@ BEST", h["id"], b, flush=True)
