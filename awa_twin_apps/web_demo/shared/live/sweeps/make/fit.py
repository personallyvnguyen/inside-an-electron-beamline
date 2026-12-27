"""Makes one small file of a sweep (sweep.py's), and measures it at the places that were left out. fit.py OUT KNOB [R RV RZ]
Every even place is learned, every odd one is the test. The particles: D[value, plane, particle, 6] ~ sum of a few shapes of the bunch (R), each with a strength over
planes (RZ) and over the knob (RV; cubic between values). Errors are of the whole way the page goes, 16 bit numbers included."""
import json, os, sys, gzip, pathlib
import numpy as np
from scipy.interpolate import CubicSpline
C = ["x", "y", "xp", "yp", "dt", "dk"]
def filled(D, z):  # one that is lost goes on straight at its last angle, so that the shapes stay smooth; `last` says where it ended
    gone = np.isnan(D[..., 0]); last = np.where(gone.any(1), gone.argmax(1), D.shape[1]).astype(np.uint8)
    for v, n in zip(*np.nonzero(gone.any(1))):
        j = int(last[v, n]); src = D[v, j - 1, n] if j else np.zeros(6, np.float32); L = (z[j:] - z[j - 1 if j else 0]) ; D[v, j:, n] = src; D[v, j:, n, 0] += src[2] * L; D[v, j:, n, 1] += src[3] * L
    return D, last
def q16(a, axis):  # 16 bit a column
    m = np.abs(a).max(axis=axis, keepdims=True); m[m == 0] = 1; return np.round(a / m * 32767).astype(np.int16), (m / 32767).astype(np.float32)
def qs(a, step):  # steps of a fixed size: what is small becomes 0 and packs away
    step = np.broadcast_to(np.asarray(step, float), a.shape); lead = tuple(slice(0, 1) if (step == step.take([0], i)).all() else slice(None) for i in range(a.ndim)); s = step[lead]
    return np.clip(np.round(a / s), -32767, 32767).astype(np.int16), s.astype(np.float32)
