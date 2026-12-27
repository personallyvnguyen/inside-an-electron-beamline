"""Makes every figure and table of research/ again from research/data.

    pip install numpy matplotlib
    python3 research/scripts/make.py search      one of them
    python3 research/scripts/make.py             all of them, under a minute

Each writes figures/NAME.png and tables/NAME.csv beside the data. What a figure shows and what it does not prove stands in
research/notes/findings.md.
"""

import csv
import gzip
import pathlib
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

HERE = pathlib.Path(__file__).resolve().parents[1]
SCREENS = ("YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7")
BLUE, ORANGE = "#257de0", "#f47230"
INK, QUIET = "#191919", "#666666"
# one hue from light to dark, for the charge, which is an amount
CHARGE = {100: "#84b9f3", 500: "#519ced", 1000: "#257de0", 2000: "#1b64be", 3000: "#0e3d7e"}
plt.rcParams.update({"font.size": 11, "axes.spines.top": False, "axes.spines.right": False, "axes.edgecolor": "#c3c2b7"})
plt.rcParams.update({"xtick.color": QUIET, "ytick.color": QUIET, "axes.labelcolor": QUIET, "axes.titlelocation": "left"})
plt.rcParams.update({"axes.grid": True, "grid.color": "#e1e0d9", "grid.linewidth": 0.7, "axes.axisbelow": True})


def load(name):
    """A table of research/data as {column: array}; numbers where the whole column is numbers, an empty cell is NaN"""
    f = HERE / "data" / name
    with gzip.open(f, "rt", newline="") if f.suffix == ".gz" else open(f, newline="") as h:
        head, *rows = csv.reader(h)
    res = {}
    for n, c in zip(head, zip(*rows)):
        try:
            res[n] = np.array([float(x) if x else np.nan for x in c])
        except ValueError:
            res[n] = np.array(c)
    return res


def mean(d, what, screen):
    """The two planes as one number: the square root of their product"""
    unit = {"rms": "mm", "emit": "mm_mrad"}[what]
    return np.sqrt(d[f"{screen}.{what}_x_{unit}"] * d[f"{screen}.{what}_y_{unit}"])


def write(name, head, rows, fig=None):
    (HERE / "tables").mkdir(exist_ok=True)
    with open(HERE / "tables" / f"{name}.csv", "w", newline="") as h:
        w = csv.writer(h, lineterminator="\n")
        w.writerow(head)
        w.writerows([[f"{x:.4g}" if isinstance(x, float) else x for x in r] for r in rows])
    if fig:
        (HERE / "figures").mkdir(exist_ok=True)
        fig.savefig(HERE / "figures" / f"{name}.png", dpi=150, bbox_inches="tight", facecolor="white")
        plt.close(fig)
    print(name, len(rows), "rows")


def search():
    """How the search got better, and what it cost"""
    d = load("search_best_settings.csv.gz")
    fig, ax = plt.subplots(figsize=(8, 4.2))
    rows = []
    for q in (500, 1000, 2000, 3000):
        m = (d["goal"] == "narrow_tube") & (d["set.charge_pC"] == q)
        v = np.where(np.isfinite(d["cost"][m]), d["cost"][m], np.inf)
        best = np.minimum.accumulate(v)
        ax.plot(np.arange(1, len(v) + 1), best, color=CHARGE[q], lw=2, label=f"{q:,} pC")
        i = np.argmin(np.where(d["steps"][m] == "fine", v, np.inf))
        rows.append([q, int(m.sum()), float(v[0]), float(best[99]), float(best[999]), float(v[i]), float(d["tube_0p3m_r95_mm"][m][i])])
    ax.set(yscale="log", xscale="log", xlabel="settings tried", ylabel="tube radius plus penalties, mm")
    ax.set_title("Best setting so far: the search still gained after a thousand tries")
    ax.legend(frameon=False, title="Charge")
    head = "charge_pC,settings_tried,first,best_of_100,best_of_1000,best_with_fine_steps,tube_radius_for_95_percent_mm"
    write("search", head.split(","), rows, fig)


