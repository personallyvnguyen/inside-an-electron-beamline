"""Every number, table and figure of the report from data/: writes numbers.tex (macros), tables/*.tex and figures/*.pdf.
python3 make_numbers.py  (numpy, matplotlib, a LaTeX installation for the letters in the figures)"""
import json, math, pathlib
import numpy as np
H = pathlib.Path(__file__).parent; D = lambda n: json.loads((H / "data" / f"{n}.json").read_text())
(H / "tables").mkdir(exist_ok=True); (H / "figures").mkdir(exist_ok=True)
M = {}; WEB = {}
def put(name, v, f="{:.3g}"): M[name] = f.format(v)
def pc(name, a, b, d=1): M[name] = f"{100 * (a / b - 1):+.{d}f}".replace("-", "$-$")
gm = lambda o, y, c: math.sqrt(o[f"{y}.{c}x"] * o[f"{y}.{c}y"])
# ---- 1 RF-Track's own convergence
rc = D("rftrack_convergence"); R = rc["runs"]; A = lambda i, y, c: R[i]["at"][y][c]
E = lambda i, y: math.sqrt(A(i, y, "ex") * A(i, y, "ey")); Z = lambda i, y: math.sqrt(A(i, y, "sx") * A(i, y, "sy"))
names = dict(nom="2 nC, start settings", foc="2 nC, SolM 460 A", low="0.1 nC")
steps = [("n2000", "2,000 macroparticles instead of 10,000"), ("n50000", "50,000 macroparticles"), ("n10000_dt0.1", "time step 0.1 mm/$c$"), ("n10000_sc0.5", "space charge every 0.5 mm/$c$"), ("n10000_g32", "grid $32\\times32\\times64$")]
chg = {}
for s in names:
    for k, _ in steps: chg[s, k] = [100 * (f(f"{s}.{k}", y) / f(f"{s}.n10000", y) - 1) for y in ("YAG1", "YAG4") for f in (Z, E)]
    chg[s, "tight"] = [100 * (f(f"{s}.tight_n2000", y) / f(f"{s}.n2000", y) - 1) for y in ("YAG1", "YAG4") for f in (Z, E)]
steps.append(("tight", "tolerance $10^{-9}$ instead of $10^{-6}$ (both 2,000)"))
sg = lambda v: f"{v:+.1f}".replace("-", "$-$") if abs(v) >= .05 else "0.0"
t = [r"\begin{tabular}{@{}l" + "rr@{\\hspace{1.4em}}rr@{\\hspace{1.8em}}" * 2 + "rr@{\\hspace{1.4em}}rr@{}}", r"\toprule",
     " & " + " & ".join(rf"\multicolumn{{4}}{{c}}{{{names[s]}}}" for s in names) + r"\\", " & " + " & ".join([r"\multicolumn{2}{c}{YAG1} & \multicolumn{2}{c}{YAG4}"] * 3) + r"\\",
     "What was changed & " + " & ".join([r"$\sigma$ & $\varepsilon$"] * 6) + r"\\", r"\midrule",
     "Reference: 10,000, $16\\times16\\times32$ & " + " & ".join(f"{f(f'{s}.n10000', y):.2f}" for s in names for y in ("YAG1", "YAG4") for f in (Z, E)) + r"\\", r"\midrule"]
