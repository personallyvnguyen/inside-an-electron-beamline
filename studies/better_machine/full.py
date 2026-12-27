"""full.py OUT WORKERS SECONDS: the searches again with a spot wide enough that the cathode lets the whole charge go. RF-Track lost 14 percent
of a 1 nC bunch at a spot of 0.37 mm (its own field cancels the gun's at the cathode); our tracker lost none, so its search had run into that.
Smallest spot: 0.65 mm rms for 1 nC at 80 MV/m, growing with the root of charge over field: the bunch's own field, Q / (pi e0 R^2), then stays under about 21 MV/m of 80."""
import sys, json, pathlib, time, multiprocessing as mp
import jobs
O = pathlib.Path(sys.argv[1]); T0 = time.time(); LIMIT = float(sys.argv[3])
if __name__ == "__main__":
    todo = [(f"full_{n}_{q}_{s}", q, ps, mv, s) for s in (1, 2) for q in (1000., 2000.) for n, ps, mv in (("new", 10, 80), ("gun", 10, 120), ("pulse", 20, 80))]
    todo = [(f"{n.rsplit('_', 2)[0]}_{q:.0f}_{s}", q, ps, mv, s) for n, q, ps, mv, s in todo]
    with mp.Pool(int(sys.argv[2])) as p:
        for n, q, ps, mv, s in todo:
            if (O / f"{n}.json").exists(): continue
            if time.time() - T0 > LIMIT - 170: print("run again", flush=True); sys.exit()
            lo = .65 * (q / 1000 * 80 / mv) ** .5
            jobs.best(p, n, {"charge_pC": q, "work_function_eV": jobs.wf(1.05), "Gun_P_actual": (mv / 80) ** 2}, {**jobs.LIM, "laser_sigma_mm": (lo, 2.5), "laser_length_ps": (2, ps), "SolM_current": (280 * mv / 80, 440 * mv / 80)},
                      {"laser_sigma_mm": lo * (1.15 if s == 1 else 1.6), "laser_length_ps": ps * (.8 if s == 1 else .6), "Gun_phid": -5 if s == 1 else -12, "SolM_current": (405 if s == 1 else 385) * mv / 80, "SolL1_current": 60 if s == 1 else 120}, gens=15)
    print("ALL DONE", flush=True)
