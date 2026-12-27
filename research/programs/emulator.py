"""The emulator: the beam at every screen in a few milliseconds, numpy only.

python3 emulator.py SolM_current=430 charge_pC=1500    the beam at a setting (what is not named stays at the start setting)
python3 emulator.py --test                             its errors on the runs it has never seen
"""

import json, pathlib, sys
import numpy as np
import emulator_parts as P

HERE = pathlib.Path(__file__).resolve().parent
DATA = HERE.parent / "data"
SCREENS = ("YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7")
UNITS = dict(
    mean_x="mm",
    mean_y="mm",
    rms_x="mm",
    rms_y="mm",
    emit_x="mm mrad",
    emit_y="mm mrad",
    length="ps",
    energy="MeV",
    spread="keV",
)


def net(W, p, x):
    i = 0
    while f"{p}.l.{i}.weight" in W:
        y = x @ W[f"{p}.l.{i}.weight"].T + W[f"{p}.l.{i}.bias"]
        y = y / (1 + np.exp(-y))
        x = y + x if i else y
        i += 1
    return x @ W[f"{p}.o.weight"].T + W[f"{p}.o.bias"]


def predict(W, X, names):
    r, h, s = P.inputs(X, names)
    r = 2 * (r - W["lo"]) / (W["hi"] - W["lo"]) - 1
    off = np.log1p(np.abs(s[:, 3:]).sum(1, keepdims=True) + np.abs(s[:, :1]))
    Y, Z = [], []
    for m in range(int(W["sizes"][2])):
        Y.append(net(W, f"m{m}.round", np.concatenate([r, h * 5, off], 1)).reshape(-1, 4, 13) * W["ys"] + W["ym"])
        g = net(W, f"m{m}.side", r).reshape(-1, 4, 2, 10, 2)
        Z.append(((g[..., 0] + 1j * g[..., 1]) * s[:, None, None, :]).sum(-1))
    return np.array(Y), np.array(Z)


def screens(y, z, X, names):
    """one member's (or the mean's) numbers -> S-like (n, 6, columns x y sx sy ex ey L K dK)"""
    o = np.full((len(X), 6, 9), np.nan)

    def put(j, m, C, K, dK, L):
        g = K / P.M + 1
        bg = np.sqrt(g * g - 1)
        e = lambda i: np.sqrt(np.maximum(C[:, i, i] * C[:, i + 2, i + 2] - C[:, i, i + 2] ** 2, 0)) * bg
        o[:, j] = np.stack([m[:, 0], m[:, 1], np.sqrt(C[:, 0, 0]), np.sqrt(C[:, 1, 1]), e(0), e(1), L, K, dK * 1e3], 1)

    for j in range(4):
        C, K, dK, L = P.unpack(y[:, j])
        m = np.stack([z[:, j, 0].real, z[:, j, 0].imag, z[:, j, 1].real, z[:, j, 1].imag], 1)
        put(j, m, C, K, dK, L)
    for j, (m2, C2) in zip((4, 5), P.lenses(m, C, K, dK, *P.after(X, names))):
        put(j, m2, C2, K, dK, L)
    return o


def errors(o, S):
    t = S[:, :, [2, 3, 4, 5, 6, 7, 8, 9, 10]]
    e = o / t - 1
    return dict(
        position=np.hypot(o[..., 0] - t[..., 0], o[..., 1] - t[..., 1]),
        size=100 * np.abs(e[..., 2:4]).max(-1),
        emittance=100 * np.abs(e[..., 4:6]).max(-1),
        length=100 * np.abs(e[..., 6]),
        energy=100 * np.abs(e[..., 7]),
        spread=100 * np.abs(e[..., 8]),
    )


def beam(setting):
    """{knob: value} -> {screen: {number: value}}, the mean of the members"""
    names = json.loads((DATA / "emulator/knob_names.json").read_text())
    start = json.loads((DATA / "emulator/start.json").read_text())
    if set(setting) - set(names):
        raise KeyError(f"not a knob: {sorted(set(setting) - set(names))}")
    X = np.array([[{**start, **setting}[n] for n in names]])
    W = dict(np.load(DATA / "emulator/model.npz"))
    Y, Z = predict(W, X, names)
    o = screens(Y.mean(0), Z.mean(0), X, names)[0]
    return {s: dict(zip(UNITS, map(float, v))) for s, v in zip(SCREENS, o)}


def test(model=DATA / "emulator/model.npz", first=4096):
    """Errors on the runs from number `first` on: the model was trained on runs before it"""
    n, D = P.load(DATA / "emulator/training_moments.npz")
    W = dict(np.load(model))
    t = np.arange(len(D["X"])) >= first
    t &= D["S"][:, 5, 0] > 0.98 * D["S"][:, 0, 0].max()
    X, S = D["X"][t], D["S"][t]
    Y, Z = predict(W, X, n)
    return int(t.sum()), errors(screens(Y.mean(0), Z.mean(0), X, n), S)


if __name__ == "__main__":
    if sys.argv[1:] == ["--test"]:
        n, E = test()
        print(
            f"{n} runs the model has never seen. Half of the runs are below the first number, 90 of 100 below the second."
        )
        for q, e in E.items():
            print(
                f"{q:10}",
                "  ".join(
                    f"{s} {np.median(e[:, j]):.3g} / {np.percentile(e[:, j], 90):.3g}" for j, s in enumerate(SCREENS)
                ),
                "mm" if q == "position" else "percent",
            )
    else:
        b = beam({k: float(v) for k, v in (a.split("=") for a in sys.argv[1:])})
        print("      " + "".join(f"{f'{k} [{u}]':>18}" for k, u in UNITS.items()))
        for s, v in b.items():
            print(f"{s:6}" + "".join(f"{x:18.4g}" for x in v.values()))
