"""The 63 knobs of the twin (awa_twin_apps/twin.py KNOBS), today's value and the range each is moved in, with where the range is from.

kind: "turned" an operator sets it from the control room; "laser" set at the laser; "given" a property or an alignment nobody turns
source: "logged" values seen in the project's hints.yaml or fits; "page" the range the website uses; "guess" ours
"""

K = {}


def add(n, lo, hi, kind, source, why):
    K[n] = dict(lo=lo, hi=hi, kind=kind, source=source, why=why)


add("charge_pC", 0.8, 1.2, "laser", "guess", "times the charge of the study (1,000 or 2,000 pC): 20 percent either way")
add("laser_sigma_mm", 1.0, 2.5, "laser", "page", "the page's range; the fitted spot is 1.875")
add(
    "laser_scale_x",
    0.9,
    1.1,
    "laser",
    "logged",
    "the fitted shape D is stretched by 0.97 and 1.08 (hints.yaml laser_spot)",
)
add("laser_scale_y", 0.9, 1.1, "laser", "logged", "as laser_scale_x")
add("laser_thin", 0, 0.2, "laser", "logged", "round is 0, the fitted shape D 0.199")
add("laser_thin_deg", 0, 360, "laser", "page", "every direction; does nothing while laser_thin is 0")
add("laser_x_mm", -1, 1, "laser", "logged", "fitted offsets of single runs are mostly within 1 mm, some reach 2.7")
add("laser_y_mm", -1, 1, "laser", "logged", "as laser_x_mm")
add("laser_length_ps", 2, 10, "laser", "page", "nominal 6")
add("laser_rise_ps", 0.1, 1.5, "laser", "page", "nominal 0.3")
add("work_function_eV", 3.3, 3.7, "given", "guess", "of the cathode, not turned; nominal 3.5")
add("SolBF_current", 450, 650, "turned", "page", "logged 552 A")
add(
    "Gun_P_actual",
    0.8,
    1.3,
    "turned",
    "logged",
    "the solenoid scans fit with a field of 1.01 to 1.17, so a power up to 1.37 (hints.yaml gun_phase)",
)
add("Gun_phid", -30, 20, "turned", "logged", "the two fitted phases are -21.2 and 1.5 deg")
add("gun_pitch_mrad", -0.5, 0.5, "given", "guess", "an alignment; fits found up to 0.19 mrad")
add("gun_yaw_mrad", -0.5, 0.5, "given", "guess", "as gun_pitch_mrad")
add("SolM_current", 280, 500, "turned", "page", "logged 399 A; the 2026-12-03 scans moved it")
for i in (1, 2, 3, 4, 5, 6):
    if i in (4, 6):
        add(
            f"L{i}_P_actual",
            0,
            1.1,
            "turned",
            "logged",
            "switched off in the logged runs (klystron K4), so from off to 10 percent over nominal",
        )
    else:
        add(
            f"L{i}_P_actual",
            0.8,
            1.2,
            "turned",
            "guess",
            "20 percent either way; one klystron feeds two linacs, so on the machine they do not move alone",
        )
    if i < 3:
        add(f"L{i}_phid", -30, 30, "turned", "page", "on crest is 0; L1 and L2 hang on one klystron")
for i in (1, 2, 4):
    add(
        f"SolL{i}_current",
        0,
        350,
        "turned",
        "logged",
        "scanned from 50 to 200 A on the machine, which is 135 to 540 A here (times 2.7, hints.yaml linac_solenoids)",
    )
for t in ("DT1", "DT2", "DT3", "DT4", "DT5", "DT6", "DT7", "DT8", "DT9", "DT10", "DT12", "ET2"):
    for a in "xy":
        add(
            f"{t}_strength_{a}",
            -0.3,
            0.3,
            "turned",
            "logged",
            "about 1.2 A of a short trim or 0.5 A of a long one; fitted steady kicks reach 0.28, once 0.54",
        )
for i in range(1, 11):
    add(f"DQ{i}_K1", -3, 3, "turned", "logged", "the 2026-12-03 scans went from -3.3 to 3.3 (hints.yaml quad_signs)")
