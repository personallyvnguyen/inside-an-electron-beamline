"""xp.py: Xopt around Pocketbeam coarse: the problem of the first two sections at once (cathode to YAG4) at 1 nC, eight knobs"""
import os, time, warnings; warnings.filterwarnings("ignore")
import numpy as np, prob
from gest_api.vocs import VOCS
V8 = ["SolM_current", "laser_sigma_mm", "laser_length_ps", "Gun_phid", "L1_phid", "SolL1_current", "L2_phid", "SolL2_current"]
def vocs(Q=1000., names=V8, two=False, extra=("t0", "t1", "pid", "f")):
    b = prob.bounds(Q); return VOCS(variables={n: list(b[n]) for n in names}, objectives={"e": "MINIMIZE", **({"K": "MAXIMIZE"} if two else {})}, constraints={"lost": ["LESS_THAN", 1e-6], "off": ["LESS_THAN", 1e-6], **({} if two else {"low": ["LESS_THAN", 0.]})}, observables=list(extra))
def sim(d, Q=1000., scr="YAG4", names=V8, **kw):
    t = time.time(); m, _, _ = prob.run({n: float(d[n]) for n in names if n in d}, Q, scr, **kw)
    # e: with half the electrons gone there is no sense in a number, so it is held at 50 (1 nC)
    return dict(e=float(min(m["e"], 50.)) if Q < 1e4 else float(min(m["e"], 1000.)), K=float(m.get("K", 0.)), lost=float(m["lost"]), off=float(max(0., m["kept"] - m.get("fit", 0.))), low=float(.99 * prob.KTOP[scr] - m.get("K", 0.)), f=m["f"], t0=t, t1=time.time(), pid=float(os.getpid()))
