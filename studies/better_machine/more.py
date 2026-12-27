"""more.py OUT WORKERS SECONDS: solenoids without aberrations, and the first linac's phase as a compressor."""
import sys, json, os, subprocess, pathlib, multiprocessing as mp, time
import numpy as np, jobs, beam
O = pathlib.Path(sys.argv[1]); W = int(sys.argv[2]); T0 = time.time()
BIN = os.environ["FAST_TWIN_LIBRARY"].replace("libfast_twin.so", "fast_twin")
if __name__ == "__main__":
    f = O / "firstorder.json"; res = {}
    if not f.exists():
        for name in ("today", "best"):
            for q in ("1000", "2000"):
                k = {"charge_pC": float(q), "work_function_eV": jobs.wf(1.05)} if name == "today" else json.loads((O / f"best_cste_{q}.json").read_text())["k"]
                line = " ".join(f"{a}={b}" for a, b in k.items())
                for fo in ("0", "1"):
                    r = json.loads(subprocess.run([BIN, "particles=20000", "grid=32x32x64", f"first_order={fo}", "threads=1"], input=line, capture_output=True, text=True).stdout)["at"]["YAG4"]; res[f"{name}_{q}_{fo}"] = r[6:8]
        f.write_text(json.dumps(res)); print("@@ firstorder", res, round(time.time() - T0), flush=True)
    s = json.load(open("structure.json"))
    with mp.Pool(W) as p:
        for q in ("1000", "2000"):
            f = O / f"compress_{q}.json"
            if f.exists(): continue
            ks = [{**{a: b for a, b in s[q].items() if a[:2] != "DQ"}, "work_function_eV": jobs.wf(1.05), "L1_phid": float(x), "L2_phid": 0., "SolL1_current": float(c)} for x in (0, -30, -50, -60, -70, -80, -90) for c in (50, 200)]
            o = p.map(jobs.one, [(k, 5000, 1, 0) for k in ks], chunksize=1); f.write_text(json.dumps([dict(k=k, o=x) for k, x in zip(ks, o)]))
            print("@@ compress", q, [(k["L1_phid"], k["SolL1_current"], round(x.get("YAG4.L", 0), 2), round(jobs.em(x), 2), round(x.get("YAG4.K", 0), 1), x.get("YAG4.f")) for k, x in zip(ks, o)], round(time.time() - T0), flush=True)
        for q in ("1000", "2000"):          # the same settings, only the cathode changed
            k = json.loads((O / f"best_cste_{q}.json").read_text())["k"]
            if time.time() - T0 < 420: jobs.fixed(p, f"swap_{q}", [{**k, "work_function_eV": jobs.wf(v)} for v in (1.05, .83, .55, .01)])
        for q in ("1000", "2000"):          # the main solenoid not over the 440 A the laboratory's own optimization allowed (IPAC17 THPAB155, table 1)
            if time.time() - T0 < 400: jobs.best(p, f"sol440_{q}", {"charge_pC": float(q), "work_function_eV": jobs.wf(1.05)}, {**jobs.LIM, "SolM_current": (280, 440)}, {**jobs.S0, "SolM_current": 410})
        for q in ("1000", "2000"):          # other starts of the search: how much of a difference is the search's own scatter
            for mv in (80, 120):
                if time.time() - T0 < 400: jobs.best(p, f"again{mv}_{q}", {"charge_pC": float(q), "work_function_eV": jobs.wf(1.05), "Gun_P_actual": (mv / 80) ** 2}, {**jobs.LIM, "SolM_current": (200, 800)}, {**json.loads((O / f"best_cste_{q}.json").read_text())["k"], "SolM_current": 480 * mv / 80})
    print("ALL DONE" if (O / "again120_2000.json").exists() and (O / "swap_2000.json").exists() else "run again", flush=True)
