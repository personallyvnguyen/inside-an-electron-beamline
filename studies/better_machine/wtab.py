import numpy as np, wake as w
print("400/530 um quartz, published wavelength 560 um:", round(w.C / w.modes(200e-6, 265e-6, 3.81)[0, 0] * 1e6), "um; decelerating 1.504 nC, 55 um: published 252 MV/m, here", round(w.behind(w.modes(200e-6, 265e-6, 3.81), 1.504e-9, 55e-6 / w.C)[2] / 1e6))
m = w.modes(150e-6, 200e-6, 3.81); r = w.behind(m, 3.09e-9, 25e-6 / w.C); print("300/400: slowing (measured 1347)", round(r[2] / 1e6), "peak behind (published 2800)", round(r[1] / 1e6))
# metal, 11.7 GHz structure of the laboratory: R/Q 3.92 kOhm/m, vg .22: 2k = w (R/Q) / 2 / (1 - vg)
print("metal 11.7 GHz 17.6 mm: 2k", round(2 * np.pi * 11.7e9 * 3920 / 2 / .78 / 1e15, 4), "MV/m per nC; ceiling 1/(pi e0 a^2)", round(2 * w.most(8.8e-3) / 1e15, 4))
from scipy.optimize import brentq
EPS = {"quartz 3.8": 3.81, "cordierite 4.76": 4.76, "diamond 5.7": 5.7, "alumina 9.8": 9.8, "ceramic 20": 20.}
for q, st in ((1e-9, 2.43e-12), (2e-9, 2.0e-12), (2e-9, 1e-12), (2e-9, .5e-12)):
    for a in (.5e-3, 1e-3, 3e-3):
        row = []
        for n, e in EPS.items():
            # the wall that gives the most behind this bunch
            g = np.geomspace(.03, 1.5, 24) * a; v = [w.behind(w.modes(a, a + d, e, 14), q, st)[1] for d in g]; i = int(np.argmax(v)); row.append(f"{n.split()[0]} {v[i]/1e6:.0f} ({w.modes(a, a+g[i], e, 2)[0,0]/1e9:.0f} GHz, wall {g[i]*1e3:.2f})")
        print(f"{q*1e9:.0f} nC {st*1e12:.2f} ps bore radius {a*1e3} mm: ceiling {2*w.most(a)*q/1e6:.0f} |", "; ".join(row), flush=True)
