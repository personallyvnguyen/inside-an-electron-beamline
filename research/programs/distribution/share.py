"""share.py [WAY...]: adds up data/count/WAY.*.json: how many settings keep their electrons and get under each size, with 95 percent ranges (the quick Pocketbeam alone, not yet checked by the tracker)"""
import sys, glob, json, numpy as np
from scipy.stats import chi2
E = 1e-3 * 10 ** (np.arange(101) / 20)
def load(w):
    J = [json.load(open(f)) for f in sorted(glob.glob(f"data/count/{w}.*.json"))]; assert len({j["seed"] for j in J}) == len(J)
    r = {k: sum(np.array(j[k], float) for j in J) for k in ("kept", "spot", "tube", "emittance", "two", "knob")}; r["n"] = sum(j["n"] for j in J); r["knobs"] = J[0]["knobs"]; r["thread_hours"] = sum(j["seconds"] * j["threads"] for j in J) / 3600; return r
def poisson(k): return (chi2.ppf(.025, 2 * k) / 2 if k else 0), chi2.ppf(.975, 2 * k + 2) / 2
if __name__ == "__main__":
    for w in sys.argv[1:] or ["all", "centred", "charge"]:
        try: r = load(w)
        except IndexError: continue
        n = r["n"]; print(f"\n{w}: {n/1e6:.0f} million settings of {len(r['knobs'])} knobs, {r['thread_hours']:.1f} thread hours; keep 97 %: one in {n / r['spot'].sum():.1f}")
        for q in ("spot", "tube", "emittance"):
            for t in ((1, .5, .3, .2, .1) if q != "emittance" else (10, 5, 3, 2)):
                e = E * (100 if q == "emittance" else 1); i = np.argmin(abs(np.log(e / t))); k = r[q][:i].sum(); a, b = poisson(k); print(f"  {q} under {e[i]:.3g}: {k:.0f}" + (f", one in {n/k:,.0f} ({n/b:,.0f} to {n/max(a,1e-9):,.0f})" if k else f", fewer than one in {n/b:,.0f}"))
