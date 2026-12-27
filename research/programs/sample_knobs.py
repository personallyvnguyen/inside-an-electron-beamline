"""Many runs of our small tracker at sampled settings, kept in blocks, so that a stopped job goes on where it was.

Build the tracker first (see README.md) and name its library in FAST_TWIN_LIBRARY; LANES is the number of processes.

python3 sample_knobs.py OUT NAME --q 2000 --n 2000 --grid 1 --design radial --bases 64 --part 1.0 [--knobs a,b,...] [--seed 20261227] [--skip 0]

design radial: each base point of a scrambled Sobol sequence (2 x knobs dimensions: first half a, second half b), then a with one coordinate
taken from b, for every knob: elementary effects (Morris) and Jansen's total index come from the same runs.
design alone: today's setting, then each knob alone at --bases even places over its range.
design fill: single points of a scrambled Sobol sequence, for training and tests.
design train: knobs.train(), for the quick copy: whole ranges upstream of YAG4, steering of every run scaled by a random factor, no setting near the
cathode's charge limit.
A block is OUT/NAME/b00000.npz: X the settings, S (runs, 6 screens, 11 numbers of ft_stats), T (runs, 6, 4) Twiss alpha x y, beta x y [m],
M (runs, 6, 6) means and C (runs, 6, 6, 6) covariances of x y [mm], slopes [mrad], time [ps], energy [MeV] (the mean of time is 0); R the radius [mm] that 95 percent of ALL started particles stay within, 0.3 m about 4.6 m after YAG4. meta.json holds what is needed to repeat.
"""

import argparse, ctypes, hashlib, json, os, pathlib, platform, subprocess, sys, time, multiprocessing as mp
import numpy as np, scipy
from scipy.stats import qmc
import knob_ranges as knobs

SOURCE = pathlib.Path(__file__).resolve().parents[2] / "awa_twin_apps/web_demo/shared/live/rust/src"
BACK = 5.11175 - 4.6
L = None


def lib():
    global L
    if L is None:
        l = ctypes.CDLL(os.environ["FAST_TWIN_LIBRARY"])
        i, d, v, c = ctypes.c_size_t, ctypes.c_double, ctypes.c_void_p, ctypes.c_int
        for f, r, a in (
            ("ft_knobs", i, ()),
            ("ft_name", ctypes.c_uint8, (i, i)),
            ("ft_start", d, (i,)),
            ("ft_new", v, (v, i, c)),
            ("ft_own_field", None, (v, i, c)),
            ("ft_step", d, (v, i)),
            ("ft_stats", None, (v, v)),
            ("ft_particles", None, (v, i, v)),
            ("ft_free", None, (v,)),
        ):
            getattr(l, f).restype, getattr(l, f).argtypes = r, a
        l.names = []
        for k in range(l.ft_knobs()):
            s, j = "", 0
            while ch := l.ft_name(k, j):
                s += chr(ch)
                j += 1
            l.names.append(s)
        l.start = np.array([l.ft_start(k) for k in range(l.ft_knobs())])
        L = l
    return L


def one(a):
    x, n, grid, after = a
    l = lib()
    x = np.ascontiguousarray(x, float)
    r = l.ft_new(x.ctypes, n, 0)
    l.ft_own_field(r, grid, after)
    while l.ft_step(r, 1000) < 1:
        pass
    s = np.empty((6, 11))
    l.ft_stats(r, s.ctypes)
    t = np.full((6, 4), np.nan)
    rad = np.nan
    mean, cov = np.full((6, 6), np.nan), np.full((6, 6, 6), np.nan)
    for i in range(6):
        p = np.empty((n, 6))
        l.ft_particles(r, i, p.ctypes)
        p = p[np.isfinite(p).all(1)]
        if len(p) < 20:
            continue
        c = np.cov(p[:, :4].T, bias=True)
        w = p.copy()
        w[:, 5] *= 1e-3
        mean[i], cov[i] = w.mean(0), np.cov(w.T, bias=True)
        mean[i, 5] = s[i, 9]
        for j in (0, 1):
            e = np.sqrt(max(c[j, j] * c[j + 2, j + 2] - c[j, j + 2] ** 2, 1e-18))
            t[i, j], t[i, j + 2] = -c[j, j + 2] / e, c[j, j] / e
        if i == 4:
            m = p[:, :4] - np.median(p[:, :4], 0)
            q = np.full(n, np.inf)
            q[: len(p)] = np.maximum(
                *(np.hypot(m[:, 0] + m[:, 2] * z, m[:, 1] + m[:, 3] * z) for z in (-BACK - 0.15, -BACK + 0.15))
            )
            rad = np.sort(q)[int(0.95 * n) - 1]
    l.ft_free(r)
    return s, t, rad, mean, cov


