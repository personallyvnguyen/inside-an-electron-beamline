"""The beam at a setting, by our small tracker (its library named in FAST_TWIN_LIBRARY), as the numbers the goals need."""

import ctypes, os
import numpy as np

M = 0.51099895
SCR = ("YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7")
STRUCT = 4.6  # assumed centre of a structure, m after YAG4
BACK = 5.11175 - STRUCT  # from there to YAG5
LEN = (0.1, 0.3, 1.0)
AP = (0.5, 1.0, 1.5, 2.0, 3.5, 8.8)
_l = None


def lib():
    global _l
    if _l is None:
        l = ctypes.CDLL(os.environ["FAST_TWIN_LIBRARY"])
        i, d, v = ctypes.c_size_t, ctypes.c_double, ctypes.c_void_p
        for f, r, a in (
            ("ft_knobs", i, ()),
            ("ft_name", ctypes.c_uint8, (i, i)),
            ("ft_start", d, (i,)),
            ("ft_new", v, (v, i, ctypes.c_int)),
            ("ft_step", d, (v, i)),
            ("ft_stats", None, (v, v)),
            ("ft_envelope", None, (v, ctypes.c_int, i, v)),
            ("ft_particles", None, (v, i, v)),
            ("ft_free", None, (v,)),
        ):
            getattr(l, f).restype, getattr(l, f).argtypes = r, a
        l.names = []
        for k in range(l.ft_knobs()):
            s, j = "", 0
            while c := l.ft_name(k, j):
                s += chr(c)
                j += 1
            l.names.append(s)
        l.start = np.array([l.ft_start(k) for k in range(l.ft_knobs())])
        _l = l
    return _l


def track(k, n=2000, rough=0):
    """{screen: x y [mm], slopes [mrad], t [ps] from the mean, K [MeV]}, largest rms size on the way [mm]"""
    l = lib()
    v = l.start.copy()
    for a, b in k.items():
        v[l.names.index(a)] = b
    r = l.ft_new(v.ctypes, n, rough)
    while l.ft_step(r, 1000) < 1:
        pass
    st = np.empty((6, 11))
    l.ft_stats(r, st.ctypes)
    res = {}
    for i, s in enumerate(SCR):
        p = np.empty((n, 6))
        l.ft_particles(r, i, p.ctypes)
        p = p[np.isfinite(p).all(1)]
        p[:, 5] = p[:, 5] * 1e-3 + st[i, 9]
        res[s] = p
    big = 0
    env = []
    for z, m in ((0, 160), (1, 90)):
        e = np.empty((10, m))
        l.ft_envelope(r, z, m, e.ctypes)
        big = max(big, np.nanmax(e[:2]))
        env.append(e)
    l.ft_free(r)
    return res, float(big), env


def reach(p, L, n):
    """How far from the bunch's middle each electron gets inside a structure of L m (straight flight), lost ones as inf"""
    c = p[:, :4] - np.median(p[:, :4], 0)
    r = np.full(n, np.inf)
    r[: len(p)] = np.maximum(
        *(np.hypot(c[:, 0] + c[:, 2] * z, c[:, 1] + c[:, 3] * z) for z in (-BACK - L / 2, -BACK + L / 2))
    )
    return np.sort(r)


def numbers(res, big, n):
    """Flat dict of everything: sizes mm, emittances mm mrad normalized, beta m, L ps, dK keV"""
    o = {"env": big}
    for s, p in res.items():
        o[f"{s}.f"] = len(p) / n
        if len(p) < 20:
            continue
        g = np.sqrt((p[:, 5] / M + 1) ** 2 - 1)
        pz = g / np.sqrt(1 + (p[:, 2] ** 2 + p[:, 3] ** 2) * 1e-6)
        u = np.stack([p[:, 0], p[:, 2] * pz, p[:, 1], p[:, 3] * pz])
        c = np.cov(u, bias=True)
        q = np.cov(p[:, :4].T, bias=True)
        o[f"{s}.x"], o[f"{s}.y"] = p[:, 0].mean(), p[:, 1].mean()
        o[f"{s}.sx"], o[f"{s}.sy"] = np.sqrt(c[0, 0]), np.sqrt(c[2, 2])
        o[f"{s}.ex"], o[f"{s}.ey"] = (np.sqrt(max(np.linalg.det(c[i : i + 2, i : i + 2]), 0)) for i in (0, 2))
        for a, i in (("x", 0), ("y", 1)):
            e = np.sqrt(max(q[i, i] * q[i + 2, i + 2] - q[i, i + 2] ** 2, 1e-12))
            o[f"{s}.a{a}"], o[f"{s}.b{a}"] = -q[i, i + 2] / e, q[i, i] / e
        J = np.array([[0, 1, 0, 0], [-1, 0, 0, 0], [0, 0, 0, 1], [0, 0, -1, 0]])
        w = np.sort(np.abs(np.linalg.eigvals(c @ J).imag))
        o[f"{s}.e1"], o[f"{s}.e2"] = w[3], w[0]
        o[f"{s}.L"], o[f"{s}.dK"], o[f"{s}.K"] = p[:, 4].std(), p[:, 5].std() * 1e3, p[:, 5].mean()
    p = res["YAG5"]
    if len(p) > 20:
        for L in LEN:
            r = reach(p, L, n)
            o[f"S{L}.r95"], o[f"S{L}.r99"] = r[int(0.95 * n) - 1], r[int(0.99 * n) - 1]
            for a in AP:
                o[f"S{L}.t{a}"] = float((r < a).mean())
        q = np.cov(p[:, :4].T, bias=True)
        d = np.eye(4)
        d[0, 2] = d[1, 3] = -BACK
        q = d @ q @ d.T
        for a, i in (("x", 0), ("y", 1)):
            e = np.sqrt(max(q[i, i] * q[i + 2, i + 2] - q[i, i + 2] ** 2, 1e-12))
            o[f"S.a{a}"], o[f"S.b{a}"], o[f"S.s{a}"] = -q[i, i + 2] / e, q[i, i] / e, np.sqrt(q[i, i])
    return {k: float(v) for k, v in o.items()}


def number(k, n=2000, rough=0):
    r, b, _ = track(k, n, rough)
    return numbers(r, b, n)
