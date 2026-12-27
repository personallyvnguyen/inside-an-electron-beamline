"""The report's figures as vector graphics from data/ (through make_numbers.py): python3 make_figures.py [NAME...]. Two hues that differ in
brightness too, and different marks or strokes, so that a grey print can be read."""
import json, math, pathlib, shutil, sys
import matplotlib; matplotlib.use("pdf")
import matplotlib.pyplot as plt, numpy as np
from matplotlib.patches import Rectangle, Ellipse
import make_numbers as N
O = pathlib.Path(__file__).parent / "figures"; ROOT = pathlib.Path(__file__).parents[2]
BL, OR, INK, MU, GR = "#1f5fae", "#d9622b", "#1a1a1a", "#666666", "#d8d8d8"
plt.rcParams.update({"text.usetex": bool(shutil.which("latex")), "text.latex.preamble": r"\usepackage{newpxtext,newpxmath}", "font.family": "serif", "font.size": 8, "axes.labelsize": 8, "xtick.labelsize": 7.5, "ytick.labelsize": 7.5, "legend.fontsize": 7.5, "axes.edgecolor": MU, "axes.linewidth": .6,
    "xtick.color": MU, "ytick.color": MU, "xtick.labelcolor": INK, "ytick.labelcolor": INK, "axes.spines.top": False, "axes.spines.right": False, "axes.grid": True, "grid.color": "#e8e8e8", "grid.linewidth": .5, "axes.axisbelow": True, "lines.linewidth": 1.4, "legend.frameon": False, "axes.titlesize": 8, "axes.titlelocation": "left"})
C1, C2 = 3.37, 6.95
def save(f, n): f.savefig(O / f"{n}.pdf", bbox_inches="tight", pad_inches=.02, metadata={"CreationDate": None}); plt.close(f); print(n)
# 1 the machine
def machine():
    z = {k: v["z_m"] for k, v in json.loads((ROOT / "lattices/zone1_positions.json").read_text())["elements"].items()}; y4 = z["YAG4"]
    q = dict(DQ1=.882650, DQ2=1.127252, DQ3=1.5113, DQ4=2.219452, DQ5=2.48285, DQ6=2.73685, DQ7=3.0099); f, ax = plt.subplots(figsize=(C2, 1.75)); ax.grid(False)
    ax.plot([0, y4 + 6.7], [0, 0], color=MU, lw=.8, zorder=1)
    ax.add_patch(Rectangle((0, -.32), .3, .64, fc=BL, ec="none", zorder=3)); ax.text(.02, .92, "gun, SolBF, SolM", ha="left", fontsize=7.5); ax.plot([.15, .15], [.36, .84], color=MU, lw=.5)
    for i in range(1, 7):
        on = i not in (4, 6); ax.add_patch(Rectangle((z[f"L{i}"] - .5, -.24), 1., .48, fc=GR if on else "white", ec=INK, lw=.7, ls="-" if on else (0, (3, 2)), zorder=2)); ax.text(z[f"L{i}"], 0, f"L{i}", ha="center", va="center", fontsize=7.5, zorder=4)
    for k in ("SolL1", "SolL2", "SolL4"): ax.plot([z[k]] * 2, [-.42, .42], color=INK, lw=2.4, solid_capstyle="butt"); ax.text(z[k] + (.12 if k == "SolL4" else 0), .62, k, ha="center", fontsize=7)
    for k, p in {**{y: z[y] for y in ("YAG1", "YAG2", "YAG3", "YAG4")}, "YAG5": y4 + 5.11175, "YAG7": y4 + 6.41985}.items(): ax.plot([p, p], [-.55, .55], color=OR, lw=1.3, ls=(0, (2, 1))); ax.text(p, -.8, k, ha="center", color=INK, fontsize=7.5)
    for k, p in q.items():
        on = int(k[2]) > 3; ax.add_patch(Ellipse((y4 + p, 0), .13, .8, fc=BL if on else "white", ec=BL, lw=.8, zorder=3))
    ax.text(y4 + 2.61, .92, "DQ4 to DQ7", ha="center", fontsize=7.5); ax.text(y4 + 1.17, .55, "DQ1 to DQ3", ha="center", fontsize=7)
    ax.add_patch(Rectangle((y4 + 4.45, -.13), .3, .26, fc="white", ec=INK, hatch="////", lw=.6, zorder=3)); ax.text(y4 + 4.6, .55, "tube", ha="center", fontsize=7.5)
    ax.set(xlim=(-.3, y4 + 6.75), ylim=(-1., 1.15), yticks=[], xlabel="distance from the cathode (m)"); ax.spines["left"].set_visible(False); ax.set_xticks(range(0, 19, 2)); save(f, "machine")