def knobs():
    """Which knobs matter when each is turned alone through its whole range"""
    d = load("knobs_alone.csv.gz")
    k = [x.strip() for x in open(HERE / "data/knobs.csv").read().splitlines()[1:]]
    k = [x.split(",")[0] for x in k if not x.startswith("EEX")]
    rows = []
    for q in (2000, 1000):
        m = d["design"] == f"alone_{q}pC"
        at = {n: d["set." + n][m] for n in k}
        start = {n: v[0] for n, v in at.items()}
        for n in k:
            # the rows in which this knob, and none but it, was moved (thinning's direction is tried on a thinned spot)
            moved = at[n] != start[n]
            for o in k:
                if o != n and (n, o) != ("laser_thin_deg", "laser_thin"):
                    moved &= at[o] == start[o]
            moved[0] = True
            r = [q, n, int(moved.sum()) - 1]
            for what, s in (("rms", "YAG1"), ("rms", "YAG4"), ("rms", "YAG7"), ("emit", "YAG4")):
                v = mean(d, what, s)[m][moved]
                r.append(float(np.nanmax(v) / np.nanmin(v)))
            rows.append(r)
    fig, axes = plt.subplots(1, 2, figsize=(10, 4.4))
    for ax, c, t in ((axes[0], 5, "rms size at YAG7"), (axes[1], 6, "emittance at YAG4")):
        b = sorted((r for r in rows if r[0] == 2000), key=lambda r: r[c])[-10:]
        ax.barh([r[1] for r in b], [r[c] - 1 for r in b], left=1, height=0.6, color=BLUE)
        for i, r in enumerate(b):
            ax.text(r[c], i, f" {r[c]:.1f}", va="center", color=INK, fontsize=9)
        ax.set(title=t, xlabel="largest over smallest value")
        ax.grid(False, axis="y")
    fig.suptitle("Ten strongest knobs, each turned alone, 2,000 pC", x=0.01, ha="left")
    fig.tight_layout()
    write("knobs", "charge_pC,knob,places,size_YAG1,size_YAG4,size_YAG7,emittance_YAG4".split(","), rows, fig)


def shares():
    """Which knobs matter when all are turned at once, asked of the emulator"""
    d = load("knob_shares.csv")
    fig, axes = plt.subplots(1, 2, figsize=(10, 4.4))
    rows = []
    for ax, what, s in ((axes[0], "size", "YAG7"), (axes[1], "emittance", "YAG4")):
        m = np.flatnonzero((d["charge_pC"] == 2000) & (d["quantity"] == what) & (d["screen"] == s))
        m = m[np.argsort(d["total"][m])][-10:]
        y = np.arange(len(m))
        ax.barh(y + 0.2, d["total"][m], height=0.36, color=BLUE, label="with all it does together with others")
        ax.barh(y - 0.2, np.maximum(d["alone"][m], 0), height=0.36, color=ORANGE, label="alone")
        ax.set_yticks(y, d["knob"][m])
        ax.set(title=f"{what} at {s}", xlabel="share of the variance")
        ax.grid(False, axis="y")
        rows += [[what, s, d["knob"][i], float(d["total"][i]), float(d["alone"][i])] for i in m[::-1]]
    fig.suptitle("Ten strongest knobs with all turned at once, 2,000 pC", x=0.01, ha="left")
    fig.legend(*axes[0].get_legend_handles_labels(), loc="lower center", ncols=2, frameon=False)
    fig.tight_layout(rect=(0, 0.06, 1, 1))
    write("shares", "quantity,screen,knob,share_with_others,share_alone".split(","), rows, fig)


