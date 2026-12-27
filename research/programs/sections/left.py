"""left.py OUT: how much of 50 nC leaves the cathode and arrives, by laser spot (SolM 470 A, 6 ps, all cavities on; and the laboratory's 1.875 mm)"""
import sys, json, prob, numpy as np
R = []
for Q in (1000., 50000.):
    for s in ((.3, .5, 1.875) if Q < 1e4 else (1.875, 2.5, 3., 3.5, 4., 4.5, 5.5)):
        for L in (2., 6., 12.):
            m, b, r = prob.run(dict(SolM_current=470., laser_sigma_mm=s, laser_length_ps=L), Q, "YAG4", n=10000, grid=2); w = r.where(); R.append(dict(Q=Q, s=s, L=L, left=m["left"], kept=m["kept"], e=m["e"], sx=m.get("sx"))); print("@@", Q / 1e3, "nC spot rms", s, "pulse", L, "left %.2f nC, at YAG4 %.2f nC, e %.2f" % (m["left"] * Q / 1e3, m["kept"] * Q / 1e3, m["e"]), flush=True)
json.dump(R, open(sys.argv[1] + "/left.json", "w"))
