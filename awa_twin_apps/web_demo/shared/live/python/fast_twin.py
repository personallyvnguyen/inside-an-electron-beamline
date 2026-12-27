"""The web demo's small tracker from Python, for a quick look at many settings: our own code (../rust), not RF-Track, whose
twin (`awa_twin_apps.twin`) stays the reference. ../COMPARISON.md says how near the two are; run the twin at whatever a
search finds.

    import fast_twin
    beam = fast_twin.run({"SolM_current": 412.5, "charge_pC": 1300})
    beam["stats"]["YAG1"]["rms_x_mm"]
    # (settings, screens, STATS), on every core
    a = fast_twin.run_many([{"SolM_current": s} for s in range(350, 480)])

Build it once with ../build.sh; needs numpy only.

:copyright: Copyright (c) 2026 RadiaSoft LLC.  All Rights Reserved.
:license: http://www.apache.org/licenses/LICENSE-2.0.html
"""

from __future__ import annotations

import ctypes
import itertools
import math
import os
import pathlib
import sys

import numpy

# The screens, and the columns and units of `runs.py`
SCREENS = ("YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7")
STATS = (
    "macroparticles",
    "charge_pc",
    "x_mm",
    "y_mm",
    "rms_x_mm",
    "rms_y_mm",
    "emit_x_um",
    "emit_y_um",
    "length_ps",
    "energy_mev",
    "spread_kev",
)
ENVELOPE = (
    "rms_x_mm",
    "rms_y_mm",
    "x_mm",
    "y_mm",
    "energy_mev",
    "emit_x_um",
    "emit_y_um",
    "length_ps",
    "spread_kev",
    "charge_pc",
)
PARTICLE = ("x_mm", "y_mm", "xp_mrad", "yp_mrad", "t_ps", "k_kev")
MISALIGNMENT = ("dx_mm", "dy_mm", "dz_mm", "roll_mrad", "pitch_mrad", "yaw_mrad")
# The elements that can be moved: the numbers of rust/src/capi.rs
MOVED = {
    **{f"L{i}": i for i in range(1, 7)},
    **{n: 7 + i for i, n in enumerate(("SolBF", "SolM", "SolL1", "SolL2", "SolL4"))},
    **{f"DQ{i}": 100 + i for i in range(1, 11)},
    **{n: 201 + i for i, n in enumerate((*(f"DT{j}" for j in range(1, 11)), "DT12", "ET2"))},
}
# The library's path, if not where ../build.sh puts it
LIBRARY_ENV = "FAST_TWIN_LIBRARY"
# The envelopes' points in each zone, and the zones' ranges [m]
_POINTS = (160, 90)
_RANGE = ((0.0, 11.37285), (11.37285, 17.7927))
_lib = None


def knobs() -> dict:
    """Every knob, the twin's names, with the value a run has when it is not given."""
    l = _library()
    res = {}
    for i in range(l.ft_knobs()):
        n = "".join(iter(lambda c=itertools.count(): chr(l.ft_name(i, next(c))), "\0"))
        res[n] = l.ft_start(i)
    return res


def not_negative(knob: str) -> bool:
    """True if `knob` cannot be under 0."""
    return knob in _NOT_NEGATIVE or knob in _POSITIVE


def run(state: dict, particles: int = 2000, rough=False, misalignments=None) -> dict:
    """The beam at `state` {knob: value}: `stats` {screen: {each of `STATS`}} (NaN where nothing arrived), `z1` and `z2` {z,
    and each of `ENVELOPE`}, `screens` {screen: {each of `PARTICLE`}} of the macroparticles that arrived.

    Args:
        particles (int): macroparticles
        rough (bool): coarser steps
        misalignments (dict): {element: {each of `MISALIGNMENT`}}, as `twin.Twin`'s

    Raises:
        KeyError: not a knob, or not an element that can be moved
        ValueError: a value that is not a finite number, or that no beam can have
    """
    l = _library()
    r = l.ft_new(_row(state).ctypes, _count(particles), int(rough))
    try:
        for n, v in (misalignments or {}).items():
            if n not in MOVED or set(v) - set(MISALIGNMENT):
                raise KeyError(f"not an element or a misalignment: {n} {v}")
            l.ft_misalign(r, MOVED[n], *(float(v.get(k, 0.0)) for k in MISALIGNMENT))
        while l.ft_step(r, 1000) < 1:
            pass
        s = numpy.empty((len(SCREENS), len(STATS)))
        l.ft_stats(r, s.ctypes)
        res = {"stats": {n: dict(zip(STATS, v.tolist())) for n, v in zip(SCREENS, s)}}
        for i, n in enumerate(_POINTS):
            e = numpy.empty((len(ENVELOPE), n))
            l.ft_envelope(r, i, n, e.ctypes)
            res[f"z{i + 1}"] = {"z": numpy.linspace(*_RANGE[i], n), **dict(zip(ENVELOPE, e))}
        res["screens"] = {}
        for i, n in enumerate(SCREENS):
            p = numpy.empty((particles, len(PARTICLE)))
            l.ft_particles(r, i, p.ctypes)
            res["screens"][n] = dict(zip(PARTICLE, p[numpy.isfinite(p[:, 0])].T))
        return res
    finally:
        l.ft_free(r)


