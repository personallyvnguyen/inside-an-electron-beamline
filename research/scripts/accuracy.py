"""The figures of https://pocketbeam.pages.dev/accuracy/ from research/data/accuracy, in the look of a journal page.

    pip install numpy matplotlib
    python3 research/scripts/accuracy.py OUT             all of them: NAME.pdf, .svg, .png (400 dpi), .webp, and NAME-narrow.webp for phones
    python3 research/scripts/accuracy.py OUT charge      one of them

A figure whose runs are not there yet is not drawn. research/scripts/make.py puts the same figures into research/figures.
"""

import csv
import gzip
import pathlib
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.ticker import FixedLocator, FuncFormatter, NullLocator

DATA = pathlib.Path(__file__).resolve().parents[1] / "data" / "accuracy"
STYLE = {
    "font.family": ["Helvetica", "Arial", "DejaVu Sans"],
    "font.size": 8,
    "axes.linewidth": 0.6,
    "axes.spines.top": False,
    "axes.spines.right": False,
    "axes.grid": False,
    "axes.edgecolor": "black",
    "axes.labelcolor": "black",
    "axes.labelsize": 8,
    "xtick.color": "black",
    "ytick.color": "black",
    "xtick.major.width": 0.6,
    "ytick.major.width": 0.6,
    "xtick.major.size": 3,
    "ytick.major.size": 3,
    "xtick.labelsize": 7.5,
    "ytick.labelsize": 7.5,
    "legend.fontsize": 7.5,
    "legend.frameon": False,
    "pdf.fonttype": 42,
    "svg.fonttype": "none",
    "svg.hashsalt": "accuracy",
}
BLUE, ORANGE, PURPLE, GREEN, RED = "#1f5cc4", "#d9730d", "#8a3f9e", "#2f8f5b", "#c2334d"
GREY, INK, BAND = "#8a8f8c", "#1c1f1d", "#dfe3e1"
OURS, THEIRS, THIRD = "Pocketbeam", "RF-Track 2.7.3", "Impact-T 3.1.5"
COLOUR = {OURS: BLUE, THEIRS: ORANGE, THIRD: GREEN}
SCREENS = {"YAG1": (BLUE, "o"), "YAG4": (ORANGE, "s"), "YAG7": (PURPLE, "^")}
SETTINGS = {
    "start": ("2 nC, start setting", BLUE, "o"),
    "SolM440": ("2 nC, SolM 440 A", GREEN, "D"),
    "1nC": ("1 nC", ORANGE, "s"),
    "50nC": ("50 nC", PURPLE, "^"),
    "small": ("2 nC, smallest spot", RED, "v"),
}


def load(name):
    f = DATA / name
    if not f.exists():
        return []
    with gzip.open(f, "rt", newline="") if f.suffix == ".gz" else open(f, newline="") as h:
        rows = list(csv.DictReader(h))
    for r in rows:
        for k, v in r.items():
            try:
                r[k] = float(v)
            except ValueError:
                pass
    return rows


def both(r, what, screen=""):
    """The two planes as one number: the square root of their product"""
    a, b = {"size": ("rms_x_mm", "rms_y_mm"), "emittance": ("emit_x_mm_mrad", "emit_y_mm_mrad")}[what]
    s = screen + "." if screen else ""
    return (r[s + a] * r[s + b]) ** 0.5


def page(narrow, wide_rows, height, narrow_height, **grid):
    """A figure of 180 mm, or of 89 mm with all panels below each other"""
    if narrow:
        f = plt.figure(figsize=(89 / 25.4, narrow_height / 25.4))
        n = wide_rows[0] * wide_rows[1]
        g = f.add_gridspec(n, 1, **{"left": 0.17, "right": 0.97, "top": 0.975, "bottom": 0.05, "hspace": 0.5, **grid.get("small", {})})
        return f, [f.add_subplot(g[i]) for i in range(n)]
    f = plt.figure(figsize=(180 / 25.4, height / 25.4))
    g = f.add_gridspec(*wide_rows, **{"left": 0.085, "right": 0.985, "top": 0.94, "bottom": 0.12, "wspace": 0.3, "hspace": 0.45, **grid.get("wide", {})})
    return f, [f.add_subplot(g[i, j]) for i in range(wide_rows[0]) for j in range(wide_rows[1])]


