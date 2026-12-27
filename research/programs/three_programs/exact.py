"""exact.py OUT: one element at a time, no push between electrons, against exact formulas"""
import sys, json, numpy as np, pathlib
import impact as I
from impact import C, M
out = pathlib.Path(sys.argv[1]); W = out / "work"; R = {}; rng = np.random.default_rng(1); N = 200
def beam(pc, s=1e-3, sp=1e-3, dz=0.):
    g = pc / M; p = np.zeros((N, 6)); p[:, 0] = rng.uniform(-s, s, N) * 3; p[:, 2] = rng.uniform(-s, s, N) * 3; p[:, 1] = rng.uniform(-sp, sp, N) * g; p[:, 3] = rng.uniform(-sp, sp, N) * g
    p[:, 5] = np.sqrt((g * (1 + rng.uniform(-.01, .01, N)))**2 - p[:, 1]**2 - p[:, 3]**2); p[:, 4] = rng.uniform(1e-3, 3e-3, N); return p
def match(name, got, want, unit):
    """want and got in the same order (one process keeps the order)"""
    d = np.abs(got - want).max(0); s = want.std(0) + 1e-30; R[name] = dict(largest_difference=dict(zip(unit, map(float, d))), rms_of_the_beam=dict(zip(unit, map(float, s)))); print("@@", name, {k: "%.2e of rms %.3g" % (a, b) for k, a, b in zip(unit, d, s)}, flush=True)
U = ("x mm", "y mm", "px MeV/c", "py MeV/c", "K MeV")
def rows(a): return np.c_[a[:, 0], a[:, 1], a[:, 2], a[:, 3], np.sqrt((a[:, 2:5]**2).sum(1) + M * M) - M]
pc = 50.; p = beam(pc); K = np.sqrt((p[:, [1, 3, 5]]**2).sum(1) + 1) * M - M; zs = 2.
# drift
o, *_ = I.run(W / "drift", [], p, 0., dict(S=zs)); d = (zs - p[:, 4]) / p[:, 5]
match("drift 2 m", rows(o["S"]), np.c_[(p[:, 0] + p[:, 1] * d) * 1e3, (p[:, 2] + p[:, 3] * d) * 1e3, p[:, 1] * M, p[:, 3] * M, K], U)
# four-pole magnet: G = -K1 60/c T/m, exact per electron, hard edges
L = .168402; z0 = .5; K1 = 7.1711; G = -K1 * 60e6 / C
for h in (3e-12, 1.5e-12):
    w = 2 * h * C; I.quad_profile(W / "drift" / "x", L, w); (W / "quad").mkdir(exist_ok=True); I.quad_profile(W / "quad/rfdata101", L, w)
    o, *_ = I.run(W / "quad", [f"{L+w:.12g} 10 20 1 {z0-w/2:.12g} {G:.12g} 101 .015 0 0 0 0 0 0 0 /"], p, 0., dict(S=zs), dt=h)
    a = p.copy(); P = np.sqrt((p[:, [1, 3, 5]]**2).sum(1)) * M * 1e6; x, y = [], []
    def go(q, pq, k):
        q = q + pq / p[:, 5] * (z0 - p[:, 4]); s = pq / p[:, 5]; r = np.sqrt(np.abs(k)); c, sn = (np.cos(r * L), np.sin(r * L) / r) if k[0] > 0 else (np.cosh(r * L), np.sinh(r * L) / r)
        q, s = q * c + s * sn, -k * q * sn + s * c; return (q + s * (zs - z0 - L)) * 1e3, s * p[:, 5] * M
    k = K1 * 60e6 / (p[:, 5] * M * 1e6); xx, px = go(p[:, 0], p[:, 1], k); yy, py = go(p[:, 2], p[:, 3], -k); match(f"four-pole magnet, step {h*1e12} ps", rows(o["S"]), np.c_[xx, yy, px, py, K], U)
# solenoid: a field that is the same everywhere from 0.3 to 1.3 m: every electron turns on a circle, angle = e B t / (gamma m)
B = .1; r = np.linspace(0, .02, 5); z = np.linspace(0, 1., 11); a = np.zeros((11, 5, 2)); a[..., 1] = B
(W / "sol").mkdir(exist_ok=True); I.write_sol(W / "sol/1T7.T7", r, z, a)
for h in (1e-12, .5e-12):
    o, *_ = I.run(W / "sol", ["1.0 10 20 3 0.3 1.0 7 .015 0 0 0 0 0 /"], p, 0., dict(S=zs), dt=h)
    g = K / M + 1; x = p[:, 0] + p[:, 1] / p[:, 5] * (.3 - p[:, 4]); y = p[:, 2] + p[:, 3] / p[:, 5] * (.3 - p[:, 4]); kk = B * C / (M * 1e6); th = kk * 1. / p[:, 5]
    # dp/dt = -e v x B: px' = -k py/pz, py' = +k px/pz with k = eB/(mc)
    c, s = np.cos(th), np.sin(th); px, py = p[:, 1] * c - p[:, 3] * s, p[:, 1] * s + p[:, 3] * c
    x, y = x + (p[:, 1] * s - p[:, 3] * (1 - c)) / kk, y + (p[:, 1] * (1 - c) + p[:, 3] * s) / kk
    match(f"solenoid field 0.1 T over 1 m, step {h*1e12} ps", rows(o["S"]), np.c_[(x + px / p[:, 5] * .7) * 1e3, (y + py / p[:, 5] * .7) * 1e3, px * M, py * M, K], U)
# cavity: Ez = E cos(w t + f) the same everywhere over 0.4 m (Er = B = 0), electrons with no sideways momentum: dp/dt = -e E cos: exact
E = 20.; w = 2 * np.pi * 1.3e9; f = 200.; q = p.copy(); q[:, [1, 3]] = 0; (W / "cav").mkdir(exist_ok=True); I.write_rf(W / "cav/1T3.T7", r, np.linspace(0, .4, 11), np.stack([np.full((5, 11), E), np.zeros((5, 11)), np.zeros((5, 11))], -1))
from math import radians
def cav(q0):
    """the electron's own time in the field, by a fine sum of the exact p(t)"""
    g = np.sqrt(1 + q0[5]**2); t = (.3 - q0[4]) * g / (q0[5] * C); k = -E * 1e6 / (M * 1e6) * C / w; P0 = q0[5] - k * np.sin(w * t + radians(f)); n = 4000; zz = .3; h = .4 / C / n
    pz = lambda tt: P0 + k * np.sin(w * tt + radians(f)); v = lambda tt: C * pz(tt) / np.sqrt(1 + pz(tt)**2)
    while True:
        dz = h / 6 * (v(t) + 4 * v(t + h / 2) + v(t + h))
        if zz + dz >= .7: return pz(t + (.7 - zz) / v(t))
        zz += dz; t += h
want = np.array([cav(x) for x in q])
for h in (1e-12, .25e-12):
    o, *_ = I.run(W / "cav", [f"0.4 10 20 112 0.3 1.0 1.3e9 {f} 3 .015 0 0 0 0 0 /"], q, 0., dict(S=zs), dt=h); a = rows(o["S"])
    match(f"cavity field 20 MV/m over 0.4 m, step {h*1e12} ps", a[:, 4:], (np.sqrt(want**2 + 1) - 1)[:, None] * M, ("K MeV",))
(out / "exact.json").write_text(json.dumps(R, indent=1))
