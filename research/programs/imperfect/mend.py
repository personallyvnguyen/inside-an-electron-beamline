"""mend.py OUT NOMFILE CHARGE COUNT d t [laser]: point 3: crooked machines (machine.py) mended the way people do it, by a program that sees only one spot at a time: its place and size on one screen, with
that screen's errors (off centre by d, scale by 2 percent) and noise (place 0.03 mm, size 1 percent). One look = one shot. laser: the laser spot on the cathode may be moved too"""
import sys, os, json, pathlib, multiprocessing as mp, numpy as np
import pocketbeam, common, machine
SI = {s: i for i, s in enumerate(pocketbeam.SCR)}; SEE = .05
# steering magnet -> its place [m], beam momentum there [MeV/c]
AT = dict(DT1=(.72, 9.2), DT2=(1.65, 18.), DT3=(4.32, 22.), DT4=(5.87, 36.), DT5=(7.05, 40.), DT6=(9.81, 54.), DT8=(12.01, 63.), DT9=(13.11, 63.), DT10=(13.34, 63.), DT12=(16.15, 63.), ET2=(17.2, 63.))
ZS = dict(YAG1=2.99, YAG2=6.293, YAG3=9.525, YAG4=11.373, YAG5=16.485, YAG7=17.793)
class Blind(Exception): pass
class Operator:
    def __init__(o, K, mis, beam, screens, seed, n=2000):
        o.k = dict(K); o.mis, o.beam, o.s, o.n = mis, beam, screens, n; o.g = np.random.default_rng(seed); o.shots = 0; o.mx = o.my = 0.; o.log = []
    def full(o, k=None):
        k = {**o.k, **(k or {})}; b = o.beam; mx, my = k.pop('spot_x', o.mx), k.pop('spot_y', o.my)
        return {**k, 'laser_x_mm': b.get('laser_x_mm', 0.) + mx, 'laser_y_mm': b.get('laser_y_mm', 0.) + my}
    def truth(o, n=4000):
        r = pocketbeam.run(o.full(), n=n, mis=o.mis); return {c: r['at'][c] for c in ('YAG1', 'YAG4', 'YAG7')}
    def look(o, scr, k=None):
        """-> x, y, size x, size y as the screen shows them; None: nothing to be seen"""
        o.shots += 1; a = pocketbeam.run(o.full(k), n=o.n, mis=o.mis, stop=scr)['at'][scr]; e = o.g.normal(size=4)
        if a['kept'] < SEE or 'x' not in a or np.hypot(a['x'], a['y']) > common.R_SCREEN: return None
        x, y, p, q = o.s[SI[scr]]; return np.array([(a['x'] - x) * p + .03 * e[0], (a['y'] - y) * q + .03 * e[1], a['sx'] * p * (1 + .01 * e[2]), a['sy'] * q * (1 + .01 * e[3])])
    def get(o, n): return {'spot_x': o.mx, 'spot_y': o.my}.get(n, o.k.get(n, 0.))
    def put(o, n, v):
        if n == 'spot_x': o.mx = float(np.clip(v, -4, 4))
        elif n == 'spot_y': o.my = float(np.clip(v, -4, 4))
        else: o.k[n] = float(np.clip(v, -.3, .3))
    def step(o, n, scr, mm):
        """how much to turn a steering knob for about mm at the screen, from its place and the beam's momentum as designed"""
        if n[:4] == 'spot': return .15 * mm
        z, p = AT[n.split('_')[0]]; return float(np.clip(mm / ((ZS[scr] - z) * 299.8 / p), .002, .1))
    def solve(o, seen, knobs, scr, tol, mm=2., rounds=4):
        """turns the knobs until the vector seen() is under tol: one probe a knob, then a straight-line guess, its slopes adjusted by each new look"""
        v = seen()
        if v is None: raise Blind(scr)
        if np.abs(v).max() < tol: return True
        M = np.zeros((len(v), len(knobs)))
        for j, n in enumerate(knobs):
            h = o.step(n, scr, mm); h = -h if o.get(n) > .2 else h
            for h in (h, -h, h / 4):
                old = o.get(n); o.put(n, old + h); w = seen(); o.put(n, old)
                if w is not None: M[:, j] = (w - v) / h; break
            else: raise Blind(scr)
        for _ in range(rounds):
            d = np.linalg.lstsq(M, -v, rcond=.03)[0]; old = np.array([o.get(n) for n in knobs])
            for f in (1., .4, .15):
                for n, a, b in zip(knobs, old, d): o.put(n, a + f * b)
                w = seen()
                if w is not None and np.linalg.norm(w) < 1.05 * np.linalg.norm(v) + tol: break
            else:
                for n, a in zip(knobs, old): o.put(n, a)
                return False
            q = np.array([o.get(n) for n in knobs]) - old
            if q @ q > 0: M += np.outer(w - v - M @ q, q) / (q @ q)
            v = w
            if np.abs(v).max() < tol: return True
        return False
    def steer(o, scr, trim, tol=.3):
        kn = (trim + '_strength_x', trim + '_strength_y'); see = lambda: (lambda a: None if a is None else a[:2])(o.look(scr))
        try: return o.solve(see, kn, scr, tol)
        except Blind:
            # nothing there: the knob is moved in growing squares until something is
            a = [o.get(n) for n in kn]; h = o.step(kn[0], scr, 8.)
            for r in (1, 2, 3):
                for i, j in [(i, j) for i in range(-r, r + 1) for j in range(-r, r + 1) if max(abs(i), abs(j)) == r]:
                    for n, b, c in zip(kn, a, (i, j)): o.put(n, b + c * h)
                    if o.look(scr) is not None:
                        try: return o.solve(see, kn, scr, tol)
                        except Blind: pass
            for n, b in zip(kn, a): o.put(n, b)
            return False
    def centre(o, scans, knobs, scr, tol=.1):
        """scans: [{knob: low}, {knob: high}] for each magnet: the spot must stand still between the two"""
        def seen():
            v = []
            for lo, hi in scans:
                a, b = o.look(scr, lo), o.look(scr, hi)
                if a is None or b is None: return None
                v += [*(b[:2] - a[:2])]
            return np.array(v)
        try: return o.solve(seen, knobs, scr, tol, mm=3.)
        except Blind: return False
    def focus(o, most=45):
        """the four-pole magnets DQ4 to DQ7 for the smallest spot at YAG7: Nelder and Mead's method"""
        from scipy.optimize import minimize
        N = ['DQ4_K1', 'DQ5_K1', 'DQ6_K1', 'DQ7_K1']; x0 = np.array([o.k.get(n, 0.) for n in N])
        def f(x):
            a = o.look('YAG7', dict(zip(N, np.clip(x, -3, 3).tolist()))); return 1e3 if a is None else float(np.sqrt((a[2]**2 + a[3]**2) / 2))
        S = np.vstack([x0, x0 + .25 * np.diag(np.where(x0 > 0, -1, 1))]); r = minimize(f, x0, method='Nelder-Mead', options=dict(maxfev=most, initial_simplex=S, xatol=1e-3, fatol=1e-4))
        for n, v in zip(N, np.clip(r.x, -3, 3)): o.k[n] = float(v)
