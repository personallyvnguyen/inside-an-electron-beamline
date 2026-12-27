"""proof.py OUT WORKERS THREADS LIST...: the settings of LIST.json in RF-Track (the project's twin), the same numbers from its particles, one file a run."""
import sys, json, time, pathlib, multiprocessing as mp
import numpy as np, beam
T = {}
def one(a):
    out, j, th = a; f = pathlib.Path(out) / (j["id"] + ".json")
    if f.exists(): return j["id"], 0
    t0 = time.time(); n = j.get("n", 10000)
    try:
        from awa_twin_apps import twin as W
        from awa_twin_apps.codes import rftrack as R, state as S
        key = (n, j.get("sc2", 0))
        if key not in T:
            T.clear(); t = W.Twin(None, n, th)
            if key[1]:  # space charge between and in zone 2's magnets too, a kick every sc2 m, which the twin leaves out
                import RF_Track as rft
                b = t._zone2.simulator.beamline; T["engine"] = rft.SpaceCharge_PIC_FreeSpace(32, 32, 32); rft.cvar.SC_engine = T["engine"]
                for i in range(b.size()): b[i].set_sc_nsteps(max(1, int(np.ceil(b[i].get_length() / key[1]))))
            T[key] = (t, {**{k: v for k, v in R.values(S.load()).items() if k in W.KNOBS}, "Gun_phid": 1.5})
        t, base = T[key]; g = t._source.BUNCH; want = (j.get("seed", 5489), not j.get("random", False))
        if want != (g.random_seed, g.noise_reduc): g.random_seed, g.noise_reduc = want; t._source_set = None; t._zone1_set = None
        t._cache.clear(); t.run({**base, **j["k"]}, "YAG7"); res = {}
        for z in (t._zone1, t._zone2):
            for s, b in zip(t._zone_model.screen_names(z.simulator.beamline), z.simulator.beamline.get_bunch_at_screens()):
                if s not in beam.SCR: continue
                v = np.asarray(b.get_phase_space("%x %y %Px %Py %Pz %t")).reshape(-1, 6); v = v[np.isfinite(v).all(1)]
                x, y, px, py, pz, tt = v.T; K = np.sqrt(px**2 + py**2 + pz**2 + beam.M**2) - beam.M
                res[s] = np.stack([x, y, px / pz * 1e3, py / pz * 1e3, (tt - tt.mean()) / .299792458, K], 1)
        d = dict(job=j, s=round(time.time() - t0, 1), o=beam.numbers(res, 0, n))
        if j.get("keep"): np.savez_compressed(f.with_suffix(".npz"), **{s: v[:3000].astype("f4") for s, v in res.items()})
    except Exception as e: d = dict(job=j, error=repr(e)[:400])
    f.write_text(json.dumps(d)); return j["id"], d.get("s", d.get("error"))
if __name__ == "__main__":
    out, w, th = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); J = [j for n in sys.argv[4:] for j in json.load(open(n + ".json"))]
    with mp.get_context("spawn").Pool(w) as p:
        for r in p.imap_unordered(one, [(out, j, th) for j in J], chunksize=1): print("@@", *r, flush=True)
