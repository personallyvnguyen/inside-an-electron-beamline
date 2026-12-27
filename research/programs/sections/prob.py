"""prob.py: the sections as problems. SolBF 550 A, all six cavities on. Pocketbeam coarse: 2,000 macroparticles, 16x16x32, usual steps.
A result: the numbers of the beam at the section's screen, viol (how far a rule is broken, 0: none) and f = the cost for programs that know no rules."""
import os, numpy as np, sectioned
FIX = dict(SolBF_current=550., L4_P_actual=1., L6_P_actual=1.); QS = ["DQ4_K1", "DQ5_K1", "DQ6_K1", "DQ7_K1"]
KTOP = dict(YAG1=17.662, YAG4=62.564, YAG7=62.564)  # all at crest [MeV]; found energy at least 99 percent of it
def bounds(Q):
    big = Q > 10000; v = os.environ.get("VAR", "")  # room: a wider spot, so that the cathode is not near its limit; six: that, and the 6 ps pulse the laboratory's papers have
    b = dict(SolM_current=(150., 500.), laser_sigma_mm=(3., 6.25) if big else (.3, 2.5), laser_length_ps=(2., 12.), Gun_phid=(-30., 20.), L1_phid=(-30., 30.), SolL1_current=(0., 350.), L2_phid=(-30., 30.), SolL2_current=(0., 350.), SolL4_current=(0., 350.), **{q: (-10., 10.) for q in QS})
    if v: b['laser_sigma_mm'] = (3.5, 6.25) if big else (.5, 2.5)
    if v == 'six': b['laser_length_ps'] = (5.99, 6.01)
    if v == 'cap': b['laser_length_ps'] = (5.99, 6.01); b['SolM_current'] = (150., 440.)  # and SolM at most what its field map is for
    return b
A1 = ["SolM_current"]; A2 = A1 + ["laser_sigma_mm", "laser_length_ps", "Gun_phid"]; A3 = A2 + ["L1_phid", "SolL1_current"]; B = ["L2_phid", "SolL2_current", "SolL4_current"]; C = QS
START = dict(SolM_current=399.2, laser_sigma_mm=1.875, laser_length_ps=6., Gun_phid=1.5, L1_phid=0., SolL1_current=3.6, L2_phid=0., SolL2_current=1.4, SolL4_current=1.)
def start(Q): return dict(START, laser_sigma_mm=4.5) if Q > 10000 else dict(START)  # 50 nC: radius 9 mm, what Neveu and others (PRAB 22, 054602) have for 40 nC
def rules(m, scr, loss, n):
    """0 if at most `loss` are lost, all that arrive are on the screen, and the energy is 99 percent of the crest's"""
    k = m.get("fit", 0.); return max(0., 1 - loss - k - 1e-9) + max(0., .99 - m.get("K", 0.) / KTOP[scr])
def run(x, Q, scr="YAG4", start_beam=None, loss=0., n=2000, grid=1, kicks=128, goal="e", rough=0, more=None, pipe=(25., 15.)):
    """x: knobs. start_beam: a stored beam: at YAG1 (scr YAG4) or a loaded YAG4 (scr YAG7)"""
    k = dict(START, **FIX, charge_pC=Q); k.update(more or {}); k.update(x); r = None
    if scr == "YAG7" and start_beam is not None: b = sectioned.loaded(start_beam, Q, pipe).again([k.get(q, 0.) for q in sectioned.QN], grid, kicks).beam("YAG7")
    else: r = sectioned.Run(k, n, grid, rough, to=scr, start=start_beam, kicks=kicks, pipe=pipe); b = r.beam(scr)
    m = sectioned.moments(b)
    if r is not None and start_beam is None: w = r.where(); m["left"] = float(1 - (w < 100).sum() / len(w))  # the part of the charge that left the cathode for good: lost within 100 mm means fallen back
    m["viol"] = rules(m, scr, loss, n); e = m.get("e", 1e3) if goal == "e" else np.sqrt((m.get("sx", 50) ** 2 + m.get("sy", 50) ** 2) / 2)
    m["lost"] = 1 - m["kept"]; m["f"] = float(e * (1 + 20 * m["viol"]) + (0 if m["kept"] > .5 else 100 * (.5 - m["kept"]))); m["e"] = m.get("e", 1e3); return m, b, r
