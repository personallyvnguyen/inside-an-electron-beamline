"""How much does RF-Track's answer move when only the calculation changes? rftrack_runs.py OUT SETTING: one JSON file a run.

Needs RF-Track through the twin (../../notes/reference-recipe.md); PYTHONPATH=../library, LANES=threads. The usual run: 10,000
macroparticles, quasi-random start electrons, grid 32x32x64, rk2 with steps of 0.05 mm and tolerance 1e-6, the push between
electrons every 4 mm. Behind YAG4 the push goes on, on a grid of 64x64x32 every 5 cm, the same in all runs.
A cleaned copy of what made the runs: paths, machines and job control are gone, the arithmetic is unchanged; this copy itself has
not been run. 2 to 25 minutes a run."""
import json, os, pathlib, sys, time
import numpy as np, reflib
import RF_Track as rft

out, which = pathlib.Path(sys.argv[1]), sys.argv[2]; threads = int(os.environ.get("LANES", 1)); out.mkdir(parents=True, exist_ok=True)
S = json.loads((pathlib.Path(__file__).resolve().parent / "settings.json").read_text())[which]
k = {a: v for a, v in S["knobs"].items() if a[:2] != "DQ"}; q = [S["knobs"].get(f"DQ{i}_K1", 0.0) for i in range(1, 11)]; em = S["emission_steps"]; pipe = S.get("pipe_mm")
USUAL = dict(odeint_algorithm="rk2", dt_mm=0.05, odeint_epsabs=1e-6, odeint_epsrel=0.0, emission_nsteps=100, sc_dt_mm=4.0)

def make(n, grid, seed, quasi):
    """The twin at the setting, without a run: the twin, its Volume, the start bunch, all knobs"""
    keep = reflib.twin
    def drawn(j, th):
        t, base = keep({**j, "seed": seed}, th)
        if quasi: t._source.BUNCH.random_seed = quasi; t._source.BUNCH.noise_reduc = True; t._source_set = None
        return t, base
    t, base = drawn(dict(n=n, sc=dict(grid=grid)), threads); full = {**t._defaults, **base, **k}
    rft.cvar.number_of_threads = threads; rft.cvar.SC_engine = t._sc_engine; t._set_gun(full); t._set_source(full)
    s = t._zone1.simulator; cls = type(s); track = cls.track
    try: cls.track = lambda self, *a, **o: None; t._zone1.set({a: v for a, v in full.items() if a in t._zone1.supported_variables})
    except Exception as e: print("set:", repr(e)[:200])
    finally: cls.track = track
    return t, s.beamline, s.initial_bunch, full

def zone2(t, a, charge, grid=(64, 64, 32), step=0.05):
    """Rows x y px py pz t at YAG4 -> the same at YAG7, with the push (charge in pC), pipe 15 mm"""
    b = t._zone2.simulator.beamline; rft.cvar.SC_engine = rft.SpaceCharge_PIC_FreeSpace(*grid)
    pc = np.sqrt((a[:, 2:5] ** 2).sum(1)); p = np.stack([a[:, 0], a[:, 2] / a[:, 4] * 1e3, a[:, 1], a[:, 3] / a[:, 4] * 1e3, a[:, 5], pc], 1)
    for j in range(b.size()):
        e = b[j]; name = e.get_name(); e.set_aperture(0.015, 0.015, "circular"); e.set_sc_nsteps(max(1, int(np.ceil(e.get_length() / step))))
        if name[:2] == "DQ" and name[2:].isdigit(): e.set_K1(float(q[int(name[2:]) - 1]), -60.0)
    b.track(rft.Bunch6d(rft.electronmass, charge * 1e-3 * rft.nC, -1, np.asfortranarray(p)))
    for s, bunch in zip(t._zone_model.screen_names(b), b.get_bunch_at_screens()):
        if s == "YAG7": v = np.asarray(bunch.get_phase_space("%x %y %Px %Py %Pz %t")).reshape(-1, 6); return v[np.isfinite(v).all(1)]

def one(name, n=10000, grid=(32, 32, 64), seed=None, quasi=None, **o):
    f = out / f"{which}.{name}.json"
    if f.exists() or S.get("noise_only") and name in SKIP: return
    reflib.T.clear(); t, V, B, full = make(n, grid, seed, quasi)
    for a, v in {**USUAL, "emission_nsteps": em, "tt_dt_mm": 0.0, **o}.items(): setattr(V, a, v)
    if pipe:
        for i in range(V.size()): V[i].set_aperture(pipe[0] * 1e-3, pipe[0] * 1e-3, "circular")
    t0 = time.time(); V.track(B); at = {}
    x = {s: np.asarray(b.get_phase_space("%x %y %Px %Py %Pz %t")).reshape(-1, 6) for s, b in zip(t._zone_model.screen_names(V), V.get_bunch_at_screens())}
    for s in ("YAG1", "YAG4"): at[s] = reflib.moments(x[s][np.isfinite(x[s]).all(1)])
    a = x["YAG4"]; a = a[np.isfinite(a).all(1)].copy(); a[:, 5] -= a[:, 5].mean(); at["YAG7"] = reflib.moments(zone2(t, a, full["charge_pC"] * len(a) / n))
    for v in at.values(): v["lost"] = 100 * (1 - v["n"] / n)
    f.write_text(json.dumps(dict(id=name, setting=which, n=n, grid=grid, seed=seed, quasi=quasi, o=o, threads=threads, s=round(time.time() - t0, 1), at=at)))

SKIP = ("n9995", "n10005", "random4", "random5", "quasi2", "sc1", "em half", "dt.01", "n50000 fine", "n2000 coarse", "n2000 random6", "n2000 random7", "n2000 random8")
one("base")
for n in (9990, 9995, 9999, 10001, 10005, 10010): one(f"n{n}", n)
for s in (1, 2, 3, 4, 5): one(f"random{s}", seed=s)
for s in (1, 2): one(f"quasi{s}", quasi=s)
for n in (2000, 5000, 20000): one(f"n{n}", n)
one("coarse", grid=(16, 16, 32)); one("fine", grid=(64, 64, 128))
one("sc2", sc_dt_mm=2.0); one("sc8", sc_dt_mm=8.0); one("sc1", sc_dt_mm=1.0)
one("em half", emission_nsteps=em // 2); one("em twice", emission_nsteps=em * 2)
one("dt.2", dt_mm=0.2); one("dt.01", dt_mm=0.01); one("n50000", 50000); one("n50000 fine", 50000, grid=(64, 64, 128)); one("n2000 coarse", 2000, grid=(16, 16, 32))
one("eps1e-7", odeint_epsabs=1e-7)
for s in (6, 7, 8): one(f"n2000 random{s}", 2000, seed=s)
