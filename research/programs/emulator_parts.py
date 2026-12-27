"""The emulator's fixed parts: which numbers go in, what is learned, and the exact lens optics after YAG4 (the twin has no space charge there). numpy only."""

import json, pathlib
import numpy as np

M = 0.51099895069
P0 = 60.0
ROUND = [
    "charge_pC",
    "laser_sigma_mm",
    "laser_length_ps",
    "laser_rise_ps",
    "work_function_eV",
    "SolBF_current",
    "Gun_P_actual",
    "Gun_phid",
    "SolM_current",
    "L1_P_actual",
    "L1_phid",
    "SolL1_current",
    "L2_P_actual",
    "L2_phid",
    "SolL2_current",
    "L3_P_actual",
    "SolL4_current",
    "L4_P_actual",
    "L5_P_actual",
    "L6_P_actual",
]
SIDE = ["laser_xy", "gun_tilt", "laser_thin"] + [
    f"DT{i}" for i in range(1, 8)
]  # what pushes the bunch off the axis, each a complex number x + i y
SHAPE = ["laser_scale_x", "laser_scale_y", "thin_cos", "thin_sin"]
QUADS = [
    (0.83185, 0.1016),
    (1.076452, 0.1016),
    (1.4605, 0.1016),
    (2.135251, 0.168402),
    (2.398649, 0.168402),
    (2.652649, 0.168402),
    (2.925699, 0.168402),
    (5.2959, 0.0762),
    (5.64515, 0.0762),
    (5.953252, 0.0762),
]
KICKS = {"DT8": 0.598424, "DT9": 1.696974, "DT10": 1.925574, "DT12": 4.732274, "ET2": 5.792724}
LK = 0.085852
Y5, END = 5.11175, 6.419850


def inputs(X, names):
    """X rows in the tracker's order -> round (n, 20) not yet scaled, shape (n, 4), side (n, 10) complex"""
    k = {a: X[:, i] for i, a in enumerate(names)}
    th = np.radians(k["laser_thin_deg"])
    r = np.stack([k[a] for a in ROUND], 1).astype(float)
    r[:, 0] = np.log(r[:, 0])
    r[:, 1] = np.log(r[:, 1])
    side = np.stack(
        [
            k["laser_x_mm"] + 1j * k["laser_y_mm"],
            k["gun_pitch_mrad"] + 1j * k["gun_yaw_mrad"],
            k["laser_thin"] * k["laser_sigma_mm"] * np.exp(1j * th),
        ]
        + [(-k[f"DT{i}_strength_x"] + 1j * k[f"DT{i}_strength_y"]) * 10 for i in range(1, 8)],
        1,
    )
    return (
        r,
        np.stack(
            [
                k["laser_scale_x"] - 1,
                k["laser_scale_y"] - 1,
                k["laser_thin"] * np.cos(th),
                k["laser_thin"] * np.sin(th),
            ],
            1,
        ),
        side,
    )


# learned at each of YAG1 to YAG4: mean and half difference of the planes for ln emittance, ln size and asinh alpha, four couplings, energy, ln spread, ln length
OUT = ["ln_emit", "d_emit", "ln_size", "d_size", "a_alpha", "d_alpha", "xy", "xyp", "xpy", "xpyp", "K", "ln_dK", "ln_L"]


def pack(C, K):
    """(n, 6, 6) covariance and mean energy at a screen -> (n, 13)"""
    g = K / M + 1
    bg = np.sqrt(g * g - 1)
    e = [np.sqrt(np.maximum(C[:, i, i] * C[:, i + 2, i + 2] - C[:, i, i + 2] ** 2, 1e-18)) for i in (0, 1)]
    a = [np.arcsinh(-C[:, i, i + 2] / e[i]) for i in (0, 1)]
    s = [np.log(C[:, i, i]) / 2 for i in (0, 1)]
    l = [np.log(e[i] * bg) for i in (0, 1)]
    r = [C[:, i, j] / np.sqrt(C[:, i, i] * C[:, j, j]) for i, j in ((0, 1), (0, 3), (2, 1), (2, 3))]
    return np.stack(
        [
            (l[0] + l[1]) / 2,
            (l[0] - l[1]) / 2,
            (s[0] + s[1]) / 2,
            (s[0] - s[1]) / 2,
            (a[0] + a[1]) / 2,
            (a[0] - a[1]) / 2,
            *r,
            K,
            np.log(C[:, 5, 5]) / 2,
            np.log(C[:, 4, 4]) / 2,
        ],
        1,
    )


