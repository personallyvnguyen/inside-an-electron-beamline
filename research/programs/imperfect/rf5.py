"""rf5.py OUT LIST.json: point 5: runs in RF-Track 2.7.3 and in Pocketbeam with the same start electrons, the same crooked parts and the same knobs. Numbers of ../../notes/reference-recipe.md:
32x32x64, steps 0.05 mm rk2, push every 4 mm, 100 emission steps a 6 ps, 10,000 electrons; the push behind YAG4 in both. Pipe 25 mm to YAG4, 15 mm behind. LIST: id, k (knobs), mis, dist (dist.bunch's options)"""
import sys, os, json, time, pathlib, numpy as np
import pocketbeam, common, dist, reflib
import RF_Track as rft
OUT = pathlib.Path(sys.argv[1]); TH = int(os.environ['LANES']); KEYS = pocketbeam.KEYS; Z = {}; pocketbeam.use_machine(common.PIPE); N = int(os.environ.get('NP', 10000))
def rms_ps(k):
    L, e = k['laser_length_ps'], k.get('laser_rise_ps', .3); q = np.linspace(-L, L, 20001); h = 1 / (1 + np.exp(np.clip(2 * (2 * np.abs(q) - L) / e, -60, 60))); return float(np.sqrt((h * q * q).sum() / h.sum()))
def zone2(t, a, q, k, mis, grid=(64, 64, 32), step=.05):
    b = (t._zone_model.zone2_model({p: v for p, v in mis.items() if p[:2] == 'DQ'}) if mis else t._zone2).simulator.beamline
    if grid not in Z: Z[grid] = rft.SpaceCharge_PIC_FreeSpace(*grid)
    rft.cvar.SC_engine = Z[grid]; pc = np.sqrt((a[:, 2:5]**2).sum(1)); p = np.stack([a[:, 0], a[:, 2] / a[:, 4] * 1e3, a[:, 1], a[:, 3] / a[:, 4] * 1e3, a[:, 5], pc], 1); B = t._zone2.simulator.beamline
    for j in range(b.size()):
        e = b[j]; nm = e.get_name(); e.set_aperture(.015, .015, 'circular'); e.set_sc_nsteps(max(1, int(np.ceil(e.get_length() / step))))
        if nm[:2] == 'DQ' and nm[2:].isdigit(): e.set_K1(float(k.get(nm + '_K1', 0.)), -60.)
        elif nm[:2] in ('DT', 'ET'): e.set_strength(*np.asarray(B[j].get_strength()).ravel())
    b.track(rft.Bunch6d(rft.electronmass, q * 1e-3 * rft.nC, -1, np.asfortranarray(p))); w = {}
    for s, bb in zip(t._zone_model.screen_names(b), b.get_bunch_at_screens()):
        v = np.asarray(bb.get_phase_space('%x %y %Px %Py %Pz %t')).reshape(-1, 6); w[s] = v[np.isfinite(v).all(1)]
    return w
def tidy(v, n): m = reflib.moments(v); m['kept'] = len(v) / n; return m
for h in json.load(open(sys.argv[2])):
    f = OUT / f"{h['id']}.json"
    if f.exists(): continue
    try:
        t0 = time.time(); k = dict(h['k']); mis = h.get('mis') or {}; q = k['charge_pC']; dx, dy = k.pop('laser_x_mm', 0.), k.pop('laser_y_mm', 0.)
        o = {'mte': (4.73 - k.get('work_function_eV', 3.5)) / 3, **h.get('dist', {})}; rows = dist.bunch(N, np.random.default_rng(h.get('draw', 5)), k['laser_sigma_mm'], rms_ps(k), dx=dx + o.pop('dx', 0.), dy=dy + o.pop('dy', 0.), **o)
        ours = pocketbeam.run(k, rows=rows, grid=2, mis=mis)['at']
        em = max(100, round(100 * k['laser_length_ps'] / 6)); j = dict(id=h['id'], k=k, n=N, mis=mis, sc=dict(grid=(32, 32, 64)), vol=dict(dt_mm=.05, odeint_algorithm='rk2', odeint_epsabs=1e-9, sc_dt_mm=4., emission_nsteps=em)); reflib.T.clear()
        t, base = reflib.twin(j, TH); kk = {**base, **k}; t._cache.clear(); t._zone1_set = None; M = reflib.M
        A = np.asfortranarray(np.c_[rows[:, 0], rows[:, 1] * M, rows[:, 2], rows[:, 3] * M, rows[:, 4], rows[:, 5] * M, np.full(N, rft.electronmass), np.full(N, -1.), np.full(N, q * 1e-3 * rft.nC / N), rows[:, 6]])
        t._bunch = lambda s: rft.Bunch6dT(A); t._source_set = None
        for e in range(t._zone1.simulator.beamline.size()): t._zone1.simulator.beamline[e].set_aperture(.025, .025, 'circular')
        def on():
            for a, v in j['vol'].items(): setattr(t._zone1.simulator.beamline, a, v)
        t.on_track = on; t.run(kk, 'YAG7'); b = reflib.bunches(t); a = b['YAG4'].copy(); a[:, 5] -= a[:, 5].mean(); w = zone2(t, a, q * len(a) / N, k, mis)
        rf = {s: tidy(b[s], N) for s in ('YAG1', 'YAG2', 'YAG3', 'YAG4')} | {s: tidy(w[s], N) for s in ('YAG5', 'YAG7')}
        f.write_text(json.dumps(dict(id=h['id'], s=round(time.time() - t0), rf=rf, pocketbeam=ours))); z = lambda r: {s: [round(r[s].get(x, 0), 3) for x in ('kept', 'x', 'y', 'sx', 'sy', 'ex', 'ey')] for s in ('YAG1', 'YAG4', 'YAG7')}
        print('@@', h['id'], round(time.time() - t0), 'RF', z(rf), 'PB', z(ours), flush=True)
    except Exception as e: print('@@ FAILED', h['id'], repr(e)[:300], flush=True)
