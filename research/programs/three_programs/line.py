"""line.py OUT LIST.json: the whole line, or the gun alone, in Impact-T. job: id, set (fields/SET.npz), maps "same" or "maps", Q (pC; 0: no push), h (all steps times this), grid, ne (emission steps),
zcathode, bins, to (last screen), q (the ten magnets), pipe, start (a beam at YAG4 from another run: only the second part), sol/gun (one map swapped)"""
import sys, os, json, time, pathlib, numpy as np
import impact as I, maps
from impact import C, M, MU
out = pathlib.Path(sys.argv[1]); LN = int(os.environ.get("LANES", 1)); (out / "line").mkdir(exist_ok=True)
Z4 = 11.37285; SCR = dict(YAG1=2.9901388, YAG2=6.29285, YAG3=9.525, YAG4=Z4, YAG5=Z4 + 5.11175, YAG7=Z4 + 6.41985)
DQ = [(.83185, .1016), (1.076452, .1016), (1.4605, .1016), (2.135251, .168402), (2.398649, .168402), (2.652649, .168402), (2.925699, .168402), (5.2959, .0762), (5.64515, .0762), (5.953252, .0762)]
def moments(a, w=None):
    x, y, px, py, pz, t = a.T; r = dict(n=len(a))
    if len(a) < 20: return r
    K = np.sqrt(px**2 + py**2 + pz**2 + M * M) - M; r.update(x=x.mean(), y=y.mean(), sx=x.std(), sy=y.std(), K=K.mean(), dK=K.std() * 1e3, L=t.std() / (C * 1e-9))
    for u, p, s in ((x, px, "x"), (y, py, "y")):
        r["e" + s] = np.sqrt(max(np.linalg.det(np.cov(u, p / M, bias=True)), 0)) * 1e3; q = np.cov(u, p / pz, bias=True); g = np.sqrt(max(np.linalg.det(q), 0)); r["a" + s] = -q[0, 1] / g; r["b" + s] = q[0, 0] / g * 1e-3
    r["J"] = float(np.sqrt((r["sx"]**2 + r["sy"]**2) / 2)); return {k: float(v) for k, v in r.items()}
def rfit(r, a, odd, rr):
    """a[r, z] made longer in r with the form the sample has: c0 + c2 r2 + c4 r4, or odd"""
    P = [1, 3, 5] if odd else [0, 2, 4]; A = np.stack([(r / 10)**p for p in P], 1); c = np.linalg.lstsq(A, a, rcond=None)[0]; return np.stack([(rr / 10)**p for p in P], 1) @ c
