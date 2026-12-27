"""Runs the twin at a grid of settings, and at the repository's shipped states, and keeps each run as a small file, for
the web demo's pages (`export.py`), which have no server to run the twin.

The grid is about one state (`codes.state`, `lattices/state_2026-11-19.yaml`): every combination of `ZONE1` (tracked
again for each, about a minute) and, on each of those beams, every one of `ZONE2` (a fraction of a second). The gun is
at its nominal phase and every trim at 0, so the beam is on the axis. The shipped states (`STATES`,
`notebooks/states/`) are one run each, as the virtual accelerator starts from them: their magnets, the calibration's
steering and misalignments, and their launch.

In OUT: `index.json` (what was run and with what, the elements, the grid's values, and every run's numbers at each
screen, from all its macroparticles) and one file a beam, little-endian:

- `z1_<i>.bin`: zone 1 of the grid's i-th combination of `ZONE1` (the last axis fastest);
- `z2_<i>_<j>.bin`: zone 2 of it at the j-th of `ZONE2`;
- `state_<name>_z1.bin`, `state_<name>_z2.bin`: a shipped state's.

A file is an envelope, float32 `ENVELOPE` by `points` (`index.json`'s `points`), then the macroparticles at each of the
zone's screens, int16 x then y, in units of `UNIT_MM`; `LOST` fills in for one that did not reach the screen. A file
that exists is not run again: an interrupted grid carries on.

Usage: awa-web-demo-runs OUT [--jobs N] [--threads N] [--particles N]

:copyright: Copyright (c) 2026 RadiaSoft LLC.  All Rights Reserved.
:license: http://www.apache.org/licenses/LICENSE-2.0.html
"""

from __future__ import annotations

import argparse
import datetime
import itertools
import json
import multiprocessing
import pathlib
import time

import numpy
import yaml

from awa_twin_apps import fit, hints, pv_map
from awa_twin_apps import twin as awa_twin
from awa_twin_apps.codes import rftrack, state as code_state
from awa_twin_apps.web_demo import export

# The rows of a file's envelope: the rms sizes and the centroid [mm], and the mean kinetic energy [MeV]
ENVELOPE = ("rms_x_mm", "rms_y_mm", "x_mm", "y_mm", "energy_mev")
# A macroparticle that did not reach the screen
LOST = -32768
# The envelopes' points along z, evenly spaced, in each zone
POINTS = {"z1": 160, "z2": 90}
# The screens of each zone the pages show
SCREENS = {"z1": ("YAG1", "YAG2", "YAG3", "YAG4"), "z2": ("YAG5", "YAG7")}
# The states shipped with the notebooks, run once each
STATES = pathlib.Path(__file__).resolve().parents[2] / "notebooks" / "states"
# A stored position's unit [mm]: int16 reaches 65 mm, past the twin's aperture (`awa_twin.APERTURE_MM`)
UNIT_MM = 0.002
# The settings run, each knob's values, the state's own among them: zone 1's (the gun's matching solenoid, whose
# current sets the beam's size all the way down, and the charge, whose repulsion swells it) and zone 2's (a quad and a
# trim: the state has both at 0)
ZONE1 = {
    "SolM_current": [280.0, 320.0, 360.0, 399.20458984375, 430.0, 460.0, 490.0],
    "charge_pC": [100.0, 500.0, 1000.0, 2000.0, 3000.0],
}
ZONE2 = {
    "DQ4_K1": [-1.0, -0.5, 0.0, 0.5, 1.0],
    "DT8_strength_x": [-0.3, -0.15, 0.0, 0.15, 0.3],
}

# A worker's twins, by its misalignments (JSON): built once each
_twins = {}


def compute(out, jobs: int, threads: int, particles: int) -> pathlib.Path:
    """Every run not yet in the directory `out`, on `jobs` processes of `threads` threads, then `index.json`, which is
    returned."""
    out = pathlib.Path(out)
    out.mkdir(parents=True, exist_ok=True)
    k = [p.stem for p in sorted(STATES.glob("*.yaml"))]
    a = [(str(out), i, threads, particles) for i in (*k, *range(len(settings(ZONE1))))]
    # RF-Track's threads do not survive a fork (`twin_process`)
    with multiprocessing.get_context("spawn").Pool(jobs) as p:
        r = {}
        for k, v in p.imap_unordered(_run, a, chunksize=1):
            r[k] = v
            print(f"run {k}: {len(r)} of {len(a)}, {v['seconds']:.0f} s", flush=True)
    f = out / "index.json"
    f.write_text(json.dumps(export.middles(_index(r, threads, particles)), separators=(",", ":")))
    return f


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("out", type=pathlib.Path, help="the directory the runs go in")
    p.add_argument("--jobs", type=int, default=4, help="twins at once (%(default)s)")
    p.add_argument(
        "--threads", type=int, default=4, help="each twin's threads (%(default)s)"
    )
    p.add_argument(
        "--particles", type=int, default=2000, help="macroparticles (%(default)s)"
    )
    a = p.parse_args()
    print(f"wrote {compute(a.out, a.jobs, a.threads, a.particles)}")