def tag(a, letter, title="", x=0.0):
    a.annotate(letter, (x, 1), xytext=(0, 5), textcoords="offset points", xycoords="axes fraction", weight="bold", size=10, va="bottom")
    a.annotate(title, (x, 1), xytext=(12, 5.5), textcoords="offset points", xycoords="axes fraction", size=8, va="bottom")


def plain(axis, ticks):
    axis.set_major_locator(FixedLocator(ticks))
    axis.set_minor_locator(NullLocator())
    axis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:g}".replace("-", "\u2212")))


def formulas(narrow):
    """Single parts against exact formulas; the field of a charged ball on four grids"""
    d = {r["check"]: abs(r["difference_percent"]) for r in load("formulas.csv") if r["program"] == OURS}
    ball = [(n, next(v for k, v in d.items() if f"grid {n}x" in k)) for n in (8, 16, 32, 64)]
    pick = (
        ("Way without fields", "drift"),
        ("Thick four-pole magnet", "thick quadrupole, x after [mm]"),
        ("Solenoid, turn", "solenoid's turn"),
        ("Thin four-pole magnet, focus", "thin quadrupole"),
        ("Solenoid, focus", "solenoid's focal"),
        ("Cavity, energy gained", "linac"),
        ("Cathode pulls a ball back", "pull of"),
        ("Ball flies apart, at rest", "gamma 1.0"),
        ("Ball flies apart, fast", "gamma 10.0"),
    )
    v = [max(next(x for k, x in d.items() if w in k), 0) for _, w in pick]
    f, (a, b) = page(narrow, (1, 2), 74, 138, wide=dict(left=0.2, wspace=0.22, bottom=0.15, top=0.91, width_ratios=(1.25, 1)), small=dict(left=0.38, bottom=0.075, top=0.955, hspace=0.4, height_ratios=(1.25, 1)))
    low = 1e-5
    for i, x in enumerate(v):
        y = len(v) - 1 - i
        a.plot([low, max(x, low)], [y, y], color=BAND, lw=2.2, solid_capstyle="butt", zorder=1)
        a.plot(max(x, low * 1.25), y, "o", ms=5, color=BLUE if x > low else "white", mec=BLUE, mew=1, zorder=3)
    a.set(xscale="log", xlim=(low, 3), ylim=(-0.6, len(v) - 0.4), xlabel="Difference from the formula (%)")
    a.set_yticks(range(len(v)), [n for n, _ in pick][::-1])
    a.tick_params(axis="y", length=0)
    plain(a.xaxis, (1e-4, 1e-2, 1))
    tag(a, "a", "Single parts")
    n, e = np.array(ball).T
    b.plot(n, e, "-o", color=BLUE, ms=5, lw=1)
    b.set(xscale="log", yscale="log", xlim=(6.5, 95), ylim=(0.02, 50), xlabel="Grid cells across the ball's box", ylabel="Error of the push (%)")
    plain(b.xaxis, n)
    plain(b.yaxis, (0.1, 1, 10))
    for x, y in ball:
        b.annotate(f"{y:.2g}", (x, y), xytext=(5, 4), textcoords="offset points", size=7.5)
    tag(b, "b", "Push inside a charged ball", -0.17 if not narrow else 0)
    return f


