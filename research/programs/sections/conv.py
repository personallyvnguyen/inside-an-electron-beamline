"""conv.py OUT: do macroparticles, grid and steps suffice (Pocketbeam)? 1 nC and 50 nC, a setting without loss"""
import sys, os, json, time, numpy as np, prob, sectioned, multiprocessing as mp
CASES = {"1 nC": (1000., dict(SolM_current=450., laser_sigma_mm=1.)), "50 nC": (50000., dict(SolM_current=470., laser_sigma_mm=4.5)), "50 nC, 490 A": (50000., dict(SolM_current=490., laser_sigma_mm=4.5))}
def one(a):
    c, n, g, st = a; Q, x = CASES[c]; t = time.time(); m, b, r = prob.run(dict(x, DQ5_K1=1., DQ6_K1=-1.), Q, "YAG7", n=n, grid=g, rough=st); return dict(case=c, n=n, grid=g, step=st, sec=round(time.time() - t, 2), at={s: sectioned.moments(r.beam(s)) for s in ("YAG1", "YAG4", "YAG7")})
if __name__ == "__main__":
    J = [(c, *v) for c in CASES for v in ((2000, 1, 1), (2000, 1, 0), (2000, 1, 2), (2000, 2, 0), (10000, 1, 0), (10000, 2, 0), (10000, 2, 2), (50000, 2, 0), (50000, 4, 0), (100000, 4, 0), (50000, 4, 2))]
    with mp.Pool(int(os.environ["LANES"])) as p: R = p.map(one, J, chunksize=1)
    json.dump(R, open(sys.argv[1] + "/conv.json", "w"))
    for r in R: print(r["case"], r["n"], "grid x%d" % r["grid"], ("usual", "rough", "half")[r["step"]], r["sec"], *[s + " s %.3f e %.2f kept %.4f |" % (v["sx"], v["e"], v["kept"]) for s, v in r["at"].items()], "K %.3f bx %.2f ax %.2f" % (r["at"]["YAG7"]["K"], r["at"]["YAG7"]["bx"], r["at"]["YAG7"]["ax"]))
