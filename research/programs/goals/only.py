"""only.py OUT: the quadrupoles alone, the start setting's beam at YAG4 (RF-Track's), with only those of them that may be used. AWA's papers and its device list
have DQ1 to DQ3 as skew quadrupoles and DQ8 to DQ10 on the EEX branch, not in the straight line; the twin has all ten upright in the straight line."""
import sys, json, pathlib, multiprocessing as mp, numpy as np, zone2 as z, refine as rf
SETS = {"all10": (range(10), False), "dq1to7": (range(7), False), "dq4to7": (range(3, 7), False), "skew1to7": (range(7), True)}
rf.LIMIT = float(sys.argv[3]) if len(sys.argv) > 3 else 3.  # K1 of 10 is 2 T/m; AWA scanned DQ4 from -3.2 to 2.4 T/m (arXiv 2402.18244)
if rf.LIMIT > 3: del SETS["all10"]; SETS.pop("dq1to7")
if len(sys.argv) > 4: SETS = {"dq4to7": SETS["dq4to7"]}
c = np.sqrt(.5)
def turn(p, s):  # the frame turned by 45 degrees
    q = p.copy(); q[:, 0], q[:, 1], q[:, 2], q[:, 3] = c * (p[:, 0] + s * p[:, 1]), c * (p[:, 1] - s * p[:, 0]), c * (p[:, 2] + s * p[:, 3]), c * (p[:, 3] - s * p[:, 2]); return q
base = z.plan; CUT = 1.8  # m, a drift between DQ3 and DQ4
def part(a, b):
    def plan(ds):
        r = []; s = 0
        for l, q, at in base(ds):
            if a - 1e-9 <= s and s + l <= b + 1e-9: r.append((l, q, at))
            s += l
        return r
    return plan
def split(ds):  # the plan with a step's end near CUT
    s = 0
    for l, q, at in base(ds):
        s += l
        if s >= CUT: return s
def run(p, k1, q, ds, skew):
    if not skew: z.plan = base; return z.run(p, k1, q, ds)
    m = split(ds); z.plan = part(0, m); h = turn(z.run(turn(p, 1), k1, q, ds)[-1], -1); z.plan = part(m, 99); r = z.run(h, k1, q, ds); z.plan = base; return r
def size(a, goal, n):
    if goal == "structure": return rf.obj(goal, a[0], a[1], n)
    C = np.cov(a[1 if goal == "spot7" else 0][:, :2].T); return np.linalg.det(C) ** .25  # the ellipse, whichever way it lies
CASE = sys.argv[4] if len(sys.argv) > 4 else ""
def start(q):
    f = pathlib.Path(sys.argv[1]).parent / f"hard/{CASE}.npz"
    if f.exists(): a = np.load(f)["p"]; p = np.stack([a[:, 0], a[:, 2], a[:, 1], a[:, 3], a[:, 4] / .299792458, np.hypot(a[:, 5], z.M) - z.M], 1)[:3000]; print("start: the tight run", flush=True)
    else: p = np.load(f"y4_{q}.npz")["YAG4"].astype(float)
    p[:, 4] -= p[:, 4].mean(); return p
def one(a):
    q, name, goal = a; I, skew = SETS[name]; p = start(q)
    I_ = [i for i in I if goal == "spot7" or i < 7]; d = len(I_); at = dict(zip(I_, range(d))); full = lambda v: np.array([v[at[i]] if i in at else 0. for i in range(10)]); best = (9, None)
    for seed in range(1, 4 if rf.LIMIT == 3 else 7):
        R = np.random.default_rng(seed); g = lambda ds, u: (lambda v: size(run(u, full(v), q, ds, skew), goal, len(u)))
        b = rf.cma(g(.25, p[:400]), d, R.uniform(-.7, .7, d) * rf.LIMIT, .2 * rf.LIMIT, 14, 90, R); b = rf.cma(g(.12, p[:1000]), d, b[1], .15, 14, 40, R); v = size(run(p, full(b[1]), q, .05, skew), goal, len(p))
        if v < best[0]: best = (float(v), full(b[1]))
    a = run(p, best[1], q, .05, skew); return a_(q, name, goal, best, a)
def a_(q, name, goal, best, a): return f"{q}/{name}/{goal}", dict(v=best[0], k={f"DQ{i+1}_K1": float(x) for i, x in enumerate(best[1])}, s7=a[1][:, :2].std(0).tolist(), s5=a[0][:, :2].std(0).tolist())
if __name__ == "__main__":
    out, q = pathlib.Path(sys.argv[1]), int(sys.argv[2]); res = {}
    with mp.Pool(int(__import__("os").environ.get("LANES", 3)) if CASE else 3) as P:
        for k, r in P.imap_unordered(one, [(q, n, g) for g in ("spot7", "structure", "spot5")[:2 if CASE else 3] for n in SETS], chunksize=1): res[k] = r; print("@@", k, round(r["v"], 4), {a[:-3]: round(x, 2) for a, x in r["k"].items() if x}, "YAG7", np.round(r["s7"], 3), flush=True); (out / (f"{CASE}.json" if CASE else f"{q}_{rf.LIMIT:.0f}.json")).write_text(json.dumps(res))