def run_many(states, particles: int = 2000, rough=False, threads=None) -> numpy.ndarray:
    """`STATS` at `SCREENS` of each of `states`, [state, screen, number], on `threads` threads (default every core)."""
    k = numpy.array([_row(s) for s in states]).reshape(-1, len(_start()))
    res = numpy.empty((len(k), len(SCREENS), len(STATS)))
    _library().ft_many(
        k.ctypes,
        len(k),
        _count(particles),
        int(rough),
        threads or os.cpu_count() or 1,
        res.ctypes,
    )
    return res


def _count(particles: int) -> int:
    if not 2 <= particles <= 1000000:
        raise ValueError(f"{particles} macroparticles: not 2 to 1000000")
    return int(particles)


def _library():
    global _lib
    if _lib is None:
        e = {"darwin": "dylib", "win32": "dll"}.get(sys.platform, "so")
        n = f"fast_twin.{e}" if e == "dll" else f"libfast_twin.{e}"
        t = os.environ.get("CARGO_TARGET_DIR") or (
            pathlib.Path(__file__).resolve().parents[1] / "rust" / "target"
        )
        p = pathlib.Path(os.environ.get(LIBRARY_ENV) or pathlib.Path(t, "release", n))
        if not p.is_file():
            raise FileNotFoundError(f"no {p}: run {pathlib.Path(__file__).resolve().parents[1] / 'build.sh'}")
        l = ctypes.CDLL(str(p))
        i, d, v = ctypes.c_size_t, ctypes.c_double, ctypes.c_void_p
        for f, r, a in (
            ("ft_knobs", i, ()),
            ("ft_name", ctypes.c_uint8, (i, i)),
            ("ft_start", d, (i,)),
            ("ft_new", v, (v, i, ctypes.c_int)),
            ("ft_misalign", ctypes.c_int, (v, i, d, d, d, d, d, d)),
            ("ft_step", d, (v, i)),
            ("ft_stats", None, (v, v)),
            ("ft_envelope", None, (v, ctypes.c_int, i, v)),
            ("ft_particles", None, (v, i, v)),
            ("ft_free", None, (v,)),
            ("ft_many", None, (v, i, i, ctypes.c_int, i, v)),
        ):
            getattr(l, f).restype, getattr(l, f).argtypes = r, a
        _lib = l
    return _lib


def _row(state: dict) -> numpy.ndarray:
    s = _start()
    u = set(state) - set(s)
    if u:
        raise KeyError(f"not a knob: {sorted(u)}")
    v = {**s, **{k: float(x) for k, x in state.items()}}
    for k, x in v.items():
        if not math.isfinite(x):
            raise ValueError(f"{k} is not a finite number: {x}")
        if (k in _NOT_NEGATIVE and x < 0) or (k in _POSITIVE and x <= 0):
            raise ValueError(f"{k} cannot be {x}")
    if v["work_function_eV"] >= 4.73:
        raise ValueError("a work function not under the photons' 4.73 eV emits nothing")
    return numpy.array(list(v.values()))


def _start() -> dict:
    global _knobs
    if _knobs is None:
        _knobs = knobs()
    return _knobs


_knobs = None
_NOT_NEGATIVE = {
    "charge_pC",
    "laser_rise_ps",
    "laser_thin",
    "Gun_P_actual",
    *(f"L{i}_P_actual" for i in range(1, 7)),
}
_POSITIVE = {"laser_sigma_mm", "laser_length_ps", "laser_scale_x", "laser_scale_y"}
