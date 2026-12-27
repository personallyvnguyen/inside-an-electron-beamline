"""hard.py OUT THREADS zone1 CASE | hard.py OUT WORKERS zone2 CASES SETTINGS.json LISTS: tries to break "the four-pole magnets alone make the beam much smaller".
Zone 1 once per case (random draw, particles, its space charge grid) -> CASE.npz; then zone 2's own lattice, many times: grid and steps of the push, pipe radius, errors, skew magnets."""
import sys, json, time, pathlib, multiprocessing as mp
import numpy as np, beam
CASES = {"q10": (10000, None, None, 2000.), "r1": (10000, 1, None, 2000.), "r2": (10000, 2, None, 2000.), "r3": (10000, 3, None, 2000.), "q50": (50000, None, None, 2000.), "g50": (50000, None, (32, 32, 64), 2000.),
         "r50": (50000, 4, (32, 32, 64), 2000.), "g10": (10000, None, (32, 32, 64), 2000.), "q10_1000": (10000, None, None, 1000.), "q10_3000": (10000, None, None, 3000.), "q10_500": (10000, None, None, 500.), "q10_100": (10000, None, None, 100.)}
WIN = {'charge_pC': 2000.0, 'laser_sigma_mm': 1.016125984218791, 'laser_length_ps': 6.872812183240297, 'SolBF_current': 616.1511116962347, 'Gun_phid': -12.538895258306209, 'SolM_current': 401.04511413362104, 'L1_phid': -18.708740280017793, 'SolL1_current': 94.68916698198471, 'L2_phid': -12.389412223794793, 'SolL2_current': 89.7662826611375, 'SolL4_current': 178.4835340644005}  # the full search's setting before YAG4, for the tube and for YAG7
WIN2 = {'charge_pC': 2000.0, 'laser_sigma_mm': 1.1153137461916247, 'laser_length_ps': 7.66005210696531, 'SolBF_current': 482.33627699598105, 'Gun_phid': -3.6137896944823744, 'SolM_current': 459.4918039978029, 'L1_phid': -26.098682896857504, 'SolL1_current': 48.01086242967784, 'L2_phid': 24.652323664336976, 'SolL2_current': 28.658596634327164, 'SolL4_current': 177.4945406734297}  # the second best, with a wider laser spot, which loses fewer electrons
WIN3 = {'charge_pC': 3000.0, 'laser_sigma_mm': 1.1052090873738083, 'laser_length_ps': 10.0, 'SolBF_current': 650.0, 'Gun_phid': -7.035282761988896, 'SolM_current': 500.0, 'L1_phid': -29.981963170122718, 'SolL1_current': 0.0, 'L2_phid': -19.481380641715717, 'SolL2_current': 7.195034335068797, 'SolL4_current': 46.686352567054435}  # the 3 nC winner
G = (32, 32, 64)
# t: RF-Track 1,000 times tighter than the twin (odeint_epsabs 1e-9), without which its emittance is not converged
CASES |= {"t10": (10000, None, G, 2000.), "tr1": (10000, 1, G, 2000.), "tr2": (10000, 2, G, 2000.), "t50": (50000, None, G, 2000.), "tw10": (10000, None, G, 2000.), "tx10": (10000, None, G, 2000.), "t10_1000": (10000, None, G, 1000.), "t10_100": (10000, None, G, 100.), "t10_500": (10000, None, G, 500.), "t10_3000": (10000, None, G, 3000.)}
# e: the same with 300 emission steps instead of RF-Track's 10, on which its loss at the cathode depends (18 % against 0.15 % at a small spot)
CASES |= {"e10": (10000, None, G, 2000.), "ew10": (10000, None, G, 2000.), "ex10": (10000, None, G, 2000.), "ey10_3000": (10000, None, G, 3000.), "e50": (50000, None, G, 2000.), "er1": (10000, 1, G, 2000.), **{f"e10_{q}": (10000, None, G, float(q)) for q in (100, 500, 1000, 3000)}}
# f: as e with 100 emission steps, which is nearest to an exact sum over pairs (../../notes/reference-recipe.md)
CASES |= {"f10": CASES["e10"], "fw10": CASES["ew10"], "fy10_3000": CASES["ey10_3000"], "f10_3000": CASES["e10_3000"]}
def twin(n, th, grid=None):
    from awa_twin_apps import twin as W
    from awa_twin_apps.codes import rftrack as R, state as S
    t = W.Twin(None, n, th, space_charge=dict(grid=grid) if grid else None); return t, {**{k: v for k, v in R.values(S.load()).items() if k in W.KNOBS}, "Gun_phid": 1.5}
