"""scan.py OUT: SolM alone, as at the machine, at 1 nC and 50 nC (a few laser spots), all six cavities on; energy with the amplitude scaled (point 0)"""
import sys, os, json, time, numpy as np, prob, sectioned, multiprocessing as mp
def one(a):
    x, Q = a; m, b, r = prob.run(x, Q, "YAG4"); w = r.where(); o = dict(x=x, Q=Q, at={s: sectioned.moments(r.beam(s)) for s in ("YAG1", "YAG4")}); o["lost_z"] = [float(v) for v in np.quantile(w[np.isfinite(w)], [0, .5, 1])] if np.isfinite(w).any() else []; return o
def en(a):
    s, who = a; k = dict(prob.START, **prob.FIX, charge_pC=1000.); C = (["Gun"] if who == "all" else []) + [f"L{i}" for i in range(1, 7)]; k.update({c + "_P_actual": s * s for c in C}); r = sectioned.Run(k, 2000); return [s, who] + [sectioned.moments(r.beam(c)).get("K") for c in ("YAG1", "YAG2", "YAG3", "YAG4")]
if __name__ == "__main__":
    J = [(dict(SolM_current=float(a), laser_sigma_mm=s), Q) for Q, S in ((1000., (1.875, 1.)), (50000., (3.5, 4.5, 5.5, 6.25))) for s in S for a in np.arange(150, 501, 10)]
    with mp.Pool(int(os.environ["LANES"])) as p: R = p.map(one, J, chunksize=4); E = p.map(en, [(s, w) for w in ("all", "linacs") for s in np.arange(1, 1.071, .01)])
    json.dump(dict(scan=R, energy=E), open(sys.argv[1] + "/scan.json", "w"))
    for e in E: print("E", np.round(e[0], 3), e[1], np.round(e[2:], 3))
    for Q, S in ((1000., (1.875, 1.)), (50000., (3.5, 4.5, 5.5, 6.25))):
        for s in S:
            for r in [r for r in R if r["Q"] == Q and r["x"]["laser_sigma_mm"] == s][::2]: a, b = r["at"]["YAG1"], r["at"]["YAG4"]; print(int(Q), s, r["x"]["SolM_current"], "YAG1 kept %.4f fit %.4f e %.2f s %.2f | YAG4 kept %.4f e %.2f s %.2f K %.2f" % (a["kept"], a.get("fit", 0), a.get("e", 0), a.get("sx", 0), b["kept"], b.get("e", 0), b.get("sx", 0), b.get("K", 0)), np.round(np.array(r["lost_z"]) / 1e3, 2))