def machine(d, f, kind, sol=None, gun=None, scale=1.):
    """map files into d, -> element lines; f: the settings' fields of RF-Track (fields.py); kind same / maps, sol and gun may name the other"""
    d.mkdir(parents=True, exist_ok=True); L = []; R = f["r"]; rr = np.arange(0, 22.5, 1.0 if False else .5); D = maps.D
    for n in ("Gun", "SolBF", "SolM", "L1", "SolL1", "L2", "SolL2", "L3", "SolL4", "L4", "L5", "L6"):
        z = f[n + "_z"]; E, B = f[n + "_E"], f[n + "_B"]
        if n == "Gun" or n[1] in "123456":
            a = E[0, :, 2]; j = np.abs(a).argmax()
            if abs(a[j]) < 1: continue
            if n == "Gun":
                ph = a[0] / abs(a[0]); fr = C / (float(f[n + '_T']) * 1e-3); pk = np.abs(a).max() / 1e6
                if (gun or kind) == "same": I.write_rf(d / "1T3.T7", rr * 1e-3, z * 1e-3, np.stack([rfit(R, (E[:, :, 2] / ph).real, 0, rr) / 1e6, rfit(R, (E[:, :, 0] / ph).real, 1, rr) / 1e6, rfit(R, (B[:, :, 1] / ph).imag, 1, rr) / MU], -1)); s = 1.
                else:
                    r, zz, m = maps.rf("local_fieldmaps/G4gun.T7"); s = pk / np.abs(m[0, :, 0]).max(); I.write_rf(d / "1T3.T7", r * 1e-3, zz * 1e-3, m[:, :, [0, 1, 3]])
                L.append((0., f"{z[-1]*1e-3:.9g} 10 20 112 0.0 {s:.12g} {fr:.12g} {np.degrees(np.angle(ph)):.9g} 3 .015 0 0 0 0 0 /"))
            else:
                r, zz, m = maps.rf("awa_fieldmaps_2D/driveLinac2D.T7"); jm = np.abs(m[0, :, 0]).argmax(); ph = a[j] / abs(a[j]) * np.sign(m[0, jm, 0]); s = np.abs(a).max() / 1e6 / abs(m[0, jm, 0])
                if not (d / "1T2.T7").exists(): I.write_rf(d / "1T2.T7", r * 1e-3, zz * 1e-3, m[:, :, [0, 1, 3]])
                L.append((z[0] * 1e-3, f"1.2 10 20 112 {z[0]*1e-3:.9g} {s:.12g} {C / (float(f[n + '_T']) * 1e-3):.12g} {np.degrees(np.angle(ph)):.9g} 2 .015 0 0 0 0 0 /"))
        else:
            b = B[0, :, 2].real; j = np.abs(b).argmax()
            if abs(b[j]) < 1e-12: continue
            i, p, z0, ref = dict(SolBF=(7, "GUNSOL_BF550A", 0., 65.), SolM=(5, "GUNSOL_M440A", 301.667 - 310, 301.667), SolL1=(6, "LINSOL_LB_500A", 1567.052, 2067.052), SolL2=(4, "LINSOL_500A", 4088.002, 4588.002), SolL4=(4, "LINSOL_500A", 6123.05, 6623.05))[n]
            r, zz, m = maps.sol(f"awa_fieldmaps_2D/{p}.T7"); s = b[j] / m[np.abs(m[:, 0, 1]).argmax(), 0, 1]
            if (sol or kind) == "same":
                w = z >= 0; i += 10; I.write_sol(d / f"1T{i}.T7", rr * 1e-3, (z[w] - z[w][0]) * 1e-3, np.stack([rfit(R, B[:, w, 0].real / b[j], 1, rr).T, rfit(R, B[:, w, 2].real / b[j], 0, rr).T], -1)); s = b[j]; z0 = z[w][0]; ln = (z[w][-1] - z0) * 1e-3
            else:
                if z0 < 0:  # the map starts before the cathode: Impact-T wants no element there, so it is cut at z = 0
                    zc = np.arange(0, zz[-1] + z0, 1.); m = np.stack([[np.interp(zc - z0, zz, m[:, k, c]) for k in range(len(r))] for c in (0, 1)], -1).transpose(1, 0, 2); zz, z0 = zc, 0.
                I.write_sol(d / f"1T{i}.T7", r * 1e-3, zz * 1e-3, m); ln = (zz[-1] - zz[0]) * 1e-3
            L.append((z0 * 1e-3, f"{ln:.9g} 10 20 3 {z0*1e-3:.9g} {s:.12g} {i} .015 0 0 0 0 0 /"))
    return L
def magnets(d, q, w):
    L = []; d.mkdir(parents=True, exist_ok=True)
    for i, ((z, l), k) in enumerate(zip(DQ, q)):
        if k: I.quad_profile(d / f"rfdata{101+i}", l, w); L.append((Z4 + z, f"{l+w:.12g} 10 20 1 {Z4+z-w/2:.12g} {-k*60e6/C:.12g} {101+i} .015 0 0 0 0 0 0 0 /"))
    return L