t += [l + " & " + " & ".join(sg(v) for s in names for v in chg[s, k]) + r"\\" for k, l in steps] + [r"\bottomrule", r"\end{tabular}"]
(H / "tables/convergence.tex").write_text("\n".join(t) + "\n")
put("RefSize", Z("nom.n10000", "YAG1"), "{:.2f}"); put("RefEmit", E("nom.n10000", "YAG1"), "{:.2f}"); put("FineSize", Z("nom.n50000_g32_rk2", "YAG1"), "{:.2f}"); put("FineEmit", E("nom.n50000_g32_rk2", "YAG1"), "{:.2f}")
pc("GridSize", Z("nom.n10000_g32", "YAG1"), Z("nom.n10000", "YAG1")); pc("GridEmit", E("nom.n10000_g32", "YAG1"), E("nom.n10000", "YAG1")); pc("FewEmit", E("nom.n2000", "YAG4"), E("nom.n10000", "YAG4")); pc("FewEmitFoc", E("foc.n2000", "YAG4"), E("foc.n10000", "YAG4"))
pc("TightEmit", E("nom.tight_n10000", "YAG1"), E("nom.n10000", "YAG1")); pc("TightLow", E("low.tight_n2000", "YAG1"), E("low.n2000", "YAG1")); _t = [abs(100 * (E("nom.tight_n10000", y) / E("nom.n10000", y) - 1)) for y in ("YAG1", "YAG4")] + [abs(chg[k, "tight"][i]) for k in names for i in (1, 3)]
put("TightLo", min(_t), "{:.1f}"); put("TightHi", max(_t), "{:.1f}"); put("FineSeconds", R["nom.n50000_g32_rk2"]["seconds"], "{:.0f}")
ns = [("usual", "nom.nosc_usual"), ("$10^{-8}$", "nom.nosc_eps1e-8"), ("$10^{-9}$", "nom.nosc_eps1e-9"), ("$10^{-10}$", "nom.nosc_eps1e-10"), ("rk2, 0.05", "nom.nosc_rk2_0.05"), ("rk2, 0.02", "nom.nosc_n2000_rk2_0.02")]
put("NoscUsual", E("nom.nosc_usual", "YAG1"), "{:.2f}"); put("NoscTight", E("nom.nosc_eps1e-9", "YAG1"), "{:.2f}"); put("NoscTighter", E("nom.nosc_eps1e-10", "YAG1"), "{:.2f}"); put("NoscShort", E("nom.nosc_dt0.05", "YAG1"), "{:.2f}"); put("NoscRk", E("nom.nosc_rk2_0.05", "YAG1"), "{:.2f}")
pc("NoscOver", E("nom.nosc_usual", "YAG1"), E("nom.nosc_eps1e-9", "YAG1"), 0)
# ---- 2 Pocketbeam against formulas and its grid
pb = D("pocketbeam_checks"); fo = pb["formula"]; B = lambda i, y, c: pb["own"][i]["at"][y][c]
lab = [("drift of 3 m, x [mm]", "Drift of 3 m, position (mm)"), ("thick quadrupole, x after [mm]", "Thick quadrupole, $x$ after it (mm)"), ("thin quadrupole's focal length [m]", "Thin quadrupole, focal length (m)"), ("solenoid's focal length [m]", "Weak solenoid, focal length (m)"), ("solenoid's turn of the beam [rad]", "Solenoid, turn of the beam (rad)"),
       ("linac's energy gain on crest [MeV]", "Linac, energy gain on crest (MeV)"), ("pull of the cathode's image on a ball [1/mm]", "Pull of the cathode's image on a ball (mm$^{-1}$)"), ("ball's free expansion, gamma 1.0, rms x / start", "Free expansion of a charged ball at rest"), ("ball's free expansion, gamma 10.0, rms x / start", "The same at $\\gamma=10$"), ("uniform ball's field, grid 16x16x32 [1/mm2]", "Field of a ball, $16\\times16\\times32$ (mm$^{-2}$)"), ("uniform ball's field, grid 32x32x64 [1/mm2]", "The same, $32\\times32\\times64$")]
