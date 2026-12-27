"""The part YAG4 to YAG7 as a formula without the push (exact lens matrices of each electron's own momentum, as the tracker's `two`), for many settings at once."""
import numpy as np
M = .51099895; P0 = 60.
Q = [(.83185, .1016), (1.076452, .1016), (1.4605, .1016), (2.135251, .168402), (2.398649, .168402), (2.652649, .168402), (2.925699, .168402), (5.2959, .0762), (5.64515, .0762), (5.953252, .0762)]
END = 6.41985
def lens(k, l):
    """2 by 2 matrices (..., 4) of a lens k [1/m2] (focusing positive) of length l"""
    w = np.sqrt(np.abs(k)); a = w * l; w = np.maximum(w, 1e-9); p = k > 0
    return np.where(p, np.cos(a), np.cosh(a)), np.where(p, np.sin(a), np.sinh(a)) / w, np.where(p, -np.sin(a), np.sinh(a)) * w, np.where(p, np.cos(a), np.cosh(a))
def times(a, b): return a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]
def matrix(K, d, sign, I):
    """K (N, len I), d: K1's factor P0/p (n) -> M11, M12 (N, n) from YAG4 to YAG7"""
    m = (1., 0., 0., 1.); z = 0.
    for j, i in enumerate(I):
        s, l = Q[i]; m = times((1., s - z, 0., 1.), m); m = times(lens(sign * K[:, j:j + 1] * d[None], l), m); z = s + l
    m = times((1., END - z, 0., 1.), m); return m[0], m[1]
def bins(p, n=24):
    """The beam as moments in n equal parts of its momentum: (part's weight, P0/p, [xx xp pp] of x and of y); p rows x y [mm] slopes [mrad] t [ps] K [MeV]"""
    pc = np.sqrt((p[:, 5] + M) ** 2 - M * M); o = np.argsort(pc); r = []
    c = p[:, :4] - p[:, :4].mean(0)
    for g in np.array_split(o, n): u = c[g]; r.append((len(g) / len(p), P0 / pc[g].mean(), *[np.mean(u[:, a] * u[:, b]) for a, b in ((0, 0), (0, 2), (2, 2), (1, 1), (1, 3), (3, 3))]))
    return np.array(r)
def spot2(K, B, I):
    """sx^2, sy^2 [mm2] at YAG7 for settings K (N, len I)"""
    r = []
    for sign, c in ((1, 2), (-1, 5)):
        a, b = matrix(K, B[:, 1], sign, I); r.append(((a * a * B[:, c] + 2 * a * b * B[:, c + 1] + b * b * B[:, c + 2]) * B[:, 0]).sum(1))
    return r
