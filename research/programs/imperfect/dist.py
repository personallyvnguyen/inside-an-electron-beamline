"""Start bunches: rows of x [mm], px [m c], y, py, z, pz, t0 [mm/c] for Pocketbeam (and RF-Track). Every spot has the same rms size in x and y (mean of both), every flash the same rms length,
so that only the shape differs. g: random numbers of the draw; the smooth parts come from a shifted quasi-random sequence, which keeps the noise of few electrons low"""
import numpy as np
MASS = 510998.95069; C = .299792458
def halton(n, b, s):
    i = np.arange(20, n + 20); f, r = 1., np.zeros(n)
    while i.any(): f /= b; r += f * (i % b); i = i // b
    return (r + s) % 1
def spot(kind, n, g):
    """radii in units of a hard edge or of sigma; scaled to rms 1 at the end"""
    from scipy.special import ndtri
    u, w = halton(n, 2, g.random()), halton(n, 3, g.random()); a = 2 * np.pi * w
    if kind == 'gauss': r = np.sqrt(-2 * np.log(1 - u * (1 - np.exp(-8))))  # cut at 4 sigma
    elif kind == 'cutgauss': r = np.sqrt(-2 * np.log(1 - u * (1 - np.exp(-.5))))  # cut at 1 sigma
    elif kind == 'ring': r = np.sqrt(.36 + .64 * u)  # inner radius 0.6 of the outer
    else: r = np.sqrt(u)
    x, y = r * np.cos(a), r * np.sin(a)
    if kind.startswith(('holes', 'side', 'patch')):
        k, _, d = kind.partition(':'); d = float(d or .5)
        # the brightness wanted at each place; electrons are thrown away until it is that
        m = 14; X, Y = [], []; q = 0
        if k == 'holes':  # six round holes, each a quarter of the radius, with d of the light gone
            c = np.sqrt(g.random(6)) * .85; b = g.random(6) * 2 * np.pi; cx, cy = c * np.cos(b), c * np.sin(b)
            I = lambda x, y: np.prod([1 - d * np.exp(-((x - p) ** 2 + (y - s) ** 2) / (2 * .18**2)) for p, s in zip(cx, cy)], 0)
        elif k == 'side':  # one side brighter: 1 + d at one edge, 1 - d at the other
            b = g.random() * 2 * np.pi; I = lambda x, y: (1 + d * (x * np.cos(b) + y * np.sin(b))) / (1 + d)
        else:  # patches: a random pattern of about a quarter of the spot's radius, rms d
            kx, ky, ph = g.normal(size=60) * 4., g.normal(size=60) * 4., g.random(60) * 2 * np.pi
            I = lambda x, y: np.clip(1 + d * np.sqrt(2 / 60) * np.cos(np.multiply.outer(x, kx) + np.multiply.outer(y, ky) + ph).sum(-1), 0, 1 + 3 * d) / (1 + 3 * d)
        N = m * n; r = np.sqrt(halton(N, 2, g.random())); a = 2 * np.pi * halton(N, 3, g.random()); x, y = r * np.cos(a), r * np.sin(a)
        ok = np.flatnonzero(halton(N, 17, g.random()) < I(x, y))
        assert len(ok) >= n, (kind, len(ok), n); x, y = x[ok[:n]], y[ok[:n]]
    s = np.sqrt((x**2 + y**2).mean() / 2) if kind != 'side' and not kind.startswith(('holes', 'side', 'patch')) else .5
    return x / s, y / s  # uneven spots keep the radius of the even one: the laser's opening is the same
def flash(kind, n, g, rms):
    """times [ps], rms the wanted length"""
    from scipy.special import ndtri
    u = halton(n, 5, g.random())
    if kind == 'gauss': t = ndtri(np.clip(u, .0013, .9987))
    elif kind == 'flat1ps':  # half height at +- L/2, each edge falls from 90 to 10 percent in 1 ps
        L = rms * np.sqrt(12); e = 1 / 2.197; q = np.linspace(-L / 2 - 4, L / 2 + 4, 4001); h = 1 / (1 + np.exp((np.abs(q) - L / 2) / (e / 2))); c = np.cumsum(h); t = np.interp(u, (c - c[0]) / (c[-1] - c[0]), q)
    elif kind == 'pulses':  # four short pulses, 0.6 ps rms each, their brightness random by 15 percent rms, evenly apart
        w = np.clip(1 + .15 * g.normal(size=4), .3, None); w = w / w.sum(); d = rms / np.sqrt(1.25); i = np.searchsorted(np.cumsum(w), u, side='right').clip(0, 3); t = (i - 1.5) * d + .6 * ndtri(np.clip(halton(n, 19, g.random()), .002, .998))
    else:  # the usual plateau with edges of 0.3 ps
        L = rms * np.sqrt(12); q = np.linspace(-L / 2 - 1, L / 2 + 1, 4001); h = 1 / (1 + np.exp(np.clip(2 * (2 * np.abs(q) - L) / .3, -60, 60))); c = np.cumsum(h); t = np.interp(u, (c - c[0]) / (c[-1] - c[0]), q)
    return (t - t.mean()) * (rms / t.std())
def bunch(n, g, sigma, rms_ps, sp='even', fl='plateau', mte=.41, dx=0., dy=0.):
    """mte: the mean energy of the motion along the cathode [eV]; three-step model as Pocketbeam's own bunch, its excess energy 3 mte"""
    x, y = spot(sp, n, g); t = flash(fl, n, g, rms_ps); ex = 3 * mte / MASS; s, f = np.sqrt(halton(n, 7, g.random())), halton(n, 11, g.random()); q = 2 * np.pi * halton(n, 13, g.random())
    e, l = ex * s * f, ex * s * (1 - f); p = np.sqrt(e * (e + 2)); c = lambda v: v
    return np.stack([x * sigma + dx, p * np.cos(q), y * sigma + dy, p * np.sin(q), np.zeros(n), np.sqrt(l * (l + 2)), t * C], 1)