def settings(narrow):
    """Pocketbeam against RF-Track at 130 settings"""
    R = load("settings_130.csv.gz")
    T = {(r["quantity"], r["screen"]): r for r in load("settings_130_summary.csv")}

    def get(q, s):
        return np.array([(r["rftrack"], r["pocketbeam"]) for r in R if r["quantity"] == q and r["screen"] == s]).T

    if narrow:
        f = plt.figure(figsize=(89 / 25.4, 285 / 25.4))
        g = f.add_gridspec(5, 1, height_ratios=(1.15, 0.7, 1.15, 0.7, 1.4), hspace=0.42, left=0.16, right=0.97, top=0.98, bottom=0.04)
        at = [(g[0], g[1]), (g[2], g[3]), g[4]]
    else:
        f = plt.figure(figsize=(180 / 25.4, 172 / 25.4))
        g = f.add_gridspec(3, 2, height_ratios=(1.2, 0.85, 1.15), hspace=0.52, wspace=0.3, left=0.085, right=0.985, top=0.965, bottom=0.075)
        at = [(g[0, 0], g[1, 0]), (g[0, 1], g[1, 1]), g[2, :]]
    for k, (q, name, unit, ticks) in enumerate((("size", "Beam size", "mm", (0.3, 1, 3, 10)), ("emittance", "Normalized emittance", "mm mrad", (3, 5, 10, 20)))):
        x, y = get(q, "YAG7")
        lo, hi = min(x.min(), y.min()) / 1.15, max(x.max(), y.max()) * 1.15
        ticks = [t for t in ticks if lo < t < hi]
        a = f.add_subplot(at[k][0])
        a.plot([lo, hi], [lo, hi], color=GREY, lw=0.8, zorder=1)
        a.scatter(x, y, s=13, color=BLUE, alpha=0.55, lw=0, zorder=2)
        a.set(xscale="log", yscale="log", xlim=(lo, hi), ylim=(lo, hi), xlabel=f"RF-Track ({unit})", ylabel=f"Pocketbeam ({unit})")
        plain(a.xaxis, ticks)
        plain(a.yaxis, ticks)
        a.annotate("equal", (hi / 1.12, hi / 1.12), xytext=(-16, 0), textcoords="offset points", size=7.5, color="#5d635f", ha="right")
        tag(a, "ab"[k], f"{name}, YAG7", -0.1)
        b, t = f.add_subplot(at[k][1]), T[q, "YAG7"]
        b.axhspan(t["middle_95_low"], t["middle_95_high"], color=BLUE, alpha=0.11, lw=0)
        b.axhline(0, color=GREY, lw=0.8)
        b.axhline(t["mean_percent"], color=INK, lw=1)
        b.scatter(x, 100 * (y / x - 1), s=11, color=BLUE, alpha=0.55, lw=0, zorder=3)
        b.set(xscale="log", xlim=(lo, hi), ylim=(-5.5, 4.6), xlabel=f"{name} in RF-Track ({unit})", ylabel="Difference (%)")
        plain(b.xaxis, ticks)
        plain(b.yaxis, (-4, -2, 0, 2, 4))
        m = f"{t['mean_percent']:+.2f}".replace("-", "\u2212")
        b.text(0.015, 0.97, f"mean {m} %, s.d. {t['standard_deviation']:.2f} %, n = {t['settings']:.0f}", transform=b.transAxes, va="top", size=7.5)
        tag(b, "cd"[k], "", -0.1)
    a = f.add_subplot(at[2])
    Q = (("energy", "Energy"), ("length", "Bunch length"), ("emittance", "Emittance"), ("spread", "Energy spread"), ("size", "Beam size"), ("beta", "Twiss beta"))
    for i, (q, _) in enumerate(Q):
        for j, (s, (c, mark)) in enumerate(SCREENS.items()):
            x, y = get(q, s)
            d, t, p = 100 * (y / x - 1), T[q, s], len(Q) - 1 - i + (1 - j) * 0.25
            m, sd = t["mean_percent"], t["standard_deviation"]
            a.plot([d.min(), d.max()], [p, p], color=c, lw=0.7, solid_capstyle="butt")
            a.plot([m - sd, m + sd], [p, p], color=c, lw=3.2, alpha=0.45, solid_capstyle="butt")
            a.plot(m, p, mark, color=c, ms=4.4, mec="white", mew=0.5, label=s if i == 0 else None)
    a.axvline(0, color=GREY, lw=0.8, zorder=0)
    a.set_yticks(range(len(Q)), [n for _, n in Q][::-1])
    a.tick_params(axis="y", length=0)
    a.set(xlim=(-9.5, 5), ylim=(-0.6, len(Q) - 0.4), xlabel="Pocketbeam relative to RF-Track (%)")
    plain(a.xaxis, (-8, -6, -4, -2, 0, 2, 4))
    a.spines["left"].set_visible(False)
    a.legend(loc="upper left", handletextpad=0.3, title="Screen", title_fontsize=7.5, alignment="left")
    p = a.get_position()
    left = 0.27 if narrow else 0.2
    a.set_position([left, p.y0, 0.97 - left, p.height])
    tag(a, "e", "", (0.06 - left) / (0.97 - left))
    return f