fm = lambda v: f"{v:.5g}".replace("-", "$-$")
(H / "tables/formulas.tex").write_text("\\begin{tabular}{@{}lrrr@{}}\n\\toprule\nCheck & Formula & Pocketbeam & \\%\\\\\n\\midrule\n" + "\n".join(f"{b} & {fm(fo[a][0])} & {fm(fo[a][1])} & {(f'{fo[a][2]:+.2g}' if abs(fo[a][2]) > 5e-5 else '0').replace('-', '$-$')}\\\\" for a, b in lab) + "\n\\bottomrule\n\\end{tabular}\n")
e = lambda i, y: math.sqrt(B(i, y, "ex") * B(i, y, "ey")); g = lambda i, y: math.sqrt(B(i, y, "sx") * B(i, y, "sy")); ref = "nom.n50000_g32_dt0.1"
put("SameSize", g(1, "YAG1"), "{:.2f}"); put("SameEmit", e(1, "YAG1"), "{:.2f}"); put("SameRfSize", Z(ref, "YAG1"), "{:.2f}"); put("SameRfEmit", E(ref, "YAG1"), "{:.2f}"); pc("SameSizeDiff", g(1, "YAG1"), Z(ref, "YAG1")); pc("SameEmitDiff", e(1, "YAG1"), E(ref, "YAG1")); pc("SameSizeDiffFour", g(1, "YAG4"), Z(ref, "YAG4")); pc("SameEmitDiffFour", e(1, "YAG4"), E(ref, "YAG4"))
pc("OwnGridSize", g(3, "YAG1"), g(1, "YAG1")); pc("OwnGridEmit", e(3, "YAG1"), e(1, "YAG1")); pc("OwnCoarseEmit", e(0, "YAG1"), e(1, "YAG1")); pc("OwnStepSize", g(4, "YAG1"), g(1, "YAG1")); pc("OwnStepEmit", e(4, "YAG1"), e(1, "YAG1")); pc("OwnOrderSize", g(2, "YAG1"), g(1, "YAG1")); pc("OwnOrderEmit", e(2, "YAG1"), e(1, "YAG1"))
put("NoscPocket", e(6, "YAG1"), "{:.2f}"); put("PocketSeconds", pb["own"][1]["seconds"], "{:.0f}")
best = R["nom.n50000_g32_rk2"]["at"]; own = pb["own"][3]["at"]; Y = ("YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7")
row = lambda l, c, f, k=1: l + " & " + " & ".join(f.format(o[y][c] * k).replace("-", "$-$") for y in Y for o in (best, own)) + r"\\"
(H / "tables/screens.tex").write_text("\\begin{tabular}{@{}l" + "rr" * 6 + "@{}}\n\\toprule\n & " + " & ".join(f"\\multicolumn{{2}}{{c}}{{{y}}}" for y in Y) + "\\\\\n & " + " & ".join(["RF-T.", "Pb."] * 6) + "\\\\\n\\midrule\n" + "\n".join((row("$\\sigma_x$ (mm)", "sx", "{:.2f}"), row("$\\varepsilon_x$ (mm\\,mrad)", "ex", "{:.2f}"), row("$\\alpha_x$", "ax", "{:.2f}"), row("$\\beta_x$ (m)", "bx", "{:.0f}"), row("length (ps, rms)", "L", "{:.2f}"), row("energy (MeV)", "K", "{:.2f}"), row("energy spread (keV, rms)", "dK", "{:.0f}"))) + "\n\\bottomrule\n\\end{tabular}\n")
# ---- 3 Pocketbeam against RF-Track at 155 settings
co = D("comparison")["rows"]; er = {}
for r in co:
    for y, o in r["at"].items():
        if "quick" in o:
            for c, w in (("size", "s"), ("emit", "e")): er.setdefault(("quick", y, c), []).extend(100 * (o["quick"][w + z] / o["rf"][w + z] - 1) for z in "xy")
        a, b = o["rf"], o["pb"]; f = lambda c: [100 * (b[c + w] / a[c + w] - 1) for w in "xy"]  # the two directions apart: a mean of both would hide differences
        for c, v in (("size", f("s")), ("emit", f("e")), ("energy", [100 * (b["K"] / a["K"] - 1)]), ("pos", [max(abs(b["x"] - a["x"]), abs(b["y"] - a["y"]))])): er.setdefault((r["kind"], y, c), []).extend(v)
def q(k, p):  # the middle, and the value that 95 of 100 stay below
    u = np.sort(np.abs(er[k])); return float(np.median(u) if p == .5 else u[-1] if p == 1 else u[int(p * len(u))])
t = [r"\begin{tabular}{@{}llrrrrrr@{}}", r"\toprule", r" & & \multicolumn{3}{c}{Size (\%)} & \multicolumn{3}{c}{Emittance (\%)}\\", r"Settings & Screen & med. & 95\,\% & worst & med. & 95\,\% & worst\\", r"\midrule"]
for kind, l in (("knob", "130, both finely"), ("quick", "130, ours coarsely"), ("off", "24, both coarsely")):
    for y in ("YAG1", "YAG4", "YAG7"): t.append((l if y == "YAG1" else "") + f" & {y} & " + " & ".join(f"{q((kind, y, c), p):.1f}" for c in ("size", "emit") for p in (.5, .95, 1)) + r"\\")
    if kind != "off": t.append(r"\midrule")
