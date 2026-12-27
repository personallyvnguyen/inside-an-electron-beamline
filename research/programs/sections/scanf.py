"""scanf.py OUT: SolM alone with 10,000 macroparticles, 32x32x64, to YAG4; where the least emittance at YAG1 and at YAG4 and the least spots are"""
import sys, json, numpy as np, prob, sectioned
R = []
for Q, s in ((1000., 1.875), (1000., 1.), (50000., 4.5), (50000., 3.5)):
    T = []
    for a in np.arange(350., 501., 6.):
        r = prob.run(dict(prob.start(Q), SolM_current=float(a), laser_sigma_mm=s), Q, "YAG4", n=10000, grid=2)[2]; T.append(dict(A=float(a), **{c: sectioned.moments(r.beam(c)) for c in ("YAG1", "YAG4")}))
    R.append(dict(Q=Q, s=s, rows=T)); ok = [t for t in T if t["YAG4"]["kept"] == 1]; print("@@", Q, s, "no loss from", min(t["A"] for t in ok))
    for c in ("YAG1", "YAG4"):
        for g in ("e", "sx"): b = min(ok, key=lambda t: t[c][g]); print("  least", g, "at", c, ":", b["A"], "A:", {k + q: round(b[k][q], 3) for k in ("YAG1", "YAG4") for q in ("e", "sx")})
json.dump(R, open(sys.argv[1] + "/scanf.json", "w"))