def charge(narrow):
    """The difference between the programs against the charge, for three laser spots"""
    R = load("by_charge.csv")
    at = {(r["setting"], r["charge_pC"], r["program"]): r for r in R if r["screen"] == "YAG7"}
    if len(at) < 8:
        return None
    spots = (("small spot", "0.50 mm, 12 ps", ORANGE, "s"), ("start setting", "1.88 mm, 6 ps", BLUE, "o"), ("wide spot", "3.50 mm, 14 ps", PURPLE, "^"))
    f, axes = page(narrow, (2, 2), 126, 250, wide=dict(bottom=0.09, top=0.955, hspace=0.42, wspace=0.24), small=dict(bottom=0.04))
    kinds = (("Beam size", lambda r: both(r, "size")), ("Normalized emittance", lambda r: both(r, "emittance")), ("Bunch length", lambda r: r["length_ps"]))
    for k, (a, (title, of)) in enumerate(zip(axes, kinds)):
        a.axhline(0, color=GREY, lw=0.8, zorder=0)
        for s, label, c, mark in spots:
            v = sorted((q, 100 * (of(at[s, q, OURS]) / of(at[s, q, THEIRS]) - 1)) for t, q, p in at if t == s and p == THEIRS)
            if v:
                a.plot(*zip(*v), "-", marker=mark, color=c, ms=4.4, lw=0.9, label=label)
        a.set(xscale="log", xlim=(7, 9e4), ylabel="Pocketbeam against RF-Track (%)")
        tag(a, "abc"[k], f"{title}, YAG7", -0.1)
    axes[0].legend(title="Laser spot rms, flash", title_fontsize=7.5, alignment="left", handletextpad=0.4)
    a = axes[3]
    for s, _, c, mark in spots:
        for p, fill in ((THEIRS, c), (OURS, "white")):
            v = sorted((q, 100 * (1 - r["arriving"])) for (t, q, x), r in at.items() if t == s and x == p)
            if v:
                a.plot(*zip(*v), "-" if p == THEIRS else ":", marker=mark, color=c, mfc=fill, ms=4.4, lw=0.9)
    a.set(xscale="log", xlim=(7, 9e4), ylabel="Electrons lost (%)")
    a.set_ylim(-0.04 * a.get_ylim()[1], None)
    a.plot([], [], "o-", color=INK, ms=4.4, lw=0.9, label="RF-Track")
    a.plot([], [], "o:", color=INK, mfc="white", ms=4.4, lw=0.9, label="Pocketbeam")
    a.legend(handletextpad=0.4)
    tag(a, "d", "Lost on the way to YAG7", -0.1)
    for a in axes:
        plain(a.xaxis, (10, 100, 1000, 10000))
        a.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:g} pC" if v < 1000 else f"{v / 1000:g} nC"))
        a.set_xlabel("Charge")
    return f


