"""T7 files (the laboratory's, and the gun's made from its on-axis field) read as they are, and compared with RF-Track's own fields (fields.py)"""
import sys, numpy as np, pathlib
D = pathlib.Path(__file__).resolve().parents[3] / "lattices/opal"; MU = 4e-7 * np.pi
def rf(p):
    l = (D / p).read_text().split("\n"); z0, z1, nz = map(float, l[1].split()); r0, r1, nr = map(float, l[3].split()); nz, nr = int(nz) + 1, int(nr) + 1
    a = np.array([[float(x) for x in s.split()] for s in l[4:4 + nz * nr]]).reshape(nr, nz, 4)
    return np.linspace(r0, r1, nr) * 10, np.linspace(z0, z1, nz) * 10, a  # mm; Ez Er |E| H
def sol(p):
    l = (D / p).read_text().split("\n"); r0, r1, nr = map(float, l[1].split()); z0, z1, nz = map(float, l[2].split()); nz, nr = int(nz) + 1, int(nr) + 1
    a = np.array([[float(x) for x in s.split()] for s in l[3:3 + nz * nr]]).reshape(nz, nr, 2)
    return np.linspace(r0, r1, nr) * 10, np.linspace(z0, z1, nz) * 10, a  # Br Bz
if __name__ == "__main__":
    f = np.load(sys.argv[1]); R = f["r"]
    def at(r, z, a, rr, zz):
        from scipy.interpolate import RegularGridInterpolator as I
        return I((r, z), a, bounds_error=False, fill_value=0)((np.full(len(zz), rr), zz))
    r, z, a = rf("local_fieldmaps/G4gun.T7"); g = f["Gun_E"]; gb = f["Gun_B"]; ph = g[0, 0, 2] / abs(g[0, 0, 2]); Z = f["Gun_z"]; s = 80 / abs(a[0, :, 0]).max(); print("gun scale", s, abs(a[0, :, 0]).max())
    print("gun: r, at which z the difference is largest; RF-Track minus map, MV/m, T*c")
    for i, rr in enumerate(R):
        e = (g[i, :, 2] / ph).real / 1e6; er = (g[i, :, 0] / ph).real / 1e6; bt = (gb[i, :, 1] / ph).imag * 299.792458
        m = [at(r, z, a[:, :, c], rr, Z) * s for c in (0, 1, 3)]; m[2] *= MU * 299.792458 / 1e0 * 1
        d = [e - m[0], er - m[1], bt - m[2] * 1e0, bt + m[2]]; print(rr, *["%.4f@%.0f of %.3f" % (np.abs(x[2:-2]).max(), Z[2:-2][np.abs(x[2:-2]).argmax()], np.abs(y).max()) for x, y in zip(d, (e, er, bt, bt))], "Ez(20mm) %.4f %.4f Er(60) %.4f %.4f B(60) %.5f %.5f" % (e[40], m[0][40], er[120], m[1][120], bt[120], m[2][120]))
    for n, p, z00 in (("L1", "awa_fieldmaps_2D/driveLinac2D.T7", 587.448),):
        r, z, a = rf(p); g, gb, Z = f[n + "_E"], f[n + "_B"], f[n + "_z"]; j = abs(g[0, :, 2]).argmax(); jz = abs(a[0, :, 0]).argmax(); ph = g[0, j, 2] / abs(g[0, j, 2]) * np.sign(a[0, jz, 0]); s = 22 / abs(a[0, :, 0]).max(); print(n, s)
        for i, rr in enumerate(R):
            e = (g[i, :, 2] / ph).real / 1e6; er = (g[i, :, 0] / ph).real / 1e6; bt = (gb[i, :, 1] / ph).imag * 299.792458; m = [at(r, z, a[:, :, c], rr, Z - z00) * s for c in (0, 1, 3)]; m[2] *= MU * 299.792458
            print(rr, *["%.4f of %.3f" % (np.abs(x).max(), np.abs(y).max()) for x, y in ((e - m[0], e), (er - m[1], er), (bt - m[2], bt), (bt + m[2], bt))])
    for n, p, z00, A in (("SolBF", "GUNSOL_BF550A", 0., 551.8227880859375 / 550), ("SolM", "GUNSOL_M440A", 301.667 - 310, 399.20458984375006 / 440), ("SolL1", "LINSOL_LB_500A", 1567.052, 3.614013671875 / 500), ("SolL2", "LINSOL_500A", 4088.002, 1.3965657552083337 / 500)):
        r, z, a = sol(f"awa_fieldmaps_2D/{p}.T7"); g, Z = f[n + "_B"].real, f[n + "_z"]; w = Z > 0; a = a * A * 1e-4; k = a[:, 0, 1]; print(n, "map peak %.6f at %.2f; RF-Track %.6f at %.2f" % (k[abs(k).argmax()], z[abs(k).argmax()] + z00, g[0, w, 2][abs(g[0, w, 2]).argmax()], Z[w][abs(g[0, w, 2]).argmax()]))
        for i, rr in enumerate(R):
            m = [at(r, z, a[:, :, c].T, rr, Z - z00) for c in (0, 1)]; print(rr, *["%.6f@%.0f of %.5f" % (np.abs((x - y)[w]).max(), Z[w][np.abs((x - y)[w]).argmax()], np.abs(x[w]).max()) for x, y in ((g[i, :, 2], m[1]), (g[i, :, 0], m[0]))])
