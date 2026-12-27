"""jobs.py OUT WORKERS SECONDS: every job once, results as OUT/NAME.json; run it again to go on where it stopped."""
import sys, json, time, pathlib, multiprocessing as mp
import numpy as np, beam, cma
T0 = time.time(); OUT = pathlib.Path(sys.argv[1]); W = int(sys.argv[2]); LIMIT = float(sys.argv[3])
wf = lambda per_mm: 4.73 - 3 * .51099895e6 * (per_mm * 1e-3) ** 2     # three-step model: per_mm = sqrt(excess / 3 m c^2)
CATH = {"cste": 1.05, "copper": .55, "antimonide": .56, "antihigh": .83, "zero": .01}
SOL = {"SolBF_current": 551.823, "SolM_current": 399.205}
def one(a):
    k, n, grid, after = a; k = dict(k); r, big, _ = beam.track(k, n, 0, grid, after); o = beam.numbers(r, big, n); return o
def em(o, s="YAG4"): return float(np.sqrt(o[f"{s}.ex"] * o[f"{s}.ey"])) if f"{s}.ex" in o else 1e3
def cost(o): return em(o) + 20 * max(0, .985 - o.get("YAG4.f", 0)) + 2 * max(0, o["env"] - 8)
def fixed(pool, name, ks, n=20000, grid=2, after=0):
    f = OUT / f"{name}.json"
    if f.exists(): return
    o = pool.map(one, [(k, n, grid, after) for k in ks], chunksize=1); f.write_text(json.dumps([dict(k=k, o=x) for k, x in zip(ks, o)]))
    print("@@", name, [(round(em(x), 3), round(em(x, "YAG7"), 3), round(x.get("YAG4.K", 0), 1)) for x in o], round(time.time() - T0), flush=True)
def best(pool, name, base, lim, start, gens=16, n=3000):
    f = OUT / f"{name}.json"
    if f.exists(): return json.loads(f.read_text())
    ks = list(lim); lo, hi = np.array([lim[k] for k in ks], float).T; K = lambda x: {**base, **dict(zip(ks, (lo + x * (hi - lo)).tolist()))}
    b = cma.cma(lambda X: [cost(o) for o in pool.map(one, [(K(x), n, 1, 0) for x in X], chunksize=1)], [(np.clip(start[k], *lim[k]) - lim[k][0]) / (lim[k][1] - lim[k][0]) for k in ks], .22, 12, gens, 1)
    k = K(b[1]); o = pool.map(one, [(k, 20000, 2, 0), (k, 20000, 2, 1)], chunksize=1)
    r = dict(name=name, k=k, rough=b[0], e4=em(o[0]), e7=em(o[0], "YAG7"), e7push=em(o[1], "YAG7"), o=o[0]); f.write_text(json.dumps(r))
    print("@@", name, "rough", round(b[0], 3), "YAG4", round(r["e4"], 3), "YAG7", round(r["e7"], 3), "with push", round(r["e7push"], 3), {a: round(v, 2) for a, v in k.items() if a in ks}, round(time.time() - T0), flush=True); return r
LIM = {"laser_sigma_mm": (.2, 2.5), "laser_length_ps": (2, 10), "Gun_phid": (-30, 20), "SolM_current": (280, 560), "SolL1_current": (0, 250)}
S0 = {"laser_sigma_mm": 1.1, "laser_length_ps": 8, "Gun_phid": -8, "SolM_current": 420, "SolL1_current": 40}
def left(s): 
    if time.time() - T0 > LIMIT - s: print("STOPPED, run again", flush=True); sys.exit(0)
if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    with mp.Pool(W) as p:
        t = time.time(); one(({"charge_pC": 1000.}, 3000, 1, 0)); a = time.time(); one(({"charge_pC": 1000.}, 20000, 2, 0)); print("seconds a run", round(a - t, 2), round(time.time() - a, 2), flush=True)
        # 1 cathodes at the start setting's settings, the start setting's laser spot
        for q in (100., 1000., 2000.): left(60); fixed(p, f"today_{q:.0f}", [{"charge_pC": q, "work_function_eV": wf(v)} for v in (1.05, .55, .56, .01)])
        # the check: the bunch without the electrons' push must have the cathode's own emittance: see check.py
        for q in (1000., 2000.):
            for c in ("cste", "antimonide", "antihigh", "zero"):
                left(170); best(p, f"best_{c}_{q:.0f}", {"charge_pC": q, "work_function_eV": wf(CATH[c])}, LIM, S0)
        for q in (1000., 2000.):
            left(170); best(p, f"long20_cste_{q:.0f}", {"charge_pC": q, "work_function_eV": wf(1.05)}, {**LIM, "laser_length_ps": (2, 20)}, {**S0, "laser_length_ps": 15})
            for mv in (100, 120):       # the gun's field; all solenoids free to follow
                left(170); best(p, f"gun{mv}_cste_{q:.0f}", {"charge_pC": q, "work_function_eV": wf(1.05), "Gun_P_actual": (mv / 80) ** 2}, {**LIM, "SolM_current": (200, 800)}, {**S0, "SolM_current": 420 * mv / 80})
        # all six linacs on
        for q in (1000., 2000.):
            left(60); f = OUT / f"best_cste_{q:.0f}.json"; k = json.loads(f.read_text())["k"]
            fixed(p, f"six_{q:.0f}", [k, {**k, "L4_P_actual": 1., "L6_P_actual": 1.}], after=1)
    print("ALL DONE", flush=True)
