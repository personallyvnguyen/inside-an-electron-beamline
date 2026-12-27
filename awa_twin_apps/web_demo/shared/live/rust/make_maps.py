"""Writes src/maps.bin, the field maps of lattices/ in the form the tracker reads (see src/line.rs), and prints how well the
linac's polynomials in r stand for its map.

Usage: python make_maps.py
"""

import pathlib

import numpy

HERE = pathlib.Path(__file__).resolve().parent
LATTICES = HERE.parents[4] / "lattices"
ONE = LATTICES / "rftrack" / "twin" / "sources" / "zone1_lib"
# The gun's map every this many of its points
GUN_EVERY = 3
# The linac's polynomials are fitted out to here [m]
FIT_M = 0.02


def main():
    res = []
    g = numpy.loadtxt(ONE / "CAVITY-fieldMapFile.rf_gunG4.dat")
    _add(res, (g[1, 0] - g[0, 0]) * GUN_EVERY, [(g[:, 1] / abs(g[:, 1]).max())[::GUN_EVERY]])
    for n in (
        "sol_bucking-focusing_pm550A",
        "sol_matching_m440A",
        "sol_linacLB_500A",
        "sol_linac_500A",
    ):
        s = numpy.loadtxt(ONE / f"SOLENOID-fieldMapFile.{n}.dat")
        # gauss to tesla
        _add(res, (s[-1, 0] - s[0, 0]) / (len(s) - 1), [s[:, 1] * 1e-4])
    _add(res, *_linac())
    b = numpy.concatenate(res).astype("<f4").tobytes()
    (HERE / "src" / "maps.bin").write_bytes(b)
    print(len(b), "bytes")


def _add(res, step, columns):
    c = numpy.array(columns)
    res.append(numpy.concatenate([[c.shape[1], c.shape[0], step * 1e3], c.ravel()]))


def _linac():
    """(the step [m], the coefficients of Ez's 1, r^2, r^4 and Er's and mu0 c H's r, r^3, r^5 [r in mm], the largest
    on-axis Ez 1) of the drive linac's 2D map"""
    l = (LATTICES / "opal" / "awa_fieldmaps_2D" / "driveLinac2D.T7").read_text().splitlines()
    z, r = l[1].split(), l[3].split()
    n = int(r[2]) + 1, int(z[2]) + 1
    d = numpy.array([float(v) for x in l[4 : 4 + n[0] * n[1]] for v in x.split()]).reshape(*n, 4)
    d /= abs(d[0, :, 0]).max()
    # A/m for MV/m to MV/m
    d[:, :, 3] *= 4e-7 * numpy.pi * 299792458e-6
    r = numpy.linspace(float(r[0]), float(r[1]), n[0]) / 100
    i = r <= FIT_M + 1e-9
    res = []
    for c, p in ((0, (0, 2, 4)), (1, (1, 3, 5)), (3, (1, 3, 5))):
        a = numpy.array([(r[i] * 1e3) ** k for k in p]).T
        f = numpy.linalg.lstsq(a, d[i, :, c], rcond=None)[0]
        e = abs(a @ f - d[i, :, c])
        print("linac column", c, "largest error to 10 mm", e[r[i] <= 0.0101].max(), "to 20 mm", e.max())
        res.extend(f)
    k = 2 * numpy.pi * 1.3e9 / 299792458e3
    print("H against -k r Ez / 2", numpy.polyfit(-k / 2 * res[0], res[6], 1))
    return (float(z[1]) - float(z[0])) / 100 / (n[1] - 1), res


if __name__ == "__main__":
    main()
