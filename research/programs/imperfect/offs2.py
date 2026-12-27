"""offs2.py OUT: as offs.py for the magnets behind YAG4 only: RF-Track's lattice alone, from the beam that its twin has at YAG4"""
import sys, os, json, pathlib, subprocess, numpy as np
import reflib, offs
OUT = pathlib.Path(sys.argv[1]); K = offs.K; KEYS = offs.KEYS; M = reflib.M
import RF_Track as rft
j = dict(id='base', k=K, n=400, mis={}, sc=dict(grid=(16, 16, 32)), vol=dict(dt_mm=.1, odeint_algorithm='rk2', odeint_epsabs=1e-9, sc_dt_mm=50., emission_nsteps=20))
t, base = reflib.twin(j, int(os.environ['LANES'])); k = {**base, **K}
def on():
    for a, v in j['vol'].items(): setattr(t._zone1.simulator.beamline, a, v)
t.on_track = on; t.run(k, 'YAG7'); b0 = reflib.bunches(t); a = b0['YAG4']; B = t._zone2.simulator.beamline
q = np.asarray(t._zone1.simulator.initial_bunch.get_phase_space('%X %Px %Y %Py %Z %Pz %m %Q %N %t0')); tx = OUT / 'b0.txt'
np.savetxt(tx, np.c_[q[:, 0], q[:, 1] / M, q[:, 2], q[:, 3] / M, q[:, 4], q[:, 5] / M, q[:, 9]], '%.10g')
pc = np.sqrt((a[:, 2:5]**2).sum(1)); P = np.asfortranarray(np.stack([a[:, 0], a[:, 2] / a[:, 4] * 1e3, a[:, 1], a[:, 3] / a[:, 4] * 1e3, a[:, 5], pc], 1))
def rf(mis):
    b = t._zone_model.zone2_model(mis).simulator.beamline
    for i in range(b.size()):
        e, o = b[i], B[i]; nm = e.get_name(); assert nm == o.get_name(); e.set_aperture(.06, .06, 'circular'); e.set_sc_nsteps(0)
        if nm[:2] == 'DQ' and nm[2:].isdigit(): e.set_K1(float(k[nm + '_K1']), -60.)
        elif nm[:2] in ('DT', 'ET'): e.set_strength(*np.asarray(o.get_strength()).ravel())
    b.track(rft.Bunch6d(rft.electronmass, 1e-7 * rft.nC, -1, P)); w = {}
    for s, bb in zip(t._zone_model.screen_names(b), b.get_bunch_at_screens()):
        v = np.asarray(bb.get_phase_space('%x %y %Px %Py %Pz %t')).reshape(-1, 6); w[s] = reflib.moments(v[np.isfinite(v).all(1)])
    return w
cs = [('base', {})] + [(f'{p}.{x}', {p: {x: offs.STEP[x]}}) for p in ('DQ1', 'DQ2', 'DQ4', 'DQ5', 'DQ8', 'DT8', 'DT12') for x in KEYS]
g = np.random.default_rng(8); cs += [(f'all{i}', {p: {x: float(g.normal() * s) for x, s in zip(KEYS, (.5, .5, 2, 5, 2, 2))} for p in ('DQ1', 'DQ2', 'DQ4', 'DQ5', 'DQ8', 'DT8', 'DT12')}) for i in range(4)]
line = lambda mis: ' '.join(f'{x}={v}' for x, v in k.items()) + ''.join(f' move={p},' + ','.join(str(v.get(x, 0.)) for x in KEYS) for p, v in mis.items())
r = subprocess.run(['./fast_twin', f'bunch={tx}', 'space_charge=0', 'first_order=1'], input='\n'.join(line(m) for _, m in cs) + '\n', capture_output=True, text=True, timeout=600); O = {o['i']: o['at'] for o in map(json.loads, r.stdout.splitlines())}
R = {}
for i, (n, m) in enumerate(cs):
    try: w = rf(m)
    except Exception as e: print('@@', n, repr(e)[:200], flush=True); continue
    R[n] = {s: dict(rf=[w[s][x] for x in ('n', 'x', 'y', 'sx', 'sy')], pb=[O[i][s][x] for x in (0, 2, 3, 4, 5)]) for s in ('YAG5', 'YAG7')}
    s = lambda o: [round(R[n]['YAG7'][o][x] - R['base']['YAG7'][o][x], 4) for x in (1, 2)]
    print('@@', n, s('rf'), s('pb'), [round(v, 4) for v in R[n]['YAG7']['rf'][3:] + R[n]['YAG7']['pb'][3:]], flush=True)
(OUT / 'zone2.json').write_text(json.dumps(R))