def zone1(out, th, case):
    n, seed, grid, q = CASES[case]; f = out / f"{case}.npz"
    if f.exists(): return
    t0 = time.time(); t, base = twin(n, th, grid); g = t._source.BUNCH
    if seed: g.random_seed, g.noise_reduc = seed, False
    t._source_set = None
    if case[0] in "ef": t._zone1.simulator.beamline.emission_nsteps = 300 if case[0] == "e" else 100
    if case[0] in "tef": t._zone1.simulator.beamline.odeint_epsabs = 1e-9
    t.run({**base, **({"w": WIN, "x": WIN2, "y": WIN3}.get(case[1], {}) if case[0] in "tef" else {}), "charge_pC": q}, "YAG7"); b = t._zone1.simulator.beamline.get_bunch_at_screens()[-1]
    p = np.asarray(b.get_phase_space("%x %xp %y %yp %t %Pc")).reshape(-1, 6); p = p[np.isfinite(p).all(1)]; np.savez_compressed(f, p=p, n=n, q=q)
    c = np.cov(p[:, [0, 1]].T); print("@@ zone 1", case, len(p), "of", n, "sx %.4f mm, emittance %.3f mm mrad, %.2f MeV/c, %.0f s" % (c[0, 0]**.5, np.linalg.det(c)**.5 * p[:, 5].mean() / beam.M, p[:, 5].mean(), time.time() - t0), flush=True)
def variants(what, sets):
    """(name, setting, knobs, grid across, grid along, step m, pipe radius mm, skew)"""
    V = []
    for s, k in sets.items():
        sk = s.startswith("skew")
        if "grid" in what: V += [(f"grid{a}x{b}", s, k, a, b, .05, 60, sk) for a, b in ((16, 32), (32, 32), (64, 32), (128, 32), (64, 64))] + [("step2cm", s, k, 64, 32, .02, 60, sk), ("nopush", s, k, 0, 0, .05, 60, sk)]
        if "base" in what: V += [("grid64x32", s, k, 64, 32, .05, 60, sk), ("grid32x32", s, k, 32, 32, .05, 60, sk)]
        if "pipe" in what: V += [(f"pipe{a}", s, k, 64, 32, .05, a, sk) for a in (25, 20, 15, 12, 10)]
        if "drift" in what and k:
            e_ = [(f"{n}{d:+.0%}", s, {**k, n: v * (1 + d)}) for n, v in k.items() if abs(v) > .05 for d in (-.01, .01)] + [(f"all{d:+.1%}", s, {n: v * (1 + d) for n, v in k.items()}) for d in (-.02, -.01, -.005, .005, .01, .02)]
            for e in (.001, .003, .01, .03): r = np.random.default_rng(int(e * 1e4)); e_ += [(f"random{e:.1%}_{i}", s, {n: v * (1 + e * r.standard_normal()) for n, v in k.items()}) for i in range(16)]
            V += [(*x, 32, 32, .05, 60, sk) for x in e_] + [(f"offset{c}{v}_pipe{a}", s, {**k, "o" + c: v}, 32, 32, .05, a, sk) for c in "xy" for v in (1, 3) for a in (60, 15)]
    return V