add(
    "EEX_D1_P_MeV",
    50,
    70,
    "turned",
    "guess",
    "acts on screen EYG1 only: must come out as exactly zero here, a check of the method",
)
# "together": narrower where turning everything at once over the whole range loses the beam (seen: with all trims and quadrupoles at random
# over the whole ranges, two of three bunches did not reach YAG7). About the ranges of the RF-Track runs with many knobs changed.
TOGETHER = {
    **{
        f"{t}_strength_{a}": (-0.08, 0.08)
        for t in ("DT1", "DT2", "DT3", "DT4", "DT5", "DT6", "DT7", "DT8", "DT9", "DT10", "DT12", "ET2")
        for a in "xy"
    },
    **{f"DQ{i}_K1": (-1, 1) if i < 8 else (-2, 2) for i in range(1, 11)},
    **{f"SolL{i}_current": (0, 120) for i in (1, 2, 4)},
    "L1_phid": (-25, 25),
    "L2_phid": (-25, 25),
    "Gun_phid": (-20, 17),
    "SolM_current": (340, 480),
}


def ranges(names, q, start, part=1.0, together=0):
    """Lower and upper ends in the order of `names` at the charge q; part < 1: only that part of each width, about today's value"""
    import numpy as np

    lo = np.array([K[n]["lo"] for n in names], float)
    hi = np.array([K[n]["hi"] for n in names], float)
    i = names.index("charge_pC")
    if together:
        for j, n in enumerate(names):
            if n in TOGETHER:
                lo[j], hi[j] = TOGETHER[n]
    lo[i] *= q
    hi[i] *= q
    s = np.array(start, float)
    s[i] = q
    if part < 1:
        w = (hi - lo) * part / 2
        m = np.clip(s, lo + w, hi - w)
        lo, hi = m - w, m + w
    return lo, hi


# The quick copy's ranges {knob: (low, high, how)}: "log" even in the logarithm, "low" half of the draws in the lowest quarter (these solenoids are nearly off today)
TRAIN = {
    **{k: (v["lo"], v["hi"], "even") for k, v in K.items() if k != "EEX_D1_P_MeV"},
    "charge_pC": (100, 3000, "log"),
    "Gun_phid": (-30, 20, "even"),
    **{f"SolL{i}_current": (0, 350, "low") for i in (1, 2, 4)},
    **{f"L{i}_P_actual": (0.7, 1.2, "even") for i in (1, 2, 3, 5)},
    **{f"L{i}_P_actual": (0, 1.2, "even") for i in (4, 6)},
    **{f"DQ{i}_K1": TOGETHER[f"DQ{i}_K1"] + ("even",) for i in range(1, 11)},
}
LIMIT = 0.3


def crowding(k):
    """The bunch's charge on its spot over the most the gun's field can pull off at once (short-pulse limit, eps0 E): 424 RF-Track runs lose at
    most 2 percent below 0.3, 4 at 0.45, 10 at 0.9; our tracker loses none, so what lies above is not used for training and is marked as unsure
    """
    import numpy as np

    E = 80 * np.sqrt(np.maximum(k["Gun_P_actual"], 0)) * np.sin(np.radians(48.5 + k["Gun_phid"]))
    return (
        k["charge_pC"]
        / (4 * np.pi * k["laser_sigma_mm"] ** 2 * k["laser_scale_x"] * k["laser_scale_y"])
        / np.maximum(8.854 * E, 1e-9)
    )


def train(names, base, seed, n):
    import numpy as np
    from scipy.stats import qmc

    use = list(TRAIN)
    s = qmc.Sobol(len(use) + 1, seed=seed)
    Xs, Us = [], []
    have = 0
    while have < n:
        u = s.random(4096)
        X = np.tile(base, (len(u), 1))
        w = u[:, -1]
        for j, k in enumerate(use):
            lo, hi, how = TRAIN[k]
            v = u[:, j]
            if how == "log":
                x = lo * (hi / lo) ** v
            elif how == "low":
                x = lo + (hi - lo) * np.where(v < 0.5, v / 2, 0.25 + (v - 0.5) * 1.5)
            elif "_strength_" in k or k in ("laser_x_mm", "laser_y_mm"):
                x = (hi - lo) / 2 * (2 * v - 1) * (w if k[:2] != "la" else 1) * (0.5 if "_strength_" in k else 1)
            else:
                x = lo + (hi - lo) * v
            X[:, names.index(k)] = x
        ok = (
            crowding(
                {
                    k: X[:, names.index(k)]
                    for k in (
                        "Gun_P_actual",
                        "Gun_phid",
                        "charge_pC",
                        "laser_sigma_mm",
                        "laser_scale_x",
                        "laser_scale_y",
                    )
                }
            )
            < LIMIT
        )
        Xs.append(X[ok])
        Us.append(u[ok])
        have += ok.sum()
    return np.concatenate(Xs)[:n], np.concatenate(Us)[:n]
