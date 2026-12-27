"""Trains the emulator, needs torch: python3 emulator_train.py ../data/emulator/training_moments.npz OUT [--hidden 128 --layers 3 --members 5 --steps 30000 --seed 1]: learns the bunch at YAG1 to YAG4 from the tracker's runs.
Two networks a member: `round` (24 numbers in, 52 out: sizes, emittances ...) and `side` (20 in, 80 out: how far each steering magnet, a moved laser or a tilted gun
moves the bunch, complex numbers that are multiplied with the kicks and added up). Split by the run's number: every 10th test, every 10th (+1) validation.
"""

import argparse, json, pathlib, sys, time
import numpy as np, torch
import emulator_parts as P, knob_ranges as knobs


def data(d):
    n, D = P.load(d)
    r, h, s = P.inputs(D["X"], n)
    i = np.arange(len(r))
    ok = np.isfinite(D["C"][:, :4]).all((1, 2, 3)) & (D["S"][:, 3, 0] > 0.98 * D["S"][:, 0, 0].max())
    with np.errstate(all="ignore"):
        Y = np.stack([P.pack(D["C"][:, j], D["M"][:, j, 5]) for j in range(4)], 1)
    ok &= np.isfinite(Y).all((1, 2))
    z = np.stack([D["M"][:, :4, 0] + 1j * D["M"][:, :4, 1], D["M"][:, :4, 2] + 1j * D["M"][:, :4, 3]], -1)
    return n, D, r, h, s, Y, z, ok, i


class Net(torch.nn.Module):
    def __init__(s, a, b, h, l):
        super().__init__()
        q = [a] + [h] * l
        s.l = torch.nn.ModuleList([torch.nn.Linear(x, y) for x, y in zip(q, q[1:])])
        s.o = torch.nn.Linear(h, b)

    def forward(s, x):
        for i, l in enumerate(s.l):
            y = torch.nn.functional.silu(l(x))
            x = y + x if i else y
        return s.o(x)


def turn(h, Y):
    """the same run with everything turned by 90 degrees: x becomes y, y becomes -x"""
    h = h.clone()
    h = torch.stack([h[:, 1], h[:, 0], -h[:, 3], h[:, 2]], 1)
    Y = Y.clone()
    Y[..., [1, 3, 5]] *= -1
    a = Y[..., 6:10].clone()
    Y[..., 6], Y[..., 7], Y[..., 8], Y[..., 9] = -a[..., 0], -a[..., 2], -a[..., 1], -a[..., 3]
    return h, Y


def member(a, seed, T, tr, va, say):
    r, h, s, Y, z, off = T
    torch.manual_seed(seed)
    g = torch.Generator().manual_seed(seed)
    f = Net(24 + 1, 52, a.hidden, a.layers)
    q = Net(20, 160, a.hidden, a.layers)
    o = torch.optim.AdamW([*f.parameters(), *q.parameters()], lr=2e-3, weight_decay=1e-5)
    c = torch.optim.lr_scheduler.OneCycleLR(o, 3e-3, total_steps=a.steps, pct_start=0.1)
    best = (1e9, None)
    t0 = time.time()

    def loss(i, spin):
        hh, yy = h[i], Y[i]
        for _ in range(spin):
            hh, yy = turn(hh, yy)
        l1 = torch.nn.functional.smooth_l1_loss(
            f(torch.cat([r[i], hh * 5, off[i]], 1)).view(-1, 4, 13), yy / 1.0, beta=0.1
        )
        G = torch.view_as_complex(q(r[i]).view(-1, 4, 2, 10, 2).contiguous())
        w = (G * s[i][:, None, None, :]).sum(-1)
        e = (w - z[i]).abs() / (0.3 + 0.05 * z[i].abs())
        return l1, torch.nn.functional.smooth_l1_loss(e, torch.zeros_like(e), beta=1.0)

    for k in range(a.steps):
        i = tr[torch.randint(len(tr), (512,), generator=g)]
        l1, l2 = loss(i, k % 4)
        o.zero_grad()
        (l1 * 10 + l2).backward()
        torch.nn.utils.clip_grad_norm_([*f.parameters(), *q.parameters()], 1.0)
        o.step()
        c.step()
        if k % 500 == 499:
            with torch.no_grad():
                v1, v2 = loss(va, 0)
            v = float(v1 * 10 + v2)
            if v < best[0]:
                best = (v, [{n: p.detach().clone() for n, p in m.state_dict().items()} for m in (f, q)], k + 1)
            if k % 5000 == 4999:
                say(
                    f"member {seed} step {k + 1} validation {float(v1):.5f} {float(v2):.5f} best at {best[2]} {time.time() - t0:.0f} s"
                )
    f.load_state_dict(best[1][0])
    q.load_state_dict(best[1][1])
    return f, q, best[0], best[2]


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("data")
    p.add_argument("out")
    for k, v in (("hidden", 128), ("layers", 3), ("members", 5), ("steps", 30000), ("seed", 1), ("limit", 10**9)):
        p.add_argument("--" + k, type=int, default=v)
    a = p.parse_args()
    t0 = time.time()
    torch.set_num_threads(int(__import__("os").environ.get("LANES", 1)))
    say = lambda x: print(x, flush=True)
    n, D, r, h, s, Y, z, ok, i = data(a.data)
    use = ok & (i < a.limit)
    tr, va = (np.flatnonzero(use & m) for m in (i % 10 > 1, i % 10 == 1))
    say(f"runs {len(r)} usable {use.sum()} training {len(tr)} validation {len(va)}")
    lo, hi = (
        np.array([np.log(knobs.TRAIN[k][e]) if j < 2 else knobs.TRAIN[k][e] for j, k in enumerate(P.ROUND)], float)
        for e in (0, 1)
    )
    sc = lambda x: torch.tensor(2 * (x - lo) / (hi - lo) - 1, dtype=torch.float32)
    ym, ys = Y[tr].mean(0), Y[tr].std(0)
    for j in (1, 3, 5, 6, 7, 8, 9):
        ym[:, j] = 0
        ys[:, j] = np.maximum(ys[:, j], 0.02)
    off = np.log1p(np.abs(s[:, 3:]).sum(1, keepdims=True) + np.abs(s[:, :1]))
    T = (
        sc(r),
        torch.tensor(h, dtype=torch.float32),
        torch.tensor(s, dtype=torch.complex64),
        torch.tensor((Y - ym) / ys, dtype=torch.float32),
        torch.tensor(z, dtype=torch.complex64),
        torch.tensor(off, dtype=torch.float32),
    )
    N = [member(a, a.seed + m, T, torch.tensor(tr), torch.tensor(va), say) for m in range(a.members)]
    o = pathlib.Path(a.out)
    o.mkdir(parents=True, exist_ok=True)
    np.savez(
        o / "model.npz",
        lo=lo,
        hi=hi,
        ym=ym,
        ys=ys,
        sizes=np.array([a.hidden, a.layers, a.members]),
        **{
            f"m{m}.{b}.{k}": v.numpy()
            for m, (f, q, *_) in enumerate(N)
            for b, net in (("round", f), ("side", q))
            for k, v in net.state_dict().items()
        },
    )
    (o / "training.json").write_text(
        json.dumps(
            dict(
                args={k: v for k, v in vars(a).items() if k not in ("data", "out")},
                torch=torch.__version__,
                numpy=np.__version__,
                runs=len(r),
                usable=int(use.sum()),
                training=len(tr),
                validation=len(va),
                best=[(b, k) for *_, b, k in N],
                seconds=round(time.time() - t0),
            ),
            indent=1,
        )
    )
    say(f"done {time.time() - t0:.0f} s")
