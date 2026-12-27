"""qscan.py OUT NOMFILE: point 4: a scan of one four-pole magnet with a screen behind it, as people do it: sizes with noise and errors, fitted (a) with the textbook's matrix, which leaves the electrons' push out,
(b) with the push in the model (rms envelope equations in x and y, the bunch's length and charge known), beside the true beam at the magnet's entrance"""
import sys, os, json, pathlib, multiprocessing as mp, numpy as np
from scipy.optimize import least_squares
import pocketbeam, common, machine
OUT = pathlib.Path(sys.argv[1]); NOM = json.load(open(sys.argv[2])); N = 10000
PAIR = {'DQ4 YAG5': ('DQ4_K1', 2135.251, 'YAG5', 5111.75), 'DQ7 YAG7': ('DQ7_K1', 2925.699, 'YAG7', 6419.85)}; LQ = .168402; KS = np.linspace(-3, 3, 13); Z2 = 11372.85
def base(q):
    k = dict(NOM[q] if q in NOM else {**NOM['1000'], 'charge_pC': float(q)}); return {**k, **{f'DQ{i}_K1': 0. for i in range(1, 11)}}
def tracked(a):
    q, pair, K, seed = a; kn, *_ , scr, _ = PAIR[pair]; mis, beam = {}, {}
    if seed >= 0: mis, beam, _ = machine.machine(seed, .3, .1)
    return pocketbeam.run({**base(q), kn: K, **beam}, n=N, grid=2, mis=mis)['at'][scr]
def entrance(a):
    q, pair, seed = a; mis, beam = {}, {}
    if seed >= 0: mis, beam, _ = machine.machine(seed, .3, .1)
    return pocketbeam.run({**base(q), **beam}, n=N, grid=2, mis=mis)['at']['YAG5']  # this process has YAG5 at the magnet's entrance
def init(): pocketbeam.use_machine(common.PIPE)
def init_at(z): pocketbeam.use_machine(common.PIPE + f'screen YAG5 at {Z2 + z}\n')
# ---- the two fits; lengths m, sizes mm, slopes mrad
def mats(k, D):
    w = np.sqrt(abs(k)) + 1e-9; f = np.array([[np.cos(w * LQ), np.sin(w * LQ) / w], [-w * np.sin(w * LQ), np.cos(w * LQ)]]); d = np.array([[np.cosh(w * LQ), np.sinh(w * LQ) / w], [w * np.sinh(w * LQ), np.cosh(w * LQ)]]); L = np.array([[1, D], [0, 1]])
    return (L @ f, L @ d) if k > 0 else (L @ d, L @ f)
def twiss(S, bg):
    e2 = S[0] * S[2] - S[1]**2; e = np.sqrt(e2) if e2 > 0 else np.nan; return np.array([e * bg, -S[1] / e, S[0] / e, S[2] / e])
def textbook(k, D, sx, sy, bg, rel):
    """-> x's and y's {normalized emittance mm mrad, alpha, beta m, gamma 1/m}, each with its error bar from the scatter about the fit"""
    r = []
    for a, s in ((0, sx), (1, sy)):
        M = np.array([mats(q, D)[a][0] for q in k]); A = np.c_[M[:, 0]**2, 2 * M[:, 0] * M[:, 1], M[:, 1]**2]; w = 1 / (2 * rel * s**2); S, *_ = np.linalg.lstsq(A * w[:, None], s**2 * w, rcond=None); C = np.linalg.inv((A * w[:, None]).T @ (A * w[:, None])); chi = (((A @ S - s**2) * w)**2).sum() / max(len(k) - 3, 1); C *= max(chi, 1)
        t = twiss(S, bg); J = np.array([(twiss(S + h, bg) - twiss(S - h, bg)) / 2e-4 / np.abs(S[i]) for i, h in enumerate(np.diag(1e-4 * np.abs(S)))]); r.append((t, np.sqrt(np.einsum('ij,ik,kj->j', J, C, J)), chi))
    return r
def envelope(p, k, D, kp):
    """p: ln emittance (geometric), alpha, ln beta in x, the same in y; kp: the push's 2 I / (I_A (beta gamma)^3), without size; -> sizes [mm] at the screen for all strengths k at once"""
    ex, ey, bx, by = np.exp(p[0]), np.exp(p[3]), np.exp(p[2]), np.exp(p[5]); n = len(k); u = np.array([np.full(n, np.sqrt(ex * bx)), np.full(n, -p[1] * np.sqrt(ex / bx)), np.full(n, np.sqrt(ey * by)), np.full(n, -p[4] * np.sqrt(ey / by))]); kp = kp * 1e6
    def f(u, k): s = kp / (2 * (u[0] + u[2])); return np.array([u[1], -k * u[0] + s + ex**2 / u[0]**3, u[3], k * u[2] + s + ey**2 / u[2]**3])
    for L, q, m in ((LQ, k, 12), (D, 0 * k, 90)):
        h = L / m
        for _ in range(m):
            a = f(u, q); b = f(u + h / 2 * a, q); c = f(u + h / 2 * b, q); d = f(u + h * c, q); u = u + h / 6 * (a + 2 * b + 2 * c + d); u[0] = np.maximum(u[0], 1e-3); u[2] = np.maximum(u[2], 1e-3)
    return u[0], u[2]
