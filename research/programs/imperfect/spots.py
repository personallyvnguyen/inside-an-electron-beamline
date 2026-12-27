"""spots.py OUT NOMFILE CHARGE: point 1: other laser spots, flashes, directions and places on the cathode at the straight machine's setting (nothing set again), 12 random draws each, 10,000 electrons, grid 32x32x64"""
import sys, os, json, pathlib, multiprocessing as mp, numpy as np
import pocketbeam, common, dist
OUT = pathlib.Path(sys.argv[1]); Q = float(sys.argv[3]); K = json.load(open(sys.argv[2]))[f'{Q:g}']; ND = int(os.environ.get('ND', 12)); N = int(os.environ.get('NP', 10000))
CASES = {'evenly filled': {}, 'Gaussian': dict(sp='gauss'), 'Gaussian cut at 1 sigma': dict(sp='cutgauss'), 'ring': dict(sp='ring'), 'six holes, half dark': dict(sp='holes:.5'), 'six holes, dark': dict(sp='holes:1'),
         'one side brighter, 25 %': dict(sp='side:.25'), 'one side brighter, 50 %': dict(sp='side:.5'), 'patches, 20 % rms': dict(sp='patch:.2'), 'patches, 50 % rms': dict(sp='patch:.5'),
         'flash Gaussian': dict(fl='gauss'), 'flash flat, 1 ps edges': dict(fl='flat1ps'), 'flash of four pulses': dict(fl='pulses'),
         'directions 0.2 eV': dict(mte=.2), 'directions 0.6 eV': dict(mte=.6), 'directions 1 eV': dict(mte=1.), **{f'off centre {r} mm': dict(r=r) for r in (.2, .5, 1., 2.)},
         'shot to shot': dict(jit=1), 'untidy: patches 50 %, Gaussian flash, 1 eV, 0.5 mm off': dict(sp='patch:.5', fl='gauss', mte=1., r=.5)}
def rms_ps():
    L, e = K['laser_length_ps'], K.get('laser_rise_ps', .3); q = np.linspace(-L, L, 20001); h = 1 / (1 + np.exp(np.clip(2 * (2 * np.abs(q) - L) / e, -60, 60))); return float(np.sqrt((h * q * q).sum() / h.sum()))
def one(a):
    c, i = a; o = dict(CASES[c]); g = np.random.default_rng(100 * i + 7); r = o.pop('r', 0.); jit = o.pop('jit', 0); b = g.random() * 2 * np.pi; k = dict(K); s = k['laser_sigma_mm']; m = 1.
    if jit:  # what may change from shot to shot, our guess: charge 2 %, spot 1 %, place 0.05 mm, gun phase 0.3 deg, each cavity 0.1 % in field and 0.3 deg for L1, L2
        k['charge_pC'] *= 1 + .02 * g.normal(); m = 1 + .01 * g.normal(); r = .05 * np.hypot(*g.normal(size=2)); k['Gun_phid'] += .3 * g.normal(); k['L1_phid'] = .3 * g.normal(); k['L2_phid'] = .3 * g.normal()
        for j in range(1, 7): k[f'L{j}_P_actual'] = k.get(f'L{j}_P_actual', 1.) * (1 + .002 * g.normal())
    row = dist.bunch(N, g, s * m, rms_ps(), dx=r * np.cos(b), dy=r * np.sin(b), **{'mte': (4.73 - k.get('work_function_eV', 3.5)) / 3, **o})
    t = pocketbeam.run(k, rows=row, grid=2); return dict(case=c, draw=i, at={x: t['at'][x] for x in ('YAG1', 'YAG4', 'YAG7')})
def init(): pocketbeam.use_machine(common.PIPE)
VAL = dict(emit=lambda a: common.geo(a), ex=lambda a: a['ex'], ey=lambda a: a['ey'], size=lambda a: np.sqrt((a['sx']**2 + a['sy']**2) / 2), sx=lambda a: a['sx'], sy=lambda a: a['sy'], energy=lambda a: a['K'],
           alpha_x=lambda a: a['ax'], beta_x=lambda a: a['bx'], gamma_x=lambda a: a['gx'], alpha_y=lambda a: a['ay'], beta_y=lambda a: a['by'], gamma_y=lambda a: a['gy'], lost_percent=lambda a: 100 * (1 - a['kept']))
if __name__ == '__main__':
    with mp.get_context('fork').Pool(int(os.environ['LANES']), init) as p:
        R = []
        for r in p.imap_unordered(one, [(c, i) for c in CASES for i in range(ND)], chunksize=1): R.append(r); len(R) % 40 == 0 and print('@@', len(R), flush=True)
    T = {c: {s: {v: (lambda x: dict(mean=float(x.mean()), std=float(x.std(ddof=1)), se=float(x.std(ddof=1) / len(x)**.5), n=len(x)))(np.array([f(r['at'][s]) for r in R if r['case'] == c and 'ex' in r['at'][s]])) for v, f in VAL.items()} for s in ('YAG1', 'YAG4', 'YAG7')} for c in CASES}
    (OUT / f'q{Q:g}.json').write_text(json.dumps(dict(k=K, n=N, draws=ND, table=T, runs=R))); b = T['evenly filled']
    for c in CASES: print('@@', c, '|', ' | '.join(f"{s} em {(e := T[c][s]['emit'])['mean']:.3f} +- {e['std']:.3f} (se {e['se']:.3f}) {100 * (e['mean'] / b[s]['emit']['mean'] - 1):+.1f} % size {T[c][s]['size']['mean']:.3f} lost {T[c][s]['lost_percent']['mean']:.2f}" for s in T[c]), flush=True)