(H / "tables/comparison.tex").write_text("\n".join(t + [r"\bottomrule", r"\end{tabular}"]) + "\n")
put("CmpEmitMed", q(("knob", "YAG7", "emit"), .5), "{:.1f}"); put("CmpSizeMed", q(("knob", "YAG7", "size"), .5), "{:.1f}"); put("CmpOffEmitWorst", max(q(("off", y, "emit"), 1) for y in ("YAG1", "YAG4", "YAG7")), "{:.0f}"); put("CmpOffSizeWorst", max(q(("off", y, "size"), 1) for y in ("YAG1", "YAG4", "YAG7")), "{:.0f}"); put("CmpEnergyWorst", max(q((k, y, "energy"), 1) for k in ("knob", "off") for y in ("YAG1", "YAG4", "YAG7")), "{:.2f}"); put("CmpPosWorst", max(q((k, y, "pos"), 1) for k in ("knob", "off") for y in ("YAG1", "YAG4", "YAG7")), "{:.2f}")
put("CrowdMax", max(r["crowding"] for r in co), "{:.2f}")
# where the largest difference in emittance comes from, step by step
ac = D("accuracy")["steps"]; ch = lambda i, c: sg(100 * (ac[i][c] / ac[i - 1][c] - 1)) if i else ""
(H / "tables/parts.tex").write_text("\\begin{tabular}{@{}p{4.1cm}rrrr@{}}\n\\toprule\n & $\\varepsilon_x$ & \\% & $\\sigma_x$ & \\%\\\\\n\\midrule\n" + "\n".join(f"{r[0]} & {r[1]:.2f} & {ch(i, 1)} & {r[2]:.2f} & {ch(i, 2)}\\\\" for i, r in enumerate(ac)) + "\n\\bottomrule\n\\end{tabular}\n")
put("KnobSizeMost", q(("knob", "YAG7", "size"), .95), "{:.1f}"); put("KnobSizeWorst", q(("knob", "YAG7", "size"), 1), "{:.1f}"); put("KnobEmitWorst", q(("knob", "YAG7", "emit"), 1), "{:.1f}")
# ---- 4 the four magnets
fm4 = D("four_magnets"); S, U, V = fm4["strict"], fm4["usual"], fm4["random_draw"]; G = "/grid64x32"; sp = lambda o: gm(o, "YAG7", "s"); tu = lambda o: o["S0.3.r95"]
for n, o in (("Today", S["today" + G]), ("Spot", S["spot4" + G]), ("Tube", S["tube4" + G])):
    put(n + "Seven", sp(o), "{:.3f}" if sp(o) < 1 else "{:.2f}"); put(n + "Tube", tu(o), "{:.2f}"); put(n + "Kept", 100 * o["YAG7.f"], "{:.1f}"); put(n + "EmitSeven", gm(o, "YAG7", "e"), "{:.1f}"); put(n + "Fx", o["YAG7.sx"], "{:.3f}"); put(n + "Fy", o["YAG7.sy"], "{:.3f}")
put("SpotFactor", sp(S["today" + G]) / sp(S["spot4" + G]), "{:.0f}"); put("TubeFactor", tu(S["today" + G]) / tu(S["tube4" + G]), "{:.0f}"); put("SpotUsual", sp(U["spot4" + G]), "{:.3f}"); put("SpotDraw", sp(V["spot4" + G]), "{:.3f}"); put("TubeUsual", tu(U["tube4" + G]), "{:.2f}"); put("TubeDraw", tu(V["tube4" + G]), "{:.2f}"); put("SpotNoPush", sp(U["spot4/nopush"]), "{:.3f}"); put("SpotOff", max(sp(U[f"spot4/offset{c}3_pipe15"]) for c in "xy"), "{:.3f}"); put("StartEnergy", S["today" + G]["YAG4.K"], "{:.1f}"); put("StartLength", S["today" + G]["YAG4.L"], "{:.1f}"); put("StartEmit", gm(S["today" + G], "YAG4", "e"), "{:.1f}")
put("PipeKept", 100 * U["spot4/pipe10"]["YAG7.f"], "{:.1f}"); gr = [sp(U["spot4/" + x]) for x in ("grid16x32", "grid32x32", "grid64x32", "grid128x32", "grid64x64", "step2cm")]; put("SpotGridLo", min(gr), "{:.3f}"); put("SpotGridHi", max(gr), "{:.3f}")
rnd = {p: sorted(sp(U[f"spot4/random{p}_{i}"]) for i in range(16)) for p in ("0.1%", "0.3%", "1.0%", "3.0%")}
for p, n in zip(rnd, ("A", "B", "C", "D")): put("Err" + n + "Med", np.median(rnd[p]), "{:.3f}"); put("Err" + n + "Max", rnd[p][-1], "{:.2f}")
K = fm4["settings"]; T = lambda k: abs(k) * .06 / .299792458
for s, n in (("spot4", "Spot"), ("tube4", "Tube")): put("Grad" + n, max(T(v) for v in K[s].values()), "{:.1f}")
(H / "tables/magnets.tex").write_text("\\begin{tabular}{@{}lrrr@{}}\n\\toprule\n & Start & Smallest & Narrowest\\\\\n & settings & spot & in the tube\\\\\n\\midrule\n" + "\n".join(f"{n} $K_1$ (m$^{{-2}}$) & 0 & " + " & ".join(f"{K[s][n + '_K1']:.3f}".replace("-", "$-$") for s in ("spot4", "tube4")) + r"\\" for n in ("DQ4", "DQ5", "DQ6", "DQ7")) + "\n\\midrule\n" + "\n".join(l + " & " + " & ".join(f(S[s + G]) for s in ("today", "spot4", "tube4")) + r"\\" for l, f in (("$\\sigma$ at YAG7 (mm)", lambda o: f"{sp(o):.3f}"), ("$r_{95}$ in the tube (mm)", lambda o: f"{tu(o):.3f}"), ("$\\varepsilon$ at YAG7 (mm\\,mrad)", lambda o: f"{gm(o, 'YAG7', 'e'):.2f}"), ("Electrons kept (\\%)", lambda o: f"{100 * o['YAG7.f']:.1f}"))) + "\n\\bottomrule\n\\end{tabular}\n")
# ---- 5 the gun's phase
gp = D("gun_phase"); F = lambda r, k: float(r[k]) if r[k] else math.nan
kick = {(int(float(q_)), f_): np.array(sorted([F(r, "gun_phase_deg"), abs(F(r, "x_mm_at_YAG1_for_0.1_T_mm")), F(r, "rms_x_mm")] for r in gp["kick"] if F(r, "charge_pC") == q_ and F(r, "gun_field") == f_ and F(r, "n_of_2000") > 1900)) for q_ in (100, 2000) for f_ in (.9, 1., 1.17)}
kick = {k: v for k, v in kick.items() if len(v)}; at = lambda k, p, c: float(np.interp(p, kick[k][:, 0], kick[k][:, c]))
def crest(p, y):
    c = np.polyfit(p, 1 / np.asarray(y), 5); f = np.linspace(-15, 15, 3001); return float(f[np.polyval(c, f).argmax()])
