"""hold.py OUT 1 1 IDS: the four magnets set again so that fewer electrons are lost: CMA-ES over DQ4 to DQ7 for RF-Track's stored beam, spot plus a price for every electron lost beyond 3 points (0.9675 of all at the start, a little inside the rule), 6 starts; then RF-Track's second part."""
import sys, json, pathlib, numpy as np, reflib, fast, inner
out = pathlib.Path(sys.argv[1]); src = pathlib.Path(sys.argv[1]).parent / "confirm"; ids = sys.argv[-1]; pathlib.Path("none.json").write_text("[]"); sys.argv = ["x", str(out), "1", "none.json", "1"]
import confirm
t, _ = reflib.twin(dict(id="x", n=200, sc=None), 1); I = [3, 4, 5, 6]; f_ = out / "hold.json"; res = json.loads(f_.read_text()) if f_.exists() else {}
for i in [i for i in ids.split(",") if (src / f"{i}_10000.npz").exists()]:
    d = np.load(src / f"{i}_10000.npz"); a, q, n = d["a"], float(d["q"]), int(d["n"]); R = fast.loaded(a, q); F = inner.Formula(inner.beam_rows(R), I); r = np.random.default_rng(3); X = r.uniform(-10, 10, (20000, 4)); X = X[np.argsort((F.v(X) ** 2).sum(1))[:300]]; f, X = F.down(X, 10.)
    def g(v): s = R.again(inner.full(v, I), 1, 24); k = s[5][0] / n; return float(np.sqrt((s[5][4] ** 2 + s[5][5] ** 2) / 2)) + 3 * max(0, .9675 - k)
    P = []; L = []
    for k in np.argsort(f):
        if len(P) < 40 and f[k] < 3 * f.min() and all(np.linalg.norm(X[k] - p) > .4 for p in P): P.append(X[k])
    P = sorted(P, key=g)[:6]
    for p in P:
        c, k = inner.cma(g, p, .12, 12, 45, r, 10., 1e-3); o, w = confirm.zone2(t, a, q, inner.full(k, I)); o |= dict(q=inner.full(k, I).tolist(), kept=o["arrived"] / n); L.append(o); print("@@", i, np.round(k, 3).tolist(), "ours %.4f | RF-Track J %.4f (%.4f x %.4f) kept %.4f" % (c, o["J"], o["sx"], o["sy"], o["kept"]), flush=True)
    ok = [o for o in L if o["kept"] >= .9656]; b = min(ok, key=lambda o: o["J"]) if ok else None
    if b: c, _ = confirm.zone2(t, a, q, b["q"], (128, 128, 32), .025); b["finer"] = c["J"]
    res[i] = dict(best=b, all=L); f_.write_text(json.dumps(res)); print("@@ BEST", i, b, flush=True)
