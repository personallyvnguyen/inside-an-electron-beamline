"""Makes every figure and table of research/ again from research/data.

    pip install numpy matplotlib
    python3 research/scripts/make.py search      one of them
    python3 research/scripts/make.py             all of them, about a minute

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

import accuracy as journal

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


def sections():
    """50 nC: a section made as good as possible for its own screen loses the beam later"""
    d = load("sections/sections.csv")
    ways = {
        "after SolM alone: four magnets, least emittance at YAG7": "SolM alone to YAG1,\nthen on",
        "after six knobs to YAG1: four magnets, least emittance at YAG7": "six knobs to YAG1,\nthen on",
        "after gun to YAG4: four magnets, least emittance at YAG7": "gun to YAG4,\nthen four magnets",
        "all 13 knobs at once, least emittance at YAG7": "all 13 knobs at once",
    }
    m = (d["limits"] == "free") & (d["charge_pC"] == 50000)
    fig, axes = plt.subplots(1, 2, figsize=(10, 3.8), sharey=True)
    rows = []
    for y, (w, name) in enumerate(ways.items()):
        for allowed, color, o in ((0, BLUE, -0.12), (0.01, ORANGE, 0.12)):
            i = m & (d["section"] == w) & (d["loss_allowed"] == allowed)
            e = np.sqrt(d["fine.YAG7.emit_x_mm_mrad"][i] * d["fine.YAG7.emit_y_mm_mrad"][i])
            lost = 100 * d["fine.lost"][i]
            for ax, v in zip(axes, (e, lost)):
                ax.plot(v, np.full(len(v), y + o), "o", ms=8, color=color, mec="white", label=f"loss allowed: {100 * allowed:.0f} percent" if y == 0 else None)
            rows += [[name.replace("\n", " "), allowed, int(s), float(a), float(b)] for s, a, b in zip(d["seed"][i], e, lost)]
    axes[0].set_yticks(range(len(ways)), list(ways.values()))
    axes[0].invert_yaxis()
    axes[0].set(xlim=(0, None), xlabel="emittance at YAG7, mm mrad")
    axes[1].set(xlim=(-2, None), xlabel="electrons lost, percent")
    fig.suptitle("50 nC: judged by YAG1 alone, the beam is lost later (Pocketbeam, three repeats)", x=0.01, ha="left")
    fig.legend(*axes[0].get_legend_handles_labels(), loc="lower center", ncols=2, frameon=False)
    fig.tight_layout(rect=(0, 0.07, 1, 1))
    write("sections", "way,loss_allowed,repeat,emittance_YAG7_mm_mrad,lost_percent".split(","), rows, fig)


def beams():
    """What an uneven laser spot costs, beside an even one of the same size"""
    d = load("imperfect/starting_beams.csv.gz")
    e = mean(d, "emit", "YAG7")
    names = [n for n in dict.fromkeys(d["beam"]) if n != "evenly filled"]
    rows = []
    for q in (1000, 50000):
        a = e[(d["charge_pC"] == q) & (d["beam"] == "evenly filled")].mean()
        for n in names:
            i = (d["charge_pC"] == q) & (d["beam"] == n)
            rows.append([q, n, float(100 * (e[i].mean() / a - 1)), float(100 * e[i].std(ddof=1) / a), float(100 * (1 - d["YAG7.arriving"][i].mean()))])
    by = {(r[0], r[1]): r for r in rows}
    names.sort(key=lambda n: by[1000, n][2])
    y = np.arange(len(names))
    fig, ax = plt.subplots(figsize=(9, 7))
    for q, color, o in ((1000, BLUE, 0.2), (50000, ORANGE, -0.2)):
        v = [by[q, n] for n in names]
        ax.barh(y + o, [r[2] for r in v], height=0.36, color=color, xerr=[r[3] for r in v], error_kw={"ecolor": QUIET, "lw": 1}, label=f"{q // 1000} nC")
        for k, r in enumerate(v):
            if r[4] > 1:
                ax.text(max(r[2] + r[3], 0) + 8, k + o, f"{r[4]:.0f} percent lost", va="center", fontsize=8, color=QUIET)
    ax.set_yticks(y, names)
    ax.grid(False, axis="y")
    ax.set(xlabel="change of the emittance at YAG7 against an even spot, percent (line: spread of 12 draws)")
    ax.set_title("An uneven laser spot costs much emittance (Pocketbeam)")
    ax.legend(frameon=False, loc="lower right")
    write("beams", "charge_pC,beam,emittance_change_percent,spread_percent,lost_percent".split(","), rows, fig)


def crooked():
    """100 random crooked machines, before and after mending"""
    d = load("imperfect/mending.csv.gz")
    e = mean(d, "emit", "YAG7")
    steps = ("nothing done", "at the end", "centred", "focused")
    rows = []
    for q in (1000, 50000):
        for off in (0.1, 0.3, 1):
            m = (d["charge_pC"] == q) & (d["off_rms_mm"] == off) & (d["laser_spot_may_move"] == 0)
            z = np.flatnonzero(m & (d["machine"] == 0) & (d["step"] == "focused"))[0]
            for s in steps:
                i = m & (d["machine"] > 0) & (d["step"] == s)
                good = np.nan_to_num(d["YAG7.arriving"][i]) / d["YAG7.arriving"][z] > 0.99
                g = 100 * (e[i][good] / e[z] - 1)
                rows.append([q, off, s, int(i.sum()), int(good.sum()), *map(float, np.percentile(g, [50, 10, 90])), float(np.median(d["shots"][i]))])
    fig, axes = plt.subplots(1, 2, figsize=(10, 3.9))
    for q, color, o in ((1000, BLUE, -0.12), (50000, ORANGE, 0.12)):
        r = [x for x in rows if x[0] == q and x[1] == 1]
        axes[0].plot([x[4] for x in r], np.arange(4) + o, "o", ms=9, color=color, mec="white", label=f"{q // 1000} nC")
        for k, x in enumerate(r):
            axes[0].text(x[4] - 3, k + o, str(x[4]), ha="right", va="center", fontsize=9, color=INK)
        r = [x for x in rows if x[0] == q and x[2] == "focused"]
        x = np.arange(3) + o
        axes[1].vlines(x, [v[6] for v in r], [v[7] for v in r], color=color, lw=2)
        axes[1].plot(x, [v[5] for v in r], "o", ms=9, color=color, mec="white", label=f"{q // 1000} nC")
    axes[0].set_yticks(range(4), [f"{s}\n({x[8]:.0f} shots)" for s, x in zip(steps, [x for x in rows if x[0] == 1000 and x[1] == 1])])
    axes[0].invert_yaxis()
    axes[0].set(xlim=(0, 108), xlabel="machines of 100 that bring 99 percent of the beam", title="Every part off by 1 mm rms")
    axes[1].set_xticks(range(3), ["0.1", "0.3", "1"])
    axes[1].set(xlabel="every part off by, mm rms", ylabel="emittance over a straight line's, percent", title="After mending (line: 80 of 100)")
    axes[1].legend(frameon=False, loc="upper left")
    fig.tight_layout()
    head = "charge_pC,off_rms_mm,step,machines,bring_99_percent,emittance_change_percent,of_100_10_below,of_100_90_below,shots"
    write("crooked", head.split(","), rows, fig)


def quadscan():
    """A scan of one four-pole magnet, fitted with and without the push between electrons"""
    d = load("imperfect/quadrupole_fits.csv")
    m = (d["errors"] == "all") & (d["plane"] == "x")
    fig, ax = plt.subplots(figsize=(8, 4.2))
    rows, ticks = [], []
    for x, (q, g) in enumerate(((100, "DQ4"), (100, "DQ7"), (1000, "DQ4"), (1000, "DQ7"), (50000, "DQ4"))):
        ticks.append(f"{q / 1000:g} nC\n{g}")
        for f, color, o in (("textbook, without the push", ORANGE, -0.12), ("with the push between electrons", BLUE, 0.12)):
            i = np.flatnonzero(m & (d["charge_pC"] == q) & (d["magnet"] == g) & (d["fit"] == f))[0]
            none = d["without_answer"][i] / d["fits"][i]
            v, s = float(d["emittance_over_true"][i]), float(d["scatter"][i])
            rows.append([q, g, f, v, s, float(d["own_error_bar"][i]), int(d["without_answer"][i]), int(d["fits"][i])])
            if none < 0.5:
                ax.vlines(x + o, v - s, v + s, color=color, lw=2)
                ax.plot(x + o, v, "o", ms=9, color=color, mec="white", label=f if x == 2 else None)
            else:
                ax.text(x + o, 0.62, "no beam\nfound", ha="center", fontsize=9, color=color)
    ax.axhline(1, color="#898781", lw=1)
    ax.set_xticks(range(5), ticks)
    ax.set(ylim=(0, 1.6), ylabel="emittance found over the true one")
    ax.set_title("A four-pole scan works at 1 nC and fails at 50 nC (line: scatter of 60 scans)")
    ax.legend(frameon=False, loc="upper left")
    head = "charge_pC,magnet,fit,emittance_over_true,scatter,own_error_bar,scans_without_answer,scans"
    write("quadscan", head.split(","), rows, fig)


def smallest():
    """The smallest spots found on the last screen, program by program"""
    a, b, c = load("smallest_spot/rftrack.csv"), load("smallest_spot/floors.csv"), load("three_programs/runs.csv")
    rows = []
    for q in (100, 500, 2000):
        i = (a["charge_pC"] == q) & (a["counts"] == 1)
        n = a["macroparticles"][i].max()
        rows.append(["RF-Track", q, int(n), float(a["spot_mm"][i & (a["macroparticles"] == n)].min())])
    for q in (100, 500, 1000, 3000):
        i = b["charge_pC"] == q
        rows.append(["Pocketbeam", q, 10000, float(b["found_spot_mm"][i].min())])
    for p, n in (("Impact-T 3.1.5", "Impact-T"), ("Pocketbeam", "Pocketbeam")):
        i = (c["program"] == p) & (c["setting"] == "small spot") & (c["screen"] == "YAG7") & (c["macroparticles"] == 50000) & (c["grid"] == "32x32x64")
        i &= np.char.startswith(c["case"], "push on")
        rows.append([n, 2000, 50000, float(c["size_both_planes_mm"][i][0])])
    fig, ax = plt.subplots(figsize=(8, 4.2))
    for n, color, mk in (("RF-Track", ORANGE, "o"), ("Pocketbeam", BLUE, "o"), ("Impact-T", INK, "D")):
        r = sorted(x[1:] for x in rows if x[0] == n)
        ax.plot([x[0] for x in r], [x[2] for x in r], mk + "-", lw=1, ms=9, color=color, mec="white", label=n)
    ax.set(xscale="log", yscale="log", xlabel="charge, pC", ylabel="rms size at YAG7, both planes, mm")
    ax.set_xticks([100, 500, 1000, 2000, 3000], ["100", "500", "1,000", "2,000", "3,000"])
    ax.set_yticks([0.005, 0.01, 0.02, 0.03], ["0.005", "0.01", "0.02", "0.03"])
    ax.minorticks_off()
    ax.set_title("The smallest spots found. Simulated, and hard to hold")
    ax.legend(frameon=False)
    write("smallest", "program,charge_pC,macroparticles,size_mm".split(","), rows, fig)


def tolerance():
    """What small errors do to the smallest spots"""
    d = load("smallest_spot/tolerance.csv")
    kinds = (("nothing", 0, "spot_mm", "as set"), ("the four magnets", 0.1, "spot_mm", "four magnets off by 0.1 percent"), ("the four magnets", 1, "spot_mm", "four magnets off by 1 percent"),
             ("everything", 1, "spot_magnets_set_again_mm", "everything off by 1 percent,\nfour magnets set again"))
    rows = []
    fig, ax = plt.subplots(figsize=(8, 3.6))
    for s in dict.fromkeys(d["setting"]):
        for y, (m, e, c, name) in enumerate(kinds):
            v = d[c][(d["setting"] == s) & (d["moved"] == m) & (d["error_percent"] == e)]
            rows.append([s, name.replace("\n", " "), len(v), float(np.median(v)), float(np.quantile(v, 0.9))])
            if s == "m2000-2":
                ax.plot(v, np.full(len(v), y), "o", ms=7, color=BLUE, alpha=0.45, mec="none")
                ax.plot(np.median(v), y, "|", ms=22, mew=3, color=INK)
    ax.set_yticks(range(4), [k[3] for k in kinds])
    ax.invert_yaxis()
    ax.set(xscale="log", xlabel="rms size at YAG7, mm (line: the middle one)")
    ax.set_xticks([0.02, 0.05, 0.1, 0.2, 0.5, 1], ["0.02", "0.05", "0.1", "0.2", "0.5", "1"])
    ax.minorticks_off()
    ax.set_title("The smallest spot at 2,000 pC: 24 draws of errors (Pocketbeam)")
    write("tolerance", "setting,error,draws,size_mm_middle,size_mm_90_of_100_below".split(","), rows, fig)


def distribution():
    """One setting in how many reaches a size?"""
    d = load("distribution/shares.csv")
    fig, ax = plt.subplots(figsize=(8, 4.6))
    rows = []
    for w, color, x0 in (("beam centred, 33 settings", BLUE, 0.05), ("all 61 settings", ORANGE, 0.1)):
        m = (d["way"] == w) & np.char.startswith(d["goal"], "spot under") & (d["share"] > 0)
        x = np.array([float(g.split()[2]) for g in d["goal"][m]])
        i = np.flatnonzero(m)[(x <= 2) & (x >= x0)]
        x = x[(x <= 2) & (x >= x0)]
        ax.fill_between(x, d["one_in_low"][i], d["one_in_high"][i], color=color, alpha=0.2, lw=0)
        ax.plot(x, d["one_in"][i], "o-", lw=2, ms=6, color=color, mec="white", label=w + (", steering too" if "61" in w else ""))
        rows += [[w, float(a), *(float(d[c][j]) for c in ("one_in", "one_in_low", "one_in_high"))] for a, j in zip(x, i)]
    ax.set(xscale="log", yscale="log", xlabel="rms size at YAG7 under, mm", ylabel="one setting in so many")
    ax.set_xticks([0.05, 0.1, 0.2, 0.5, 1, 2], ["0.05", "0.1", "0.2", "0.5", "1", "2"])
    ax.minorticks_off()
    ax.set_title("Small spots are rare: settings drawn evenly, 2,000 pC (Pocketbeam)")
    ax.legend(frameon=False)
    write("distribution", "way,size_under_mm,one_in,one_in_low,one_in_high".split(","), rows, fig)


def race():
    """Eight searches on one problem"""
    d = load("search_race/xopt_race_runs.csv.gz")
    fig, ax = plt.subplots(figsize=(9, 4.8))
    rows, ends = [], []
    strong = {"our ladder": BLUE, "Xopt, Bayesian, expected improvement": ORANGE, "Xopt, Nelder-Mead": INK}
    for w in dict.fromkeys(d["method"]):
        c = []
        for s in (1, 2, 3):
            i = (d["method"] == w) & (d["seed"] == s)
            c.append(np.where(np.isfinite(d["best_so_far"][i]), d["best_so_far"][i], np.inf)[np.argsort(d["run"][i])])
        n = min(map(len, c))
        v = np.median([x[:n] for x in c], 0)
        ok = np.isfinite(v)
        ax.plot(np.arange(1, n + 1)[ok], v[ok], color=strong.get(w, "#b5b3aa"), lw=2.5 if w in strong else 1.3, zorder=3 if w in strong else 2)
        ends.append([n, float(v[-1]), w])
        rows += [[w, k, *(float(x[k - 1]) for x in c)] for k in (16, 40, 120, 240, 470) if k <= n]
    ends.sort(key=lambda e: e[1])
    y = 0
    for n, v, w in ends:
        y = max(v, y + 0.06)
        ax.annotate(w, (n, v), (560, y), fontsize=9, color=strong.get(w, QUIET), va="center", arrowprops={"arrowstyle": "-", "color": "#c3c2b7", "lw": 0.6}, annotation_clip=False)
    ax.set(xscale="log", xlim=(8, 520), ylim=(1.1, 2.7), xlabel="runs of the tracker", ylabel="least emittance at YAG4 so far, mm mrad")
    ax.set_xticks([10, 20, 50, 100, 200, 500], ["10", "20", "50", "100", "200", "500"])
    ax.minorticks_off()
    ax.set_title("1 nC, eight knobs, no electron lost: the middle one of three repeats")
    write("race", "method,runs,repeat_1,repeat_2,repeat_3".split(","), rows, fig)


def rules():
    """The current of SolM that makes the beam smallest, against the charge"""
    d = load("rules/solenoid_scans.csv.gz")
    fig, ax = plt.subplots(figsize=(8, 4.2))
    rows = []
    for s, color in (("YAG4", BLUE), ("YAG1", ORANGE)):
        q, best = [], []
        for k in np.unique(d["scan"][d["group"] == "charge alone"]):
            i = (d["group"] == "charge alone") & (d["scan"] == k)
            x, v = d["set.SolM_current"][i], np.log(mean(d, "rms", s)[i])
            j = int(np.argmin(v))
            if 0 < j < len(v) - 1:
                a, b, _ = np.polyfit(x[j - 1 : j + 2] - x[j], v[j - 1 : j + 2], 2)
                q.append(d["set.charge_pC"][i][0])
                best.append(x[j] - b / 2 / a)
        rows += [[s, float(a), float(b)] for a, b in zip(q, best)]
        ax.plot(q, best, "o-", lw=2, ms=7, color=color, mec="white", label=f"smallest at {s}")
    ax.set(xscale="log", xlabel="charge, pC", ylabel="best current of SolM, A")
    ax.set_xticks([100, 250, 500, 1000, 2000, 3500], ["100", "250", "500", "1,000", "2,000", "3,500"])
    ax.minorticks_off()
    ax.set_title("From 500 pC on, twice the charge asks for about 24 A more (Pocketbeam)")
    ax.legend(frameon=False)
    write("rules", "screen,charge_pC,best_SolM_A".split(","), rows, fig)


def three():
    """RF-Track and Pocketbeam beside Impact-T, without and with the push between electrons"""
    d = load("three_programs/runs.csv")
    size = np.sqrt(d["rms_x_mm"] * d["rms_y_mm"])
    fig, axes = plt.subplots(1, 2, figsize=(10, 4), sharey=True)
    rows = []
    for ax, push, t in ((axes[0], "no push", "without the push between electrons"), (axes[1], "push on", "with it")):
        case = d["case"] == f"{push}, start setting, 10,000 particles, 32x32x64"
        for p, name, color in (("RF-Track 2.7.3", "RF-Track", ORANGE), ("Pocketbeam", "Pocketbeam", BLUE)):
            v = [float(100 * (size[case & (d["program"] == p) & (d["screen"] == s)][0] / size[case & (d["program"] == "Impact-T 3.1.5") & (d["screen"] == s)][0] - 1)) for s in SCREENS]
            ax.plot(range(6), v, "o-", lw=2, ms=8, color=color, mec="white", label=name)
            rows += [[push, name, s, x] for s, x in zip(SCREENS, v)]
        ax.axhline(0, color="#898781", lw=1)
        ax.set_xticks(range(6), SCREENS)
        ax.set_title(t)
    axes[0].set(ylabel="rms size against Impact-T's, percent")
    axes[0].legend(frameon=False)
    fig.suptitle("Three programs, the same electrons, start setting, 2,000 pC", x=0.01, ha="left")
    fig.tight_layout()
    write("three", "push,program,screen,size_against_impact_t_percent".split(","), rows, fig)


def pairs():
    """131 settings in RF-Track and in Pocketbeam"""
    d = load("two_programs/pairs.csv.gz")
    fig, axes = plt.subplots(1, 2, figsize=(10, 4))
    ref = {n: i for i, n in enumerate(d["setting"]) if d["program"][i] == "RF-Track 2.7.3"}
    rows = []
    for n, color in ((2000, ORANGE), (10000, BLUE)):
        i = np.flatnonzero((d["program"] == "Pocketbeam") & (d["macroparticles"] == n) & [s in ref for s in d["setting"]])
        j = np.array([ref[s] for s in d["setting"][i]])
        v = [100 * (mean(d, w, "YAG7")[i] / mean(d, w, "YAG7")[j] - 1) for w in ("rms", "emit")]
        for ax, x in zip(axes, v):
            u = np.sort(np.abs(x[np.isfinite(x)]))
            ax.plot(np.arange(1, len(u) + 1) / len(u) * 100, u, color=color, lw=2.5, label=f"{n:,} macroparticles in Pocketbeam")
        rows += [[d["setting"][a], n, float(x), float(y)] for a, x, y in zip(i, *v)]
    axes[0].set(ylim=(0, None), title="rms size at YAG7", ylabel="difference to RF-Track, percent")
    axes[1].set(ylim=(0, None), title="emittance at YAG7")
    for ax in axes:
        ax.set(xlim=(0, 100), xlabel="percent of the settings below")
    axes[1].legend(frameon=False, loc="upper left")
    fig.suptitle("131 settings, one knob moved at a time; RF-Track with 10,000 macroparticles", x=0.01, ha="left")
    fig.tight_layout()
    write("pairs", "setting,macroparticles,size_YAG7_percent,emittance_YAG7_percent".split(","), rows, fig)


def numerics50():
    """Particles, grid and steps at 1 nC and 50 nC"""
    d = load("sections/numerics.csv")
    ways = [(2000, "16x16x32"), (10000, "16x16x32"), (10000, "32x32x64"), (50000, "32x32x64"), (50000, "64x64x128"), (100000, "64x64x128")]
    fig, axes = plt.subplots(1, 2, figsize=(10, 4.2), sharey=True)
    rows = []
    for ax, c in zip(axes, ("1 nC", "50 nC")):
        for s, color in (("YAG1", "#84b9f3"), ("YAG4", "#257de0"), ("YAG7", "#0e3d7e")):
            e = mean(d, "emit", s)
            v = [float(e[(d["program"] == "Pocketbeam") & (d["case"] == c) & (d["steps"] == "usual") & (d["macroparticles"] == n) & (d["grid"] == g)][0]) for n, g in ways]
            ax.plot(range(len(ways)), [100 * (x / v[-1] - 1) for x in v], "o-", lw=2, ms=7, color=color, mec="white", label=s)
            rows += [[c, s, n, g, x, 100 * (x / v[-1] - 1)] for (n, g), x in zip(ways, v)]
        ax.axhline(0, color="#898781", lw=1)
        ax.set_xticks(range(len(ways)), [f"{n:,}\n{g}" for n, g in ways], fontsize=8)
        ax.set_title(c)
    axes[0].set(ylabel="emittance against the finest run, percent")
    axes[0].legend(frameon=False)
    fig.suptitle("Few particles and a coarse grid mislead: upward at 1 nC, mostly downward at 50 nC (Pocketbeam)", x=0.01, ha="left")
    fig.tight_layout()
    write("numerics50", "case,screen,macroparticles,grid,emittance_mm_mrad,against_finest_percent".split(","), rows, fig)


def measured():
    """The simulated beam beside open measurements of 2021"""
    d = load("measured_2021/how_far_from_the_measurement.csv")
    ways = (("51 of the scan", "fit, nothing added", "51 settings, fitted"), ("51 of the scan", "fit with an added emittance", "51 settings, fitted\nwith an added emittance"),
            ("37 held back", "best of the fit, nothing added", "37 settings not seen"), ("37 held back", "best of the fit, with an added emittance", "37 settings not seen,\nwith an added emittance"))
    fig, ax = plt.subplots(figsize=(8, 3.8))
    rows = []
    for q, color, o in (("height", BLUE, -0.12), ("divergence", ORANGE, 0.12)):
        v = [float(100 * d["off_rms"][(d["settings"] == s) & (d["answer"] == a) & (d["quantity"] == q)][0]) for s, a, _ in ways]
        ax.plot(v, np.arange(4) + o, "o", ms=9, color=color, mec="white", label={"height": "height of the beam", "divergence": "spread of directions"}[q])
        rows += [[s, a, q, x] for (s, a, _), x in zip(ways, v)]
    ax.set_yticks(range(4), [w[2] for w in ways])
    ax.invert_yaxis()
    ax.set(xlim=(0, None), xlabel="difference to the measurement, rms, percent")
    ax.set_title("The real beam's directions spread more than ours")
    ax.legend(frameon=False)
    write("measured", "settings,answer,quantity,off_rms_percent".split(","), rows, fig)


def improve():
    """What changes of the machine would bring, each with its own best settings"""
    d = load("improve/rftrack_runs.csv")
    e = mean(d, "emit", "YAG4")
    ways = (("newwide", "the machine as it is"), ("gun120wide", "a gun of 120 MV/m"), ("copperwide", "a cathode as cool as copper"), ("pulse20wide", "a flash of up to 20 ps"))
    fig, ax = plt.subplots(figsize=(8, 3.6))
    rows = []
    for q, color, o in ((1000, BLUE, -0.2), (2000, ORANGE, 0.2)):
        i = [np.flatnonzero((d["case"] == f"{c}_{q}") & (d["emission_steps"] == 300))[0] for c, _ in ways]
        ax.barh(np.arange(4) + o, e[i], height=0.36, color=color, label=f"{q // 1000} nC")
        for k, j in enumerate(i):
            ax.text(e[j], k + o, f" {e[j]:.2f}", va="center", fontsize=9, color=INK)
            rows.append([ways[k][1], q, float(e[j]), float(d["YAG4.length_ps"][j]), float(d["YAG4.arriving"][j])])
    ax.set_yticks(range(4), [w[1] for w in ways])
    ax.invert_yaxis()
    ax.grid(False, axis="y")
    ax.set(xlim=(0, 2.6), xlabel="emittance at YAG4, mm mrad")
    ax.set_title("Laser, gun and solenoids searched each time (RF-Track, one run each)")
    ax.legend(frameon=False, loc="center right")
    write("improve", "change,charge_pC,emittance_YAG4_mm_mrad,length_ps,arriving".split(","), rows, fig)


def emulator_tests():
    """What twice the training runs bring"""
    d = load("emulator_tests.csv")
    fig, axes = plt.subplots(1, 2, figsize=(10, 3.8))
    rows = []
    for ax, q in zip(axes, ("size", "emittance")):
        for n, color, o in ((3276, ORANGE, -0.13), (7014, BLUE, 0.13)):
            i = [np.flatnonzero((d["training_runs"] == n) & (d["quantity"] == q) & (d["screen"] == s))[0] for s in SCREENS]
            y = np.arange(6) + o
            ax.hlines(y, d["half_within"][i], d["of_100_90_within"][i], color=color, lw=2)
            ax.plot(d["half_within"][i], y, "o", ms=8, color=color, mec="white", label=f"learned from {n:,} runs")
            ax.plot(d["of_100_90_within"][i], y, "|", ms=12, mew=2, color=color)
            rows += [[q, s, n, float(d["half_within"][j]), float(d["of_100_90_within"][j])] for s, j in zip(SCREENS, i)]
        ax.set_yticks(range(6), SCREENS)
        ax.invert_yaxis()
        ax.set(xlim=(0, None), xlabel="error, percent (dot: half below; bar: 90 of 100)", title=q)
    fig.legend(*axes[0].get_legend_handles_labels(), loc="lower center", ncols=2, frameon=False)
    fig.suptitle("The trained model on runs it had not seen", x=0.01, ha="left")
    fig.tight_layout(rect=(0, 0.07, 1, 1))
    write("emulator_tests", "quantity,screen,training_runs,half_below_percent,90_of_100_below_percent".split(","), rows, fig)


def accuracy():
    """How far Pocketbeam is from formulas, RF-Track and Impact-T, whether each program settles, and what a run costs"""
    journal.draw(HERE / "figures", narrow=False, kinds=("png",), dpi=200, before="accuracy_")


ALL = (search, knobs, shares, numerics, programs, emulator, source, solenoid, times, sections, beams, crooked, quadscan, smallest, tolerance)
ALL += (distribution, race, rules, three, pairs, numerics50, measured, improve, emulator_tests, accuracy)

if __name__ == "__main__":
    known = {f.__name__: f for f in ALL}
    for name in sys.argv[1:] or known:
        if name not in known:
            sys.exit(f"{name}? One of: {' '.join(known)}")
        known[name]()
