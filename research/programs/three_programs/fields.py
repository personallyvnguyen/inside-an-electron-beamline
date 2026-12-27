"""fields.py OUT LIST.json: for each setting, RF-Track's own fields of every element of zone 1 on a grid (r, z), complex amplitude of E and B at the volume's clock,
and the start bunch; from this Impact-T's input is made and checked"""
import sys, json, pathlib, reflib, numpy as np
out = pathlib.Path(sys.argv[1]) / "fields"; out.mkdir(exist_ok=True)
R = np.array([0., 2., 4., 6., 8., 10., 12., 14.])
for h in json.load(open(sys.argv[2])):
    n = h.get("n", 200); t, base = reflib.twin(dict(n=n, sc=dict(grid=(16, 16, 32))), 1); k = {**base, **h["k"]}
    t.run(k, "YAG1"); b = t._zone1.simulator.beamline; d = {}
    for i in range(b.size()):
        e = b[i]; nm = e.get_name(); ty = type(e).__name__
        if "FieldMap" not in ty: continue
        L = e.get_length() * 1e3; z0 = np.ravel(e.get_offsets().get_origin())[2]; z = np.linspace(0, L, {'Gun': 3000, 'SolBF': 3000, 'SolM': 1200}.get(nm, 2000) + 1); r, zz = np.meshgrid(R, z, indexing="ij")
        def f(tt):
            # RF-Track's Er and Br jump at every point of its on-axis table (the slope of straight pieces): at a point the mean of both sides, else they come out half a cell too early
            g = lambda s: list(map(np.asarray, e.get_field(r.ravel(), 0 * r.ravel(), np.clip(zz.ravel() + s, 0, L), np.full(r.size, tt)))); a, c = g(-1e-3), g(1e-3); return (a[0] + c[0]) / 2, (a[1] + c[1]) / 2
        T = 299792458. / (e.get_frequency() if hasattr(e, "get_frequency") else 1.3e9) * 1e3
        E0, B0 = map(np.asarray, f(0.)); E1, B1 = map(np.asarray, f(T / 4))
        # F(t) = Re((a - i b) e^{i w t}) with a = F(0), b = F(T/4)
        d[nm + "_E"] = (E0 - 1j * E1).reshape(len(R), len(z), 3); d[nm + "_B"] = (B0 - 1j * B1).reshape(len(R), len(z), 3); d[nm + "_z"] = z + z0; d[nm + "_T"] = T
        if ty[:2] == "RF":
            a = d[nm + "_E"][0, :, 2]; j = np.abs(a).argmax()
            print(nm, ty, "z0 %.4f L %.4f T %.6f peak %.5f MV/m at %.2f phase %.4f deg; phid %.4f t0 %.6f P %s" % (z0, L, T, abs(a[j]) / 1e6, z[j] + z0, np.degrees(np.angle(a[j])), e.get_phid(), e.get_t0(), e.get_P_actual()))
        else:
            a = d[nm + "_B"][0, :, 2].real; j = np.abs(a).argmax(); print(nm, ty, "z0 %.4f L %.4f peak %.6f T at %.2f" % (z0, L, a[j], z[j] + z0))
    # the volume's sum on axis at one time, to see that no element is counted wrongly
    z = np.arange(0, 11372., 1.); E, B = map(np.asarray, b.get_field(0 * z, 0 * z, z, np.full(len(z), 33.))); d["vol_E"], d["vol_B"], d["vol_z"] = E, B, z
    if "N" in h:  # more electrons at the start than the short run had
        t._source.BUNCH.np = h["N"]; n = h["N"]; bb = t._bunch(t._source_values({**t._defaults, **k})); t._source.BUNCH.np = h["n"]; t._source_set = None
    q = np.asarray((bb if "N" in h else t._zone1.simulator.initial_bunch).get_phase_space("%X %Px %Y %Py %Z %Pz %m %Q %N %t0")); d["b0"] = q; d["r"] = R; d["q"] = np.array(h["q"]); d["Q"] = k["charge_pC"]
    np.savez_compressed(out / (h["id"] + f"_{n}.npz"), **d); print("@@", h["id"], json.dumps(k))
    print({s: v for s, v in reflib.moments(reflib.bunches(t)["YAG1"]).items()})