def numerics():
    """How much RF-Track's answer moves when only its numerics change"""
    d = load("rftrack_numerics.csv.gz")
    rows = []
    e, s = mean(d, "emit", "YAG4"), mean(d, "rms", "YAG4")
    for i, n in enumerate(d["id"]):
        case = n.split(".")[0]
        off = "nosc" in n
        ref = np.flatnonzero(d["id"] == ("nom.nosc_usual" if off else f"{case}.n2000" if f"{case}.n2000" in d["id"] else f"{case}.n2000_0"))
        r = [case, "off" if off else "on", int(d["macroparticles"][i]), d["bunch"][i], d["numerics"][i], float(s[i]), float(e[i])]
        rows.append(r + ([float(100 * (s[i] / s[ref[0]] - 1)), float(100 * (e[i] / e[ref[0]] - 1))] if len(ref) else ["", ""]))
    head = "case,space_charge,macroparticles,start_bunch,numerics,size_YAG4_mm,emittance_YAG4_mm_mrad,size_change_percent,emittance_change_percent"
    m = [r for r in rows if r[0] == "sol440"]
    fig, ax = plt.subplots(figsize=(8, 4.2))
    for kind, color in (("quasi-random", BLUE), ("random draw", ORANGE)):
        p = [r for r in m if r[3] == kind]
        ax.plot([r[2] for r in p], [r[6] for r in p], "o", ms=8, color=color, mec="white", label=f"start bunch: {kind}")
    ax.set(xscale="log", ylim=(0, None), xlabel="macroparticles", ylabel="emittance at YAG4, mm mrad")
    ax.set_xticks([2000, 10000, 50000], ["2,000", "10,000", "50,000"])
    ax.minorticks_off()
    ax.set_title("One setting (2,000 pC, SolM 440 A) in RF-Track with different numerics")
    ax.legend(frameon=False)
    write("numerics", head.split(","), rows, fig)


def programs():
    """RF-Track beside our tracker, one knob changed at a time"""
    a, b = load("rftrack_knob_by_knob.csv.gz"), load("tracker_knob_by_knob.csv.gz")
    names = [c for c in b if c.startswith("set.") and c != "set.EEX_D1_P_MeV"]
    A = np.stack([a[n] for n in names], 1)
    fig, axes = plt.subplots(1, 2, figsize=(10, 4.4))
    rows = []
    u = np.flatnonzero(b["design"] == "usual")
    pairs = []
    for i in u:
        x = np.array([b[n][i] for n in names])
        j = np.flatnonzero((np.abs(A - x) <= 1e-4 * np.maximum(1, np.abs(x))).all(1))
        if len(j):
            pairs.append((j[0], i))
    p = np.array(pairs)
    for what in ("rms", "emit"):
        for s in SCREENS:
            e = 100 * (mean(b, what, s)[p[:, 1]] / mean(a, what, s)[p[:, 0]] - 1)
            e = np.abs(e[np.isfinite(e)])
            rows.append([{"rms": "size", "emit": "emittance"}[what], s, len(e), *map(float, np.percentile(e, [50, 95, 100]))])
    for ax, what, s, t in ((axes[0], "rms", "YAG7", "rms size at YAG7, mm"), (axes[1], "emit", "YAG4", "emittance at YAG4, mm mrad")):
        x, y = mean(a, what, s)[p[:, 0]], mean(b, what, s)[p[:, 1]]
        lim = [0, 1.05 * np.nanmax([x, y])]
        ax.plot(lim, lim, color="#898781", lw=1)
        ax.plot(x, y, "o", ms=8, color=BLUE, mec="white")
        ax.set(xlabel="RF-Track", ylabel="our tracker", title=t)
    fig.suptitle(f"{len(p)} settings, one knob changed at a time. On the grey line both agree.", x=0.01, ha="left")
    fig.tight_layout()
    write("programs", "quantity,screen,settings,median_difference_percent,95_of_100_below,worst".split(","), rows, fig)


