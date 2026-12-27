"""floors.py OUT 1 LIST.json: for the beam of each setting (tracker, 10,000 particles, fine): the floors.
A: the emittance of all electrons, pipe 15 mm at the end of DQ7, no push. B: the same slice by slice (24 equal parts in time), which holds with the push as long as the push does not lower a slice's own emittance.
C: branch and bound over DQ4 to DQ7 up to K1 10 with the energy spread, no push. And what was found."""
import sys, json, pathlib, numpy as np, fast, inner, bnb, zones, beam
out = pathlib.Path(sys.argv[1]); f = out / (pathlib.Path(sys.argv[3]).stem + ".json"); res = {}; D, A = 6.41985 - 2.925699 - .168402, 15.
def e4(p):
    g = np.sqrt((p[:, 5] / beam.M + 1) ** 2 - 1); C = np.cov(np.stack([p[:, 0], p[:, 2], p[:, 1], p[:, 3]])); return np.linalg.det(C) ** .25, g.mean()
for h in json.load(open(sys.argv[3])):
    r = fast.Run(h["k"], 10000, 0); p = inner.beam_rows(r); p[:, 2:4] *= 1; e, bg = e4(p); S = []
    for c in np.array_split(np.argsort(p[:, 4]), 24): a, _ = e4(p[c]); S.append((len(c) / len(p), a))
    fl = lambda e: np.sqrt(2) * e * D / A   # mrad mm * m / mm = um ... e in mm mrad: mm*1e-3 * m*1e3 / mm
    w = np.array(S); b = inner.quick(r, "4", 10., 1, [h["q"]] if h.get("q") else (), 32, None, 3); s = r.again(b["q"], 2, 64); J = inner.J(s, 10000); o = dict(eps=e * bg, slice=float((w[:, 0] * w[:, 1]).sum() * bg), kept=float(s[5][0] / 1e4), A=float(fl(e)) , B=float(np.sqrt((w[:, 0] * fl(w[:, 1]) ** 2).sum())), J=J, sx=float(s[5][4]), sy=float(s[5][5]), nopush=b["j0"], q=b["q"], dK=float(s[3][10]), L=float(s[3][8]), size4=float(s[3][4]))
    C = bnb.solve(zones.bins(p, 6), 10., .03, seconds=400); o |= dict(C=C["proven"], Cbest=C["best"], boxes=C["boxes"], bs=C["seconds"], left=C["left"]); res[h["id"]] = o; f.write_text(json.dumps(res)); print("@@", h["id"], {k: round(v, 5) for k, v in o.items() if isinstance(v, float)}, "boxes", C["boxes"], flush=True)