cr = {}
for r in gp["disturbed"]: cr.setdefault(r["case"], {}).setdefault(F(r, "gun_phase_deg"), {})[F(r, "kick_T_mm") > 0] = (F(r, "x_mm"), F(r, "y_mm"))
cr = {c: crest(sorted(v), [math.hypot(v[p][1][0] - v[p][0][0], v[p][1][1] - v[p][0][1]) / 2 for p in sorted(v)]) for c, v in cr.items()}
put("CrestLo", min(cr.values()), "\\ensuremath{{{:.2f}}}"); put("CrestHi", max(cr.values()), "\\ensuremath{{{:.2f}}}"); put("CrestCases", len(cr), "{:d}"); put("DeflCrest", at((100, 1.), 0, 1), "{:.2f}"); put("DeflFar", at((100, 1.), -20, 1), "{:.2f}")
er_ = {(F(r, "noise_mm"), F(r, "gun_field"), F(r, "true_phase_deg")): r for r in gp["error"] if F(r, "kick_T_mm") == .2}
for n, k in (("NearA", (.3, 1., 1.5)), ("FarA", (.3, 1., -21.2)), ("NearB", (1., 1., 1.5)), ("FarB", (1., 1., -21.2))): put(n, round(F(er_[k], "found_mean_deg"), 1) + 0.0, "\\ensuremath{{{:.1f}}}"); put(n + "Sd", F(er_[k], "found_sd_deg"), "{:.1f}")
ss = {r["setting"]: r for r in D("size_sensitivities")["rows"]}; sr = sorted(ss.values(), key=lambda r: -abs(F(r, "change_for_error")))[:7]; nm = {"Gun_P_actual": ("Gun power", "1\\,\\%"), "charge_pC": ("Charge", "3\\,\\%"), "laser_sigma_mm": ("Laser spot", "0.05 mm"), "laser_length_ps": ("Pulse length", "0.3 ps"), "Gun_phid": ("Gun phase", "1$^\\circ$"), "SolM_current": ("SolM current", "0.8 A"), "L1_P_actual": ("L1 power", "1\\,\\%"), "L2_P_actual": ("L2 power", "1\\,\\%")}
(H / "tables/sensitivity.tex").write_text("\\begin{tabular}{@{}lrr@{}}\n\\toprule\nSetting & Assumed & Change of $\\sigma$\\\\\n & error & at YAG5 (mm)\\\\\n\\midrule\n" + "\n".join(f"{nm[r['setting']][0]} & {nm[r['setting']][1]} & {F(r, 'change_for_error'):+.3f}\\\\".replace("+", "$+$").replace(" -", " $-$") for r in sr) + "\n\\bottomrule\n\\end{tabular}\n")
put("SizeFive", F(sr[0], "nominal"), "{:.2f}"); put("DrawSd", F(sr[0], "sd_of_random_draws"), "{:.3f}"); put("CosMin", min(abs(F(r, "cosine_of_size_answers_YAG1_to_YAG5")) for r in D("size_sensitivities")["pairs"] if {r["a"], r["b"]} <= {"charge_pC", "SolM_current", "Gun_P_actual", "laser_length_ps"}), "{:.3f}")
# ---- 6 all knobs, 7 literature
kn = [r for r in D("knobs_alone")["rows"] if float(r["charge_pC"]) == 2000 and r["knob"] not in ("laser_sigma_mm", "EEX_D1_P_MeV") and r["alone_size_YAG7_x"]]; put("KnobCount", len(kn) + 1, "{:d}")
li = D("literature"); put("Thermal", li["thermal"]["value"], "{:.2f}"); put("ThermalPart", li["thermal"]["value"] * 1.875, "{:.1f}")
SRC = {"roussel23": 1, "xu19": 1}; rows = [f"{r['what']} \\cite{{{r['key']}}} & {r['charge_nC']:g} & " + (f"{r['ex']:g}$\\pm${r['dx']:g} / {r['ey']:g}$\\pm${r['dy']:g}" if "ex" in r else f"{r['e']:.2f}") + r"\\" for r in li["rows"]]
rows.append(f"\\midrule This report, start settings (simulated, YAG4, spot 1.875 mm rms) & 2 & {M['StartEmit']}\\\\")
(H / "tables/literature.tex").write_text("\\begin{tabular}{@{}p{4.6cm}rr@{}}\n\\toprule\nWhere & nC & $\\varepsilon_x/\\varepsilon_y$ or $\\varepsilon$\\\\\n\\midrule\n" + "\n".join(rows) + "\n\\bottomrule\n\\end{tabular}\n")
# ---- 8 the best settings at 1 nC and 50 nC, three programs, the searches
ta = lambda name, cols, head, rows: (H / f"tables/{name}.tex").write_text(f"\\begin{{tabular}}{{@{{}}{cols}@{{}}}}\n\\toprule\n{head}\\\\\n\\midrule\n" + "\n".join(r + r"\\" if r != r"\midrule" else r for r in rows) + "\n\\bottomrule\n\\end{tabular}\n")
mi = lambda t: t.replace("-", "$-$"); f3 = lambda v: mi(f"{v:.{1 if abs(v) >= 9.995 else 2 if abs(v) >= .0995 else 3}f}")
ch_ = {s["id"]: s for s in D("charges")["settings"]}; two_ = [ch_["1nC-6ps"], ch_["50nC-6ps"]]
ta("charges", "l" + "rrrr@{\\hspace{1.6em}}" + "rrrr", " & " + " & ".join(f"{q}\\,nC, {y}" for q in (1, 50) for y in ("YAG4", "YAG4", "YAG7", "YAG7")) + "\\\\\n & " + " & ".join(["RF-T.", "Pb."] * 4),
   [f"{n} & " + " & ".join(f3(s["at"][y][p][k]) if k != "lost" else f"{s['at'][y][p][k]:.2f}" for s in two_ for y in ("YAG4", "YAG7") for p in ("rftrack", "pocketbeam")) for k, n in (("ex", "Emittance $x$, mm\\,mrad"), ("ey", "Emittance $y$, mm\\,mrad"), ("K", "Energy, MeV"), ("ax", "Twiss alpha $x$"), ("ay", "Twiss alpha $y$"), ("bx", "Twiss beta $x$, m"), ("by", "Twiss beta $y$, m"), ("gx", "Twiss gamma $x$, 1/m"), ("gy", "Twiss gamma $y$, 1/m"), ("lost", "Lost, \\%"), ("sx", "Size $x$, mm"), ("sy", "Size $y$, mm"))])
