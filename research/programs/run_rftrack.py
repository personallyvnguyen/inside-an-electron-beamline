"""Runs settings in RF-Track through RadiaSoft's twin, with any numerics: python3 run_rftrack.py OUT LIST.jsonl THREADS

Needs RF-Track 2.7.3 (pip install -e '.[twin]' in the repository's folder; RF-Track has a licence of its own). LIST.jsonl has one run a line:
{"id": "strict", "k": {"SolM_current": 440}, "n": 10000, "sc": {"grid": [32, 32, 64]}, "vol": {"odeint_algorithm": "rk2", "dt_mm": 0.05, "emission_nsteps": 100, "sc_dt_mm": 4}}
k: knobs that differ from the start setting; n: macroparticles; seed: an independent random draw, without it the usual quasi-random bunch;
sc: the space charge's numbers; vol: the tracking's numbers; to: the last screen. Which numbers to take: ../notes/reference-recipe.md.
"""

import sys, os, json, time, pathlib
import numpy as np

M = 0.51099895069
C = 0.299792458
T = {}
SCR = ("YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7")


def moments(a):
    """x y px py [MeV/c] pz t[mm/c] -> numbers; Twiss of all particles, normalized rms emittance in mm mrad"""
    x, y, px, py, pz, t = a.T
    r = dict(n=len(a))
    if len(a) < 20:
        return r
    K = np.sqrt(px**2 + py**2 + pz**2 + M * M) - M
    r.update(x=x.mean(), y=y.mean(), sx=x.std(), sy=y.std(), K=K.mean(), dK=K.std() * 1e3, L=t.std() / C)
    for u, p, s in ((x, px, "x"), (y, py, "y")):
        c = np.cov(u, p / M, bias=True)
        r["e" + s] = np.sqrt(max(np.linalg.det(c), 0)) * 1e3
        q = np.cov(u, p / pz, bias=True)
        g = np.sqrt(max(np.linalg.det(q), 0))
        r["a" + s] = -q[0, 1] / g
        r["b" + s] = q[0, 0] / g * 1e-3
    return {k: float(f"{v:.8g}") for k, v in r.items()}


def bunches(t):
    r = {}
    for z in (t._zone1, t._zone2):
        for n, b in zip(t._zone_model.screen_names(z.simulator.beamline), z.simulator.beamline.get_bunch_at_screens()):
            a = np.asarray(b.get_phase_space("%x %y %Px %Py %Pz %t")).reshape(-1, 6) if n in SCR else None
            if a is not None:
                r[n] = a[np.isfinite(a).all(axis=1)]
    return r


def twin(j, threads):
    from awa_twin_apps import twin as W
    from awa_twin_apps.codes import rftrack as R, state as S

    k = json.dumps([j.get("n", 2000), j.get("mis"), j.get("sc"), j.get("seed")], sort_keys=True)
    if k not in T:
        T.clear()
        t = W.Twin(None, j.get("n", 2000), threads, misalignments=j.get("mis") or {}, space_charge=j.get("sc"))
        T[k] = (t, {**{a: v for a, v in R.values(S.load()).items() if a in W.KNOBS}, "Gun_phid": 1.5})
    t = T[k][0]
    # a seed: an independent random draw; none: the generator's quasi-random one
    t._source.BUNCH.random_seed = j.get("seed") or 5489
    t._source.BUNCH.noise_reduc = not j.get("seed")
    t._source_set = None
    return T[k]


def one(a):
    out, j, threads = a
    f = pathlib.Path(out) / (j["id"] + ".json")
    if f.exists():
        return j["id"], 0
    t0 = time.time()
    try:
        t, base = twin(j, threads)
        k = {**base, **j["k"]}
        t._cache.clear()
        if not j.get("keep"):
            t._zone1_set = None  # keep: zone 1's beam of the job before, if its knobs are the same
        if not hasattr(t, "v0"):
            t.v0 = {
                a: getattr(t._zone1.simulator.beamline, a)
                for a in ("dt_mm", "odeint_epsabs", "sc_dt_mm", "odeint_algorithm", "emission_nsteps")
            }

        def numerics():
            # as tracking starts, after any rebuild of zone 1
            V = t._zone1.simulator.beamline
            for a, v in {**t.v0, **j.get("vol", {})}.items():
                setattr(V, a, v)

        t.on_track = numerics
        t.run(k, j.get("to", "YAG7"))
        b = bunches(t)
        d = dict(job=j, s=round(time.time() - t0, 1), threads=threads, at={n: moments(v) for n, v in b.items()})
    except Exception as e:
        d = dict(job=j, error=repr(e)[:300])
    f.write_text(json.dumps(d))
    return j["id"], d.get("s", d.get("error"))


if __name__ == "__main__":
    out, lst, th = sys.argv[1:]
    pathlib.Path(out).mkdir(parents=True, exist_ok=True)
    for j in map(json.loads, open(lst)):
        print("@@", *one((out, j, int(th))), flush=True)
