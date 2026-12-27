"""data/rules.json -> the page fork/.../rules/index.html"""
import json, math, pathlib
O=json.load(open("data/rules.json")); H=pathlib.Path("../../awa_twin_apps/web_demo/rules")
W,HT,L,R,T,B=480,300,54,14,14,46
class C:
    def __init__(s,x,y,xt,yt,xl,yl,label,xf=lambda v:f"{v:,g}"):
        s.x,s.y=x,y; s.o=[]
        for v in yt: s.o.append(f'<path class="grid" d="M{L} {s.Y(v):.1f}H{W-R}"/><text x="{L-8}" y="{s.Y(v)+5:.1f}" text-anchor="end">{v:g}</text>')
        for v in xt: s.o.append(f'<text x="{s.X(v):.1f}" y="{HT-B+20}" text-anchor="middle">{xf(v)}</text>')
        s.o.append(f'<text x="{W-R}" y="{HT-6}" text-anchor="end">{xl}</text><text x="4" y="12" class="unit">{yl}</text>'); s.label=label
    def X(s,v): return L+(v-s.x[0])/(s.x[1]-s.x[0])*(W-L-R)
    def Y(s,v): return HT-B-(v-s.y[0])/(s.y[1]-s.y[0])*(HT-B-T-12)
    def line(s,p,c): 
        p=[(a,b) for a,b in p if s.x[0]<=a<=s.x[1] and s.y[0]<=b<=s.y[1]]
        s.o.append(f'<path class="l {c}" d="M'+"L".join(f"{s.X(a):.1f} {s.Y(b):.1f}" for a,b in p)+'"/>')
    def dots(s,p,c,r=5): s.o+= [f'<circle class="{c}" cx="{s.X(a):.1f}" cy="{s.Y(b):.1f}" r="{r}"/>' for a,b in p if s.x[0]<=a<=s.x[1] and s.y[0]<=b<=s.y[1]]
    def say(s,a,b,t,c="",anchor="start"): s.o.append(f'<text class="say {c}" x="{s.X(a):.1f}" y="{s.Y(b):.1f}" text-anchor="{anchor}">{t}</text>')
    def svg(s): return f'<svg viewBox="0 0 {W} {HT}" role="img" aria-label="{s.label}">'+"".join(s.o)+"</svg>"
