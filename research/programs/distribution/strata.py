"""strata.py WAY N: settings for the tracker, up to N of each stratum of the quick Pocketbeam's answer, evenly spread within it: data/in/chk_WAY.f64, data/chk_WAY.npz. Strata: spot by finer sizes, or by the part kept"""
import sys, glob, json, numpy as np
sys.path.insert(0, "."); from share import load
SIZE = [10, 5, 3, 2, 1, .7, .5, .3, .2, .15, .1, .07, .05]; KEPT = [.9, .8, .7, .5, .2, .05]
def stratum(v):
    """0 ..13 by the spot; 14 ..20 by the part kept, if under 97 percent"""
    return np.where(v[:, 0] < .97, 14 + sum((v[:, 0] < c).astype(int) for c in KEPT), sum((v[:, 1] < c).astype(int) for c in SIZE))
def rows(f, d): return np.fromfile(f, "<f4").reshape(-1, d + 4).astype(float)
if __name__ == "__main__":
    w, n = sys.argv[1], int(sys.argv[2]); far = len(sys.argv) > 3; r = load(w); K = r["knobs"]; d = len(K); m = json.load(open("data/tr/meta.json")); N, s = m["names"], np.array(m["start"]); s[N.index("charge_pC")] = 2000; G = np.random.default_rng(5)
    some = np.concatenate([rows(f, d) for f in sorted(glob.glob(f"data/count/{w}.[0-9]*.some"))]); hits = np.concatenate([rows(f, d) for f in sorted(glob.glob(f"data/count/{w}.[0-9]*.hits"))]); L = [rows(f, d) for f in sorted(glob.glob(f"data/count/split.{w}.*.level*"))]
    A = []
    for c in range(8, 14) if far else range(21):
        # a stratum of small spots: all evenly drawn hits, or, if they are few, the splitting's
        P = hits[stratum(hits[:, d:]) == c] if 5 <= c <= 13 else some[stratum(some[:, d:]) == c]
        if len(P) < n and 5 <= c <= 13 and L: P = np.concatenate([l[stratum(l[:, d:]) == c] for l in L] + [P])
        A.append(P[G.permutation(len(P))[:n]])
    print(w, "in each stratum", [len(a) for a in A]); A = np.concatenate(A); A = A[G.permutation(len(A))]; X = np.tile(s, (len(A), 1))
    for j, (k, a, b) in enumerate(K): X[:, N.index(k)] = a + A[:, j] * (b - a)
    X.astype("<f8").tofile(f"data/in/chk_{w}{'far' * far}.f64"); np.savez(f"data/chk_{w}{'far' * far}.npz", v=A[:, d:], st=stratum(A[:, d:]), u=A[:, :d])