four_ = [ch_[k] for k in ("1nC-6ps", "50nC-6ps", "1nC-12ps", "50nC-12ps")]; e_ = lambda s, p: math.sqrt(s["at"]["YAG7"][p]["ex"] * s["at"]["YAG7"][p]["ey"])
ta("chargeknobs", "lrrrr", "Knob & 1\\,nC, 6\\,ps & 50\\,nC, 6\\,ps & 1\\,nC, 12\\,ps & 50\\,nC, 12\\,ps",
   [f"{n} & " + " & ".join(mi(f"{s['knobs'][k]:.2f}") for s in four_) for k, n in (("SolM_current", "SolM, A"), ("SolL1_current", "SolL1, A"), ("SolL2_current", "SolL2, A"), ("SolL4_current", "SolL4, A"), ("laser_sigma_mm", "Laser spot, rms, mm"), ("laser_length_ps", "Laser length, ps"), ("Gun_phid", "Gun phase, $^\\circ$"), ("L1_phid", "L1 phase, $^\\circ$"), ("L2_phid", "L2 phase, $^\\circ$"), ("DQ4_K1", "DQ4 $K_1$, m$^{-2}$"), ("DQ5_K1", "DQ5 $K_1$, m$^{-2}$"), ("DQ6_K1", "DQ6 $K_1$, m$^{-2}$"), ("DQ7_K1", "DQ7 $K_1$, m$^{-2}$"))]
   + [r"\midrule"] + [f"Emittance at YAG7, {n} & " + " & ".join(f3(e_(s, p)) for s in four_) for p, n in (("rftrack", "RF-T."), ("pocketbeam", "Pb."))])
