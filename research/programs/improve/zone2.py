"""YAG4 to YAG7 with the electrons' own push, which the twin leaves out: the bunch taken as a Gaussian ellipse in every slice of its length."""
import numpy as np
from scipy.special import wofz
import beam
M = beam.M; P0 = 60.0; RE = 2.8179403e-15; E = 1.602176634e-19; C = 299792458.0
Q = [(.83185, .1016), (1.076452, .1016), (1.4605, .1016), (2.135251, .168402), (2.398649, .168402), (2.652649, .168402), (2.925699, .168402), (5.2959, .0762), (5.64515, .0762), (5.953252, .0762)]
END, Y5 = 6.41985, 5.11175
def field(x, y, sx, sy):
    """of a Gaussian ellipse of line density 1, [1/m]: 1/r far away"""
    if abs(sx / sy - 1) < 1e-3: sx = sy * 1.001
    if sy > sx: b, a = field(y, x, sy, sx); return a, b
    d = np.sqrt(2 * (sx * sx - sy * sy)); X, Y = np.abs(x), np.abs(y)
    w = wofz((X + 1j * Y) / d) - np.exp(-X * X / 2 / sx**2 - Y * Y / 2 / sy**2) * wofz((X * sy / sx + 1j * Y * sx / sy) / d)
    f = np.sqrt(np.pi) / d
    return f * w.imag * np.sign(x), f * w.real * np.sign(y)
def plan(ds):
    """[(length, quad or -1, at a screen)]"""
    e = sorted({0., Y5, END, *(z for a, l in Q for z in (a, a + l))}); r = []
    for a, b in zip(e, e[1:]):
        q = next((i for i, (s, l) in enumerate(Q) if s - 1e-9 <= a and b <= s + l + 1e-9), -1); n = int(np.ceil((b - a) / ds))
        r += [((b - a) / n, q, abs(b - Y5) < 1e-9 and i == n - 1) for i in range(n)]
    return r
def run(p, k1, charge, ds=.1, sc=True):
    """p: rows x y [mm], slopes [mrad], t [ps], K [MeV] at YAG4; k1: ten [1/m2]; charge [pC] of all rows together -> rows at YAG5, YAG7"""
    x, y, xp, yp = (p[:, i] * 1e-3 for i in range(4)); g = p[:, 5] / M + 1; bg = np.sqrt(g * g - 1); q0 = P0 / M / bg
    t = p[:, 4]; s = t.std(); h, e = np.histogram(t, 40, (t.mean() - 4 * s, t.mean() + 4 * s)); h = np.convolve(np.pad(h, 2, mode="constant"), np.ones(3) / 3, "same")[2:-2]
    lam = np.interp(t, (e[1:] + e[:-1]) / 2, h / h.sum() / ((e[1] - e[0]) * 1e-12 * C)) * charge * 1e-12 / E
    G = 2 * RE * lam / (g * bg * bg) if sc else 0 * lam; out = []; w = None
    def push(u, v, l, k):
        a = np.sqrt(np.abs(k)); al = a * l
        if k[0] > 0: return np.cos(al) * u + np.sin(al) / a * v, np.cos(al) * v - a * np.sin(al) * u
        return np.cosh(al) * u + np.sinh(al) / a * v, np.cosh(al) * v + a * np.sinh(al) * u
    for l, q, at in plan(ds):
        k = 0 if q < 0 else k1[q]
        for half in (0, 1):
            if abs(k) < 1e-9: x = x + l / 2 * xp; y = y + l / 2 * yp
            else: x, xp = push(x, xp, l / 2, k * q0); y, yp = push(y, yp, l / 2, -k * q0)
            if not half and sc:
                a, b = field(x - x.mean(), y - y.mean(), x.std(), y.std()); xp = xp + l * G * a; yp = yp + l * G * b
        if at: out.append(np.stack([x * 1e3, y * 1e3, xp * 1e3, yp * 1e3, t, p[:, 5]], 1))
    out.append(np.stack([x * 1e3, y * 1e3, xp * 1e3, yp * 1e3, t, p[:, 5]], 1)); return out