def pack(envelope: dict, beams: list, points: int, particles: int) -> bytes:
    """A zone's file (the module's docstring): `envelope` {z_m, and each of `ENVELOPE`} put on `points` evenly spaced
    z, and `beams` (`awa_twin.Beam`), one a screen, each of at most `particles`."""
    z = envelope["z_m"]
    g = numpy.linspace(z[0], z[-1], points)
    e = numpy.array([numpy.interp(g, z, envelope[k]) for k in ENVELOPE], dtype="<f4")
    res = [e.tobytes()]
    for b in beams:
        for v in (b.x_mm, b.y_mm):
            q = numpy.full(particles, LOST, dtype="<i2")
            q[: v.size] = numpy.clip(numpy.rint(v / UNIT_MM), LOST + 1, -LOST - 1)
            res.append(q.tobytes())
    return b"".join(res)


def settings(grid: dict) -> list:
    """Every combination of `grid`'s values {knob: values}, the last knob's fastest, as [{knob: value}]."""
    return [dict(zip(grid, v)) for v in itertools.product(*grid.values())]


def state_knobs(path) -> tuple:
    """(the twin's knobs, its misalignments) of a virtual accelerator's state file `path` (`notebooks/states/`), as
    `va.ioc.Machine.knobs()` has them at its start."""
    s = yaml.safe_load(pathlib.Path(path).read_text())
    f = fit.load(fit.CALIBRATIONS / s["fit"])
    d = _devices()
    k = {**f["source"].get(s["launch"], {})}
    for pv, v in s["pvs"].items():
        n = d.get(pv)
        if n in pv_map.RUN_TRIMS:
            t = pv_map.RUN_TRIMS[n]
            k[t] = f["scales"].get(t, f["scale"]) * v
        elif n in pv_map.RUN_SOLENOIDS:
            e = pv_map.RUN_SOLENOIDS[n]
            k[f"{e}_current"] = pv_map.solenoid_current(e, v)
        elif n in pv_map.RUN_QUADS:
            k[pv_map.RUN_QUADS[n]] = pv_map.quad_k1(n, v)
        elif pv == pv_map.CHARGE_PV:
            k[awa_twin.CHARGE_KNOB] = v * pv_map.CHARGE_PC_PER_UNIT
    for n in pv_map.RUN_KLYSTRONS:
        c = pv_map.KLYSTRONS[n]
        if s["pvs"][c["amplitude_pv"]] < c["off_below"]:
            k.update({f"{e}_P_actual": 0.0 for e in c["linacs"]})
    for n, v in f["steering"].items():
        k[n] = k.get(n, 0.0) + v
    return {n: v for n, v in k.items() if n in awa_twin.KNOBS}, f["misalignments"]


def stats(beam: awa_twin.Beam) -> list:
    """[the macroparticles, the charge [pC], x, y, rms x, rms y [mm]] of `beam`, the last four None if it was lost."""
    if not beam.x_mm.size:
        return [0, 0.0, None, None, None, None]
    s = awa_twin.particle_stats(beam)
    return [beam.x_mm.size, round(beam.charge_pc, 1)] + [
        round(s[k], 4)
        for k in ("centroid_x_mm", "centroid_y_mm", "rms_x_mm", "rms_y_mm")
    ]


def _devices() -> dict:
    """{a magnet's set PV: its device} in the virtual accelerator's YAML (awa_tools')."""
    return {
        m["controls_information"]["PVs"]["bctrl"]: n
        for f in sorted(pv_map.QUAD_DEVICES.parent.glob("*.yaml"))
        for n, m in yaml.safe_load(f.read_text())["magnets"].items()
        if "bctrl" in m["controls_information"]["PVs"]
    }


def _envelope(beamline, z0: float) -> dict:
    """`beamline`'s (a Volume's or a Lattice's) transport table: {z_m (from `z0`), and each of `ENVELOPE`}."""
    import RF_Track as rft

    v = isinstance(beamline, rft.Volume)
    a = numpy.asarray(
        beamline.get_transport_table(
            "%mean_S %sigma_X %sigma_Y %mean_X %mean_Y %mean_K"
            if v
            else "%S %sigma_x %sigma_y %mean_x %mean_y %mean_K"
        )
    )
    return {
        "z_m": a[:, 0] * (1e-3 if v else 1.0) + z0,
        **{k: a[:, i + 1] for i, k in enumerate(ENVELOPE)},
    }