def settings(a, l):
    names = l.names
    use = a.knobs.split(",") if a.knobs else names
    lo, hi = knobs.ranges(names, a.q, l.start, a.part, a.together)
    j = [names.index(k) for k in use]
    d = len(j)
    base = l.start.copy()
    base[names.index("charge_pC")] = a.q
    if (
        a.design == "alone"
    ):  # today's setting, then every knob alone at `bases` even places from its lower to its upper end
        g = np.linspace(0, 1, a.bases)
        X = np.tile(base, (1 + d * a.bases, 1))
        U = np.full((len(X), d), np.nan)
        for i in range(d):
            s = slice(1 + i * a.bases, 1 + (i + 1) * a.bases)
            X[s, j[i]] = lo[j[i]] + g * (hi - lo)[j[i]]
            U[s, i] = g
            if use[i] == "laser_thin_deg":
                X[s, names.index("laser_thin")] = 0.1  # it does nothing on a round spot
        return X, use, lo, hi, U
    if a.design == "list":  # the settings of a JSON file, [{"id", "k": {knob: value over today's}}]
        J = json.load(open(a.list))
        X = np.tile(base, (len(J), 1))
        for x, y in zip(X, J):
            for k, v in y["k"].items():
                x[names.index(k)] = v
        return X, use, lo, hi, np.full((len(J), 1), np.nan)
    if a.design == "train":
        X, U = knobs.train(names, base, a.seed, a.bases)
        return X[a.skip :], use, lo, hi, U[a.skip :]
    u = qmc.Sobol(2 * d if a.design == "radial" else d, seed=a.seed).random(a.skip + a.bases)[a.skip :]
    if a.design == "fill":
        X = np.tile(base, (len(u), 1))
        X[:, j] = lo[j] + u * (hi - lo)[j]
        return X, use, lo, hi, u
    X = np.tile(base, (len(u) * (d + 1), 1))
    U = []
    for i, w in enumerate(u):
        A, B = w[:d], w[d:]
        V = np.tile(A, (d + 1, 1))
        V[np.arange(1, d + 1), np.arange(d)] = B
        U.append(V)
    U = np.concatenate(U)
    X[:, j] = lo[j] + U * (hi - lo)[j]
    return X, use, lo, hi, U


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("out")
    p.add_argument("name")
    p.add_argument("--design", default="radial")
    p.add_argument("--knobs", default="")
    p.add_argument("--list", default="")
    for k, v in (("q", 2000.0), ("part", 1.0)):
        p.add_argument("--" + k, type=float, default=v)
    for k, v in (
        ("n", 2000),
        ("grid", 1),
        ("bases", 64),
        ("seed", 20261227),
        ("skip", 0),
        ("after", 0),
        ("together", 0),
        ("block", 64),
        ("limit", 10**9),
    ):
        p.add_argument("--" + k, type=int, default=v)
    a = p.parse_args()
    l = lib()
    W = int(os.environ.get("LANES", 1))
    o = pathlib.Path(a.out) / a.name
    o.mkdir(parents=True, exist_ok=True)
    X, use, lo, hi, U = settings(a, l)
    so = os.environ["FAST_TWIN_LIBRARY"]
    f = o / "meta.json"
    src = hashlib.sha256(b"".join(open(q, "rb").read() for q in sorted(map(str, SOURCE.glob("*"))))).hexdigest()
    m = dict(
        args={k: v for k, v in vars(a).items() if k not in ("out", "limit")},
        knobs=use,
        names=l.names,
        start=l.start.tolist(),
        lo=lo.tolist(),
        hi=hi.tolist(),
        runs=len(X),
        tracker_source_sha256=src,
        settings_sha256=hashlib.sha256(X.tobytes()).hexdigest(),
        bunch="quasi-random (Halton from 20), no seed: the same setting is the same bunch",
    )
    if f.exists():
        was = json.loads(f.read_text())
        assert (
            was["settings_sha256"] == m["settings_sha256"] and was["tracker_source_sha256"] == src
        ), "another design or tracker under this name"
    else:
        f.write_text(json.dumps(m, indent=1))
    todo = [i for i in range(0, len(X), a.block) if not (o / f"b{i:06d}.npz").exists()][: a.limit]
    t0 = time.time()
    print(a.name, "blocks to do", len(todo), "workers", W, flush=True)
    with mp.Pool(W) as pool:
        for i in todo:
            t1 = time.time()
            r = pool.map(one, [(x, a.n, a.grid, a.after) for x in X[i : i + a.block]], chunksize=1)
            g = o / f"b{i:06d}.npz"
            h = g.with_name("t" + g.name)
            np.savez_compressed(
                h,
                X=X[i : i + a.block],
                U=U[i : i + a.block],
                S=np.array([x[0] for x in r]),
                T=np.array([x[1] for x in r]),
                R=np.array([x[2] for x in r]),
                M=np.array([x[3] for x in r]),
                C=np.array([x[4] for x in r]),
            )
            h.rename(g)
            with open(o / "times.jsonl", "a") as q:
                q.write(
                    json.dumps(
                        dict(
                            block=i,
                            runs=len(r),
                            s=round(time.time() - t1, 2),
                            workers=W,
                            at=time.strftime("%F %T"),
                            processor=platform.processor(),
                            python=platform.python_version(),
                            numpy=np.__version__,
                            scipy=scipy.__version__,
                            library_sha256=hashlib.sha256(open(so, "rb").read()).hexdigest()[:16],
                            load=os.getloadavg()[0],
                        )
                    )
                    + "\n"
                )
    print(a.name, "done", round(time.time() - t0), "s", flush=True)