def rule(i,title,svg,cap,text,expert): return f'<section id="{i}"><h2>{title}</h2><div class="pair"><figure>{svg}<figcaption>{cap}</figcaption></figure><div>{text}</div></div><details class="expert"><summary>Details for experts</summary>{expert}</details></section>\n'
S=[]
b=O["best"]; c=b["c"]; e=O["rftrack_error"]
# 1
rf=[(r["q"],r["real"]) for r in O["rftrack"] if r["p"]==1.5 and r["n"]>10]
k=C((0,3500),(380,500),(0,1000,2000,3000),(400,440,480),"charge, pC","best current, A","Best current of the main coil against charge: a curve that flattens, with five dots of RF-Track on it, except at 100 pC")
k.line(O["curve"],"blue"); k.dots(rf,"dot"); k.say(1650,430,"our rule","blue"); k.say(260,386,"the rule fails here")
S.append(rule("charge",f"Twice the charge wants about {b['double']:.0f} amperes more",k.svg(),"Dots: the current that gives the smallest beam at the screen YAG4, from RF-Track. Line: our rule, which has not seen these dots.",
f"<p>Electrons push each other apart, so a fuller bunch needs a stronger main coil, SolM. From 500 to 1,000 pC it asks for about 24 A more, and from 1,000 to 2,000 pC for about the same again. This holds for the usual laser and gun phase, from about 400 pC on.</p><p>A laser spot 10 percent wider needs about {-b['laser10']:.0f} A less. A gun with 10 percent more power needs about {b['power10']:.0f} A more.</p>",
f"<p>I = P<sup>{c[0]:.2f}</sup> [{c[1]:.0f} + {c[2]:.1f} f &minus; {-c[3]:.1f} f&sup2; &minus; {-c[4]:.0f} b + ({c[5]:.1f} &minus; {-c[8]:.1f} f) ln(q s<sup>&minus;{-c[6]:.2f}</sup> l<sup>&minus;{-c[7]:.2f}</sup>)] in ampere, with q = charge / 1 nC, s = rms laser spot / 1.875 mm, l = pulse length / 6 ps, P = gun power (1 is 80 MV/m on the cathode), f = gun phase / 10 degrees, b = SolBF / 551.8 A &minus; 1. Standard errors by bootstrap: {', '.join(f'{x:g}' for x in b['se'])}, in the order P, constant, f, f&sup2;, b, ln, s, l, f ln. A doubling is {b['double']} &plusmn; {b['double_se']} A.</p>"
f"<p>Fitted on 64 random source settings. On the other {b['n']}, which were not used, it misses by {b['test'][0]:.0f} A in the middle and {b['test'][1]:.0f} A in 95 of 100; from 400 pC on by {b['test_from_400'][0]:.1f} and {b['test_from_400'][1]:.0f} A, {b['test_from_400'][2]:.0f} at worst. With the first two cavities and SolL1 moved too: {b['moved'][0]:.0f} and {b['moved'][1]:.0f} A ({b['n4']} settings). Against {e[3]} solenoid scans of RF-Track from 500 pC on: {e[0]:.0f} A in the middle, {e[2]:.0f} at worst, always or nearly always too low (mean {e[4]:.0f} A).</p>"
f"<p>Where it holds: 400 to 3,000 pC, spot 1 to 2.5 mm, pulse 2 to 10 ps, phase &minus;20 to 17 degrees, power 0.8 to 1.3. Under about 400 pC it asks for up to 30 A too little, because the best current stops falling when the push no longer matters. That more charge needs more focusing is known (the envelope equation <a href='#s-serafini'>[2]</a>); the numbers belong to this machine.</p>"))
# 2
k=C((-60,60),(0,3),(-60,-30,0,30,60),(0,1,2,3),"amperes away from the best","beam size at the first screen, mm","Beam size at the first screen against distance from the best current, for three charges: three V shapes on top of each other")
for q,cl in(("250","blue"),("1000","green"),("3000","red")): k.line(O["shape_curves"][q],cl)
k.say(-55,.55,"250 pC","blue"); k.say(-55,.28,"1,000 pC","green"); k.say(-55,.02,"3,000 pC","red")
sh=O["shape"]
S.append(rule("off",f"Ten amperes off add about {10*(sh['below'][1]+sh['above'][1])/2:.1f} millimetres",k.svg(),"Three charges, each measured from its own best current (simulated with our tracker).",
f"<p>At the first screen the beam grows in a straight line on both sides of the best current. The slope is nearly the same for little and for much charge.</p><p>So two pictures show where the best is. Take one far below it and one nearer, draw a straight line through both sizes, and read where it reaches zero. In our tests that was {O['two'][0]:.0f} A off in the middle case.</p>",
f"<p>&sigma;&sup2; = &sigma;<sub>min</sub>&sup2; + k&sup2;(I &minus; I<sub>best</sub>)&sup2;. Over 128 random source settings k is {sh['below'][1]:.3f} mm/A below the best current (5 to 95 of 100: {sh['below'][0]:.3f} to {sh['below'][2]:.3f}) and {sh['above'][1]:.3f} above it ({sh['above'][0]:.3f} to {sh['above'][2]:.3f}). Within one scan the form follows the size between 15 and 60 A away to {sh['shape_error_pct'][0]:.0f} percent in the middle case at its worst point, and to {sh['shape_error_pct'][1]:.0f} percent in 95 of 100. k grows with the laser spot and the gun phase, and hardly with charge (power 0.12 to 0.16).</p><p>Two pictures about 60 and 30 A below the best current, sizes without any reading error, found it within {O['two'][0]:.1f} A in the middle and {O['two'][1]:.1f} A in 95 of 100 ({O['two'][2]} settings). Real pictures have errors, which this leaves out.</p><p>Known: it is the solenoid scan of every textbook. In our runs the push between the electrons leaves this shape alone. At YAG4, behind the cavities, the side above the best current is no straight line.</p>"))
# 3
g=O["grid"]["1.5"]; k=C((280,490),(0,10),(300,350,400,450),(0,2,4,6,8),"main coil, A","beam size at YAG4, mm","Beam size at YAG4 against current for 1,000 and 3,000 pC: the two curves cross")
for q,cl in(("1000","green"),("3000","red")): k.line([(a,z) for a,_,z in g[q]],cl); k.dots([(a,z) for a,_,z in g[q]],cl+"f",4)
k.say(372,7.3,"3,000 pC","red"); k.say(300,3.6,"1,000 pC","green")
S.append(rule("sign","More charge widens a loose beam and narrows a tight one",k.svg(),"RF-Track with 10,000 macroparticles, gun phase 1.5 degrees.",
"<p>Below the best current a fuller bunch lands wider. Above it, a fuller bunch lands narrower, because its own push undoes focusing that was too strong.</p><p>An operator can use it: if the spot shrinks when the charge goes up, the main coil is too strong.</p>",
"<p>Judged on RF-Track's stored grid, which was not used to find it: neighbouring charges of 100, 500, 1,000, 2,000 and 3,000 pC, seven currents, three gun phases, 10,000 macroparticles. The rule named the right direction in 73 of 73 pairs at YAG4 and 81 of 81 at YAG1. Eleven and three pairs lie between the two best currents, where it says nothing. In the grid a best current at the last step, 490 A, counts as 490.</p><p>It follows from the first two rules: all curves have the same shape and charge moves them to the right. It is no surprise from the envelope equation, and we have not searched for a paper that states it.</p>"))
# 4
st=O["steer"]; bars="".join(f'<li{" class=ours" if v>1 else ""}><span>{n}</span><b>{f"{v:.1f}" if v>=.1 else "under 0.1"} %</b><i style="--long: {100*v/st["DT1"]:.1f}%"></i></li>' for n,v in list(st.items())[:7])
S.append(rule("steer","Only the first two steering magnets change the beam's size",f'<ul class="answer-bars">{bars}</ul>',"Largest change of the size at the last screen, YAG7, when one steering magnet goes through its whole range (2,000 pC).",
"<p>Steering magnets should move the beam and leave its size alone. All of them do, except DT1 and DT2: they send the beam through the first cavities off centre, and that smears it.</p><p>So steer early only as much as needed, and correct the place later on.</p>",
f"<p>Range &minus;0.3 to 0.3 T mm. DT1 changes the size by up to {st['DT1']:.1f} percent and the emittance at YAG4 by up to 21 percent, DT2 by {st['DT2']:.1f} and 8 percent. RF-Track at half the range, 0.15 T mm: DT1 3.4 percent, DT2 1.2 percent, DT3 0.2. Judged on RF-Track's grid with DT8: in 1,225 groups the size at YAG7 changes by 0.005 percent in the middle; the worst, 6 percent, are beams that lose electrons at the wall. The place itself follows the magnet in a straight line, within 0.3 mm even for DT1.</p><p>Known: a dipole kick is the same for all electrons of one energy. Coupling and fringe fields of real magnets are not in the simulation.</p>"))
# 5
k=C((0,3500),(380,500),(0,1000,2000,3000),(400,440,480),"charge, pC","best current, A","Best current against charge: it rises when only the charge grows, and stays level when the laser grows along")
k.line([(r[0],r[1]) for r in O["g1"]],"blue")
sc=[r for r in O["scaled"] if r[0]==1000]; k.line([(r[2],r[3]) for r in sc],"green"); k.dots([(r[2],r[3]) for r in sc],"greenf")
k.say(1950,480,"laser stays","blue","end"); k.say(1850,435,"laser grows along","green")
mv=max(max(r[3] for r in O["scaled"] if r[0]==d)-min(r[3] for r in O["scaled"] if r[0]==d) for d in(500,1000,2000,3000))
os_=O.get("old_scaled"); mo=max(max(r[3] for r in os_ if r[0]==d and r[3]==r[3])-min(r[3] for r in os_ if r[0]==d and r[3]==r[3]) for d in(300,800,2000)) if os_ else None
S.append(rule("density","How tightly the electrons sit counts, not how many there are",k.svg(),"Green: spot and pulse of the laser grow with the cube root of the charge.",
f"<p>Make the laser spot and the laser pulse larger together with the charge, and the best current stays the same: within {mv:.0f} A, while the charge changes more than six times.</p>"+(f"<p>The older gun of this beamline does the same, within {mo:.1f} A in our calculation. So we expect this rule on other machines too; we tested only these two.</p>" if os_ else ""),
f"<p>Four densities, sizes scaled by 0.65 to 1.2, so charges scaled by 0.27 to 1.73, the pulse's edges too; density and shape stay the same. The largest shift of the best current at YAG4 is {mv:.1f} A."+(f" Older gun of 2016 (60 MV/m, rebuilt from a published figure): three densities, sizes scaled by 0.65 to 1.25, largest shift {mo:.1f} A. There a doubling of the charge wants {O['old_double_A']} A, {O['old_double_pct']} percent of the current, against {O['new_double_pct']} percent for the gun of today." if os_ else "")+"</p><p>Known: this is the charge scaling of Rosenzweig and Colby <a href='#s-rosenzweig'>[1]</a>, &sigma; &prop; Q<sup>1/3</sup>. It keeps the plasma wave number, and so every focusing field. We only show that it holds here, also with the emittance of the cathode, which their argument leaves out. They scale with the wavelength as well; we had no machine file to test that.</p>"))
# 6
fl=O["floor"]; m=fl["least"]/(1000/math.sqrt(12)); hf={q:{r[1]:r for r in v} for q,v in O["half"].items()}; ha=O["half"]["1000"]; hb=O["half"]["3000"]
k=C((0.5,4),(0,8),(1,2,3,4),(0,2,4,6,8),"rms length of the bunch, ps","least emittance, mm mrad","Least emittance against bunch length for 1,000 and 3,000 pC: both curves rise steeply for short bunches")
k.line(O["edge"]["1000"],"green"); k.line(O["edge"]["3000"],"red"); k.say(2.1,3.5,"3,000 pC","red"); k.say(2.1,.9,"1,000 pC","green")
S.append(rule("trade","Shortening a bunch costs more, the shorter it already is",k.svg(),"The tidiest of about 1,000 simulated beams for each charge, at each length, at YAG4.",
f"<p>Emittance says how untidy a beam is. With 1,000 pC, going from {ha[-1][1]:.1f} to {ha[-1][0]:.1f} ps costs about {100*(ha[-1][2]-1):.0f} percent more emittance. Going from {ha[0][1]:.1f} to {ha[0][0]:.1f} ps doubles it.</p><p>With 3,000 pC it starts earlier: from {hb[-1][1]:.1f} to {hb[-1][0]:.1f} ps costs {100*(hb[-1][2]-1):.0f} percent, from {hb[0][1]:.1f} to {hb[0][0]:.1f} ps doubles it.</p>",
f"<p>Laser spot 1 to 2.5 mm, pulse 2 to 10 ps, gun phase &minus;20 to 17 degrees and SolM were free (Sobol points, 4,000 macroparticles, 16 &times; 16 &times; 32); the cavities stood as at the start setting, and phases that compress the bunch are not in it. Least emittance in bins of 0.3 ps with 30 runs or more (0.6 ps at the doubled length). More runs would lower the curves a little. The stored search, aimed at another goal, shows the same: at 1,000 pC its least emittance is 2.16 mm mrad at 2.1 ps, 3.71 at 1.0 ps and 7.95 at 0.8 ps.</p>"
f"<p>An edge behind it: emittance &times; length / charge was never under {fl['least']:.2f} mm mrad ps/nC in {fl['n']:,} beams of 450 pC and more with 98.5 percent of the electrons kept, which is {100*m:.1f} mm mrad for each 100 A of current (charge / (&radic;12 &times; rms length)). From the stored runs we had set this edge at 2.4; {fl['below']} of {fl['fresh_n']:,} new runs went below, so it is no hard limit. By charge, least of the stored search: 3.4 at 0.5 nC, 3.3 at 1, 2.9 at 2, 3.1 at 3; RF-Track 4.0, 3.3, 2.4 and 2.5; the older gun {fl['old']:.1f}. With 2,000 macroparticles emittances are 5 to 20 percent too large.</p><p>That short bunches cost emittance is known; the numbers are ours, for this machine.</p>"))
# 7
em=O["emit"]; k=C((0,8),(0,8),(0,2,4,6,8),(0,2,4,6,8),"emittance by the rule, mm mrad","computed, mm mrad","Emittance computed against emittance by the rule, for settings the rule has not seen")
k.line([(0,0),(8,8)],"grey"); k.dots(em["dots"],"greenf",4)
S.append(rule("emittance",f"Twice the laser spot costs more than twice the charge",k.svg(),"Least emittance at YAG4 for settings that the rule had not seen. On the line, the rule is right.",
f"<p>With the main coil set for the tidiest beam, twice the charge raises the emittance by about {em['charge2']} percent, and twice the laser spot by about {em['spot2']} percent.</p><p>This is a rough rule: half of its answers are within {em['fresh'][0]:.0f} percent, 95 of 100 within {em['fresh'][1]:.0f}.</p>",
em["expert"]))
rows=[("“Every extra 500 pC wants the same number of amperes”",f"Failed. From 500 to 1,000 pC it is 23 A, from 2,500 to 3,000 pC 6 A. A straight line misses by up to {O['line']['worst']:.0f} A."),
("Rule 1 under 400 pC",f"Failed. It misses by {b['test_under_400'][0]:.0f} A in the middle; at 100 pC RF-Track wants 389 A."),
("Behind YAG4 the beam flies straight on, so one screen tells the next","Half true. It holds as the original twin computes it, without the electrons' push there. With the push, straight flight gives a size at YAG7 that is up to 29 percent too small, most where the beam at YAG4 is narrow."),
("One number, the distance from the best current, tells the size","Half true. It explains 61 percent of the differences at YAG1 and 72 percent at YAG4, in settings not used."),
("“No beam has less than 2.4 mm mrad times ps for each nC”, as all stored runs said",f"Failed. New runs aimed at it went down to {fl['least']:.1f}.")]
srcs=[("s-rosenzweig","https://accelconf.web.cern.ch/p95/ARTICLES/WPB/WPB05.PDF","J. Rosenzweig and E. Colby, Charge and wavelength scaling of RF photoinjectors: a design tool","PAC 1995. Read."),("s-serafini","https://link.aps.org/doi/10.1103/PhysRevE.55.7565","L. Serafini and J. B. Rosenzweig, Envelope analysis of intense relativistic quasilaminar beams in rf photoinjectors: a theory of emittance compensation","Physical Review E 55, 7565, 1997. Summary read."),("s-dowell","https://link.aps.org/doi/10.1103/PhysRevSTAB.12.074201","D. H. Dowell and J. F. Schmerge, Quantum efficiency and thermal emittance of metal photocathodes","Physical Review Special Topics, Accelerators and Beams 12, 074201, 2009. Summary read.")]
SV=[('charge','Twice the charge, 24 A more','from 400 pC'),('off','10 A off, 0.4 mm wider','first screen'),('sign','A tight beam narrows with charge','two programs'),('steer','Only two steering magnets change the size','two programs'),('density','Same density, same current','two guns'),('trade','A short bunch is an untidy one','our tracker'),('emittance','A wide laser spot costs most','roughly')]
seven=''.join(f'<li><a href="#{i}">{a}</a><b>{z}</b></li>' for i,a,z in SV)
html=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#141210">
<title>What we learned: rules of thumb for this beam</title>
<meta name="description" content="Seven rules found in about 55,000 simulated runs of an electron beamline, each tested on runs that were not used to find it.">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><circle cx='16' cy='16' r='15' fill='%23060807'/><ellipse cx='16' cy='16' rx='9' ry='4' fill='%23a8ee6c'/></svg>">
<script src="{{{{root}}}}theme.js"></script>
<link rel="preload" href="{{{{root}}}}barlow-600.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{{{{root}}}}site.css">
<link rel="stylesheet" href="rules.css">
</head>
<body>
{{{{header}}}}
<main>
<section class="answer" id="answer" data-number="24 A for twice the charge">
<h1>What do all these runs teach in general?</h1>
<p class="answer-say">Twice the charge wants about 24 amperes more.</p>
<figure class="answer-picture"><figcaption>The seven rules, and where they held</figcaption><ul class="answer-bars dots">{seven}</ul></figure>
<ul class="answer-lines"><li>We looked for rules in about 55,000 simulated runs.</li><li>Seven rules held on runs that were not used to find them. Five ideas failed, wholly or in part.</li></ul>
<p class="answer-sure is-again"><b>Simulated, not measured.</b> Nobody has tried these rules on the machine. Beside <a href="{{{{root}}}}real-beam/">measurements of 2021</a> with the older gun, our beam heights are 17 to 34 percent off.</p>
</section>
{"".join(S)}<section id="failed"><h2>What did not hold</h2>
<div class="wide"><table><thead><tr><th scope=col>Idea</th><th scope=col>What the runs said</th></tr></thead><tbody>{"".join(f"<tr><td>{a}</td><td>{z}</td></tr>" for a,z in rows)}</tbody></table></div></section>
<section id="how"><h2>How the rules were tested</h2>
<p>We proposed each rule from one part of the runs and judged it on another part. The runs are those in our <a href="https://github.com/personallyvnguyen/inside-an-electron-beamline/tree/website/research/data">open data</a>, and about {round(O["fresh_total"],-2):,} new ones, made for this page with our own tracker. Where RF-Track had fitting runs, they judged too.</p>
<details class="expert"><summary>Details for experts</summary><p>New runs: scans of SolM with 24 currents at 128 random source settings (even ones to fit, odd ones to judge), 32 with cavities moved, 32 with the older gun, and scaled series; 2,000 macroparticles on 16 &times; 16 &times; 32 for sizes, 10,000 on 32 &times; 32 &times; 64 for the emittance rule. Sizes are the geometric mean of both planes, all electrons that arrive; emittance is normalized rms. Everything not named stands as at the start setting. The two programs differ by a few percent in size, and neither has been compared with a measurement made with this gun.</p></details></section>
<section id="sources"><h2>Sources</h2><ol class="sources">{"".join(f'<li id="{i}"><a href="{u}">{t}</a>. <span>{n}</span></li>' for i,u,t,n in srcs)}</ol></section>
</main>
{{{{footer}}}}
</body>
</html>
'''
(H/"index.html").write_text(html); print(len(html))
