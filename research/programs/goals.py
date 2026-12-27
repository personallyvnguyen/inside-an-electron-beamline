"""The goals: what is made small, and which knobs may move within which limits."""

import numpy as np

LIM = {
    "laser_sigma_mm": (1.0, 2.5),
    "laser_length_ps": (2, 10),
    "SolBF_current": (450, 650),
    "Gun_phid": (-30, 20),
    "SolM_current": (280, 500),
    "L1_phid": (-30, 30),
    "SolL1_current": (0, 350),
    "L2_phid": (-30, 30),
    "SolL2_current": (0, 350),
    "SolL4_current": (0, 350),
    **{f"DQ{i}_K1": (-3, 3) for i in range(1, 11)},
}
START = {
    "laser_sigma_mm": 1.875,
    "laser_length_ps": 6,
    "SolBF_current": 551.823,
    "Gun_phid": 1.5,
    "SolM_current": 399.205,
    "L1_phid": 0,
    "SolL1_current": 3.614,
    "L2_phid": 0,
    "SolL2_current": 1.397,
    "SolL4_current": 0.991,
    **{f"DQ{i}_K1": 0 for i in range(1, 11)},
}
Z1 = [k for k in LIM if k[:2] != "DQ"]
LASER = ["laser_sigma_mm", "laser_length_ps"]
Q7 = [f"DQ{i}_K1" for i in range(1, 8)]
Q10 = [f"DQ{i}_K1" for i in range(1, 11)]


def gm(o, s, a):
    return np.sqrt(o[f"{s}.{a}x"] * o[f"{s}.{a}y"])


def mis(o, b):
    """How far the ellipse at the structure's middle is from a round waist of beta b: 1 matched"""
    return max(0.5 * (o[f"S.b{a}"] / b + b * (1 + o[f"S.a{a}"] ** 2) / o[f"S.b{a}"]) for a in "xy")


G = {
    "structure": (lambda o: o["S0.3.r95"], Z1 + Q7),
    "structure1m": (lambda o: o["S1.0.r95"], Z1 + Q7),
    "emittance": (lambda o: gm(o, "YAG4", "e"), Z1),
    "spot4": (lambda o: gm(o, "YAG4", "s"), Z1),
    "spot7": (lambda o: gm(o, "YAG7", "s"), Z1 + Q10),
    "structureop": (lambda o: o["S0.3.r95"], [k for k in Z1 if k not in LASER] + Q7),
    "matched": (lambda o: mis(o, 1.0) * (1 + 0.02 * gm(o, "YAG4", "e")), Z1 + Q7),
    "spread": (lambda o: o["YAG4.dK"] / o["YAG4.K"], Z1),
    "short": (lambda o: o["YAG4.L"], Z1),
    "eigen": (lambda o: -np.log(o["YAG4.e1"] / o["YAG4.e2"]), Z1),
}
G["emittancewide"] = G["emittance"]
# the limits of the laboratory's own optimization (Neveu et al., IPAC17 THPAB155): a smaller spot, a longer pulse
WIDE = {"laser_sigma_mm": (0.2, 2.5), "laser_length_ps": (2, 20), "SolM_current": (200, 500)}


def lim(goal, k):
    return WIDE.get(k, LIM[k]) if goal.endswith("wide") else LIM[k]


def cost(goal, o):
    try:
        v = G[goal][0](o)
    except KeyError:
        return 1e3
    if not np.isfinite(v):
        v = 1e3
    last = "YAG4" if G[goal][1] == Z1 else "YAG7"
    # nothing lost, and three times the rms size inside the 25 mm radius of a screen
    return v + 20 * max(0, 0.985 - o.get(last + ".f", 0)) + 2 * max(0, o["env"] - 8)
