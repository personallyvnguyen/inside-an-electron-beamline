"""nom.py OUT CHARGE_pC GENERATIONS: a straight machine's good setting: smallest emittance at YAG7 (mean of x and y), nothing lost, spot at YAG7 near a wanted size.
Differential evolution, 2,000 electrons on the coarse grid; the best then with 10,000 on the finer one"""
import sys, os, json, pathlib, multiprocessing as mp, numpy as np
import pocketbeam, common
OUT = pathlib.Path(sys.argv[1]); Q = float(sys.argv[2]); GEN = int(sys.argv[3]); big = Q > 5000
B = dict(laser_sigma_mm=(3.5, 7.) if big else (.5, 2.2), laser_length_ps=(4., 14.) if big else (2., 12.), Gun_phid=(-20., 15.), SolM_current=(330., 540.) if big else (300., 480.),
         SolL1_current=(0., 150.), SolL2_current=(0., 150.), SolL4_current=(0., 150.), DQ4_K1=(-3., 3.), DQ5_K1=(-3., 3.), DQ6_K1=(-3., 3.), DQ7_K1=(-3., 3.))
N = list(B); lo, hi = np.array(list(B.values())).T
def knobs(u): return {**common.ON, 'charge_pC': Q, **dict(zip(N, (lo + np.clip(u, 0, 1) * (hi - lo)).tolist()))}
def score(m, want):
    a = m['YAG7']
    if a['kept'] < .3 or 'ex' not in a: return 50 + 10 * (1 - a['kept'])
    s = max(a['sx'], a['sy']); f = max(m[c].get('sx', 99) for c in ('YAG1', 'YAG2', 'YAG3', 'YAG4'))
    return np.log(common.geo(a)) + 25 * max(0, .999 - a['kept']) + .5 * max(0, np.log(s / want))**2 + .5 * max(0, np.log(f / (7. if big else 3.)))**2
WANT = 2.5 if big else .5
def one(u): return score(pocketbeam.run(knobs(u))['at'], WANT)
def fine(u): return pocketbeam.run(knobs(u), n=10000, grid=2)['at']
def init(): pocketbeam.use_machine(common.PIPE)
if __name__ == '__main__':
    g = np.random.default_rng(1); NP = 64
    with mp.get_context('fork').Pool(int(os.environ['LANES']), init) as p:
        X = g.random((NP, len(N))); F = np.array(p.map(one, X, chunksize=1))
        for i in range(GEN):
            b = X[np.argsort(F)[:8]]; T = X.copy()
            for j in range(NP):
                r = g.choice(NP, 2, replace=False); fz = g.uniform(.4, .9); v = X[j] + fz * (b[g.integers(8)] - X[j]) + fz * (X[r[0]] - X[r[1]]); c = g.random(len(N)) < .8; T[j][c] = v[c]
            T = np.where((T < 0) | (T > 1), g.random(T.shape) * .2 + .8 * np.clip(T, 0, 1) if i < GEN // 2 else np.clip(T, 0, 1), T); f = np.array(p.map(one, T, chunksize=1)); w = f < F; X[w], F[w] = T[w], f[w]
            if i % 10 == 9: print('@@', i + 1, round(F.min(), 4), round(np.median(F), 3), {k: round(v, 2) for k, v in knobs(X[F.argmin()]).items() if k in N}, flush=True)
        o = np.argsort(F)[:3]; R = p.map(fine, X[o], chunksize=1)
    (OUT / f'q{Q:g}.json').write_text(json.dumps([dict(k=knobs(X[a]), f=float(F[a]), at=r) for a, r in zip(o, R)], indent=1))
    for a, r in zip(o, R): print('@@ BEST', round(F[a], 4), {c: {x: round(r[c].get(x, 0), 3) for x in ('kept', 'sx', 'sy', 'ex', 'ey', 'K', 'L')} for c in ('YAG1', 'YAG4', 'YAG7')}, flush=True)
