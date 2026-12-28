"""How much does Pocketbeam's answer move when only the calculation changes? The runs behind research/data/accuracy/convergence.csv.

    cargo build --release --manifest-path awa_twin_apps/web_demo/shared/live/rust/Cargo.toml
    python3 pocketbeam_runs.py OUT.jsonl PATH/TO/fast_twin [SETTING ...]

One run after the other on one thread, so that the seconds can be compared. A run that is in OUT.jsonl already is left out.
"""

import json
import pathlib
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
OUT, PROGRAM, WANTED = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3:]
SETTINGS = json.loads((HERE / "settings.json").read_text())
COLUMNS = "n charge x y rms_x rms_y emit_x emit_y length energy spread alpha_x beta_x alpha_y beta_y".split()
# the usual steps (track.rs, Steps::FINE); "steps" multiplies all of them
STEPS = dict(first=0.05, largest=2.0, growth=0.02, long=16.0, turn=0.005, solve=0.06, solve_most=100.0)

ALWAYS = [("base", {})]
ALWAYS += [(f"n{n}", dict(n=n)) for n in (9990, 9995, 9999, 10001, 10005, 10010)]
ALWAYS += [(f"draw{s}", dict(seed=s)) for s in range(1, 6)]
CASES = ALWAYS + [(f"n{n}", dict(n=n)) for n in (2000, 5000, 20000, 50000)]
CASES += [(f"n2000 draw{s}", dict(n=2000, seed=s)) for s in (6, 7, 8)]
CASES += [("coarse grid", dict(grid=16)), ("fine grid", dict(grid=64))]
CASES += [("steps twice", dict(steps=2)), ("steps half", dict(steps=0.5))]
CASES += [("n2000 coarse grid", dict(n=2000, grid=16)), ("n50000 fine grid", dict(n=50000, grid=64))]
CASES += [("finest", dict(n=200000, grid=64, steps=0.5))]


def run(setting, n=10000, grid=32, steps=1.0, seed=0):
    s = SETTINGS[setting]
    pipe = OUT.with_name(f"pipe-{setting}.txt")
    # without a pipe in the setting: one so wide that nothing touches it
    a, b = s.get("pipe_mm", (100, 100))
    pipe.write_text(f"pipe at 0 radius {a}\npipe at 11372.85 radius {b}\n")
    args = [f"particles={n}", f"grid={grid}x{grid}x{2 * grid}", f"seed={seed}", f"machine={pipe}"]
    args += [f"after_yag4={int(s['push_behind_YAG4'])}"] + [f"{k}={v * steps}" for k, v in STEPS.items()]
    line = " ".join(f"{k}={v}" for k, v in s["knobs"].items()) + "\n"
    r = subprocess.run([PROGRAM, *args], input=line, capture_output=True, text=True, check=True)
    pipe.unlink()
    d = json.loads(r.stdout)
    at = {k: dict(zip(COLUMNS, d["at"][k])) for k in ("YAG1", "YAG4", "YAG7")}
    return dict(n=n, grid=grid, steps=steps, seed=seed, seconds=d["seconds"], at=at)


done = {(r["setting"], r["case"]) for r in map(json.loads, OUT.read_text().splitlines())} if OUT.exists() else set()
for name in WANTED or SETTINGS:
    for case, how in ALWAYS if SETTINGS[name].get("noise_only") else CASES:
        if (name, case) not in done:
            r = dict(setting=name, case=case, **run(name, **how))
            with OUT.open("a") as f:
                f.write(json.dumps(r) + "\n")
            y = r["at"]["YAG7"]
            print(name, case, r["seconds"], y["n"], y["rms_x"], y["rms_y"], y["emit_x"], y["emit_y"], flush=True)