def people(o, laser=False):
    """the three steps in their order; -> the truth after each"""
    K = dict(o.k); QN = [f'DQ{i}_K1' for i in range(4, 8)]; quads = {n: K.get(n, 0.) for n in QN}; T = {}; on = lambda n: K.get(n + '_current', 0.) > 15
    def keep(name): z = {n: o.k.get(n, 0.) for n in QN}; o.k.update({n: v if name != '3 focused' else z[n] for n, v in quads.items()}); T[name] = dict(at=o.truth(), shots=o.shots, k=o.full()); o.k.update(z)
    keep('0 nothing done'); o.k.update({n: 0. for n in QN})
    for scr, tr in (('YAG1', 'DT1'), ('YAG2', 'DT3'), ('YAG3', 'DT5'), ('YAG4', 'DT6'), ('YAG5', 'DT8'), ('YAG7', 'DT12')): o.steer(scr, tr)
    keep('1 at the end')
    xy = lambda *t: [f'{a}_strength_{b}' for a in t for b in 'xy']; ok = {}
    if laser: c = K['SolM_current']; ok['SolM'] = o.centre([({'SolM_current': c - 15}, {'SolM_current': c + 15})], ['spot_x', 'spot_y'], 'YAG1')
    for sol, tr, scr, then in (('SolL1', 'DT1', 'YAG1', 'DT2'), ('SolL2', 'DT2', 'YAG2', 'DT3'), ('SolL4', 'DT4', 'YAG3', 'DT5')):
        if on(sol): c = K[sol + '_current']; ok[sol] = o.centre([({sol + '_current': c * .7}, {sol + '_current': c * 1.3})], xy(tr), scr)
        o.steer(scr, then)
    o.steer('YAG4', 'DT6'); o.steer('YAG5', 'DT8')
    ok['DQ4 DQ7'] = o.centre([({'DQ4_K1': -.7}, {'DQ4_K1': .7}), ({'DQ7_K1': -.7}, {'DQ7_K1': .7})], xy('DT9', 'DT10'), 'YAG5', tol=.12)
    o.steer('YAG7', 'DT12'); keep('2 centred')
    o.k.update(quads); o.focus(); keep('3 focused'); return dict(steps=T, ok=ok)