def make(out, k, R=40, RV=12, RZ=40, S=(.004, .0002, .0003)):
    f = np.load(f"{out}/{k}.npz"); at, z, env = f["at"] ** (.5 if f["map"] else 1), f["z"], f["env"]; D = np.load(f"{out}/{k}.npy").astype(np.float32); gone0 = np.isnan(D[..., 0])
    for c in (4, 5): D[..., c] -= np.nanmean(D[..., c], 2, keepdims=True)
    T = D.copy(); D, last = filled(D, z); tr = np.arange(0, len(at), 2); te = np.arange(1, len(at) - 1, 2); A = D[tr].astype(np.float64)
    w = 1 / (np.sqrt((A ** 2).mean((0, 2))) + 1e-9); w = w[None, :, None, :]; A *= w; V, Z, N, _ = A.shape
    M = A.transpose(2, 0, 1, 3).reshape(N, -1); e, U = np.linalg.eigh(M @ M.T); U = U[:, ::-1][:, :R]; K = (U.T @ M).reshape(R, V, Z, 6)
    e, UV = np.linalg.eigh(np.einsum("rvzc,rwzc->vw", K, K)); UV = UV[:, ::-1][:, :RV]; K = np.einsum("rvzc,va->razc", K, UV)
    # planes: a base of its own for each column
    UZ, G = [], []
    for c in range(6): e, u = np.linalg.eigh(np.einsum("razc,rayc->zy", K[..., c:c + 1], K[..., c:c + 1])); u = u[:, ::-1][:, :RZ]; UZ.append(u); G.append(np.einsum("raz,zb->rab", K[..., c], u))
    UZ, G = np.array(UZ), np.array(G) # c z b ; c r a b
    U, UV, UZ, G = U * N ** .5, UV * V ** .5, UZ * Z ** .5, G / (N * V * Z) ** .5 # each base with rms 1, so G is in parts of the rms size
    sr, sz = np.sqrt((G ** 2).sum((0, 2, 3)) / 6), np.sqrt((G ** 2).sum((1, 2)))
    parts = dict(U=qs(U, S[0] / sr[None]), UV=q16(UV, 0), UZ=qs(UZ, S[2] * 4 / np.maximum(sz, 1e-3)[:, None, :]), G=qs(G, S[1])); g = {n: a * s for n, (a, s) in parts.items()}
    Z6 = np.einsum("czb,crab->czra", g["UZ"], g["G"]) / w[0, :, 0, :].T[:, :, None, None]
    # the line's numbers: each column a few shapes, cubic between values
    pos = [0, 1, 4, 5, 6, 7, 8]; E = env.copy(); bad = ~np.isfinite(E); E[bad] = 0; EL = E.copy(); EL[:, pos] = np.log(np.maximum(E[:, pos], 1e-6)); rows = []
    for c in range(10): u, s, vt = np.linalg.svd(EL[tr][:, c], full_matrices=False); r = 10; rows.append((u[:, :r] * s[:r], vt[:r]))
    EU, EV = np.array([a for a, _ in rows]), np.array([b for _, b in rows]); top = np.abs(EU).max(1, keepdims=True); parts.update(EU=q16(EU / top, 1), EV=qs(EV * top.transpose(0, 2, 1), S[2] * np.where(np.isin(np.arange(10), (2, 3)), .05, 1)[:, None, None])); g.update({n: parts[n][0] * parts[n][1] for n in ("EU", "EV")})
    slope = lambda a, ax: CubicSpline(at[tr], a, axis=ax).derivative()(at[tr])
    parts.update(UVd=q16(slope(g["UV"], 0), 0), EUd=q16(slope(g["EU"], 1), 1))
    # test
    cv = CubicSpline(at[tr], g["UV"])(at); ce = CubicSpline(at[tr], g["EU"], axis=1)(at); e2 = np.einsum("cvr,crz->vcz", ce, g["EV"]); e2[:, pos] = np.exp(e2[:, pos])
    dev, size, worst = [], [], []
    for j in te:
        co = np.einsum("czra,a->czr", Z6, cv[j]); X = np.einsum("czr,nr->znc", co, g["U"]); ok = ~gone0[j]; t = T[j]; rms = np.array([[t[q, ok[q], c].std() for c in range(6)] for q in range(Z)]); d = np.array([[np.sqrt(((X[q, :, c] - t[q, :, c])[ok[q]] ** 2).mean()) for c in range(6)] for q in range(Z)]); dev.append(d / (rms + 1e-9))
        size.append([np.abs(e2[j, c] / E[j, c] - 1)[3:] for c in (0, 1, 4, 5, 6, 7, 8)])
    dev, size = np.array(dev), np.array(size); arrive = gone0[:, -1].sum(1)
    size1 = lambda a: len(gzip.compress(a.astype(np.int16).tobytes()[0::2] + a.astype(np.int16).tobytes()[1::2], 9))
    pk = b"".join(gzip.compress(a.tobytes()[0::2] + a.tobytes()[1::2], 9) for a, _ in parts.values())
    say = dict(knob=k, R=R, RV=RV, RZ=RZ, kB=round(len(pk) / 1000), kB_each={n: round(size1(a) / 1000, 1) for n, (a, _) in parts.items()}, lost_max=int(arrive.max()), lost_changes=int((last != last[:1]).any(0).sum()),
        particle_error={c: [round(100 * float(q), 2) for q in (np.median(dev[:, 5:, i]), np.percentile(dev[:, 5:, i], 90), dev[:, 5:, i].max())] for i, c in enumerate(C)},
        number_error={n: [round(100 * float(q), 3) for q in (np.median(size[:, i]), np.percentile(size[:, i], 90), size[:, i].max())] for i, n in enumerate(["rms_x", "rms_y", "energy", "emit_x", "emit_y", "length", "spread"])})
    say['map'] = str(f['map']); return say, parts, w[0, :, 0, :], at[tr], z, last
if __name__ == "__main__":
    a = [int(x) for x in sys.argv[3:6]] + ([tuple(float(x) for x in sys.argv[6:9])] if len(sys.argv) > 6 else [])
    say, parts, w, at, z, last = make(sys.argv[1], sys.argv[2], *a); print(json.dumps(say))
    if os.environ.get("PACK"):  # KNOB.pack: gzip of [length of the head, uint32][head, JSON][each part's 16 bit numbers, their low bytes first]
        to = pathlib.Path(os.environ["PACK"]); to.mkdir(parents=True, exist_ok=True); num = lambda a: [float(f"{x:.6g}") for x in np.asarray(a).ravel()]
        h = dict(knob=say["knob"], map=say["map"], lost=say["lost_max"], at=num(at), z=num(z), weight=num(w), lines=10, points=160, error=dict(particles=say["particle_error"], numbers=say["number_error"], tested=len(at) - 1),
                 parts=[dict(name=n, shape=list(a.shape), of=list(s.shape), steps=num(s)) for n, (a, s) in parts.items()])
        head = json.dumps(h, separators=(",", ":")).encode(); head += b" " * (-len(head) % 4)
        body = np.uint32(len(head)).tobytes() + head + b"".join(a.tobytes()[0::2] + a.tobytes()[1::2] for a, _ in parts.values()); pk = gzip.compress(body, 9, mtime=0)
        (to / f"{say['knob']}.pack").write_bytes(pk); print(say["knob"], "file", round(len(pk) / 1000), "kB")
