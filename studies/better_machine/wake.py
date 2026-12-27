"""Fields a bunch leaves behind itself in a round dielectric tube inside a metal pipe (steady state, beam on the axis, gamma to infinity).
Modes TM0n that travel with the bunch. In the hole Ez is the same everywhere, Hphi = j w e0 Ez r/2; in the wall Ez = A F(r),
F = J0(sr) Y0(sb) - Y0(sr) J0(sb), s = (w/c) sqrt(eps - 1), Hphi = -(j w e0 eps / s^2) dEz/dr. Continuity of Hphi at r = a gives w.
Loss factor per metre k = Ez^2 / (4 u (1 - vg/c)); a charge q leaves 2 k q behind it. Check inside: the sum over all modes is Z0 c / (2 pi a^2)."""
import numpy as np
from scipy.special import j0, y0, j1, y1
from scipy.optimize import brentq
C, E0 = 299792458.0, 8.8541878128e-12
def F(s, r, b): return j0(s * r) * y0(s * b) - y0(s * r) * j0(s * b)
def dF(s, r, b): return -s * (j1(s * r) * y0(s * b) - y1(s * r) * j0(s * b))
def modes(a, b, eps, n=60):
    f = lambda s: a / 2 * F(s, a, b) + eps / s ** 2 * dF(s, a, b)
    d = np.pi / (b - a); g = np.linspace(1e-3 * d, (n + 1) * d, 60 * (n + 1)); v = np.array([f(s) for s in g]); r = []
    for i in np.where(v[1:] * v[:-1] < 0)[0]:
        s = brentq(f, g[i], g[i + 1], xtol=1e-12 * d); w = s * C / np.sqrt(eps - 1); k = w / C
        x, h = np.polynomial.legendre.leggauss(200); q = a + (x + 1) * (b - a) / 2; h = h * (b - a) / 2
        A = 1 / F(s, a, b); ez = A * F(s, q, b); hp = w * E0 * eps / s ** 2 * A * dF(s, q, b)          # sizes only
        er = k / (w * E0 * eps) * hp                                                                   # Er = (k / w eps) Hphi
        H0 = w * E0 * a / 2; mu = 1 / (E0 * C * C)
        hole = 2 * np.pi * (E0 * a * a / 2 + (E0 * (k / (w * E0)) ** 2 + mu) * (w * E0 / 2) ** 2 * a ** 4 / 4)
        wall = 2 * np.pi * np.sum(h * q * (E0 * eps * (ez ** 2 + er ** 2) + mu * hp ** 2))
        u = (hole + wall) / 4
        P = .5 * 2 * np.pi * (k / (w * E0) * (w * E0 / 2) ** 2 * a ** 4 / 4 + np.sum(h * q * er * hp)); vg = P / u / C
        r.append((w / 2 / np.pi, 1 / (4 * u * (1 - vg)), vg))
    return np.array(r[:n])
def most(a): return 1 / (2 * np.pi * E0 * a * a)      # sum of all 2k = Z0 c/(pi a^2)/... see check
def behind(m, q, st):
    """largest field behind a Gaussian bunch, first mode and all modes [V/m]; mean field that slows the bunch [V/m]"""
    w = 2 * np.pi * m[:, 0]; g = np.exp(-(w * st) ** 2 / 2); t = 3 * st + np.linspace(0, 8 / m[0, 0], 4000)
    k = 2 * m[:, 1] * q * g
    return k[0], np.abs((k[:, None] * np.cos(np.outer(w, t))).sum(0)).max(), (m[:, 1] * q * g * g).sum()
if __name__ == "__main__":
    for name, a, b, e in (("10/15 mm cordierite: published 14 GHz, 0.5 MV/m per nC", 5e-3, 7.5e-3, 4.76), ("5/15 mm cordierite: published 10 GHz, 1.0 MV/m per nC", 2.5e-3, 7.5e-3, 4.76),
                          ("300/400 um quartz", 150e-6, 200e-6, 3.81), ("5/7 mm diamond: published 34 GHz", 2.5e-3, 3.5e-3, 5.7)):
        m = modes(a, b, e); print(name); print("  modes GHz", np.round(m[:4, 0] / 1e9, 2), "vg/c", np.round(m[:3, 2], 3), "2k MV/m/nC", np.round(2 * m[:3, 1] / 1e15, 3), "sum k over 1/(2 pi e0 a^2)", round(m[:, 1].sum() / most(a), 3))
        for st in ((4e-12, 13e-12 / 2.355) if a > 1e-3 else (55e-6 / C, 30e-6 / C, 25e-6 / C)): print("  st ps", round(st * 1e12, 3), "MV/m per nC: first mode, all, mean slowing", np.round(np.array(behind(m, 1e-9, st)) / 1e6, 3))