for s, n in zip(four_, ("OneSix", "FiftySix", "OneTwelve", "FiftyTwelve")): put("Ch" + n + "Rf", e_(s, "rftrack"), "{:.2f}" if s["charge_pC"] < 5000 else "{:.1f}"); put("Ch" + n + "Pb", e_(s, "pocketbeam"), "{:.2f}" if s["charge_pC"] < 5000 else "{:.1f}"); put("Ch" + n + "Lost", s["at"]["YAG7"]["rftrack"]["lost"], "{:.2f}"); put("Ch" + n + "MeV", s["at"]["YAG7"]["rftrack"]["K"], "{:.1f}")
th = D("three_programs")["rows"]; ta("threeprograms", "llrrr", "Case & Quantity & Impact-T & RF-T. & Pb.", [f"{a} & {b.replace('%', chr(92) + '%')} & " + " & ".join(f"{v:.{d}f}" for v in c) for a, b, c, d in th])
se = D("searches"); ra = lambda t: "0" if t == "0 to 0" else t; ta("sections", "p{4.6cm}rrr", "Way of searching & 1\\,nC & 50\\,nC & Lost at 50\\,nC, \\%", [f"{n} & {a:.2f} ({ra(ar)}) & {b:.1f} ({ra(br)}) & {ra(l)}" for n, a, ar, b, br, l in se["sections"]])
ta("race", "lrr", "Program & after 40 runs & after 120 runs", [f"{n} & " + " & ".join(", ".join(f"{v:.2f}" for v in x) for x in (a, b)) for n, a, b in se["race"]])
put("RunsLib", se["runs_a_minute"]["libensemble"], "{:,.0f}"); put("RunsDask", se["runs_a_minute"]["dask"], "{:,.0f}"); put("RunsPool", se["runs_a_minute"]["process_pool"], "{:,.0f}"); put("AllOn", se["energy_all_cavities_MeV"], "{:.1f}"); put("FieldsUp", 100 * (se["fields_higher_for_65_MeV"] - 1), "{:.1f}")
# ---- 9 if laser and machine are not perfect
im = D("imperfect"); pc_ = lambda t: t.replace(" percent", "\\,\\%").replace("%", "\\%").replace("\\\\%", "\\%"); be = im["beams"]; ev = be[0]; sg = lambda v, n=0: "0" if not round(v, n) else mi(f"{v:+.{n}f}")
ta("beams", "lrrr@{\\hspace{1.6em}}rrrr", "Starting beam & 1\\,nC: mean & s.d. (s.e.) & change, \\% & 50\\,nC: mean & s.d. (s.e.) & change, \\% & lost, \\%",
   [f"{pc_(b[0])} & {b[1][0]:.3f} & {b[1][1]:.3f} ({b[1][2]:.3f}) & {sg(100 * (b[1][0] / ev[1][0] - 1)) if i else '0'} & {b[2][0]:.1f} & {b[2][1]:.2f} ({b[2][2]:.2f}) & {sg(100 * (b[2][0] / ev[2][0] - 1)) if i else '0'} & {b[2][3]:.1f}" for i, b in enumerate(be)])