def unpack(y):
    """(n, 13) -> 4 x 4 covariance of x y [mm], slopes [mrad]; K, dK [MeV], L [ps]"""
    n = len(y)
    C = np.zeros((n, 4, 4))
    K = y[:, 10]
    g = K / M + 1
    bg = np.sqrt(g * g - 1)
    for i, z in ((0, 1), (1, -1)):
        e = np.exp(y[:, 0] + z * y[:, 1]) / bg
        b = np.exp(2 * (y[:, 2] + z * y[:, 3]))
        al = np.sinh(y[:, 4] + z * y[:, 5])
        C[:, i, i] = b
        C[:, i, i + 2] = C[:, i + 2, i] = -al * e
        C[:, i + 2, i + 2] = e * e * (1 + al * al) / b
    for v, (i, j) in zip(y[:, 6:10].T, ((0, 1), (0, 3), (2, 1), (2, 3))):
        C[:, i, j] = C[:, j, i] = v * np.sqrt(C[:, i, i] * C[:, j, j])
    return C, K, np.exp(y[:, 11]), np.exp(y[:, 12])


def mat(l, k):
    """(n, 2, 2) of length l [m] and focusing k [1/m2]; lengths in m, so mm and mrad fit"""
    a = np.sqrt(np.abs(k)) + 1e-9
    q = a * l
    f = k > 0
    return np.stack(
        [
            np.stack([np.where(f, np.cos(q), np.cosh(q)), np.where(f, np.sin(q), np.sinh(q)) / a], -1),
            np.stack([np.where(f, -np.sin(q), np.sinh(q)) * a, np.where(f, np.cos(q), np.cosh(q))], -1),
        ],
        -2,
    )


G5 = (
    np.array([-2.0201828704560856, -0.9585724646138185, 0, 0.9585724646138185, 2.0201828704560856]) * np.sqrt(2),
    np.array([0.019953242059045913, 0.3936193231522412, 0.9453087204829419, 0.3936193231522412, 0.019953242059045913])
    / np.sqrt(np.pi),
)


def lenses(m, C, K, dK, quad, kick):
    """The bunch at YAG4 (means (n, 4), 4 x 4 covariance) through the lenses and steering magnets -> [(means, covariance)] at YAG5 and YAG7. quad (n, 10) [1/m2],
    kick (n, 5, 2) [T mm]; averaged over five energies, because each electron's lens strength follows its energy"""
    ev = sorted(
        [(s, "q", i) for i, (s, _) in enumerate(QUADS)]
        + [(s + LK / 2, "k", i) for i, s in enumerate(KICKS.values())]
        + [(Y5, "s", 0), (END, "s", 1)]
    )
    acc = [[0, 0, 0], [0, 0, 0]]
    dt = m.dtype
    for t, w in zip(*G5):
        g = (K + t * dK) / M + 1
        p = np.sqrt(g * g - 1)
        T = np.tile(np.eye(4), (len(K), 1, 1))
        v = m.copy()
        z = 0.0

        def go(l, k):
            nonlocal T, v
            R = np.zeros((len(K), 4, 4))
            a, b = mat(l, k), mat(l, -k)
            R[:, 0, 0], R[:, 0, 2], R[:, 2, 0], R[:, 2, 2] = a[:, 0, 0], a[:, 0, 1], a[:, 1, 0], a[:, 1, 1]
            R[:, 1, 1], R[:, 1, 3], R[:, 3, 1], R[:, 3, 3] = b[:, 0, 0], b[:, 0, 1], b[:, 1, 0], b[:, 1, 1]
            T = R @ T
            v = np.einsum("nij,nj->ni", R, v)

        for s, what, i in ev:
            if s > z:
                go(s - z, np.zeros(len(K)))
                z = s
            if what == "q":
                go(QUADS[i][1], quad[:, i] * P0 / M / p)
                z = s + QUADS[i][1]
            elif what == "k":
                v[:, 2] -= 299.792458 / M * kick[:, i, 0] / p
                v[:, 3] += 299.792458 / M * kick[:, i, 1] / p
            else:
                c = T @ C @ T.transpose(0, 2, 1)
                acc[i][0] = acc[i][0] + w * v
                acc[i][1] = acc[i][1] + w * (c + v[:, :, None] * v[:, None, :])
    return [(a, b - a[:, :, None] * a[:, None, :]) for a, b, _ in acc]


def after(X, names):
    k = {a: X[:, i] for i, a in enumerate(names)}
    return np.stack([k[f"DQ{i}_K1"] for i in range(1, 11)], 1), np.stack(
        [np.stack([k[f"{t}_strength_{a}"] for a in "xy"], 1) for t in KICKS], 1
    )


def load(d):
    """The training runs: a folder written by sample_knobs.py, or training_moments.npz -> names of the knobs, arrays X S M C, the runs' numbers"""
    d = pathlib.Path(d)
    if d.is_file():
        z = np.load(d)
        names = json.loads((d.parent / "knob_names.json").read_text())
        return names, {a: z[a].astype(float) for a in "XSMC"}
    m = json.loads((d / "meta.json").read_text())
    Z = [np.load(b) for b in sorted(d.glob("b*.npz"))]
    return m["names"], {a: np.concatenate([z[a] for z in Z]) for a in "XSMC"}
