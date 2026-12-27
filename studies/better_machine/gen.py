"""gen.py: the page better-machine/ and docs/better-machine.md of the clone fork/, from data/. RF-Track's runs count; the small tracker's stand in the expert table."""
import json, math, pathlib, re, html
H = pathlib.Path(__file__).resolve().parent; F = H.parents[1]; W = F / "awa_twin_apps/web_demo"; D = H / "data"
J = lambda n: json.loads((D / f"{n}.json").read_text())
def em(o): return math.sqrt(o["YAG4.ex"] * o["YAG4.ey"])
RF = {}
for f in (D / "rf").glob("*.json"):
    d = json.loads(f.read_text())
    if "o" in d: RF[f.stem] = d["o"]
T = {}                                    # the small tracker, 20,000 particles, the same settings
for q in ("1000", "2000"):
    T[f"today_{q}"] = J(f"today_{q}")[0]["o"]
    for a, b in (("new", "new"), ("gun120", "gun"), ("pulse20", "pulse")):
        for s in (1, 2): T[f"{a}_{q}_{s}"] = J(f"full_{b}_{q}_{s}")["o"]
R = {k: em(v) for k, v in RF.items()}; S = {k: em(v) for k, v in T.items()}
import sys
if 'draft' in sys.argv: R = {**S, **R}      # to look at the page before every run is back
PK = {}                                   # of the two searches, the one RF-Track finds better among those it ran
for q in ("1000", "2000"):
    for n in ("new", "gun120", "pulse20"): PK[n, q] = min((f"{n}_{q}_{s}" for s in (1, 2) if f"{n}_{q}_{s}" in R), key=R.get)
E = {q: dict(today=R[f"today_{q}"], new=R[PK["new", q]], gun=R[PK["gun120", q]], pulse=R[PK["pulse20", q]], cath=R.get(f"copper_{q}"), ideal=R.get(f"perfect_{q}")) for q in ("1000", "2000")}
SET = lambda n, q: J("full_" + {"new": "new", "gun120": "gun", "pulse20": "pulse"}[n] + PK[n, q][len(n):])["k"]
KEPT = lambda n: RF.get(n, {}).get("YAG4.f")
pc = lambda a, b: round(100 * (1 - b / a))
def rng(k, of="new"):
    v = sorted(pc(E[q][of], E[q][k]) for q in E); return f"{v[0]}" if v[0] == v[1] else f"{v[0]} to {v[1]}"
Q = {}
for f in (D / "quads").glob("*.json"):
    r = json.loads(f.read_text()); k = (r["q"], r["six"], r["pmq"]); Q[k] = min(Q.get(k, 9), r["r95"])