ta("crooked", "lrrrrrr", "Charge, off by & arrive before & arrive after & emittance before, \\% & emittance after, \\% & looks to steer & looks in all", [f"{'1' if k.startswith('1000 ') else '50'}\\,nC, {k.split()[1]}\\,mm & {c['before']} & {c['after']} & {sg(c['emit0'], 1)} & {sg(c['emit'][1], 1)} & {c['steer']:.0f} & {c['shots']:.0f}" for k, c in im["crooked"].items()])
me = lambda v: sum(v) / len(v); ta("scan", "llrrrrr", "Charge, scan & Fit & Emittance & Alpha & Beta & Gamma & One scan", [f"{s['charge_pC'] / 1000:g}\\,nC, {s['pair'].replace(' ', ', ')} & {'with push' if s['fit'] == 'push' else 'textbook'} & {sg(100 * (me(s['emit']) - 1))} & {sg(100 * me([d / z for d, z in zip(s['dalpha'], s['alpha_true'])]))} & {sg(100 * (me(s['beta']) - 1))} & {sg(100 * (me(s['gamma']) - 1))} & $\\pm${100 * me(s['emit_std']):.0f}" for s in im["scan"]])
ta("past", "lrrr", "Laser spot & adds, mm\\,mrad & heights off, \\% & directions, \\%", [f"{pc_(n)} & {a:.0f} & {100 * h:.0f} & {sg(100 * d)}" for n, a, h, d in im["past"]])
pa = next(b for b in be if b[0].startswith("Patches, 20")); put("PatchOne", 100 * (pa[1][0] / ev[1][0] - 1), "{:.0f}"); put("PatchFifty", 100 * (pa[2][0] / ev[2][0] - 1), "{:.0f}"); put("CrookOne", im["crooked"]["1000 0.3"]["emit0"], "{:.1f}"); put("CrookFifty", im["crooked"]["50000 0.3"]["emit0"], "{:.0f}")
# ---- 10 how accurate is it
ac = D("accurate"); nn = lambda v, n=1: "--" if v is None else sg(v, n); qq = lambda q: f"{q:g}\\,pC" if q < 1000 else f"{q / 1000:g}\\,nC"; rr = lambda a, n: f"{a[0]:.{n}f}" if f"{a[0]:.{n}f}" == f"{a[1]:.{n}f}" else f"{a[0]:.{n}f} to {a[1]:.{n}f}"
ta("bycharge", "lrrrrr", "Laser spot & Charge & Size, \\% & Emittance, \\% & Lost, RF-T., \\% & Lost, Pb., \\%", [f"{s:.2f}\\,mm & {qq(q)} & {sg(a, 1)} & {sg(b, 1)} & {c:.1f} & {d:.1f}" for s, q, a, b, c, d in ac["charge"]])
ta("settle", "llrrrrr", "Program & Setting & 2,000 & 10,000 & 50,000 & size, 10,000 & noise", [f"{p} & {s.replace(' nC', chr(92) + ',nC').replace(' A', chr(92) + ',A')} & {nn(a, 0)} & {nn(b)} & {nn(c)} & {nn(d)} & {'--' if e is None else f'{e:.1f}'}" for p, s, a, b, c, d, e in ac["settle"]])
ta("twoprograms", "lrrrr", "Machine & Lost, RF-T., \\% & Lost, Pb., \\% & Emittance, RF-T. & Emittance, Pb.", [f"{n.replace(' nC', chr(92) + ',nC').replace(' mm', chr(92) + ',mm')} & {rr(a, 1)} & {rr(c, 1)} & {rr(b, 2)} & {rr(d, 2)}" for n, a, b, c, d in ac["two"]])
_o = [x for x in ac["settle"] if x[0] == "Pocketbeam"]; put("SettleEmit", max(abs(x[3]) for x in _o), "{:.1f}"); put("SettleSize", max(abs(x[5]) for x in _o), "{:.1f}"); put("SettleFew", max(x[2] for x in _o), "{:.0f}"); put("SettleFifty", abs(next(x[4] for x in _o if x[1] == "50 nC")), "{:.0f}")
put("RunsCharge", ac["runs"]["by_charge"][0], "{:d}"); put("RunsChargeAll", ac["runs"]["by_charge"][1], "{:d}"); put("RunsSettle", ac["runs"]["convergence_rftrack"][0], "{:d}"); put("RunsSettleAll", ac["runs"]["convergence_rftrack"][1], "{:d}")
put("SecOursLo", ac["seconds"]["Pocketbeam"][0], "{:.1f}"); put("SecOursHi", ac["seconds"]["Pocketbeam"][1], "{:.1f}"); put("SecTheirsLo", ac["seconds"]["RF-Track 2.7.3"][0] / 60, "{:.0f}"); put("SecTheirsHi", ac["seconds"]["RF-Track 2.7.3"][1] / 60, "{:.0f}")
for k_, v_ in D("hand").items():
    if k_ != "about": M[k_] = v_[0]
(H / "numbers.tex").write_text("% written by make_numbers.py from data/: do not edit\n" + "".join(f"\\newcommand{{\\n{k}}}{{{v}}}\n" for k, v in M.items()))
if __name__ == "__main__":
    print("\n".join(f"{k} {v}" for k, v in M.items()))
