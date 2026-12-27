"""room.py OUT VARIANTS CHARGES LOSSES SEEDS: nine knobs to YAG4, then the four magnets (sect.py's abc) with the cathode not near its limit (room) and with a 6 ps pulse too (six)"""
import sys, os, json, pathlib, time, numpy as np, multiprocessing as mp
def go(a):
    v, Q, loss, s = a; os.environ["VAR"] = v; import prob, sect
    f = pathlib.Path(sys.argv[1]) / "room" / f"{v}.{int(Q)}.{loss}.{s}.json"
    if f.exists(): return
    G = np.random.default_rng(s); R = {}; st = prob.start(Q); kw = dict(loss=loss, pipe=sect.PIPE); t = time.time()
    H = sect.search(prob.A3 + prob.B, st, lambda d: prob.run(d, Q, "YAG4", **kw)[0], 756, G, .2, Q); R["ab"] = sect.tell(H, t); xb = dict(st, **R["ab"]["x"]); b4 = prob.run(xb, Q, "YAG4", **kw)[1]
    for g in ("e", "s"): t = time.time(); H = sect.search(prob.C, {q: 0. for q in prob.C}, lambda d: prob.run(d, Q, "YAG7", b4, goal=g, **kw)[0], 240, G, .12, Q); R["abc_" + g] = sect.tell(H, t); xc = dict(xb, **R["abc_" + g]["x"]); R["abc_" + g].update(all=xc, fine=sect.fine(xc, Q, loss))
    json.dump(dict(var=v, Q=Q, loss=loss, seed=s, R=R), open(f, "w"))
    for g in "es": w = R["abc_" + g]["fine"]; o = w["at"]["YAG7"]; print("@@", *a, g, "coarse %.3f | fine YAG4 e %.3f, YAG7 e %.3f sx %.4f sy %.4f lost %.4f left %.4f K %.2f" % (R["abc_" + g]["best"], w["at"]["YAG4"]["e"], o["e"], o["sx"], o["sy"], w["lost"], w["left"], o["K"]), {k: round(x, 3) for k, x in R["abc_" + g]["all"].items()}, flush=True)
if __name__ == "__main__":
    (pathlib.Path(sys.argv[1]) / "room").mkdir(exist_ok=True); J = [(v, float(q), float(l), int(s)) for s in sys.argv[5].split(",") for v in sys.argv[2].split(",") for q in sys.argv[3].split(",") for l in sys.argv[4].split(",")]
    with mp.get_context("spawn").Pool(int(os.environ["LANES"]), maxtasksperchild=1) as p: p.map(go, J, chunksize=1)