# what is changed, row by row: Pocketbeam's cases, then RF-Track's
STEPS = {
    OURS: (
        ("n2000", "2,000 particles"),
        ("n5000", "5,000"),
        ("base", "10,000, usual"),
        ("n20000", "20,000"),
        ("n50000", "50,000"),
        ("coarse grid", "Grid 16×16×32"),
        ("fine grid", "Grid 64×64×128"),
        ("steps twice", "Steps twice as long"),
        ("steps half", "Steps half as long"),
    ),
    THEIRS: (
        ("n2000", "2,000 particles"),
        ("n5000", "5,000"),
        ("base", "10,000, usual"),
        ("n20000", "20,000"),
        ("n50000", "50,000"),
        ("coarse grid", "Grid 16×16×32"),
        ("fine grid", "Grid 64×64×128"),
        ("steps of 0.2 mm", "Steps 0.2, not 0.05 mm"),
        ("steps of 0.01 mm", "Steps 0.01 mm"),
        ("push every 8 mm", "Push every 8, not 4 mm"),
        ("push every 2 mm", "Push every 2 mm"),
        ("push every 1 mm", "Push every 1 mm"),
        ("tolerance 1e-7", "Tolerance 1e-7, not 1e-6"),
        ("draw", "Start electrons at random"),
        ("half the emission steps", "Half the emission steps"),
        ("twice the emission steps", "Twice the emission steps"),
    ),
}


def convergence_numbers():
    """{(program, setting): {case: row}}, and the noise {(program, setting, quantity): standard deviation in percent of the
    runs that differ only by a few macroparticles or by another draw of the start electrons}. In both programs the start
    electrons are spread evenly (quasi-random). RF-Track's fully random draws have a larger emittance, not only another
    one: they are a row of the figure and no part of the noise"""
    runs, noise = {}, {}
    for r in load("convergence.csv"):
        runs.setdefault((r["program"], r["setting"]), {})[r["case"]] = r
    for (p, s), v in runs.items():
        for q in ("size", "emittance"):
            x = np.array([both(r, q, "YAG7") for r in v.values() if r["changed"] == "a few macroparticles" or r["case"] == "base" or r["changed"] == "draw" and not (p == THEIRS and r["case"].startswith("draw"))])
            if len(x) >= 4 and any(r["changed"] == "draw" and not r["case"].startswith("draw") or r["changed"] == "draw" and p == OURS for r in v.values()):
                noise[p, s, q] = 100 * x.std(ddof=1) / x.mean()
    return runs, noise


