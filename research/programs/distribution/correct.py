"""correct.py WAY [TRACKER]: the shares of all settings, checked by the tracker: for each stratum of the quick Pocketbeam's answer the part of its settings that the tracker calls that good, times the stratum's share. 95 percent ranges by drawing again from every count"""
import sys, glob, json, numpy as np
sys.path.insert(0, "."); from share import load; from strata import stratum, rows, SIZE; from split import under
w, tr = sys.argv[1], (sys.argv + ["2000_0"])[2]; r = load(w); K = r["knobs"]; d = len(K); n = r["n"]; G = np.random.default_rng(3)
D = np.load(f"data/chk_{w}.npz"); f = sorted(glob.glob(f"data/check/chk_{w}_{tr}.0*")); B = np.full((len(D["st"]), 6, 14), np.nan)
for x in f: b = np.fromfile(x).reshape(-1, 86)[:, :84].reshape(-1, 6, 14); g = int(x.split(".")[-1]); B[g:g + len(b)] = b
done = np.isfinite(B[:, 5, 0]); st, v = D["st"][done], D["v"][done]; B = B[done]
import os
if glob.glob(f"data/check/chk_{w}far_10000_1.0*"):  # the small spots again, more of them, with 10,000 macroparticles: these replace the coarse ones
    D2 = np.load(f"data/chk_{w}far.npz"); C = np.full((len(D2["st"]), 6, 14), np.nan)
    for x in glob.glob(f"data/check/chk_{w}far_10000_1.0*"): b = np.fromfile(x).reshape(-1, 86)[:, :84].reshape(-1, 6, 14); g = int(x.split(".")[-1]); C[g:g + len(b)] = b
    g = np.isfinite(C[:, 5, 0]); old = (st < 8) | (st > 13); B = np.concatenate([B[old], C[g]]); st = np.r_[st[old], D2["st"][g]]; v = np.concatenate([v[old], D2["v"][g]]); done = st >= 0
kept = B[:, 5, 0]; spot = np.sqrt((B[:, 5, 1] ** 2 + B[:, 5, 2] ** 2) / 2)
hits = np.concatenate([rows(f, d) for f in glob.glob(f"data/count/{w}.[0-9]*.hits")])[:, d:]; some = np.concatenate([rows(f, d) for f in glob.glob(f"data/count/{w}.[0-9]*.some")])[:, d:]
cl = r["knob"].reshape(d, 20, 13)[0].sum(0); hist = r["spot"]; N = np.zeros(21); e5, e2 = hist[74:80].sum(), hist[66:].sum()  # over 5.01, over 1.995 (bins from 0.001, 20 a factor of ten)
N[0] = cl[0]; N[1] = hist[74:].sum() - cl[0]; N[2] = cl[0] + cl[1] - hist[74:].sum(); N[3] = hist[66:].sum() - cl[0] - cl[1]; N[4] = cl[:3].sum() - hist[66:].sum()
h = hits[hits[:, 1] < 1]; N[5:14] = np.bincount(stratum(h), minlength=21)[5:14]
ss, sc = stratum(some), np.where(some[:, 0] < .97, 7 + sum((some[:, 0] < c).astype(int) for c in (.8, .5, .2, .05, .005)), -1)
for c, S in ((7, (14, 15)), (8, (16, 17)), (9, (18,)), (10, (19,)), (11, (20,)), (12, (20,))):
    m = sc == c
    for s in S: N[s] += cl[c] * np.mean(ss[m] == s)
print(f"{w}: {n/1e6:.0f} million; stratum shares sum {N.sum()/n:.4f}; {done.sum()} settings checked with {tr}")
# below 0.3 mm the shares come from the splitting, where there is one
U = under(w); base = N[5:14].sum() / n; T = [10, 5, 3, 2, 1, .7, .5, .3, .2, .15, .1, .07, .05]; reps = min(len(U.get(.1, [])), len(U.get(.3, [])))
def fast(k):  # shares of strata, drawn again
    q = G.gamma(np.maximum(N, 1e-9)) / n
    if reps:
        i = G.integers(reps, size=reps); a = {t: np.mean(np.array(U[t])[i]) for t in (.3, .2, .15, .1, .07, .05) if t in U and len(U[t]) == reps}; b = q[5:14].sum(); e = [.3, .2, .15, .1, .07, .05]; a = [a.get(t, 0) for t in e] + [0]
        for j in range(6): q[8 + j] = b * max(a[j] - a[j + 1], 0)
    return q
top = {s: kept[st == s].max() for s in range(14, 21) if (st == s).any()}; print("spot in the tracker over the quick one, by stratum:", {int(s): np.round(np.percentile((spot / v[:, 1])[st == s], [10, 50, 90]), 2).tolist() for s in range(5, 14) if (st == s).any()}); print("most kept in the tracker where Fast says kept under .9 .8 .7 .5 .2 .05:", {s: round(x, 3) for s, x in top.items()})
use = [s for s in range(21) if (st == s).any() and (s < 14 or (kept[st == s] >= .97).any())]; miss = [s for s in range(14) if N[s] and not (st == s).any()]; print("strata counted", use, "without a check", miss)
out = {}
for t in ["kept"] + T:
    R = []; good = kept >= .97 if t == "kept" else (kept >= .97) & (spot < t); g = np.array([good[st == s].sum() for s in range(21)]); m = np.array([(st == s).sum() for s in range(21)])
    for k in range(4000):
        q = fast(k); p = G.beta(g + 1e-9, m - g + 1e-9); i = (g == 0) & (m > 0); z = np.array(use); p = np.where(g == 0, 0, np.where(g == m, 1 - 0, p)); R.append((q[z] * p[z]).sum())
    q0 = np.mean([fast(0) for _ in range(300)], 0); best = sum(q0[s] * g[s] / m[s] for s in use); lo, hi = np.percentile(R, [2.5, 97.5]); fs = q0[:14].sum() if t == "kept" else sum(q0[s] for s in range(1, 14) if SIZE[s - 1] <= t)
    out[str(t)] = dict(share=best, low=lo, high=hi, fast=fs); print(f"{t!s:>5}: one in {1/best if best else float('inf'):,.0f} ({1/hi if hi else float('inf'):,.0f} to {1/lo if lo else float('inf'):,.0f}); Fast alone one in {1/fs if fs else float('inf'):,.0f};  by stratum {[(s, int(g[s]), int(m[s])) for s in use if g[s]]}")
json.dump(dict(n=n, checked=int(done.sum()), tracker=tr, shares=out), open(f"data/shares_{w}.json", "w"))
