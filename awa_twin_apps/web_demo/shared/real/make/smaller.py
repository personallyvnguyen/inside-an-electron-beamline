# smaller.py <folder line/>: makes what lineexport.py wrote smaller, without any loss that can be seen, for ../../beam3d/hall-read.js
# - the small things (kind "fine": screws, clamps) go into a file of their own, <piece>-fine.bin.gz, which is loaded only near by
# - a normal is two numbers (the octahedron's), not three
# - line.json says how large each file is, so that a page can say how far it is
# A folder that was made smaller before stays as it is.
import gzip, json, os, pathlib, sys
import numpy as np

O = pathlib.Path(sys.argv[1]); d = json.loads((O / "line.json").read_text())


def back(b, n, k, half=False):
    """The numbers of `n` rows of `k`, stored as differences: low bytes, then high bytes"""
    if half:
        return ((np.cumsum(np.frombuffer(b, "i1", n * k).astype("i8").reshape(k, n), 1) + 128) % 256 - 128).T
    a = np.frombuffer(b, "u1", n * k * 2).astype("i8")
    return (np.cumsum((a[: n * k] | a[n * k :] << 8).reshape(k, n), 1) & 65535).T


def planes(a, wide):
    q = np.diff(a.astype("i8"), axis=0, prepend=0).T.ravel()
    return (q & 255).astype("u1").tobytes() + (((q >> 8) & 255).astype("u1").tobytes() if wide else b"")


def octa(n):
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1)
    o = n[:, :2].copy(); s = np.where(n[:, :2] >= 0, 1, -1); under = n[:, 2] < 0
    o[under] = ((1 - np.abs(n[:, 1::-1])) * s)[under]
    return np.round(o * 127)


def write(name, runs, pos, uv, nor, mr, F):
    """The triangles of `runs` as a file; their runs with their new places, and its size"""
    f = np.concatenate([F[r[2] : r[2] + r[3]] for r in runs]); use, first = np.unique(f, return_index=True); use = use[np.argsort(first)]
    at = np.zeros(len(pos), "i8"); at[use] = np.arange(len(use)); f = at[f]; z = np.diff(f.ravel(), prepend=0); z = np.where(z < 0, -2 * z - 1, 2 * z)
    b = planes(pos[use], 1) + planes(uv[use], 1) + planes(octa(nor[use]), 0) + mr[use].tobytes()
    b += b"\0" * (-len(b) % 4) + b"".join(((z >> s) & 255).astype("u1").tobytes() for s in (0, 8, 16))
    (O / name).write_bytes(gzip.compress(b, 9, mtime=0)); to, res = 0, []
    for r in runs:
        res.append([r[0], r[1], to, r[3], r[4]]); to += r[3]
    return dict(n=len(use), t=len(f), runs=res, bytes=os.path.getsize(O / name))


for p in d["pieces"]:
    if "fine" in p:
        continue
    i, N, t = p["id"], p["n"], p["t"]; b = gzip.decompress((O / f"{i}.bin.gz").read_bytes())
    pos, uv, nor = back(b, N, 3), back(b[6 * N :], N, 2), back(b[10 * N :], N, 3, True); mr = np.frombuffer(b, "u1", 2 * N, 13 * N).reshape(N, 2)
    q = np.frombuffer(b, "u1", 9 * t, -(-N * 15 // 4) * 4).astype("i8"); m = 3 * t; q = q[:m] | q[m : 2 * m] << 8 | q[2 * m :] << 16; F = np.cumsum(q >> 1 ^ -(q & 1)).reshape(-1, 3)
    was = os.path.getsize(O / f"{i}.bin.gz"); R = p["runs"]
    p.update(write(f"{i}.bin.gz", [r for r in R if r[4] != "fine"], pos, uv, nor, mr, F), fine=write(f"{i}-fine.bin.gz", [r for r in R if r[4] == "fine"], pos, uv, nor, mr, F))
    p["pictures"] = {s: os.path.getsize(O / f"{i}-{s}.webp") for s in ("room", "1024", "2048", "4096")}
    print("piece", i, was, ">", p["bytes"], "+", p["fine"]["bytes"])
(O / "line.json").write_text(json.dumps(d, separators=(",", ":")))