P = J("pic")
SRC = [
 ("pets", "J. Shi and others, Development of an X-band metallic power extractor for the Argonne Wakefield Accelerator", "IPAC 2013, WEPFI031", "https://accelconf.web.cern.ch/IPAC2013/papers/wepfi031.pdf", "Read in parts. Bore 17.6 mm, 30 cm, 11.7 GHz."),
 ("oshea", "B. D. O'Shea and others, Observation of acceleration and deceleration in gigaelectron-volt-per-metre gradient dielectric wakefield accelerators", "Nature Communications 7, 12763, 2016", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5027279/", "Read in parts. The published case for our formula."),
 ("conde", "M. E. Conde and others, dielectric loaded wakefield structures at this laboratory", "LINAC 2006, THP065", "https://accelconf.web.cern.ch/l06/PAPERS/THP065.PDF", "Read in parts. Cordierite tubes, 14 and 10 GHz, up to 86 MV/m, no breakdown seen."),
 ("eex", "Preliminary simulations on chirp-less bunch compression", "IPAC 2017, THPAB062", "https://accelconf.web.cern.ch/ipac2017/papers/thpab062.pdf", "Read in parts. Simulated at 100 pC: 3.5 times shorter, 0.2 mm."),
 ("zheng", "L. Zheng and others, correction of coupled-transverse-dynamics aberration in an rf photoinjector", "Phys. Rev. Accel. Beams 22, 072805, 2019", "https://arxiv.org/abs/1902.05185", "Read in full. This laboratory's cathode: 1.05 mm mrad for each millimetre of laser spot."),
 ("antimonide", "K2CsSb photocathodes in a radio-frequency gun above 100 MV/m", "arXiv 2610.01398", "https://arxiv.org/abs/2610.01398", "Read in parts. Green light, 0.83 mm mrad for each millimetre at 65 MV/m; over 1 percent yield for more than two weeks."),
 ("copper", "Thermal emittance and quantum efficiency at the SwissFEL test injector", "FEL 2014, THC02", "https://jacow.org/FEL2014/papers/THC02.pdf", "Read in parts. Copper 0.43 to 0.55; caesium telluride 0.55 and 0.71, with about 100 times the electrons for the same light."),
 ("pmq", "Characterization and tuning of ultra high gradient permanent magnet quadrupoles", "Phys. Rev. ST Accel. Beams, 2009", "https://arxiv.org/abs/0902.2371", "Read in parts. Up to 500 T/m in a 6 mm opening."),
 ("neveu18", "N. Neveu and others, Comparison of optimization algorithms applied to photoinjectors", "ICAP 2018, SAPAF03", "https://doi.org/10.18429/JACoW-ICAP2018-SAPAF03", "Read in full. 65 MeV with all six linacs."),
 ("neveu17", "N. Neveu and others, Photoinjector optimization for the Argonne Wakefield Accelerator", "IPAC 2017, THPAB155", "https://accelconf.web.cern.ch/IPAC2017/papers/thpab155.pdf", "Read in full. The laboratory's own search: 1.08 mm mrad at 1 nC, gun alone, main solenoid at most 440 A."),
 ("c3", "Cryogenic Copper Collider, technical page", "SLAC", "https://web.slac.stanford.edu/c3/technical", "Page read. Copper at 77 K needs about 2.5 times less radio power; over 120 MeV per metre reached."),
 ("ilc", "International Linear Collider, technical design report", "arXiv 1306.6328, 2013", "https://arxiv.org/abs/1306.6328", "Summary read. Niobium cavities at 2 K: 31.5 MV/m on average."),
]
N = {s[0]: i + 1 for i, s in enumerate(SRC)}
c = lambda *k: "".join(f'<a class="src" href="#s-{x}" aria-label="Source {N[x]}">{N[x]}</a>' for x in k)
f1 = lambda v: f"{v:.1f}"
f2 = lambda v: f"{v:.2f}"
# pictures ------------------------------------------------------------------------------------------------------------
def svg(w, h, label, body): return f'<svg viewBox="0 0 {w} {h}" role="img" aria-label="{html.escape(label)}">{body}</svg>'
t = lambda x, y, s, a="middle", k="": f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{a}"{f" class={k}" if k else ""}>{s}</text>'
def bars(rows, top, unit):
    return '<div class="bars">' + "".join(f'<div class="bar {k}"><span>{n}</span><i><b style="width:{100*v/top:.1f}%"></b></i><strong>{f2(v)}{unit}</strong></div>' for n, v, k in rows) + "</div>"
def tidy():
    b = ""
    for i, (n, s) in enumerate((("new_2000_1", "2 nC at YAG4"),)):
        x0 = 94; b += f'<rect class="room" x="{x0}" y="26" width="172" height="150"/>' + t(x0 + 86, 17, s, k="strong")
        b += "".join(f'<circle class="beam" cx="{x0+86+x*7.2:.1f}" cy="{101-a*1250:.1f}" r="1.1"/>' for x, a in zip(P[n]["x"], P[n]["a"]) if abs(x) < 11.5 and abs(a) < .058)
    return svg(360, 214, "Nine hundred electrons of the bunch with the new settings", b + t(180, 194, "across: place, 24 mm") + t(180, 211, "up: stray direction, 0.12 mrad"))
def tube():
    k = 9; b = f'<circle class="metal" cx="92" cy="98" r="{8.8*k+5}"/><circle class="hole" cx="92" cy="98" r="{8.8*k}"/><circle class="beam" cx="92" cy="98" r="{.276*k}"/>'
    b += f'<circle class="metal" cx="272" cy="98" r="{1.9*k+4}"/><circle class="glass" cx="272" cy="98" r="{1.81*k}"/><circle class="hole" cx="272" cy="98" r="{k}"/><circle class="beam" cx="272" cy="98" r="{.276*k}"/>'
    return svg(360, 236, "The metal structure with its 17.6 mm hole and a quartz tube with a 2 mm hole, seen along the beam, to the same scale", b + t(92, 204, "metal, 17.6 mm hole") + t(92, 224, "0.4 MV/m", k="strong") + t(272, 204, "quartz, 2 mm hole") + t(272, 224, f"{P['length'][8][1]:.0f} MV/m", k="strong"))
def length():
    X = lambda s: 40 + (s - .3) * 104; Y = lambda v: 176 - v * 3.1; b = "".join(f'<line class="grid" x1="40" x2="350" y1="{Y(v)}" y2="{Y(v)}"/>' + t(34, Y(v) + 5, v, "end") for v in (0, 20, 40))
    for j, k in ((1, "quartz"), (2, "alumina")): b += f'<path class="{k}" d="M' + "L".join(f"{X(r[0]):.1f} {Y(r[j]):.1f}" for r in P["length"]) + '"/>'
    b += "".join(t(X(s), 195, s) for s in (.5, 1, 2, 3)) + t(195, 214, "bunch length, ps") + t(4, 14, "wake, MV/m", "start")
    for s, n, a, dx, dy in ((2.75, "tuned for a tube", "middle", 0, -13), (.7, "four times shorter", "start", 11, -4)):
        v = next(r[1] for r in P["length"] if r[0] == s); b += f'<circle class="dot" cx="{X(s):.1f}" cy="{Y(v):.1f}" r="5"/>' + t(X(s) + dx, Y(v) + dy, n, a)
    return svg(360, 220, "Wake field against bunch length for quartz and alumina", b + t(X(1.2) + 24, Y(26.4) - 6, "quartz", "start", "strong") + t(X(1.05), Y(11), "alumina", "middle", "strong"))
def pulse():
    b = ""
    for i, (n, l) in enumerate((("short", SET("new", "2000")["laser_length_ps"]), ("long", SET("pulse20", "2000")["laser_length_ps"]))):
        h = 82 * SET("new", "2000")["laser_length_ps"] / l; y = 100 + i * 100; w = l * 14; b += f'<rect class="flash" x="{180-w/2:.1f}" y="{y-h:.1f}" width="{w:.1f}" height="{h:.1f}"/><line class="grid" x1="10" x2="350" y1="{y}" y2="{y}"/>' + t(180, y + 18, f"{l:.0f} ps, the same light in all")
    return svg(360, 224, "A laser flash of 9 and of 20 picoseconds with the same energy: the longer one is half as strong", b)
def rings():
    b = ""
    for i, (n, k) in enumerate((("four linacs", (0, 0)), ("magnets", (0, 1)), ("six linacs", (1, 0)), ("both", (1, 1)))):
        r = Q[("2000", *k)]; x = 47 + i * 89; b += f'<circle class="ghost" cx="{x}" cy="56" r="{Q[("2000",0,0)]*150:.1f}"/><circle class="beam" cx="{x}" cy="56" r="{r*150:.1f}"/>' + t(x, 122, n) + t(x, 141, f"{r:.2f} mm", k="strong")
    return svg(360, 148, "Radius that holds 95 of 100 electrons all through a 30 cm tube, four cases", b)
fo = J("fullfirst"); sol = [pc(fo[f"best_{q}_0"][0], fo[f"best_{q}_1"][0]) for q in ("1000", "2000")]
two = lambda a, b, ka="now", kb="then", na="", nb="": "".join(f'<h4>{n}</h4>' + bars([(na, E[q][a], ka), (nb, E[q][b], kb)], max(E["2000"][a], E["2000"][b]), "") for q, n in (("1000", "1 nC"), ("2000", "2 nC")))
wq = [r for r in P["length"]]; w275 = wq[8][1]; w07 = wq[2][1]
b2 = {k: Q[("2000", *k)] for k in ((0, 0), (0, 1), (1, 0), (1, 1))}; b1 = {k: Q[("1000", *k)] for k in b2}
sm = lambda k: sorted((pc(b2[(0, 0)], b2[k]), pc(b1[(0, 0)], b1[k])))
L = lambda n, q: (lambda i: RF.get(i, T.get(i))["YAG4.L"])(PK.get((n, q), f"{n}_{q}"))
LEN = "{} to {}".format(*sorted(pc(L("new", q), L("gun120", q)) for q in E)); LONG = "{} to {}".format(*sorted(-pc(L("today", q), L("new", q)) for q in E))
RFs = "Simulated with RF-Track"
APART = "{} to {}".format(*sorted(pc(R[PK["new", q]], S[PK["new", q]]) for q in E))
sw = {q: [em(x["o"]) for x in J(f"fullswap_{q}")] for q in ("1000", "2000")}
span = lambda i: "{} to {}".format(*sorted(pc(v[0], v[i]) for v in sw.values()))
cathtxt = f"{rng('cath')} percent lower" if E["1000"]["cath"] and E["2000"]["cath"] else f"{span(2)} percent lower"
ROWS = [  # id, change, gain, basis, sure, takes
 ("settings", "Other settings of laser, gun and main solenoid", f"Emittance {f1(E['2000']['new'])} mm mrad at 2 nC and {f2(E['1000']['new'])} at 1 nC, with a bunch of {L('new','2000'):.1f} and {L('new','1000'):.1f} ps", "Simulated with two programs", f"The programs differ by {APART} percent", "No new part; beam time"),
 ("tube", "A quartz tube with a 2 mm hole", f"Wake of {w275:.0f} MV/m behind a 2 nC bunch", "Formula, checked against published cases", "10 percent below a measured case; unknown whether the beam stays steady", "A new small tube"),
 ("bunch", "A bunch four times shorter", f"Wake from {w275:.0f} to {w07:.0f} MV/m", "Formula", "Unsure: the compressor is only simulated, at 100 pC", "A bunch compressor"),
 ("pulse", "A laser flash of up to 20 ps", f"Emittance {rng('pulse')} percent lower than with new settings alone", RFs, "Unsure: as small as the scatter of our searches", "Laser optics"),
 ("gun", "A gun with 120 MV/m instead of 80", f"Bunch {LEN} percent shorter than with new settings alone; emittance the same", RFs, "Simulated only; unknown whether a gun can hold it", "2.25 times the radio power, or a new gun"),
 ("focus", "All six linacs on, and permanent magnets before the tube", f"Beam {sm((1,1))[0]} to {sm((1,1))[1]} percent narrower; each alone {min(sm((0,1))+sm((1,0)))} to {max(sm((0,1))+sm((1,0)))}", "Simulated with our small programs", "Not checked with RF-Track", "Radio power; three small magnets"),
 ("solenoid", "Solenoids without lens errors", f"Emittance at most {min(sol)} to {max(sol)} percent lower", "Simulated with our small tracker", "Not checked with RF-Track", "New magnets"),
 ("cathode", "Another cathode: copper, or an antimonide", f"Emittance {cathtxt} for one like copper", RFs if "percent" in cathtxt and E["1000"]["cath"] else "Simulated with our small tracker", "A fresh cathode of the present kind may do as much", "Copper: far more laser light. Antimonide: a better vacuum"),
]
ORD = ("settings", "tube", "bunch", "focus", "cathode", "gun", "pulse", "solenoid")
ROWS.sort(key=lambda r: ORD.index(r[0]))
table = '<div class="wide"><table class="rank"><caption class="unseen">Changes, ranked by effect for effort</caption><thead><tr><th scope=col>Change</th><th scope=col>What it brings</th><th scope=col>How we know</th><th scope=col>How sure</th><th scope=col>What it takes</th></tr></thead><tbody>' + "".join(f'<tr><td><a href="#{i}">{n}. {a}</a></td><td data-head="Brings">{g}</td><td data-head="How we know">{b}</td><td data-head="How sure">{s}</td><td data-head="Takes">{k}</td></tr>' for n, (i, a, g, b, s, k) in enumerate(ROWS, 1)) + "</tbody></table></div>"
def sec(i, head, pic, text): return f'<section id="{i}" class="change"><h2>{head}</h2><div class="pair"><figure>{pic}</figure><div>{"".join(f"<p>{x}</p>" for x in text)}</div></div></section>'
new2 = SET("new", "2000")
SECS = "".join(sorted((
 sec("settings", "1. Settings: an emittance of 2.1 mm mrad at 2 nC", tidy(), [
  f"Each dot is an electron of a 2 nC bunch. The smaller the cloud, the better a lens can gather it. RF-Track gives an emittance of {f2(E['2000']['new'])} mm mrad at 2 nC and {f2(E['1000']['new'])} at 1 nC, our small tracker {f2(S[PK['new','2000']])} and {f2(S[PK['new','1000']])}.",
  f"The laser spot is {new2['laser_sigma_mm']:.1f} mm, the flash {new2['laser_length_ps']:.0f} ps long, and the gun runs {abs(new2['Gun_phid']):.0f}° before its crest. The main solenoid stays under the 440 A of the laboratory's own search. {c('neveu17')}",
  f"The price is a long bunch, {L('new','2000'):.1f} ps instead of {L('today','2000'):.1f} at the start setting, which weakens a wakefield. Tidy and short pull in opposite directions."]),
 sec("tube", "2. A narrow tube gives a stronger wake", tube(), [
  f"Both holes are drawn to the same scale, the beam as a green dot. The walls feel the bunch more strongly the closer they are: a 2 nC bunch, 2.75 ps long, leaves {w275:.0f} MV/m behind it in quartz. The metal structure of 2013 was built for another task, to draw radio power from the beam; one such bunch leaves 0.4 in it. {c('pets')}",
  f"The material matters less than the hole: {P['material'][1][2]:.0f} MV/m with cordierite, {P['material'][2][2]:.0f} with diamond, {P['material'][3][2]:.0f} with alumina, each with its best wall.",
  "Not computed: the sideways kick of a beam that is off centre, which grows fast in a narrow tube, and heat."]),
 sec("bunch", "3. A shorter bunch makes a stronger wake", length(), [
  f"In the same 2 mm tube the wake grows from {w275:.0f} to {w07:.0f} MV/m when a 2 nC bunch shrinks from 2.75 to 0.7 ps.",
  f"The laboratory has simulated such a compressor at 100 pC, a twentieth of this charge: 3.5 times shorter. {c('eex')} Turning the first linac's phase, which needs nothing new, shortened the bunch by 17 percent at most."]),
 sec("pulse", "7. A longer laser flash gains little", pulse(), [
  f"The same number of electrons, spread over more time, push each other less. Emittance: {f2(E['1000']['new'])} to {f2(E['1000']['pulse'])} mm mrad at 1 nC, {f2(E['2000']['new'])} to {f2(E['2000']['pulse'])} at 2 nC.", f"That is no more than two of our searches differ by. The bunch gets longer too: {L('pulse20','2000'):.1f} ps."]),
 sec("gun", "6. A stronger field in the gun keeps the bunch shorter", "".join(f"<h4>{n}</h4>" + bars([("80 MV/m", L("new", q), "now"), ("120 MV/m", L("gun120", q), "then")], 3.6, "") for q, n in (("1000", "1 nC"), ("2000", "2 nC"))), [
   f"Bars: bunch length in ps. The beam is as tidy as at 80 MV/m ({f1(E['1000']['gun'])} and {f1(E['2000']['gun'])} mm mrad), but {LEN} percent shorter, because fast electrons push each other less. A shorter bunch makes a stronger wake.",
  f"Whether this gun could hold 120 MV/m without sparks is not something our programs can tell. Copper cooled to 77 K needs about 2.5 times less radio power and sparks less. {c('c3')} Niobium cavities reach 31.5 MV/m, more than the 22 of these linacs but far below what a gun needs. {c('ilc')}"]),
 sec("focus", "4. More energy and stronger magnets together squeeze the beam", rings(), [
  f"Green: the circle that holds 95 of 100 electrons all through a 30 cm tube, for 2 nC. Dotted: four linacs and today's magnets. Two of the six linacs are off in the start setting; all six give 62 MeV, and the laboratory has published 65. {c('neveu18')}",
  f"The magnets would need about 50 T/m; permanent magnets reach 500. {c('pmq')} Today's quadrupoles made stronger brought nothing. Where the tube stands is our assumption."]),
 sec("solenoid", "8. Perfect solenoids would change very little", "".join(f"<h4>{n}</h4>" + bars([("as built", fo[f"best_{q}_0"][0], "now"), ("perfect", fo[f"best_{q}_1"][0], "then")], 1.8, "") for q, n in (("1000", "1 nC"), ("2000", "2 nC"))), [
  "Bars: emittance in mm mrad. Every round magnetic lens bends the outer electrons too much. We switched that error off in the computer: a perfect solenoid.", "At the start setting it makes no difference."]),
 sec("cathode", "5. Another cathode changes a little", "".join(f"<h4>{n}</h4>" + bars([(a, x["o"] and em(x["o"]), k) for (a, k), x in zip((("telluride, now", "now"), ("antimonide", "then"), ("copper", "then"), ("perfect", "ideal")), J(f"fullswap_{q}"))], 1.8, "") for q, n in (("1000", "1 nC"), ("2000", "2 nC"))), [
  f"Bars: emittance in mm mrad, everything else the same, from our small tracker, which reads lower than RF-Track. At the start setting the cathode hardly matters; at the new ones an antimonide brings {span(1)} percent, one like copper {span(2)} ({rng('cath')} in RF-Track), and even a perfect one no more than {span(3)}.",
  f"The cathode here was measured at 1.05 mm mrad for each millimetre of laser spot. {c('zheng')} An antimonide in a strong field: 0.83, with green light. {c('antimonide')} Copper: 0.43 to 0.55, but about 100 times fewer electrons for the same light. {c('copper')} A telluride elsewhere reached 0.55 too, so a fresh one of the same kind may do as much."]),
), key=lambda x: ORD.index(re.search(r'id="(.*?)"', x)[1])))
names = {"today": "Start setting", "new": "New settings", "pulse20": "Flash up to 20 ps", "gun120": "Gun 120 MV/m", "copper": "New settings, cathode 0.55", "perfect": "New settings, perfect cathode"}
rows = []
for q in ("1000", "2000"):
    for a, n in names.items():
        for i in ([f"{a}_{q}"] if a in ("today", "copper", "perfect") else [f"{a}_{q}_{s}" for s in (1, 2)]):
            if i in R or i in S: rows.append((n + (f", search {i[-1]}" if a in ("new", "pulse20", "gun120") else ""), q[0] + " nC", R.get(i), S.get(i), (RF.get(i) or {}).get("YAG4.L"), KEPT(i)))
num = lambda v: "not run" if v is None else f"{v:.2f}"
exp = '<div class="wide"><table><caption class="unseen">Emittance in both programs</caption><thead><tr><th scope=col>Case</th><th scope=col>Charge</th><th scope=col>RF-Track, mm mrad</th><th scope=col>Our tracker</th><th scope=col>Bunch length, ps</th><th scope=col>Electrons kept</th></tr></thead><tbody>' + "".join(f'<tr><td>{a}</td><td data-head="Charge">{q}</td><td data-head="RF-Track">{num(r)}</td><td data-head="Our tracker">{num(s)}</td><td data-head="Length">{num(l)}</td><td data-head="Kept">{num(k)}</td></tr>' for a, q, r, s, l, k in rows) + "</tbody></table></div>"
small = json.loads((D / "rf_small/new_1000.json").read_text())["o"]
CHECK = f"""<section id="checks"><h2>How far to trust this</h2>
<p>Nothing here was measured. These are ideas to talk about, not advice to the laboratory. No published costs were found, so “what it takes” is our own plain estimate.</p>
<details class="expert"><summary>For experts: the numbers and the checks</summary>
<p>Normalized rms emittance of all electrons at YAG4, geometric mean of both planes, cathode at 1.05 mm mrad per mm rms, no space charge after YAG4. RF-Track: 10,000 macroparticles, quasi-random. Our tracker: 20,000, grid 32 × 32 × 64. Five knobs were searched: spot, flash length, gun phase, SolM, SolL1.</p>{exp}
<p>Two searches for the same thing differ by up to about 15 percent, so smaller gains are not certain. These searches used our tracker of 26 December, which gave 1.37 mm mrad for the laboratory's published 1.08, {c('neveu17')} so differences count more than the numbers themselves.</p>
<p>Our first search chose a laser spot of 0.37 mm for 1 nC. RF-Track then lost {100*(1-small['YAG4.f']):.0f} percent of the electrons at the cathode, because so dense a bunch cancels the gun's field there; our tracker lost none, a fault of ours that is repaired since 27 December. The searches here keep the spot at 0.65 mm or more for 1 nC, growing with the root of charge over field. The last column is the share that reaches YAG4.</p>
<p>A separate search on this website, tuned for a narrow tube, gives 2.46 mm mrad at 2 nC in RF-Track, with the cathode at 0.90 mm mrad per mm.</p>
<p>Wake: TM0n modes of a lined round pipe, steady state, Gaussian bunch, beam on axis, best wall thickness for each case. The sum of all modes reaches 93 to 99 percent of its exact limit. Published against ours: 14 GHz, 14.1 {c('conde')}; wavelength 560 µm, 561; field behind the bunch 2.8 GV/m, 2.87; slowing 1,347 MV/m measured, 1,210 {c('oshea')}. Not explained: a diamond tube published at 34 GHz gives 30.8 with us.</p>
<p>The metal structure: 3.92 kΩ/m and a group velocity of 22 percent of light. {c('pets')}</p></details></section>"""
src = '<section id="sources"><h2>Sources</h2><ol class="sources">' + "".join(f'<li id="s-{k}"><a href="{u}">{a}</a>. {w}. <span>{x}</span></li>' for k, a, w, u, x in SRC) + "</ol></section>"
desc = "Eight changes to an electron beamline, from new settings to other materials, and what our simulations and formulas give for them."
import os
FINAL = (D / "FINAL").exists()
SURE = '<p class="answer-sure is-sure"><b>Simulated, not measured.</b> Nothing is measured.</p>' if FINAL else '<p class="answer-sure is-again"><b>Being checked again.</b> Please do not quote these numbers yet.</p>'
E2 = E["2000"]
BARS = [("New settings, no new part", E2["new"], "ours"), ("New settings and a stronger gun", E2["gun"], "ours"), ("New settings and another cathode", E2["cath"], "ours")]
bar = "".join(f'<li{f" class={k}" if k else ""}><span>{n}</span><b>{f1(v)}</b><i style="--long: {100 * v / E2["new"]:.0f}%"></i></li>' for n, v, k in BARS if v)
# the conclusion on the first screen; the website's table of all answers is made from it (export.py)
short = f"""<section class="answer" id="answer" data-number="{f1(E2['new'])} mm mrad at 2 nC">
<h1>What could be changed on this machine?</h1>
<p class="answer-say">Laser, gun and solenoid first: that needs no new part.</p>
<figure class="answer-picture"><figcaption>How untidy the beam is (emittance, mm mrad) with 2,000 pC: shorter is better</figcaption><ul class="answer-bars">{bar}</ul></figure>
<ul class="answer-lines"><li>The price is a long bunch: {L('new','2000'):.1f} ps, rms.</li>
<li>By a formula, the bunch leaves a wave of {w275:.0f} MV/m in a quartz tube with a 2 mm hole.</li></ul>
{SURE}
</section>"""
page = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#141210">
<title>What could be changed on this machine?</title>
<meta name="description" content="{desc}">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><circle cx='16' cy='16' r='15' fill='%23060807'/><ellipse cx='16' cy='16' rx='9' ry='4' fill='%23a8ee6c'/></svg>">
<script src="{{{{root}}}}theme.js"></script>
<link rel="preload" href="{{{{root}}}}barlow-600.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{{{{root}}}}site.css">
<link rel="stylesheet" href="better.css">
</head>
<body>
{{{{header}}}}
<main>
{short}
<section id="ranked"><h2>Eight changes, the largest effect for the least effort first</h2>
<p>Emittance says how well a beam can be focused; lower is better. The wake is the wave a bunch leaves behind it, which a second bunch can ride.</p>
{table}</section>
{SECS}
{CHECK}
{src}
</main>
{{{{footer}}}}
</body>
</html>
"""
(W / "better").mkdir(exist_ok=True); (W / "better/index.html").write_text(page)
strip = lambda s: html.unescape(re.sub(r"<[^>]+>", "", re.sub(r'<a class="src".*?</a>', "", s)))
md = "# What could be changed on this machine?\n\nThe text of the web demo's page `better-machine/`, made by `studies/better_machine/gen.py`. Simulated or calculated, nothing measured.\n\n| Change | Brings | How we know | How sure | Takes |\n|---|---|---|---|---|\n" + "".join("| " + " | ".join(r[1:]) + " |\n" for r in ROWS) + "\n| Case | nC | RF-Track, mm mrad | Our tracker | Bunch, ps | Kept |\n|---|---|---|---|---|---|\n" + "".join(f"| {a} | {q} | {num(r)} | {num(s)} | {num(l)} | {num(k)} |\n" for a, q, r, s, l, k in rows) + "\n## Sources\n\n" + "".join(f"{i}. [{a}]({u}). {w}. {x}\n" for i, (k, a, w, u, x) in enumerate(SRC, 1))
(F / "docs/better-machine.md").write_text(md)
for r in rows: print(r)
print({q: E[q] for q in E}); [print(r[1], "|", r[2]) for r in ROWS]