def convergence(narrow):
    """Each program against its own finest run, with its noise as a band"""
    runs, noise = convergence_numbers()
    if not any("finest" in v for v in runs.values()):
        return None
    # only the rows with a run whose finest run is there as well
    done = {p: {c for (x, s), v in runs.items() if x == p and "finest" in v and s in SETTINGS for c in v} for p in STEPS}
    there = {p: [(c, n) for c, n in k if c in done[p] or c == "draw" and any(x.startswith("draw") for x in done[p])] for p, k in STEPS.items()}
    rows = [len(there[OURS]), len(there[THEIRS])]
    if narrow:
        f = plt.figure(figsize=(89 / 25.4, 300 / 25.4))
        g = f.add_gridspec(4, 1, height_ratios=(rows[0] + 2, rows[1], rows[0], rows[1]), left=0.4, right=0.97, top=0.93, bottom=0.035, hspace=0.38)
        axes = [f.add_subplot(g[i]) for i in range(4)]
    else:
        f = plt.figure(figsize=(180 / 25.4, 165 / 25.4))
        g = f.add_gridspec(2, 2, left=0.185, right=0.985, top=0.905, bottom=0.07, hspace=0.34, wspace=0.52)
        axes = [f.add_subplot(g[i, j]) for i in range(2) for j in range(2)]
    seen = {}
    for a, (letter, q, p) in zip(axes, (("a", "emittance", OURS), ("b", "emittance", THEIRS), ("c", "size", OURS), ("d", "size", THEIRS))):
        steps = there[p]
        sd = [noise[p, s, q] for s in SETTINGS if (p, s, q) in noise]
        if sd:
            a.axvspan(-2 * max(sd), 2 * max(sd), color=BAND, lw=0, zorder=0)
        a.axvline(0, color=GREY, lw=0.8, zorder=1)
        for i, (s, (label, c, mark)) in enumerate(SETTINGS.items()):
            v = runs.get((p, s), {})
            if "finest" not in v:
                continue
            for j, (case, _) in enumerate(steps):
                for k in v:
                    if k == case or case == "draw" and k.startswith("draw"):
                        x = 100 * (both(v[k], q, "YAG7") / both(v["finest"], q, "YAG7") - 1)
                        y = len(steps) - 1 - j + (2 - i) * 0.14
                        seen[s] = a.plot(x, y, mark, color=c, ms=4, mec="white", mew=0.4, zorder=3)[0]
        for j in range(1, len(steps)):
            a.axhline(j - 0.5, color="#eceeed", lw=0.6, zorder=0)
        a.set_yticks(range(len(steps)), [n for _, n in steps][::-1])
        a.tick_params(axis="y", length=0)
        a.spines["left"].set_visible(False)
        a.set_ylim(-0.6, len(steps) - 0.4)
        a.set_xscale("symlog", linthresh=2, linscale=1)
        a.set_xlim(-45, 110)
        plain(a.xaxis, (-20, -5, -2, 0, 2, 5, 20, 60))
        a.set_xlabel(f"{'Emittance' if q == 'emittance' else 'Beam size'} against the finest run (%)")
        tag(a, letter, p)
    f.legend([seen[s] for s in SETTINGS if s in seen], [SETTINGS[s][0] for s in SETTINGS if s in seen], loc="upper center", ncol=2 if narrow else 5, handletextpad=0.2, columnspacing=1.4)
    return f


def seconds(narrow):
    """Computing time against the difference from the finest run"""
    runs, noise = convergence_numbers()
    f, axes = page(narrow, (1, 2), 84, 172, wide=dict(top=0.83, bottom=0.14), small=dict(top=0.86, bottom=0.06, hspace=0.3))
    keys = {}
    for a, letter, q, title in zip(axes, "ab", ("emittance", "size"), ("Normalized emittance, YAG7", "Beam size, YAG7")):
        for (p, s), v in runs.items():
            if "finest" not in v or s not in SETTINGS:
                continue
            for case, r in v.items():
                if r["changed"] in ("a few macroparticles", "draw") or case == "finest" or " draw" in case:
                    continue
                x = abs(100 * (both(r, q, "YAG7") / both(v["finest"], q, "YAG7") - 1))
                keys[p, s] = a.plot(r["seconds"] * r["threads"], max(x, 0.02), SETTINGS[s][2], color=COLOUR[p], ms=4.4, mec="white", mew=0.4, alpha=0.85)[0]
        for p in (OURS, THEIRS):
            sd = [noise[p, s, q] for s in SETTINGS if (p, s, q) in noise]
            if sd:
                a.axhline(2 * float(np.median(sd)), color=COLOUR[p], lw=0.8, ls=(0, (4, 3)))
        a.set(xscale="log", yscale="log", xlim=(0.03, 9000), ylim=(0.018, 120), xlabel="Time of one run, seconds on one processor core", ylabel="Difference from the finest run (%)")
        plain(a.xaxis, (0.1, 1, 10, 100, 1000))
        plain(a.yaxis, (0.1, 1, 10, 100))
        tag(a, letter, title, -0.1)
    shown = [s for s in SETTINGS if any(k[1] == s for k in keys)]
    marks = [plt.Line2D([], [], ls="", marker="o", color=COLOUR[p], ms=4.4) for p in (OURS, THEIRS)]
    marks += [plt.Line2D([], [], ls="", marker=SETTINGS[s][2], color="white", mec=INK, ms=4.4) for s in shown]
    f.legend(marks, [OURS, THEIRS] + [SETTINGS[s][0] for s in shown], loc="upper center", ncol=2 if narrow else 4, handletextpad=0.2, columnspacing=1.4)
    return f