def _index(done: dict, threads: int, particles: int) -> dict:
    """`index.json`: `done` is each run's {seconds, zone 1's and zone 2's numbers, ...} by grid index or state."""
    import importlib.metadata

    from awa_twin_apps import layout

    n = [done[i] for i in range(len(settings(ZONE1)))]
    e = layout.elements(awa_twin.TWIN_DIR)
    p = {x["name"]: x["z_m"] for x in e}
    return {
        "made": datetime.date.today().isoformat(),
        "rf_track": importlib.metadata.version("RF-Track"),
        "particles": particles,
        "seed": n[0]["seed"],
        "space_charge": n[0]["space_charge"],
        "threads": threads,
        "seconds": round(sum(x["seconds"] for x in done.values())),
        "state": code_state.load()["name"],
        "knobs": {k: list(v) for k, v in awa_twin.KNOBS.items()},
        "base": n[0]["base"],
        "zone1": ZONE1,
        "zone2": ZONE2,
        "envelope": ENVELOPE,
        "points": POINTS,
        "range_m": {"z1": n[0]["range_z1"], "z2": n[0]["range_z2"]},
        "screens": SCREENS,
        "unit_mm": UNIT_MM,
        "lost": LOST,
        "elements": e,
        "positions": p,
        # [zone 1 setting][screen], then [zone 1 setting][zone 2 setting][screen]: `stats()`
        "stats1": [x["stats1"] for x in n],
        "stats2": [x["stats2"] for x in n],
        "energy_mev": [x["energy"] for x in n],
        "states": {
            k: {x: v[x] for x in ("knobs", "misalignments", "stats1", "stats2")}
            for k, v in done.items()
            if isinstance(k, str)
        },
    }


def _run(args: tuple) -> tuple:
    """(the run's key, its numbers) of `args`: the directory, a grid index or a state's name, the threads and the
    macroparticles. Read back from `<key>.json` if it was run before."""
    out, k, threads, particles = args
    out = pathlib.Path(out)
    f = out / f"done_{k}.json"
    if f.exists():
        return k, json.loads(f.read_text())
    t0 = time.time()
    if isinstance(k, int):
        t = _twin({}, threads, particles)
        b = {
            **rftrack.values(code_state.load()),
            # the state gives the phases from the codes' crests: the twin's own knob is its operating phase
            "Gun_phid": t.defaults()["Gun_phid"],
        }
        b = {n: v for n, v in b.items() if n in awa_twin.KNOBS}
        m, two = {}, settings(ZONE2)
        v = {**b, **settings(ZONE1)[k]}
        names = [f"z1_{k}"] + [f"z2_{k}_{j}" for j in range(len(two))]
    else:
        v, m = state_knobs(STATES / f"{k}.yaml")
        t = _twin(m, threads, particles)
        b, two = v, [{}]
        names = [f"state_{k}_z1", f"state_{k}_z2"]
    res = {"stats2": []}
    for j, w in enumerate(two):
        s = [t.run({**v, **w}, n) for n in (*SCREENS["z2"][::-1], *SCREENS["z1"])]
        y7, y5, *one = s
        if j == 0:
            e = _envelope(t._zone1.simulator.beamline, 0.0)
            (out / f"{names[0]}.bin").write_bytes(pack(e, one, POINTS["z1"], particles))
            res["stats1"] = [stats(x) for x in one]
            res["energy"] = round(float(e["energy_mev"][-1]), 3)
            res["range_z1"] = [float(e["z_m"][0]), float(e["z_m"][-1])]
        e = _envelope(t._zone2.simulator.beamline, t.positions()["YAG4"])
        (out / f"{names[j + 1]}.bin").write_bytes(
            pack(e, [y5, y7], POINTS["z2"], particles)
        )
        res["stats2"].append([stats(y5), stats(y7)])
        res["range_z2"] = [float(e["z_m"][0]), float(e["z_m"][-1])]
    res.update(
        seconds=time.time() - t0,
        seed=t._source.BUNCH.random_seed,
        space_charge=t.space_charge,
        base={**t.defaults(), **b},
        knobs={**t.defaults(), **v},
        misalignments=m,
    )
    f.write_text(json.dumps(res, default=str))
    return k, json.loads(f.read_text())


def _twin(misalignments: dict, threads: int, particles: int) -> awa_twin.Twin:
    """This process's twin with `misalignments`, built on first use."""
    k = json.dumps(misalignments, sort_keys=True)
    if k not in _twins:
        _twins[k] = awa_twin.Twin(None, particles, threads, misalignments=misalignments)
    return _twins[k]


if __name__ == "__main__":
    main()
