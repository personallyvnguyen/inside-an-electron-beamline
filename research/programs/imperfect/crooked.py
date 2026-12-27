"""crooked.py OUT NOMFILE CHARGE: point 2: 100 random machines for each size of the errors, nothing mended: what arrives at YAG7 and what it costs"""
import sys, os, json, pathlib, multiprocessing as mp, numpy as np
import pocketbeam, common, machine
OUT = pathlib.Path(sys.argv[1]); Q = float(sys.argv[3]); K = json.load(open(sys.argv[2]))[f'{Q:g}']; N = 100; P = int(os.environ.get('NP', 4000))
SETS = [(d, t) for d in (0., .1, .3, 1.) for t in (0., .1, .5) if d or t]
def one(a):
    d, t, i, part = a; mis, beam, s = machine.machine(i, d, t)
    if part == 'beam': mis = {}
    elif part == 'magnets': beam = {}
    elif part == 'solenoids': beam = {}; mis = {p: v for p, v in mis.items() if p[:3] == 'Sol'}
    elif part == 'linacs': beam = {}; mis = {p: v for p, v in mis.items() if p[0] == 'L'}
    elif part == 'quads': beam = {}; mis = {p: v for p, v in mis.items() if p[:2] == 'DQ'}
    r = pocketbeam.run({**K, **beam}, n=P, mis=mis); l = r['lost']; l = l[np.isfinite(l)]
    return dict(d=d, t=t, i=i, part=part, at={c: r['at'][c] for c in ('YAG1', 'YAG4', 'YAG7')}, lost=np.histogram(l, [0, 3000, 6300, 9525, 11373, 12500, 14500, 17000, 18000])[0].tolist())
def init(): pocketbeam.use_machine(common.PIPE)
if __name__ == '__main__':
    jobs = [(d, t, i, 'all') for d, t in SETS for i in range(N)] + [(.3, .1, i, p) for p in ('beam', 'magnets', 'solenoids', 'linacs', 'quads') for i in range(N)]
    with mp.get_context('fork').Pool(int(os.environ['LANES']), init) as p:
        z = p.apply(one, ((0., 0., 0, 'all'),)); R = p.map(one, jobs, chunksize=4)
    (OUT / f'q{Q:g}.json').write_text(json.dumps(dict(k=K, straight=z, runs=R))); q = lambda v, a: round(float(np.percentile(v, a)), 3)
    e0 = common.geo(z['at']['YAG7']); print('@@ STRAIGHT', Q, z['at']['YAG7'])
    for d, t, w in [(d, t, 'all') for d, t in SETS] + [(.3, .1, p) for p in ('beam', 'magnets', 'solenoids', 'linacs', 'quads')]:
        S = [r['at']['YAG7'] for r in R if (r['d'], r['t'], r['part']) == (d, t, w)]; k = np.array([s['kept'] for s in S]) / z['at']['YAG7']['kept']; E = [common.geo(s) / e0 for s, v in zip(S, k) if v > .99]
        print('@@', w, d, t, 'machines with 99 / 90 / 50 % of the beam', int((k > .99).sum()), int((k > .9).sum()), int((k > .5).sum()), 'emittance over straight 10 50 90 %', [q(E, a) for a in (10, 50, 90)] if len(E) > 4 else None, 'spot off axis rms mm', round(float(np.sqrt(np.mean([s.get('x', np.nan)**2 + s.get('y', np.nan)**2 for s in S if 'x' in s]))), 2), flush=True)