# 3 RF-Track settling
def settling():
    R = N.R; f, ax = plt.subplots(1, 3, figsize=(C2, 2.15), gridspec_kw=dict(wspace=.34, width_ratios=[1, 1, 1.25]))
    for y, c, m, l in (("YAG1", BL, "o", "-"), ("YAG4", OR, "s", "--")):
        ax[0].plot([2, 10, 50], [N.E(f"nom.n{n}", y) for n in (2000, 10000, 50000)], color=c, marker=m, ls=l, ms=4.5, label=y)
        ax[1].plot([0, 1], [N.E("nom.n10000", y), N.E("nom.n10000_g32", y)], color=c, marker=m, ls=l, ms=4.5)
        ax[0].annotate(y, (50, N.E("nom.n50000", y)), xytext=(5, -2.5), textcoords="offset points", fontsize=7.5); ax[1].annotate(y, (1, N.E("nom.n10000_g32", y)), xytext=(5, -2.5), textcoords="offset points", fontsize=7.5)
    ax[0].set(xscale="log", xticks=[2, 10, 50], xlim=(1.6, 95), ylim=(5.6, 6.6), xlabel="macroparticles (thousands)", ylabel=r"emittance (mm\,mrad)", title="(a) 2 nC, more particles"); ax[0].set_xticklabels(["2", "10", "50"]); ax[0].minorticks_off()
    ax[1].set(xticks=[0, 1], xlim=(-.3, 1.55), ylim=(5.6, 6.6), title="(b) 2 nC, finer grid", xlabel="grid"); ax[1].set_xticklabels([r"$16^2{\times}32$", r"$32^2{\times}64$"])
    v = [N.E(i, "YAG1") for _, i in N.ns]; ax[2].plot(range(len(v)), v, "o", color=BL, ms=5); ax[2].axhline(N.e(6, "YAG1"), color=OR, ls="--", lw=1.2); ax[2].text(5.35, N.e(6, "YAG1") + .025, "Pocketbeam, same electrons", ha="right", fontsize=7.5)
    ax[2].set(xticks=range(len(v)), ylim=(2.3, 2.8), xlim=(-.5, 5.5), title="(c) no space charge, YAG1", xlabel="tolerance, or fixed step (mm/$c$)"); ax[2].set_xticklabels(["$10^{-6}$", "$10^{-8}$", "$10^{-9}$", "$10^{-10}$", "0.05", "0.02"]); save(f, "settling")
# 4 the ball's field
def ball():
    n = [8, 16, 32, 64]; v = [abs(N.fo[f"uniform ball's field, grid {a}x{a}x{2 * a} [1/mm2]"][2]) for a in n]; f, ax = plt.subplots(figsize=(C1, 2.0))
    ax.plot(n, v, "o-", color=BL, ms=5); ax.plot(n, [v[1] * (16 / a) ** 2 for a in n], ls="--", color=MU, lw=1); ax.text(34, v[1] * .25 * 1.35, "second order", fontsize=7.5, color=INK)
    ax.set(xscale="log", yscale="log", xticks=n, xlabel="grid nodes across the bunch ($n\\times n\\times 2n$)", ylabel=r"error of the field (\%)"); ax.set_xticklabels(n); ax.minorticks_off(); save(f, "ball")
# 5 the comparison
def comparison():
    f, ax = plt.subplots(1, 2, figsize=(C1, 2.05), sharey=True, gridspec_kw=dict(wspace=.12))
    for a, c, t in zip(ax, ("size", "emit"), ("(a) size", "(b) emittance")):
        for k, co, ls in (("knob", BL, "-"), ("off", OR, "--")):
            v = np.sort(np.abs(N.er[k, "YAG4", c])); a.step(np.r_[0, v], np.r_[0, np.arange(1, len(v) + 1) / len(v)] * 100, where="post", color=co, ls=ls, label="131, one knob" if k == "knob" else "24, many knobs")
        a.set(title=t, xlabel=r"difference (\%)", xlim=(0, 20 if c == "emit" else 12), ylim=(0, 101))
    ax[0].set_ylabel(r"settings below it (\%)"); ax[1].legend(loc="lower right", handlelength=1.8); save(f, "comparison")
# 6 the spot
def spot():
    P = json.loads((ROOT / "docs/report/data/four_magnets_electrons.json").read_text())["at"]; f, ax = plt.subplots(1, 3, figsize=(C2, 2.35), gridspec_kw=dict(wspace=.3)); lim = (9, 9, .45)
    for a, s, l, t in zip(ax, ("today", "spot4", "spot4"), lim, ("(a) start settings", "(b) DQ4 to DQ7 set", "(c) the same, 20 times larger")):
        p = np.array(P[s]); p = p - np.median(p, 0); a.plot(p[:, 0], p[:, 1], ".", ms=1.6, mec="none", color=BL if s == "today" else OR, alpha=.6, rasterized=True); a.set(xlim=(-l, l), ylim=(-l, l), aspect="equal", title=t, xlabel="$x$ (mm)")
        print(s, l, "outside", int((np.abs(p).max(1) > l).sum()))
    ax[1].add_patch(Rectangle((-.45, -.45), .9, .9, fill=False, ec=INK, lw=.7)); ax[0].set_ylabel("$y$ (mm)"); save(f, "spot")
