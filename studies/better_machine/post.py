"""post.py OUT WORKERS: at the new settings that keep the charge: other cathodes, solenoids without lens errors, six linacs' beam; and the electrons for the picture."""
import sys, os, json, subprocess, pathlib, multiprocessing as mp
import numpy as np, jobs, beam
O = pathlib.Path(sys.argv[1]); BIN = os.environ["FAST_TWIN_LIBRARY"].replace("libfast_twin.so", "fast_twin")
if __name__ == "__main__":
    best = {q: min((json.loads((O / f"full_new_{q}_{s}.json").read_text()) for s in (1, 2)), key=lambda r: r["e4"])["k"] for q in ("1000", "2000")}
    with mp.Pool(int(sys.argv[2])) as p:
        for q, k in best.items(): jobs.fixed(p, f"fullswap_{q}", [{**k, "work_function_eV": jobs.wf(v)} for v in (1.05, .83, .55, .01)])
    f = {}
    for q, k in best.items():
        for fo in "01": f[f"best_{q}_{fo}"] = json.loads(subprocess.run([BIN, "particles=20000", "grid=32x32x64", f"first_order={fo}"], input=" ".join(f"{a}={b}" for a, b in k.items()), capture_output=True, text=True).stdout)["at"]["YAG4"][6:8]
    (O / "fullfirst.json").write_text(json.dumps(f)); print("ALL DONE", flush=True)