T = {}
def one(a):
    out, case, (name, s, k, gx, gz, step, pipe, skew) = a; t0 = time.time()
    if "b" not in T:
        import RF_Track as rft
        t, _ = twin(200, 1); T.update(t=t, r=rft, b=t._zone2.simulator.beamline, names=t._zone_model.screen_names(t._zone2.simulator.beamline), E={}, P={})
    rft, b = T["r"], T["b"]
    if case not in T["P"]: d = np.load(out / f"{case}.npz"); T["P"][case] = (d["p"], int(d["n"]), float(d["q"]))
    p, n, q = T["P"][case]; p = p.copy(); p[:, 0] += k.get("ox", 0); p[:, 2] += k.get("oy", 0); rft.cvar.number_of_threads = 1
    if gx:
        if (gx, gz) not in T["E"]: T["E"][gx, gz] = rft.SpaceCharge_PIC_FreeSpace(gx, gx, gz)
        rft.cvar.SC_engine = T["E"][gx, gz]
    for j in range(b.size()):
        e = b[j]; nm = e.get_name(); e.set_aperture(pipe / 1e3, pipe / 1e3, "circular"); e.set_sc_nsteps(max(1, int(np.ceil(e.get_length() / step))) if gx else 0)
        if nm[:2] == "DQ" and nm[2:].isdigit(): e.set_K1(k.get(nm + "_K1", 0.), -60.); e.set_offsets(0, 0, 0, np.pi / 4 if skew and int(nm[2:]) < 4 else 0., 0, 0, "center")
    b.track(rft.Bunch6d(rft.electronmass, q * 1e-3 * rft.nC * len(p) / n, -1, np.asfortranarray(p))); res = {}
    for zs, bb in zip(T["names"], b.get_bunch_at_screens()):
        if zs in beam.SCR:
            v = np.asarray(bb.get_phase_space("%x %y %xp %yp %t %Pc")).reshape(-1, 6); v = v[np.isfinite(v).all(1)]; v[:, 4] = (v[:, 4] - v[:, 4].mean()) / .299792458; v[:, 5] = np.hypot(v[:, 5], beam.M) - beam.M; res[zs] = v
    v = np.stack([p[:, 0], p[:, 2], p[:, 1], p[:, 3], p[:, 4] / .299792458, np.hypot(p[:, 5], beam.M) - beam.M], 1); res["YAG4"] = v
    o = beam.numbers(res, 0, n)
    for z in ("YAG5", "YAG7"):
        w = res[z]
        if len(w) > 20: r = np.sort(np.hypot(w[:, 0] - np.median(w[:, 0]), w[:, 1] - np.median(w[:, 1]))); o[z + ".r50"], o[z + ".r95"], o[z + ".area"] = float(r[len(r) // 2]), float(r[int(.95 * len(r))]), float(np.linalg.det(np.cov(w[:, :2].T)) ** .25)
    try:
        t = np.asarray(b.get_transport_table("%S %sigma_x %sigma_y %N")); m = t[:, 1:3].max(1).argmax(); o["big"] = [float(x) for x in t[m, :3]]
    except Exception as e: o["table"] = repr(e)[:150]
    if name == "grid64x32" and (case == "q10" or case[:2] in ("t1", "e1", "e5", "ew", "ex", "ey")): np.savez_compressed(out / f"{case}_{s}.npz", **{z: res[z][:3000].astype("f4") for z in ("YAG4", "YAG5", "YAG7")})
    o["s"] = round(time.time() - t0, 1); return case, f"{s}/{name}", o
if __name__ == "__main__":
    out, w = pathlib.Path(sys.argv[1]), int(sys.argv[2])
    if sys.argv[3] == "zone1":
        for c in sys.argv[4].split(","): zone1(out, w, c)
    else:
        sets = json.load(open(sys.argv[5])); D = {}; J = []
        for c in sys.argv[4].split(","):
            f = out / f"{c}.json"; D[c] = json.loads(f.read_text()) if f.exists() else {}
            J += [(out, c, v) for v in variants(sys.argv[6], sets) if f"{v[1]}/{v[0]}" not in D[c]]
        with mp.get_context("spawn").Pool(w) as P:
            for c, n, o in P.imap(one, J, chunksize=1):
                D[c][n] = o; (out / f"{c}.json").write_text(json.dumps(D[c])); print("@@", c, n, "YAG7 %.4f x %.4f, tube %.3f, arrived %.4f, %s s" % (o.get("YAG7.sx", 0), o.get("YAG7.sy", 0), o.get("S0.3.r95", 0), o.get("YAG7.f", 0), o["s"]), flush=True)