def withpush(k, D, sx, sy, bg, rel, I, start):
    kp = 2 * I / 17045. / bg**3; best = None
    def res(p): a, b = envelope(p, k, D, kp); return np.nan_to_num(np.r_[np.log(a / sx), np.log(b / sy)] / rel, nan=1e3)
    for st in start:
        try: r = least_squares(res, st, x_scale=[.3, 1, .5, .3, 1, .5], max_nfev=60)
        except Exception: continue
        if best is None or r.cost < best.cost: best = r
    r = best; chi = 2 * r.cost / max(2 * len(k) - 6, 1); C = np.linalg.pinv(r.jac.T @ r.jac) * max(chi, 1); o = []
    for j in (0, 3):
        g = lambda p: np.array([np.exp(p[j]) * bg, p[j + 1], np.exp(p[j + 2]), (1 + p[j + 1]**2) / np.exp(p[j + 2])]); J = np.array([(g(r.x + h) - g(r.x - h)) / 2e-4 for h in np.eye(6) * 1e-4]); o.append((g(r.x), np.sqrt(np.einsum('ij,ik,kj->j', J, C, J)), chi))
    return o
def fits(S, E, pair, Q, g=None, noise=.02, scale=.02, kcal=.01, ecal=.005, length=.1, shots=3):
    """S: what the screen would show without errors; g: random numbers, None for a perfect measurement"""
    kn, z, scr, zs = PAIR[pair]; D = (zs - z) * 1e-3 - LQ; pc = np.sqrt((E['K'] + .51099895)**2 - .51099895**2); n = (lambda *a: g.normal(size=a)) if g is not None else (lambda *a: np.zeros(a)); u = n(6)
    ok = np.array([s['kept'] > .98 * E['kept'] and 'sx' in s for s in S]); sx, sy = (np.array([s[a] for s, o in zip(S, ok) if o]) for a in ('sx', 'sy')); m = len(sx)
    if m < 6: return None
    sx = sx * (1 + scale * u[0]) * (1 + noise * n(shots, m)).mean(0); sy = sy * (1 + scale * u[1]) * (1 + noise * n(shots, m)).mean(0)
    pm = pc * (1 + ecal * u[3]); k = KS[ok] * (1 + kcal * u[2]) * 60 / pm; bg = pm / .51099895; I = Q * E['kept'] * 1e-12 / (np.sqrt(12) * E['L'] * (1 + length * u[4]) * 1e-12); rel = max(noise / np.sqrt(shots), .005)
    a = textbook(k, D, sx, sy, bg, rel); st = []
    for f in (1., .5, .2):
        v = []
        for t, _, _ in a: e = t[0] / bg if np.isfinite(t[0]) else .05; v += [np.log(e * f), float(np.clip(np.nan_to_num(t[1] * f), -20, 20)), np.log(abs(t[2]) / f if np.isfinite(t[2]) else 10.)]
        st.append(v)
    true = lambda e, w: [np.log(E['e' + w] / bg * 1.5), 0., np.log(E['b' + w])]
    st.append([np.log(.03), 0., np.log(10.)] * 2); b = withpush(k, D, sx, sy, bg, rel, I, st); return dict(textbook=a, push=b, points=m)
if __name__ == '__main__':
    L = int(os.environ['LANES']); QS = ['100', '1000', '50000']; SEEDS = [-1] + list(range(5)); jobs = [(q, p, float(k), s) for q in QS for p in PAIR for s in SEEDS for k in KS]
    with mp.get_context('fork').Pool(L, init) as p: S = p.map(tracked, jobs, chunksize=2)
    E = {}
    for p, (_, z, _, _) in PAIR.items():
        jj = [(q, p, s) for q in QS for s in SEEDS]
        with mp.get_context('fork').Pool(L, init_at, (z,)) as w: E.update(zip(jj, w.map(entrance, jj, chunksize=1)))
    raw = {}
    for j, r in zip(jobs, S): raw.setdefault((j[0], j[1], j[3]), []).append(r)
    json.dump(dict(K=KS.tolist(), scans=[dict(charge=q, pair=p, seed=s, true=E[q, p, s], seen=raw[q, p, s]) for q, p, s in raw]), open(OUT / 'scans.json', 'w')); print('@@ tracked', len(jobs), flush=True)
