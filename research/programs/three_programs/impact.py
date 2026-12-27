"""Impact-T's input written and run, its particles read. No code of RF-Track or Pocketbeam in here; what is carried over: the machine's description (lattices/), the
start electrons, and each cavity's phase at the common clock (fields.py asks RF-Track for them).
Lengths m, times s, momenta p/(mc)."""
import os, subprocess, pathlib, shutil, time, numpy as np
C = 299792458.; M = 0.51099895069; MU = 4e-7 * np.pi; BIN = os.environ.get("IMPACT", "/usr/bin")
def write_rf(f, r, z, a):
    """a[r, z] of Ez, Er [MV/m], H [A/m]; r, z in m"""
    with open(f, "w") as o:
        o.write(f"{z[0]*100:.10g} {z[-1]*100:.10g} {len(z)-1}\n1300.0\n{r[0]*100:.10g} {r[-1]*100:.10g} {len(r)-1}\n")
        np.savetxt(o, np.stack([a[..., 0], a[..., 1], np.hypot(a[..., 0], a[..., 1]), a[..., 2]], -1).reshape(-1, 4), "%.12g")
def write_sol(f, r, z, a):
    """a[z, r] of Br, Bz in T"""
    with open(f, "w") as o:
        o.write(f"{r[0]*100:.10g} {r[-1]*100:.10g} {len(r)-1}\n{z[0]*100:.10g} {z[-1]*100:.10g} {len(z)-1}\n"); np.savetxt(o, a.reshape(-1, 2), "%.12g")
def quad_profile(f, L, w, m=4):
    """a four-pole magnet of length L with straight edges (hard edges smeared over w, half inside): with w a whole number of steps, the sum over steps is exact"""
    n = int(round((L + w) / (w / m))); z = np.linspace(0, L + w, n + 1); g = np.clip(np.minimum(z, L + w - z) / w, 0, 1)
    with open(f, "w") as o:
        o.write(f"{n+1} 0 {L+w:.12g}\n"); np.savetxt(o, np.c_[g, 0*g, 0*g, 0*g], "%.12g"); o.write("1 0 0\n0 0 0 0\n")
def run(d, elems, p, Q, screens, dt=1e-12, steps=(), emission=None, grid=(32, 32, 64), pipe=.015, zcathode=.3, t0=0., zstop=None, ranks=1, bins=1, merge=.5, keep=False, order=None):
    """p: rows x px y py z pz (emission: z behind the cathode), Q in pC; elems: lines of elements; steps: (z, dt); emission: (seconds, number of steps, the kinetic energy that sets the speed of the queue behind the cathode, eV)
    -> {screen: rows x y px py pz [mm, MeV/c] t [mm/c]}, envelope"""
    d = pathlib.Path(d); d.mkdir(parents=True, exist_ok=True); n = len(p); zstop = zstop or max(screens.values()) + .02
    ek = emission[2] if emission else 1.; parts = np.array_split(np.arange(n) if order is None else order, bins)
    for b, ix in enumerate(parts):
        with open(d / ("partcl.data" if b == 0 else f"partcl{b+1}.data"), "w") as o: o.write(f"{len(ix)}\n"); np.savetxt(o, p[ix], "%.14e")
    line = [f"0 0 0 -5 0 0 -1000.0 /", f"0 0 0 -11 0 .0001 {pipe} {pipe} {pipe} {pipe} 11 /"]
    sc = {s: 200 + 10 * i for i, s in enumerate(screens)}
    line += [f"0 1 {sc[s]} -2 0 1 {z:.9g} /" for s, z in screens.items()]
    line += [f"0 0 0 -4 0 0 {z:.9g} {h:.9g} 1 /" for z, h in steps]
    if bins > 1: line += [f"0 0 0 -7 0 0 {merge} /"]
    # a drift over everything first and last: then every electron sees every element it is in (without the last, the bunch's tail loses an element its head has left)
    line += [f"{zstop+1:.9g} 10 20 0 0.0 {pipe} /"] + list(elems) + [f"{zstop:.9g} 10 20 0 0.0 {pipe} /"]  # the last element's end is where the run stops
    em = f"{emission[1]} {emission[0]:.9g}" if emission else "-1 0.0"
    def head(k): return f"1 {ranks}\n{dt:.9g} 10000000 {bins}\n6 {k} 0 0 1 {1 if emission else 0} {zcathode}\n{grid[0]} {grid[1]} {grid[2]} 1 {pipe} {pipe} 60.0\n16 0 0 {em}\n1. 0 0 1. 1. 0 0\n1. 0 0 1. 1. 0 0\n1. 0 0 1. 1. 0 0\n%.12g {ek} {M*1e6:.12g} -1.0 1.3e9 {t0:.14g}\n"
    for b, ix in enumerate(parts): (d / ("ImpactT.in" if b == 0 else f"ImpactT{b+1}.in")).write_text(head(len(ix)) % (Q * 1e-12 * 1.3e9 * len(ix) / n) + "\n".join(line) + "\n")
    t = time.time(); cmd = [BIN + "/mpirun", "-np", str(ranks), "--oversubscribe", "--bind-to", "none", BIN + "/ImpactTexe-mpi"]
    with open(d / "log", "w") as o: subprocess.run(cmd, cwd=d, stdout=o, stderr=subprocess.STDOUT, env={**os.environ, "OMP_NUM_THREADS": "1", "PATH": BIN + ":" + os.environ["PATH"]})
    out = {}
    for s, z in screens.items():
        g = [np.loadtxt(d / f"fort.{sc[s]+b}", ndmin=2) for b in range(bins) if (d / f"fort.{sc[s]+b}").exists() and (d / f"fort.{sc[s]+b}").stat().st_size]
        if not g: continue
        a = np.concatenate(g); a = a[(a[:, 5] > 0) & (a[:, 4] > 0)]; gm = np.sqrt(1 + a[:, 1]**2 + a[:, 3]**2 + a[:, 5]**2); dz = z - a[:, 4]
        out[s] = np.c_[(a[:, 0] + a[:, 1] / a[:, 5] * dz) * 1e3, (a[:, 2] + a[:, 3] / a[:, 5] * dz) * 1e3, a[:, 1] * M, a[:, 3] * M, a[:, 5] * M, dz * gm / a[:, 5] * 1e3]
    e = None
    try: q = [np.loadtxt(d / f"fort.{i}") for i in (18, 24, 25, 26)]; m = min(map(len, q)); e = np.c_[q[0][:m, 1], q[1][:m, 3] * 1e3, q[2][:m, 3] * 1e3, q[3][:m, 2] * 1e3, q[0][:m, 3]]  # z m; rms x, y, z mm; energy MeV
    except Exception as x: print("no envelope", x)
    tail = (d / "log").read_text()[-300:]
    if not out: print("IMPACT-T gave nothing:", tail)
    if not keep:
        for f in d.glob("fort.*"): f.unlink()
    return out, e, time.time() - t
