"""qfit.py OUT NOMFILE SCANS.json: the fits of qscan.py's scans: a perfect measurement, each error alone, all together (60 draws), twelve crooked machines"""
import sys, os, json, pathlib, multiprocessing as mp, numpy as np
sys.argv = [sys.argv[0], sys.argv[1], sys.argv[2], sys.argv[3]]; import qscan as Q
OUT = pathlib.Path(sys.argv[1]); S = json.load(open(sys.argv[3]))['scans']; OFF = dict(noise=0., scale=0., kcal=0., ecal=0., length=0.)
def one(a):
    i, kw, seed = a; s = S[i]
    try: r = Q.fits(s['seen'], s['true'], s['pair'], float(s['charge']), None if seed is None else np.random.default_rng(seed), **kw)
    except Exception as e: return dict(i=i, error=repr(e)[:100])
    return None if r is None else dict(i=i, points=r['points'], **{m: [[v.tolist() for v in p[:2]] + [float(p[2])] for p in r[m]] for m in ('textbook', 'push')})
if __name__ == '__main__':
    J = []; ND = int(os.environ.get('ND', 60)); W = {'perfect': (OFF, 1), 'noise 2 % a size': ({**OFF, 'noise': .02}, ND), 'screen scale 2 %': ({**OFF, 'scale': .02}, ND), 'magnet 1 %, energy 0.5 %': ({**OFF, 'kcal': .01, 'ecal': .005}, ND), 'bunch length 10 %': ({**OFF, 'length': .1}, ND), 'all': ({}, ND)}
    for i, s in enumerate(S):
        if s['seed'] < 0: J += [(n, (i, kw, None if n == 'perfect' else d)) for n, (kw, m) in W.items() for d in range(m)]
        else: J += [('crooked', (i, {}, 500 + s['seed']))]
    with mp.get_context('fork').Pool(int(os.environ['LANES'])) as p: R = p.map(one, [j for _, j in J], chunksize=2)
    G = {}
    for (n, a), r in zip(J, R): G.setdefault((S[a[0]]['charge'], S[a[0]]['pair'], n), []).append((S[a[0]]['true'], r))
    T = []
    for (q, pr, n), v in G.items():
        v = [(t, r) for t, r in v if r and 'error' not in r]
        if not v: print('@@', q, pr, n, 'no fit'); continue
        d = dict(charge=q, pair=pr, errors=n, fits=len(v), points=v[0][1]['points'], true=[[t[a + 'xy'[w]] for a in 'eabg'] for w in (0, 1) for t in (v[0][0],)])
        for m in ('textbook', 'push'):
            f = np.array([[[r[m][w][0][c] / t[('e', 'a', 'b', 'g')[c] + 'xy'[w]] if c != 1 else r[m][w][0][1] - t['a' + 'xy'[w]] for c in range(4)] for w in (0, 1)] for t, r in v], float); e = np.array([[r[m][w][1][0] / r[m][w][0][0] for w in (0, 1)] for _, r in v], float)
            ok = np.isfinite(f[:, :, 0]); E = np.where(ok, f[:, :, 0], np.nan); d[m] = dict(emit=np.nanmean(E, 0).tolist(), emit_std=np.nanstd(E, 0).tolist(), bar=np.nanmedian(e, 0).tolist(), nofit=int((~ok).any(1).sum()), dalpha=np.nanmean(f[:, :, 1], 0).tolist(), beta=np.nanmean(f[:, :, 2], 0).tolist(), beta_std=np.nanstd(f[:, :, 2], 0).tolist(), gamma=np.nanmean(f[:, :, 3], 0).tolist(), chi=float(np.median([r[m][w][2] for _, r in v for w in (0, 1)])),
                inside=float(np.nanmean(np.abs(E - 1) < 2 * e * E)))
        T.append(d); g = lambda x: [round(float(u), 3) for u in x]; print('@@', q, pr, n, d['fits'], '|', ' | '.join(f"{m}: emittance over true {g(d[m]['emit'])} +- {g(d[m]['emit_std'])} bar {g(d[m]['bar'])} beta {g(d[m]['beta'])} dalpha {g(d[m]['dalpha'])} chi2 {d[m]['chi']:.2f} true inside 2 bars {d[m]['inside']:.2f} none {d[m]['nofit']}" for m in ('textbook', 'push')), flush=True)
    (OUT / 'fits.json').write_text(json.dumps(T))