def job(j, base=out / "line", ranks=LN, quiet=False):
    f = np.load(out / "fields" / (j["set"] + ".npz")); d = base / "work" / j["id"]; h = j.get("h", 1.); to = j.get("to", "YAG7"); kind = j.get("maps", "same")
    import shutil; shutil.rmtree(d, ignore_errors=True)
    b = f["b0"]; n = len(b); Q = j.get("Q", float(f["Q"])); q = j.get("q", f["q"]); h2 = j.get("h2", h); hz = 3.33564e-12 * h2; w = 2 * hz * C
    S = {s: z for s, z in SCR.items() if z <= SCR[to] + 1e-6}
    if j.get("start"):
        # rows x y px py pz [mm, MeV/c] t [mm/c] at YAG4: put to one time
        a = np.load(j["start"][0])[j["start"][1]]; n0 = j["start"][2]; pz = a[:, 4] / M; g = np.sqrt(1 + (a[:, 2:5]**2).sum(1) / M**2); s = -(a[:, 5] - a[:, 5].mean()) * 1e-3 / g; p = np.c_[a[:, 0] * 1e-3 + s * a[:, 2] / M, a[:, 2] / M, a[:, 1] * 1e-3 + s * a[:, 3] / M, a[:, 3] / M, Z4 + s * pz, pz]
        S = {s: z for s, z in S.items() if z > Z4 + 1e-3}; o, e, sec = I.run(d, [x[1] for x in sorted(magnets(d, q, w))], p, Q * len(a) / n0, S, dt=hz, grid=j.get("grid", (32, 32, 64)), ranks=ranks); n = n0
    else:
        t = b[:, 9] * 1e-3 / C; eq = 1.; be = np.sqrt(1 - 1 / (1 + eq / (M * 1e6))**2); T = t.max() - t.min(); ne = j.get("ne", max(300, int(round(300 * T / 6.2e-12)))); eps = 1e-6 * T
        p = np.c_[b[:, 0] * 1e-3, b[:, 1] / M, b[:, 2] * 1e-3, b[:, 3] / M, -(t - t.min() + eps) * be * C, b[:, 5] / M]; L = machine(d, f, kind, j.get("sol"), j.get("gun")) + magnets(d, q, w)
        steps = [(.03, .3e-12 * h), (.35, 2e-12 * h), (Z4 + .05, hz)]
        if "gun_only" in j: S = {f"g{int(round(z*1000))}": z for z in j["gun_only"]}; steps = steps[:1]
        o, e, sec = I.run(d, [x[1] for x in sorted(L)], p, Q, S, dt=.1e-12 * h, steps=steps, emission=(T * 1.0001 + 2 * eps, ne, eq), grid=j.get("grid", (32, 32, 64)), t0=t.min() - eps, zcathode=j.get("zcathode", .3), ranks=ranks, bins=j.get("bins", 1), merge=j.get("merge", .4), order=np.argsort(t) if j.get("bins", 1) > 1 else None, pipe=j.get("pipe", .015))
    r = dict(job=j, seconds=round(sec), ranks=ranks, at={s: moments(v) for s, v in o.items()}, kept={s: len(v) / n for s, v in o.items()})
    if e is not None: k = np.unique(np.linspace(0, len(e) - 1, 500).astype(int)); r["along"] = np.round(e[k], 7).tolist()
    r["log_end"] = [l for l in (d / "log").read_text().split("\n") if "seconds" not in l and "i,t" not in l and "zmin" not in l][-12:]; r["missing"] = [s for s in S if s not in o]
    if j.get("save", 1): np.savez_compressed(base / (j["id"] + ".npz"), **o)
    if not quiet: print("@@", j["id"], r["seconds"], "s", {s: (round(v.get("sx", 0), 5), round(v.get("sy", 0), 5), round(v.get("ex", 0), 3), round(v.get("L", 0), 4), round(v.get("K", 0), 4), r["kept"][s]) for s, v in r["at"].items()}, flush=True)
    shutil.rmtree(d, ignore_errors=True) if not j.get("keep") else None
    return r, o
if __name__ == "__main__":
    for j in json.load(open(sys.argv[2])):
        g = out / "line" / (j["id"] + ".json")
        if g.exists() and not j.get("again"): continue
        r, _ = job(j); g.write_text(json.dumps(r))
