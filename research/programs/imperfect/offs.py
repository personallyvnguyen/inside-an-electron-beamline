"""offs.py OUT: every part of the line moved and turned, one at a time and all together, in RF-Track 2.7.3 (the magnets behind YAG4: offs2.py) and in Pocketbeam, without
charge and with the same 400 start electrons, solenoids to first order as RF-Track has them: the middle of the spot at each screen"""
import sys, os, json, pathlib, subprocess, multiprocessing as mp, numpy as np
import reflib
OUT = pathlib.Path(sys.argv[1]); KEYS = ('dx_mm', 'dy_mm', 'dz_mm', 'roll_mrad', 'pitch_mrad', 'yaw_mrad')
K = dict(charge_pC=1e-4, laser_sigma_mm=.5, laser_x_mm=.7, laser_y_mm=-.4, SolBF_current=550., SolM_current=405., SolL1_current=40., SolL2_current=30., SolL4_current=40., L4_P_actual=.5,
         DT1_strength_x=.03, DT3_strength_y=.06, DT5_strength_x=-.05, DT8_strength_x=.06, DT8_strength_y=-.05, DT12_strength_y=.05,
         DQ1_K1=1.5, DQ2_K1=-1., DQ4_K1=2., DQ5_K1=-3., DQ8_K1=1.)
STEP = dict(dx_mm=1., dy_mm=1., dz_mm=5., roll_mrad=50., pitch_mrad=2., yaw_mrad=2.)
def cases():
    yield 'base', {}
    for p in ('L1', 'L2', 'L4', 'L5', 'SolBF', 'SolM', 'SolL1', 'SolL2', 'SolL4'):
        for a in KEYS:
            if a == 'roll_mrad' and p[:2] != 'DQ': continue
            yield f'{p}.{a}', {p: {a: STEP[a]}}
    for p in ('DT1', 'DT3', 'DT5'):
        for a in ('dx_mm', 'dz_mm', 'roll_mrad', 'yaw_mrad'): yield f'{p}.{a}', {p: {a: STEP[a]}}
    g = np.random.default_rng(3); parts = [f'L{i}' for i in range(1, 7)] + ['SolBF', 'SolM', 'SolL1', 'SolL2', 'SolL4'] + [f'DQ{i}' for i in range(1, 11)] + ['DT1', 'DT3', 'DT5', 'DT8', 'DT12']
    for i in range(6): yield f'all{i}', {p: {a: float(g.normal() * s) for a, s in zip(KEYS, (.3, .3, 1, .5, .5, .5))} for p in parts}
def go(c):
    nm, mis = c; f = OUT / f'{nm}.json'
    if f.exists(): return nm, 'there'
    j = dict(id=nm, k=K, n=400, mis=mis, sc=dict(grid=(16, 16, 32)), vol=dict(dt_mm=.1, odeint_algorithm='rk2', odeint_epsabs=1e-9, sc_dt_mm=50., emission_nsteps=20))
    try:
        t, base = reflib.twin(j, 1); k = {**base, **K}; t._cache.clear(); t._zone1_set = None
        def on():
            for a, v in j['vol'].items(): setattr(t._zone1.simulator.beamline, a, v)
        t.on_track = on; t.run(k, 'YAG7'); b = reflib.bunches(t); M = reflib.M
        q = np.asarray(t._zone1.simulator.initial_bunch.get_phase_space('%X %Px %Y %Py %Z %Pz %m %Q %N %t0')); tx = f.with_suffix('.txt')
        np.savetxt(tx, np.c_[q[:, 0], q[:, 1] / M, q[:, 2], q[:, 3] / M, q[:, 4], q[:, 5] / M, q[:, 9]], '%.10g')
        line = ' '.join(f'{a}={v}' for a, v in k.items()) + ''.join(f' move={p},' + ','.join(str(v.get(a, 0.)) for a in KEYS) for p, v in mis.items())
        r = subprocess.run(['./fast_twin', f'bunch={tx}', 'space_charge=0', 'first_order=1'], input=line + '\n', capture_output=True, text=True, timeout=300)
        ours = json.loads(r.stdout)['at']; tx.unlink()
        d = {s: dict(rf=[m[a] for a in ('n', 'x', 'y', 'sx', 'sy')], pb=[ours[s][i] for i in (0, 2, 3, 4, 5)]) for s, m in ((s, reflib.moments(v)) for s, v in b.items())}
        f.write_text(json.dumps(dict(id=nm, mis=mis, at=d))); return nm, 'done'
    except Exception as e: return nm, repr(e)[:200]
if __name__ == '__main__':
    L = int(os.environ['LANES'])
    with mp.get_context('fork').Pool(L, maxtasksperchild=8) as p:
        for r in p.imap_unordered(go, sorted(cases(), key=lambda c: c[0][:3] not in ('bas', 'all'))): print('@@', *r, flush=True)
    R = {f.stem: json.loads(f.read_text())['at'] for f in OUT.glob('*.json')}; B = R['base']
    print('@@ SUM id, screen of the largest difference, shift RF-Track x y, shift ours x y, spot sizes RF / ours')
    for n in [c[0] for c in cases() if c[0] in R]:
        a = R[n]; w = max(a, key=lambda s: max(abs((a[s]['rf'][i] - B[s]['rf'][i]) - (a[s]['pb'][i] - B[s]['pb'][i])) for i in (1, 2))); q = a[w]
        s = lambda o: [round(q[o][i] - B[w][o][i], 4) for i in (1, 2)]
        print('@@', n, w, s('rf'), s('pb'), [round(v, 3) for v in q['rf'][3:] + q['pb'][3:]], q['rf'][0], q['pb'][0])