def emulator():
    """The emulator's errors on runs it has never seen"""
    sys.path.insert(0, str(HERE / "programs"))
    import emulator as em

    n, E = em.test()
    rows = [[q, s, n, *map(float, np.percentile(e[:, j], [50, 90, 95]))] for q, e in E.items() for j, s in enumerate(SCREENS)]
    fig, ax = plt.subplots(figsize=(8, 4.2))
    y = np.arange(len(SCREENS))
    for q, color, o in (("size", BLUE, 0.13), ("emittance", ORANGE, -0.13)):
        r = [x for x in rows if x[0] == q]
        ax.hlines(y + o, [x[3] for x in r], [x[4] for x in r], color=color, lw=2)
        ax.plot([x[3] for x in r], y + o, "o", ms=9, color=color, mec="white", label=f"{q}: half of the runs below")
        ax.plot([x[4] for x in r], y + o, "|", ms=12, mew=2, color=color, label=f"{q}: 90 of 100 runs below")
    ax.set_yticks(y, SCREENS)
    ax.invert_yaxis()
    ax.set(xlim=(0, None), xlabel="error, percent")
    ax.set_title(f"The emulator on {n:,} runs it has never seen")
    ax.legend(frameon=False)
    write("emulator", "quantity,screen,runs,median,90_of_100_below,95_of_100_below".split(","), rows, fig)


def source():
    """RF-Track: the beam's order against its size, at 2,000 pC"""
    d = load("rftrack_source_study.csv.gz")
    m = (d["set.charge_pC"] == 2000) & (d["YAG5.arriving"] > 0.97) & (d["bunch"] == "quasi-random")
    x, y = mean(d, "rms", "YAG5"), 1.0 * d["YAG4.emit_4d_mm_mrad"]
    fig, ax = plt.subplots(figsize=(8, 4.6))
    for n, mk, color in ((2000, "o", BLUE), (10000, "D", ORANGE)):
        i = m & (d["macroparticles"] == n)
        ax.plot(x[i], y[i], mk, ms=8, color=color, mec="white", ls="", label=f"{n:,} macroparticles")
    ax.set(xscale="log", xlabel="rms size at YAG5, mm", ylabel="4D emittance at YAG4, mm mrad", ylim=(0, None))
    ax.set_title("RF-Track, 2,000 pC, settings of laser, gun and solenoids: lower left is better")
    ax.legend(frameon=False)
    i = np.flatnonzero(m)
    i = i[np.lexsort((y[i],))]
    k = ["SolM_current", "SolBF_current", "Gun_phid", "laser_sigma_mm", "SolL1_current"]
    rows = [[d["id"][j], d["part"][j], int(d["macroparticles"][j]), float(y[j]), float(x[j]), float(d["YAG5.arriving"][j])] + [float(d["set." + a][j]) for a in k] for j in i]
    write("source", ["id", "part", "macroparticles", "emittance_4d_YAG4_mm_mrad", "size_YAG5_mm", "arriving", *k], rows, fig)


def solenoid():
    """The matching solenoid against the size at YAG4, for five charges"""
    d = load("stored_grid.csv.gz")
    m = (d["macroparticles"] == 10000) & (d["set.Gun_phid"] == 1.5) & (d["zone2_run"] == 12)
    fig, ax = plt.subplots(figsize=(8, 4.2))
    rows = []
    for q, color in CHARGE.items():
        i = np.flatnonzero(m & (d["set.charge_pC"] == q))
        x, y = d["set.SolM_current"][i], mean(d, "rms", "YAG4")[i]
        ax.plot(x, y, "o-", lw=2, ms=6, color=color, mec="white", label=f"{q:,} pC")
        rows += [[q, float(a), float(b)] for a, b in zip(x, y)]
    ax.set(xlabel="current of SolM, A", ylabel="rms size at YAG4, mm", ylim=(0, None))
    ax.set_title("More charge needs a stronger solenoid (RF-Track, 10,000 macroparticles)")
    ax.legend(frameon=False)
    write("solenoid", "charge_pC,SolM_A,size_YAG4_mm".split(","), rows, fig)


def times():
    """How long one run takes"""
    d = load("times.csv")
    n = d["program"].size
    head = list(d)
    write("times", head, [[d[c][i] if d[c].dtype.kind == "U" else float(d[c][i]) for c in head] for i in range(n)])


ALL = (search, knobs, shares, numerics, programs, emulator, source, solenoid, times)

if __name__ == "__main__":
    known = {f.__name__: f for f in ALL}
    for name in sys.argv[1:] or known:
        if name not in known:
            sys.exit(f"{name}? One of: {' '.join(known)}")
        known[name]()
