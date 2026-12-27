"""(pipe 25 mm to YAG4, 15 mm behind it) rftrack_line.py OUT LIST.json: the reference, RF-Track 2.7.3 through the project's twin, as ../../notes/reference-recipe.md says (32x32x64, 0.05 mm steps, rk2, 100 emission steps for 6 ps). Behind YAG4 with the push (64x64x32, every 5 cm) and without. Keeps the start electrons, the beams and the sizes along the gun."""
import sys, os, json, time, pathlib, numpy as np
import reflib
out = pathlib.Path(sys.argv[1]) / "rft"; out.mkdir(exist_ok=True); th = int(os.environ.get("LANES", 1)); Z = {}
LOST = []
def zone2(t, a, q, k, push=True, grid=(64, 64, 32), step=.05):
    import RF_Track as rft
    b = t._zone2.simulator.beamline
    if grid not in Z: Z[grid] = rft.SpaceCharge_PIC_FreeSpace(*grid)
    rft.cvar.SC_engine = Z[grid]; pc = np.sqrt((a[:, 2:5]**2).sum(1)); p = np.stack([a[:, 0], a[:, 2] / a[:, 4] * 1e3, a[:, 1], a[:, 3] / a[:, 4] * 1e3, a[:, 5], pc], 1)
    for j in range(b.size()):
        e = b[j]; nm = e.get_name(); e.set_aperture(.015, .015, "circular"); e.set_sc_nsteps(max(1, int(np.ceil(e.get_length() / step))) if push else 0)
        if nm[:2] == "DQ" and nm[2:].isdigit(): e.set_K1(float(k[int(nm[2:]) - 1]), -60.)
    o6 = b.track(rft.Bunch6d(rft.electronmass, q * 1e-3 * rft.nC, -1, np.asfortranarray(p))); w = {}
    try: l = np.asarray(o6.get_lost_particles()); LOST[:] = [list(l.shape), l[:400].tolist()]
    except Exception as e: LOST[:] = [repr(e)]
    for s, bb in zip(t._zone_model.screen_names(b), b.get_bunch_at_screens()):
        v = np.asarray(bb.get_phase_space("%x %y %Px %Py %Pz %t")).reshape(-1, 6); w[s] = v[np.isfinite(v).all(1)]
    return w
for h in json.load(open(sys.argv[2])):
    n = h.get("n", 10000); f = out / f"{h['id']}.json"
    if f.exists(): continue
    t0 = time.time(); k0 = dict(h["k"]); q = k0["charge_pC"]
    j = dict(id=h["id"], k=k0, n=n, pipe=h.get("pipe", 25.), sc=dict(grid=tuple(h.get("grid", (32, 32, 64)))), vol=dict(dt_mm=h.get("dt", .05), odeint_algorithm="rk2", odeint_epsabs=1e-9, sc_dt_mm=float(h.get("sc", 4)), emission_nsteps=int(h.get("em", max(100, round(100 * k0.get("laser_length_ps", 6) / 6))))))
    t, base = reflib.twin(j, th); kk = {**base, **k0}; t._cache.clear(); t._zone1_set = None
    def numerics():
        V = t._zone1.simulator.beamline
        for a, v in j["vol"].items(): setattr(V, a, v)
        V.tt_dt_mm = 1. if h.get('gun') else 5.
    t.on_track = numerics; t.run(kk, "YAG1" if h.get("gun") else "YAG7"); b = reflib.bunches(t); V = t._zone1.simulator.beamline
    o = dict(job=j, threads=th, at={}, kept={})
    try: A = np.asarray(V.get_transport_table("%mean_S %sigma_X %sigma_Y %sigma_Z %mean_K %emitt_x %N")); o["along"] = A[np.unique(np.searchsorted(A[:, 0], np.r_[np.arange(1, 600, 2.), np.arange(600, 11372, 50.)]).clip(0, len(A) - 1))].tolist()
    except Exception as e: o["along"] = repr(e)
    if h.get("gun"): o["at"]["YAG1"] = reflib.moments(b["YAG1"]); o["kept"]["YAG1"] = len(b["YAG1"]) / n; o["s"] = round(time.time() - t0); f.write_text(json.dumps(o)); print("@@", h["id"], o["s"], o["at"], o["kept"], flush=True); continue
    for s in ("YAG1", "YAG2", "YAG3", "YAG4"): o["at"][s] = reflib.moments(b[s]); o["kept"][s] = len(b[s]) / n
    a = b["YAG4"].copy(); a[:, 5] -= a[:, 5].mean(); keep = dict(YAG1=b["YAG1"], YAG4=b["YAG4"], b0=np.asarray(t._zone1.simulator.initial_bunch.get_phase_space("%X %Px %Y %Py %Z %Pz %m %Q %N %t0")))
    for nm, push in (("", True), ("_nopush", False)):
        w = zone2(t, a, q * len(a) / n, h["q"], push)
        o["lost2" + nm] = list(LOST)
        for s in ("YAG5", "YAG7"): o["at"][s + nm] = reflib.moments(w[s]); o["kept"][s + nm] = len(w[s]) / n
        keep["YAG7" + nm] = w["YAG7"]
    for nm, q2 in h.get("more", {}).items():
        w = zone2(t, a, q * len(a) / n, q2, True)
        for sc in ("YAG5", "YAG7"): o["at"][sc + "_" + nm] = reflib.moments(w[sc]); o["kept"][sc + "_" + nm] = len(w[sc]) / n
        o["lost2_" + nm] = list(LOST)
    np.savez_compressed(f.with_suffix(".npz"), **keep); o["s"] = round(time.time() - t0); f.write_text(json.dumps(o))
    print("@@", h["id"], o["s"], "s", {s: (round(v.get("sx", 0), 5), round(v.get("sy", 0), 5), round(v.get("ex", 0), 3), round(v.get("L", 0), 4), round(v.get("K", 0), 4), o["kept"][s]) for s, v in o["at"].items()}, flush=True)
