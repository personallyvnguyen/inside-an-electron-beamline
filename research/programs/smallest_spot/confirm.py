"""confirm.py OUT THREADS LIST.json N: settings of a search again with RF-Track 2.7.3 as ../../notes/reference-recipe.md says (32x32x64, 0.05 mm steps, rk2 at 1e-9, 100 emission steps
for 6 ps and more for longer pulses), then behind YAG4 with the push, 3D grid 64x64x32 every 5 cm: with the magnets of the search and with those found again for RF-Track's own beam."""
import sys, os, json, time, pathlib, numpy as np
import reflib, fast, inner
out, th, L, N = pathlib.Path(sys.argv[1]), int(os.environ.get("LANES", sys.argv[2])), json.load(open(sys.argv[3])), int(sys.argv[4]); os.environ["WORKERS"] = str(th); M = reflib.M; Z = {}
def zone2(t, a, q, k, grid=(64, 64, 32), step=.05):
    """a: rows x y px py pz t at YAG4 -> electrons at YAG7, x y [mm]"""
    import RF_Track as rft
    b = t._zone2.simulator.beamline
    if grid not in Z: Z[grid] = rft.SpaceCharge_PIC_FreeSpace(*grid)
    rft.cvar.SC_engine = Z[grid]; pc = np.sqrt((a[:, 2:5] ** 2).sum(1)); p = np.stack([a[:, 0], a[:, 2] / a[:, 4] * 1e3, a[:, 1], a[:, 3] / a[:, 4] * 1e3, a[:, 5], pc], 1)
    for j in range(b.size()):
        e = b[j]; nm = e.get_name(); e.set_aperture(.015, .015, "circular"); e.set_sc_nsteps(max(1, int(np.ceil(e.get_length() / step))))
        if nm[:2] == "DQ" and nm[2:].isdigit(): e.set_K1(float(k[int(nm[2:]) - 1]), -60.)
    b.track(rft.Bunch6d(rft.electronmass, q * 1e-3 * rft.nC, -1, np.asfortranarray(p))); names = t._zone_model.screen_names(b); w = {}
    for zs, bb in zip(names, b.get_bunch_at_screens()):
        if zs == "YAG7": v = np.asarray(bb.get_phase_space("%x %y")).reshape(-1, 2); w = v[np.isfinite(v).all(1)]
    r = np.sort(np.hypot(*(w - np.median(w, 0)).T)); s = w.std(0); return dict(sx=float(s[0]), sy=float(s[1]), geo=float((s[0] * s[1]) ** .5), J=float(np.sqrt((s ** 2).mean())), r50=float(r[len(r) // 2]), r95=float(r[int(.95 * len(r))]), arrived=len(w)), w
for h in L:
    f = out / f"{h['id']}_{N}.json"
    if f.exists(): continue
    t0 = time.time(); k = h["k"]; q = k["charge_pC"]; j = dict(id=h["id"], k=k, n=N, sc=dict(grid=(32, 32, 64)), vol=dict(dt_mm=.05, odeint_algorithm="rk2", odeint_epsabs=1e-9, sc_dt_mm=float(h.get("sc", 4)), emission_nsteps=int(h.get("em", max(100, round(100 * k.get("laser_length_ps", 6) / 6))))), to="YAG7")
    t, base = reflib.twin(j, th); kk = {**base, **k}; t._cache.clear(); t._zone1_set = None
    def numerics():
        V = t._zone1.simulator.beamline
        for a, v in j["vol"].items(): setattr(V, a, v)
    t.on_track = numerics; t.run(kk, "YAG7"); b = reflib.bunches(t); a = b["YAG4"]; a[:, 5] -= a[:, 5].mean(); got = q * len(a) / N; o = dict(job=j, at={s: reflib.moments(v) for s, v in b.items() if s in ("YAG1", "YAG4")}, kept4=len(a) / N, s1=round(time.time() - t0))
    np.savez_compressed(f.with_suffix(".npz"), a=a, q=got, n=N); R = fast.loaded(a, got); K = {"search": h["q"]}
    for w in ("4", "10"): x = inner.quick(R, w, 10., 1, (), 32, None, 3); K["again" + w] = x["q"]; o["ours" + w] = x
    o["today"] = {}
    for n, v in K.items(): o[n], w = zone2(t, a, got, v); o[n]["q"] = list(map(float, v)); o[n]["kept"] = o[n]["arrived"] / N; s = R.again(v, 2, 64)[5]; o[n]["ours"] = [float(s[4]), float(s[5])]
    o["s"] = round(time.time() - t0); f.write_text(json.dumps(o)); print("@@", h["id"], N, "kept %.3f eps %.2f dK %.0f |" % (o["kept4"], o["at"]["YAG4"]["ex"], o["at"]["YAG4"]["dK"]), " | ".join("%s %.4f x %.4f J %.4f kept %.3f (ours %.4f x %.4f)" % (n, o[n]["sx"], o[n]["sy"], o[n]["J"], o[n]["kept"], *o[n]["ours"]) for n in K), o["s"], "s", flush=True)
