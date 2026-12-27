"""sect.py OUT CHARGES LOSSES SEEDS: gun to YAG1, on to YAG4, on to YAG7, each from the stored beam of the one before, against the whole line at once with as many runs. Search: CMA-ES (search_race/'s ladder.py evolve, 12 a round)
on Pocketbeam coarse with a pipe 1 mm narrower as a margin (24 and 14 mm); the results once more with 10,000 macroparticles, grid 32x32x64, pipe 25 and 15 mm, through the whole line."""
import sys, os, json, time, pathlib, numpy as np, multiprocessing as mp
import prob, sectioned, ladder
from prob import A1, A2, A3, B, C
out = pathlib.Path(sys.argv[1]) / "sect"; out.mkdir(exist_ok=True); PIPE = (24., 14.); EACH = 240
def search(names, x0, ev, n, G, sig=.2, Q=1000.):
    b = prob.bounds(Q); lo, hi = np.array([b[k] for k in names], float).T; H = []
    def ask(X):
        y = []
        for u in X: x = dict(zip(names, (lo + np.clip(u, 0, 1) * (hi - lo)).tolist())); m = ev(x); H.append((m["f"], x, m)); y.append(m["f"])
        return np.array(y)
    u0 = np.clip((np.array([x0[k] for k in names]) - lo) / (hi - lo), .02, .98); ask([u0]); ladder.evolve(u0, sig, ask, lambda: n - len(H), G); return H
def tell(H, t): f = np.minimum.accumulate([h[0] for h in H]); i = int(np.argmin([h[0] for h in H])); return dict(runs=len(H), sec=round(time.time() - t, 1), best=f[-1], start=H[0][0], runs_to_2pct=int(np.argmax(f <= 1.02 * f[-1])) + 1, x=H[i][1], m=H[i][2], curve=[float("%.5g" % v) for v in f])
def fine(x, Q, loss):
    m, b, r = prob.run(x, Q, "YAG7", loss=loss, n=10000, grid=2); w = r.where(); w = w[np.isfinite(w)]; return dict(at={s: sectioned.moments(r.beam(s)) for s in ("YAG1", "YAG4", "YAG5", "YAG7")}, left=m["left"], viol=m["viol"], lost_at_m=[round(float(v) / 1e3, 2) for v in np.quantile(w, [0, .25, .5, .75, 1])] if len(w) else [], lost=len(w) / 10000)
def go(a):
    Q, loss, s = a; f = out / f"{int(Q)}.{loss}.{s}.json"
    if f.exists(): return
    G = np.random.default_rng(s); R = {}; st = prob.start(Q); kw = dict(loss=loss, pipe=PIPE); S = lambda names, x0, ev, n=EACH, sig=.2: search(names, x0, ev, n, G, sig, Q)
    t = time.time(); lo, hi = prob.bounds(Q)["SolM_current"]; H = [(m["f"], x, m) for v in np.linspace(lo, hi, 36) for x in [dict(st, SolM_current=float(v))] for m in [prob.run(x, Q, "YAG1", **kw)[0]]]; R["a1"] = tell(H, t); x = dict(st, **R["a1"]["x"])
    for nm, names in (("a2", A2), ("a3", A3)): t = time.time(); y = x; H = S(names, x, lambda d: prob.run(dict(y, **d), Q, "YAG1", **kw)[0], sig=.15); R[nm] = tell(H, t); x = dict(x, **R[nm]["x"])
    for nm, xa in (("", dict(st, **R["a1"]["x"], **{})), ("3", x)):
        # behind SolM alone, and behind all six knobs before YAG1
        b1 = prob.run(xa, Q, "YAG1", **kw)[1]; t = time.time(); H = S(B, xa, lambda d: prob.run(dict(xa, **d), Q, "YAG4", b1, **kw)[0]); R["b" + nm] = tell(H, t); xb = dict(xa, **R["b" + nm]["x"]); b4 = prob.run(xb, Q, "YAG4", b1, **kw)[1]
        for g in ("e", "s"): t = time.time(); H = S(C, {q: 0. for q in C}, lambda d: prob.run(d, Q, "YAG7", b4, goal=g, **kw)[0], sig=.12); R[f"c{nm}_{g}"] = tell(H, t); xc = dict(xb, **R[f"c{nm}_{g}"]["x"]); R[f"c{nm}_{g}"].update(all=xc, fine=fine(xc, Q, loss))
    # the gun to YAG4 as one section, then the magnets
    t = time.time(); H = S(A3 + B, st, lambda d: prob.run(d, Q, "YAG4", **kw)[0], 36 + 3 * EACH); R["ab"] = tell(H, t); xb = dict(st, **R["ab"]["x"]); b4 = prob.run(xb, Q, "YAG4", **kw)[1]
    for g in ("e", "s"): t = time.time(); H = S(C, {q: 0. for q in C}, lambda d: prob.run(d, Q, "YAG7", b4, goal=g, **kw)[0], sig=.12); R["abc_" + g] = tell(H, t); xc = dict(xb, **R["abc_" + g]["x"]); R["abc_" + g].update(all=xc, fine=fine(xc, Q, loss))
    # the whole line at once
    for g in ("e", "s"): t = time.time(); H = S(A3 + B + C, dict(st, **{q: 0. for q in C}), lambda d: prob.run(d, Q, "YAG7", goal=g, **kw)[0], 36 + 4 * EACH); R["whole_" + g] = tell(H, t); xc = dict(st, **R["whole_" + g]["x"]); R["whole_" + g].update(all=xc, fine=fine(xc, Q, loss))
    json.dump(dict(Q=Q, loss=loss, seed=s, R=R), open(f, "w"))
    for k, v in R.items(): m = v["m"]; w = v.get("fine"); print("@@", int(Q), loss, s, k, v["runs"], "runs", v["sec"], "s f %.3f (from %.3f, 2%% at %d) e %.3f s %.3f kept %.4f K %.2f" % (v["best"], v["start"], v["runs_to_2pct"], m["e"], m.get("sx", 0), m["kept"], m.get("K", 0)), ("| fine YAG7 e %.3f sx %.4f sy %.4f lost %.4f K %.2f, YAG4 e %.3f" % (w["at"]["YAG7"]["e"], w["at"]["YAG7"]["sx"], w["at"]["YAG7"]["sy"], w["lost"], w["at"]["YAG7"]["K"], w["at"]["YAG4"]["e"])) if w and "e" in w["at"]["YAG7"] else "", flush=True)
if __name__ == "__main__":
    J = [(float(q), float(l), int(s)) for s in sys.argv[4].split(",") for l in sys.argv[3].split(",") for q in sys.argv[2].split(",")]
    with mp.get_context("spawn").Pool(int(os.environ["LANES"]), maxtasksperchild=1) as p: p.map(go, J, chunksize=1)