def disagree(narrow):
    """Where the programs part: electrons lost when the laser spot is off centre, and the smallest spot in three programs"""
    f, (a, b) = page(narrow, (1, 2), 74, 140, wide=dict(top=0.9, bottom=0.155), small=dict(top=0.95, bottom=0.07, hspace=0.4))
    for p, mark in ((THEIRS, "o"), (OURS, "s")):
        for what, fill in (("straight", COLOUR[p]), ("crooked machine", "white")):
            v = sorted(
                (r["laser_off_centre_mm"], 100 * (1 - r["arriving"]))
                for r in load("disagree.csv")
                if r["program"] == p and r["screen"] == "YAG7" and r["charge_pC"] == 1000 and r["laser_off_centre_mm"] != "" and (r["what"] == what if what[0] == "c" else r["what"] in ("straight machine", "laser spot off centre"))
            )
            if v:
                a.plot(*zip(*v), ls="-" if what == "straight" else "none", marker=mark, color=COLOUR[p], mfc=fill, ms=4.6, lw=0.9, label=f"{p.split()[0]}, {'straight machine' if what == 'straight' else 'crooked machines'}")
    a.set(xlabel="Laser spot off the centre of the cathode (mm)", ylabel="Electrons lost (%)", xlim=(-0.03, 1.06), ylim=(-1.2, 29))
    a.legend(loc="upper left", handletextpad=0.4)
    tag(a, "a", "1 nC, laser spot 0.5 mm rms", -0.1)
    three = {(r["program"], r["macroparticles"]): r for r in load("three_smallest_spot.csv")}
    for i, p in enumerate((THEIRS, THIRD, OURS)):
        v = [(n, 1000 * three[p, n]["size_mm"]) for n in (10000, 50000) if (p, n) in three]
        b.plot(*zip(*v), "-o", color=COLOUR[p], ms=5, lw=1)
        b.annotate(p.split()[0], v[-1], xytext=(7, 0), textcoords="offset points", va={OURS: "bottom", THIRD: "top"}.get(p, "center"), size=7.5, color=COLOUR[p])
    b.set(xscale="log", xlim=(8000, 130000), ylim=(0, 24), xlabel="Macroparticles", ylabel="Beam size at YAG7 (µm)")
    plain(b.xaxis, (10000, 50000))
    b.xaxis.set_major_formatter(FuncFormatter(lambda v, _: f"{v:,.0f}"))
    tag(b, "b", "2 nC, the smallest spot found", -0.1)
    return f


FIGURES = {x.__name__: x for x in (formulas, settings, charge, convergence, seconds, disagree)}


def draw(out, names=(), narrow=True, kinds=("pdf", "svg", "png", "webp"), dpi=400, before=""):
    """Writes the figures into the folder `out`; says which ones could be drawn"""
    out, done = pathlib.Path(out), []
    out.mkdir(parents=True, exist_ok=True)
    with matplotlib.rc_context({**matplotlib.rcParamsDefault, **STYLE, "backend": "Agg"}):
        for n in names or FIGURES:
            f = FIGURES[n](False)
            if f is None:
                continue
            for k in kinds:
                more = {"png": dict(dpi=dpi), "webp": dict(dpi=254, pil_kwargs=dict(quality=88))}.get(k, dict(metadata={"Date": None} if k == "svg" else {"CreationDate": None}))
                f.savefig(out / f"{before}{n}.{k}", **more)
            plt.close(f)
            if narrow:
                f = FIGURES[n](True)
                f.savefig(out / f"{n}-narrow.webp", dpi=290, pil_kwargs=dict(quality=88))
                plt.close(f)
            done.append(n)
    return done


if __name__ == "__main__":
    print("drawn:", *draw(sys.argv[1], sys.argv[2:]))
