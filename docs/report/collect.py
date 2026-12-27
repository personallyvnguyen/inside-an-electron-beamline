"""Collects the raw results behind the report from the work folders into data/*.json: numbers as computed, nothing rounded
or changed. python3 collect.py WORK. Everyone else starts from data/ and make_numbers.py."""
import csv, glob, json, math, pathlib, re, sys
import numpy as np
W = pathlib.Path(sys.argv[1]); O = pathlib.Path(__file__).parent / "data"; O.mkdir(exist_ok=True)
def put(n, about, **d): (O / f"{n}.json").write_text(json.dumps(dict(about=about, **d), indent=1) + "\n"); print(n, (O / f"{n}.json").stat().st_size)
load = lambda f: json.loads(pathlib.Path(f).read_text())
# 1. RF-Track's own convergence. emittances in mm mrad
runs = {}
for d in ("refconv", "reftight", "c1"):
    for f in sorted(glob.glob(str(W / f"exact/data/{d}/*.json"))):
        r = load(f); j = r["job"]
        if "at" in r: runs[j["id"]] = dict(knobs=j["k"], n=j.get("n", 2000), grid=(j.get("sc") or {}).get("grid", [16, 16, 32]), volume=j.get("vol", {}), space_charge=j.get("sc"), seconds=r["s"], at=r["at"])
put("rftrack_convergence", "RF-Track 2.7.3 through the twin, quasi-random start bunch, emission_nsteps 10 (its default). nom: 2 nC, start settings; foc: SolM 460 A; low: 100 pC; nosc: without space charge. sizes mm, emittance mm mrad, length ps, energy MeV, spread keV", runs=runs)
# 2. Pocketbeam against formulas, and its grid with one start bunch
an = {}
for l in open(W / "live/logs/rs.log", errors="replace"):
    m = re.search(r"ANALYTIC\|(.*?)\|([-\d.]+)\|([-\d.]+)\|([-\d.]+)\|", l)
    if m: an[m[1]] = [float(m[2]), float(m[3]), float(m[4])]
C = "n charge x y sx sy ex ey L K dK ax ay bx by".split(); arg = [l.strip() for l in open(W / "exact/box/t1.args")]; own = []
for a, l in zip(arg, open(W / "exact/data/t1.out")):
    r = json.loads(l); own.append(dict(args=a, seconds=r["seconds"], at={s: dict(zip(C, v)) for s, v in r["at"].items()}))
put("pocketbeam_checks", "Pocketbeam, commit df713e0 and the same source with a start bunch read from a file. formula: value, tracker, difference in percent. own: RF-Track's own 50,000 start electrons (nom50.txt), except the last run (its 2,000, bunch.txt)", formula=an, own=own)
# 3. Pocketbeam against RF-Track: 24 settings off the grid, then 131 with one knob changed (the order of all.in)
F = [load(f) for d in ("off", "knob") for f in sorted(glob.glob(str(W / f"live/data/{d}/*.json")))]
at = lambda n: [r for l in open(W / f"exact/data/{n}.out") if "grid=" not in (r := json.loads(l))["args"]]
ids = load(W / "exact/data/knob_ids.json"); K = {ids[r["i"]]: r for r in at("w0")}; R = sorted(at("xo"), key=lambda r: r["i"]) + [K[f["job"]["id"]] for f in F[24:]]; assert len(F) == len(R) == 155
rows = []
for f, r in zip(F, R):
    k = {**f.get("base", {}), **f["job"]["k"]}; q = k.get("charge_pC", 2000.); s = k.get("laser_sigma_mm", 1.875); o = {}
    assert abs(r["at"]["YAG1"][1] / r["at"]["YAG1"][0] - q / 2000) < 1e-6 * q, f["job"]["id"]
    for y in ("YAG1", "YAG4", "YAG7"):
        a = f["at"].get(y)
        if a and "sx" in a and a["n"] > 1500: o[y] = dict(rf={c: a[c] * (1e3 if c[0] == "e" and a[c] < .5 else 1) for c in ("n", "x", "y", "sx", "sy", "ex", "ey", "K")}, pb={c: v for c, v in zip(C, r["at"][y]) if c in ("n", "x", "y", "sx", "sy", "ex", "ey", "K")})
    rows.append(dict(id=f["job"]["id"], kind="off" if len(rows) < 24 else "knob", knobs=k, crowding=q * 1e-12 / (4 * math.pi * (s * 1e-3) ** 2) / (8.854e-12 * 51.6e6), at=o))
put("comparison", "Pocketbeam 27 Dec 2026, commit 7ca0b74 (2,000 macroparticles, 16x16x32) against RF-Track 2.7.3 (the same, usual tolerance; NOT converged) at 155 settings", rows=rows)
# 4. the four magnets
t, q, u = (load(W / f"goals/data/hard/{n}.json") for n in ("t10", "q10", "r1")); S = load(W / "goals/box/sets.json"); keep = ("f", "sx", "sy", "ex", "ey", "K", "L", "r95")
cut = lambda o: {k: v for k, v in o.items() if k == "S0.3.r95" or k == "big" or k.split(".")[0] in ("YAG4", "YAG5", "YAG7") and k.split(".")[1] in keep}
put("four_magnets", "RF-Track 2.7.3, 10,000 macroparticles, start settings, 2 nC. strict: odeint_epsabs 1e-9, 32x32x64 to YAG4, bunch's push on after YAG4 (grid in the name). usual: the twin's tolerance and 16x16x32 to YAG4; errors of the magnets on that beam. random_draw: as usual, start bunch drawn at random (seed 1) instead of quasi-random. S0.3.r95: radius that holds 95 % of the electrons all along a tube of 0.3 m, centre ASSUMED 4.6 m after YAG4",
    settings={s: S[s] for s in ("today", "spot4", "tube4")}, strict={k: cut(v) for k, v in t.items() if k.split("/")[0] in ("today", "spot4", "tube4")},
    usual={k: cut(v) for k, v in q.items() if k.split("/")[0] in ("today", "spot4", "tube4")},
    random_draw={k: cut(v) for k, v in u.items() if k.split("/")[0] in ("today", "spot4", "tube4")})
P = {}
for s in ("today", "spot4"):
    z = np.load(W / f"goals/data/hard/t10_{s}.npz")["YAG7"][:2000]; P[s] = np.round(z[:, :2].astype(float), 4).tolist()
put("four_magnets_electrons", "x, y [mm] at YAG7 of 2,000 of the 10,000 macroparticles of the strict runs", at=P)
# 5. gun phase, sensitivities
rd = lambda f: list(csv.DictReader(open(W / f)))
put("gun_phase", "RF-Track 2.7.3, 2,000 macroparticles, 16x16x32, usual tolerance, L1 and L2 off. kick: DT1 0.1 T mm. disturbed: kicks of both signs, 0.25 T mm. error: phase found by the fit from made-up noise", kick=rd("study/fig1_kick_against_phase.csv"), disturbed=rd("study/fig1_robustness.csv"), error=rd("study/fig1_error.csv"))
put("size_sensitivities", "RF-Track 2.7.3, 2,000 macroparticles: change of the rms size for an ASSUMED error of each setting; sd over six random draws", rows=[r for r in rd("study/sensitivities.csv") if r["quantity"] == "size_mm" and r["screen"] == "YAG5"], pairs=rd("study/pairs.csv")[:12])
# 6. all knobs, one at a time
put("knobs_alone", "Pocketbeam df713e0, 2,000 macroparticles, 16x16x32, no space charge after YAG4: largest over smallest value while one knob goes through its range", rows=[r for r in rd("allknobs/screening/TABLE.csv")])