# 7 errors of the magnets
def errors():
    f, ax = plt.subplots(figsize=(C1, 2.1)); j = np.linspace(-.17, .17, 16)
    for i, (p, v) in enumerate(N.rnd.items()): ax.plot(i + j, v, "o", ms=3.4, color=BL, mec="white", mew=.3); m = np.median(v); ax.plot([i - .3, i + .3], [m, m], color=INK, lw=1.6); ax.annotate(f"{m:.2f}", (i, m), xytext=(0, 9 if i < 2 else 0), textcoords="offset points", fontsize=7.5, ha="center") if i < 2 else ax.annotate(f"{m:.2f}", (i - .33, m), xytext=(-1, -2.5), textcoords="offset points", fontsize=7.5, ha="right")
    ax.axhline(N.sp(N.U["spot4" + N.G]), color=OR, ls="--", lw=1.1); ax.set(xticks=range(4), xlim=(-.5, 3.65), ylim=(0, .65), xlabel="error of each of the four magnets, rms", ylabel="spot at YAG7 (mm)"); ax.set_xticklabels([r"0.1\,\%", r"0.3\,\%", r"1\,\%", r"3\,\%"]); save(f, "errors")
# 8 the gun's phase
def phase():
    f, ax = plt.subplots(1, 2, figsize=(C2, 2.15), gridspec_kw=dict(wspace=.22)); w = lambda v: v[(v[:, 0] >= -40) & (v[:, 0] <= 35)]
    for (q, g), c, ls, m in (((100, .9), OR, ":", "^"), ((100, 1.), BL, "-", "o"), ((100, 1.17), INK, "--", "s")):
        if (q, g) not in N.kick: continue
        v = w(N.kick[q, g])
        for a, k in zip(ax, (1, 2)): a.plot(v[:, 0], v[:, k], color=c, ls=ls, marker=m, ms=3, lw=1.1, label=f"field {g:g}")
    ax[0].set(title="(a) deflection at YAG1 by a fixed kick (mm)"); ax[1].set(title="(b) rms size at YAG1 (mm)"); ax[0].legend(loc="upper center")
    for a in ax: a.set_xlabel("gun phase from the energy crest (deg)"); [a.axvline(p, color=MU, lw=.7, ls=(0, (1, 2))) for p in (1.5, -21.2)]
    save(f, "phase")
# 9 all knobs
def knobs():
    r = N.kn; f, ax = plt.subplots(1, 2, figsize=(C2, 2.5), gridspec_kw=dict(wspace=.42))
    lab = lambda k: k.replace("_current", "").replace("_K1", "").replace("_P_actual", " power").replace("_phid", " phase").replace("laser_length_ps", "pulse length").replace("laser_rise_ps", "pulse edge").replace("charge_pC", "charge").replace("_strength_", " ").replace("work_function_eV", "work function").replace("laser_", "laser ").replace("_", " ")
    for a, c, t in zip(ax, ("alone_size_YAG7_x", "alone_emittance_YAG4_x"), ("(a) rms size at YAG7", "(b) emittance at YAG4")):
        s = sorted((x for x in r if x[c]), key=lambda x: -float(x[c]))[:10][::-1]; v = [float(x[c]) for x in s]
        for i, (x, y) in enumerate(zip(s, v)): sk = x["knob"] in ("DQ1_K1", "DQ2_K1", "DQ3_K1"); a.plot([1, y], [i, i], color=BL, lw=1.6, ls="-"); a.plot(y, i, "o", ms=5, mfc="white" if sk else BL, mec=BL); a.annotate(f"{y:.3g}", (y, i), xytext=(5, -2.5), textcoords="offset points", fontsize=7)
        a.set(xscale="log", yticks=range(10), ylim=(-.6, 9.6), xlim=(1, max(v) * 1.5), title=t, xlabel="largest over smallest value"); a.set_yticklabels([lab(x["knob"]) for x in s]); a.grid(axis="y", visible=False)
        tk = [1, 2, 5, 10, 20, 50] if max(v) > 10 else [1, 1.5, 2, 3]; tk = [x for x in tk if x <= max(v) * 1.5]; a.set_xticks(tk); a.set_xticklabels([f"{x:g}" for x in tk]); a.minorticks_off()
    save(f, "knobs")
if __name__ == "__main__":
    [globals()[n]() for n in (sys.argv[1:] or "machine settling ball comparison spot errors phase knobs".split())]