def one(a):
    i, d, t, laser = a; mis, beam, s = machine.machine(i, d, t) if i >= 0 else ({}, {}, np.array([[0, 0, 1, 1.]] * 6))
    try: r = people(Operator(KK, mis, beam, s, i + 77), laser); r['i'] = i; return r
    except Exception as e: return dict(i=i, error=repr(e)[:200])
def init(): pocketbeam.use_machine(common.PIPE)
def table(R, z):
    e0 = common.geo(z['at']['YAG7']); k0 = z['at']['YAG7']['kept']; J = lambda a: np.sqrt((a['sx']**2 + a['sy']**2) / 2); j0 = J(z['at']['YAG7'])
    for n in ('0 nothing done', '1 at the end', '2 centred', '3 focused'):
        S = [r['steps'][n] for r in R if 'steps' in r]; k = np.array([s['at']['YAG7']['kept'] for s in S]) / k0; G = [s['at']['YAG7'] for s, v in zip(S, k) if v > .99]; q = lambda v: [round(float(np.percentile(v, p)), 3) for p in (10, 50, 90)] if len(v) > 4 else None
        yield dict(step=n, machines=len(S), kept99=int((k > .99).sum()), kept90=int((k > .9).sum()), emit=q([common.geo(a) / e0 for a in G]), size=q([J(a) / j0 for a in G]), off=q([float(np.hypot(a['x'], a['y'])) for a in G]), shots=q([s['shots'] for s in S]))
if __name__ == '__main__':
    OUT = pathlib.Path(sys.argv[1]); Q = float(sys.argv[3]); KK = json.load(open(sys.argv[2]))[f'{Q:g}']; N = int(sys.argv[4]); d, t = float(sys.argv[5]), float(sys.argv[6]); mir = len(sys.argv) > 7
    if (OUT / f"q{Q:g}_{d:g}_{t:g}{'_laser_spot_moved' if mir else ''}.json").exists(): sys.exit('there already')
    with mp.get_context('fork').Pool(int(os.environ['LANES']), init) as p: R = p.map(one, [(i, d, t, mir) for i in range(-1, N)], chunksize=1)
    S, R = R[0], R[1:]; print('@@ STRAIGHT', S.get('error') or {n: (v['shots'], v['at']['YAG7']) for n, v in S['steps'].items()}, flush=True)
    z = S['steps']['3 focused']; T = list(table(R, z)); (OUT / f"q{Q:g}_{d:g}_{t:g}{'_laser_spot_moved' if mir else ''}.json").write_text(json.dumps(dict(k=KK, straight=S, runs=R, table=T)))
    for r in T: print('@@', r, flush=True)
    print('@@ errors', [r['error'] for r in R if 'error' in r][:3], sum('error' in r for r in R), 'centred', {n: sum(r['ok'].get(n, False) for r in R if 'ok' in r) for n in ('SolM', 'SolL1', 'SolL2', 'SolL4', 'DQ4 DQ7')}, flush=True)
