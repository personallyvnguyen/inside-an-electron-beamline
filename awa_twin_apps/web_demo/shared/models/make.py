"""Builds the 3D models of the beamline's pieces as glTF files (GLB), from numbers: `python3 make.py [name ...]`.

The lengths are the machine's (`runs.ELEMENTS`, from the twin's lattice). The outside shapes are drawn, in the
proportions of published magnets of the same kind; README.md says which. Metres; x along the beam, y up, z towards the
viewer; the origin is the element's middle. A node's extras: `apart` [m], where it goes when the piece is taken apart;
`show`, "whole" or "cut", for the two forms of what can be cut open.

:copyright: Copyright (c) 2026 RadiaSoft LLC.  All Rights Reserved.
:license: http://www.apache.org/licenses/LICENSE-2.0.html
"""

import json
import math
import pathlib
import struct
import sys

import numpy as np

# name: (linear base colour, metalness, roughness)
MATERIALS = {
    "steel": ((0.62, 0.65, 0.68), 1.0, 0.32),
    "iron": ((0.33, 0.34, 0.36), 0.85, 0.5),
    "copper": ((0.86, 0.42, 0.24), 1.0, 0.3),
    "wire": ((0.62, 0.23, 0.08), 0.75, 0.34),
    "epoxy": ((0.55, 0.42, 0.22), 0.0, 0.5),
    "blue": ((0.035, 0.15, 0.6), 0.05, 0.4),
    "red": ((0.55, 0.045, 0.03), 0.05, 0.4),
    "yellow": ((0.85, 0.42, 0.02), 0.05, 0.4),
    "dark": ((0.03, 0.033, 0.037), 0.1, 0.6),
    "hole": ((0.006, 0.006, 0.007), 0.0, 1.0),
    "rubber": ((0.02, 0.09, 0.22), 0.0, 0.55),
    "crystal": ((0.62, 0.7, 0.3), 0.0, 0.12),
    "glass": ((0.35, 0.42, 0.47), 0.1, 0.05),
    "ceramic": ((0.8, 0.78, 0.72), 0.0, 0.5),
}
MU0 = 4e-7 * math.pi


class Mesh:
    """Triangles by material."""

    def __init__(self):
        self.t = {}

    def tri(self, m, *points):
        self.t.setdefault(m, []).append(np.asarray(points, float).reshape(-1, 3, 3))
        return self

    def solid(self, other):
        """The closed shape `other` added with its faces outwards, whichever way round it was made."""
        every = np.concatenate([x for ts in other.t.values() for x in ts])
        o = every - every.reshape(-1, 3).mean(0)
        inside_out = np.einsum("ij,ij->", o[:, 0], np.cross(o[:, 1], o[:, 2])) < 0
        for m, ts in other.t.items():
            for x in ts:
                self.tri(m, x[:, ::-1] if inside_out else x)
        return self

    def quads(self, m, grid, closed_u=False, closed_v=False, flip=False):
        """A surface through the points `grid` [u][v]."""
        g = np.asarray(grid, float)
        if closed_u:
            g = np.concatenate([g, g[:1]])
        if closed_v:
            g = np.concatenate([g, g[:, :1]], 1)
        a, b, c, d = g[:-1, :-1], g[1:, :-1], g[1:, 1:], g[:-1, 1:]
        if flip:
            b, d = d, b
        return self.tri(m, np.stack([a, b, c, a, c, d], 2))

    def flat(self, m, outline, place, flip=False, face=None):
        """The polygon `outline` [(p, q)] filled, each corner put in space by `place(p, q)`; `face`: the way it looks."""
        for a, b, c in _ears(outline):
            t = np.array(
                [place(*outline[i]) for i in ((a, c, b) if flip else (a, b, c))]
            )
            if face is not None and np.cross(t[1] - t[0], t[2] - t[0]).dot(face) < 0:
                t = t[::-1]
            self.tri(m, t)
        return self

    def prism(self, m, outline, place, x0, x1, bevel=0.0015):
        """`outline` drawn along the beam from `x0` to `x1`, its edges broken by `bevel`."""
        o = _ccw(outline)
        i = _inset(o, bevel) if bevel else o
        rings = (
            [(x0, i), (x0 + bevel, o), (x1 - bevel, o), (x1, i)]
            if bevel
            else [(x0, o), (x1, o)]
        )
        sides = Mesh().quads(
            m, [[place(x, *p) for p in r] for x, r in rings], closed_v=True
        )
        q = sides.t[m][0]
        middle = q.reshape(-1, 3).mean(0)
        along = np.subtract(place(x1, 0, 0), place(x0, 0, 0))
        n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])
        # a prism's sides look away from its middle, seen along it
        if np.einsum("ij,ij->", n, q.mean(1) - middle) < 0:
            sides.t[m] = [q[:, ::-1]]
        self.tri(m, sides.t[m][0])
        self.flat(m, i, lambda p, q: place(x0, p, q), face=-along)
        return self.flat(m, i, lambda p, q: place(x1, p, q), face=along)

    def box(self, m, center, size, bevel=0.0015, turn=0.0):
        """A box; `turn` [deg] about the beam."""
        (x, y, z), (l, h, d) = center, size
        c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        r = [(-d / 2, -h / 2), (d / 2, -h / 2), (d / 2, h / 2), (-d / 2, h / 2)]
        put = lambda u, p, q: (u, y + q * c - p * s, z + q * s + p * c)
        return self.prism(m, r, put, x - l / 2, x + l / 2, bevel)

    def lathe(self, m, outline, a=0, b=360, steps=64, cap=None):
        """The closed `outline` [(x, r)] turned about the beam from `a` to `b` [deg; 0 up, 90 to the viewer]."""
        o, full = _ccw(outline), b - a >= 359.9
        n = max(3, round(steps * (b - a) / 360))
        t = np.radians(np.linspace(a, b, n + 1))
        (
            self.solid(
                Mesh().quads(
                    m,
                    [[(x, r * math.cos(u), r * math.sin(u)) for x, r in o] for u in t],
                    closed_v=True,
                )
            )
            if full
            else self.quads(
                m,
                [[(x, r * math.cos(u), r * math.sin(u)) for x, r in o] for u in t],
                closed_v=True,
                flip=True,
            )
        )
        if not full:
            for u, f in ((t[0], -1), (t[-1], 1)):
                self.flat(
                    cap or m,
                    o,
                    lambda x, r: (x, r * math.cos(u), r * math.sin(u)),
                    face=(0, -f * math.sin(u), f * math.cos(u)),
                )
        return self

    def rod(self, m, p, q, r, sides=16, ends=True):
        return self.tube(m, [p, q], r, sides, ends)

    def tube(self, m, path, r, sides=10, ends=True):
        """A round bar of radius `r` along `path`."""
        p = np.asarray(path, float)
        t = np.gradient(p, axis=0) if len(p) > 2 else np.repeat([p[1] - p[0]], 2, 0)
        t /= np.linalg.norm(t, axis=1)[:, None]
        n = np.cross(t[0], (0, 0, 1) if abs(t[0][2]) < 0.8 else (0, 1, 0))
        rings = []
        for k in range(len(p)):
            n = n - t[k] * n.dot(t[k])
            n /= np.linalg.norm(n)
            w = np.cross(t[k], n)
            rings.append(
                [
                    p[k] + r * (math.cos(f) * n + math.sin(f) * w)
                    for f in np.arange(sides) * 2 * math.pi / sides
                ]
            )
        self.quads(m, rings, closed_v=True, flip=True)
        if ends:
            for ring, f in ((rings[0], 1), (rings[-1], 0)):
                for k in range(1, sides - 1):
                    self.tri(m, [ring[0], ring[k + f], ring[k + 1 - f]])
        return self

    def winding(self, m, w, l, r, start, stop, turns, place, wire=None):
        """Wire wound round a bar of the section `w` by `l` with corners of radius `r`, `turns` side by side from
        `start` to `stop` along the bar; `place(p, q, s)` puts the section's (p, q) at s in space.
        """
        loop = _rounded(w, l, r, 4)
        nrm = _normals(loop)
        d = (stop - start) / turns
        prof = [(start, -0.0005)]
        for k in range(turns):
            for f in (0.06, 0.35, 0.65, 0.94):
                prof.append(
                    (start + (k + f) * d, (wire or d) * 0.5 * math.sin(f * math.pi))
                )
        prof.append((stop, -0.0005))
        return self.solid(
            Mesh().quads(
                m,
                [
                    [
                        place(p[0] + n[0] * h, p[1] + n[1] * h, s)
                        for p, n in zip(loop, nrm)
                    ]
                    for s, h in prof
                ],
                closed_v=True,
            )
        )


def bolt(m, x, y, z, r=0.004, d=1, kind="steel"):
    """A six-sided head on a face across the beam."""
    p = [
        (r * math.cos(k * math.pi / 3), r * math.sin(k * math.pi / 3)) for k in range(6)
    ]
    return m.prism(
        kind,
        p,
        lambda u, a, b: (u, y + b, z + a),
        min(x, x + d * r),
        max(x, x + d * r),
        0.0006,
    )


def diagonal(deg):
    """The place of (x along the beam, p across, q outwards) on the ray at `deg` from up towards the viewer."""
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return lambda x, p, q: (x, q * c - p * s, q * s + p * c)


def steering(length, name):
    """A window-frame corrector: four iron bars round the pipe, wire on each; two coils push left and right, two up and
    down. (The kind AWA's is, is not known: hints.yaml takes them for small iron-yoked dipoles.)
    """
    out, t, gap = 0.079, 0.013, 0.004
    nodes = {}
    for side, deg in (("top", 0), ("front", 90), ("bottom", 180), ("back", 270)):
        put, up = diagonal(deg), np.array(diagonal(deg)(0, 0, 1))
        iron, coil = Mesh(), Mesh()
        # top and bottom bars reach over the side ones
        w = out if deg % 180 == 0 else out - t - 0.0003
        iron.prism(
            "steel",
            [(-w, out - t), (w, out - t), (w, out), (-w, out)],
            put,
            -length / 2,
            length / 2,
            0.0012,
        )
        if deg % 180 == 0:
            for q in (-1, 1):
                for x in (-0.27, 0.27) if length > 0.06 else (0,):
                    c = put(x * length, q * (out - t / 2), out)
                    e = put(x * length, q * (out - t / 2), out + 0.004)
                    iron.rod("dark", c, e, 0.0045, 12)
        turns = 24
        mid = out - t / 2
        on = lambda p, q, s, put=put: put(q, s, mid + p)
        for layer, (a, b) in ((1, (-0.05, 0.05)),):
            coil.winding(
                "wire",
                t + 0.004 + layer * 0.0068,
                length + 0.004 + layer * 0.0068,
                0.003,
                a,
                b,
                turns,
                on,
                0.0042,
            )
        for s in (-1, 1):
            coil.prism(
                "ceramic",
                _rounded(t + 0.02, length + 0.02, 0.004, 3),
                lambda u, p, q: on(p, q, u),
                s * 0.0525 - 0.002,
                s * 0.0525 + 0.002,
                0.0006,
            )
        nodes[f"iron_{side}"] = (
            iron,
            up * 0.075
            + np.array([0.0, 0, 0])
            + np.array(put(0, 0.11 if deg % 180 == 0 else 0, 0)),
        )
        nodes[f"coil_{side}"] = (coil, up * 0.05)
    ends = Mesh()
    ends.box("dark", (0, out + 0.017, -0.045), (min(length, 0.05), 0.022, 0.05))
    for k in range(4):
        ends.rod(
            "steel",
            (0, out + 0.026, -0.062 + k * 0.0115),
            (0, out + 0.032, -0.062 + k * 0.0115),
            0.003,
            10,
        )
    for k in range(2):
        ends.tube(
            "rubber" if k else "dark",
            _curve(
                [
                    (0, out + 0.03, -0.062 + k * 0.03),
                    (0, out + 0.07, -0.07 + k * 0.02),
                    (0.01, out + 0.1, -0.12),
                ]
            ),
            0.003,
            8,
        )
    nodes["terminals"] = (ends, (0, 0.11, 0))
    return nodes


def quadrupole(length, name):
    """Four poles with hyperbolic faces in an iron frame that parts in the middle; air-cooled wire, as weak quadrupoles
    of electron linacs have."""
    a, root, width = 0.027, 0.108, 0.021
    nodes = {}
    half = length / 2
    # the frame: an octagon with its long sides behind the poles, in two halves
    k = math.sqrt(0.5)
    n = [(k, k), (0, 1), (-k, k), (-1, 0), (-k, -k), (0, -1), (k, -k), (1, 0)]
    corner = lambda i, long, short: np.linalg.solve(
        [n[i], n[(i + 1) % 8]],
        [long if i % 2 == 0 else short, long if (i + 1) % 2 == 0 else short],
    )
    outer, inner = [corner(i, 0.133, 0.151) for i in range(8)], [
        corner(i, root, 0.128) for i in range(8)
    ]
    for side, sign in (("top", 1), ("bottom", -1)):
        m = Mesh()
        # corners from the seam on the right over the top to the seam on the left
        o = [(0.151, 0.0004), outer[7], outer[0], outer[1], outer[2], (-0.151, 0.0004)]
        i = [(-0.128, 0.0004), inner[2], inner[1], inner[0], inner[7], (0.128, 0.0004)]
        o[1] = (0.151, outer[7][1] if outer[7][1] > 0 else -outer[7][1])
        i[4] = (0.128, abs(inner[7][1]))
        ring = [(p, q * sign) for p, q in [*o, *i]]
        m.prism("red", ring, lambda x, p, q: (x, q, p), -half, half, 0.002)
        for q in (-1, 1):
            for x in (-0.6, 0.6):
                m.box("red", (x * half, sign * 0.012, q * 0.158), (0.03, 0.0225, 0.018))
                m.rod(
                    "steel",
                    (x * half, sign * 0.021, q * 0.158),
                    (x * half, sign * 0.03, q * 0.158),
                    0.0055,
                    6,
                )
        if sign > 0:
            m.box("steel", (0.01, 0.1535, 0), (0.05, 0.004, 0.036), 0.0006)
            ang = np.linspace(-0.5 * math.pi, 1.5 * math.pi, 25)
            m.tube(
                "steel",
                [
                    (-0.045 + 0.011 * math.cos(u), 0.168 + 0.011 * math.sin(u), 0)
                    for u in ang
                ],
                0.0032,
                10,
                False,
            )
        else:
            m.box("iron", (0, -0.158, 0), (length * 0.8, 0.014, 0.2))
        nodes[f"frame_{side}"] = (m, (0, sign * 0.115, 0))
    for deg, where in (
        (45, "top_front"),
        (135, "bottom_front"),
        (225, "bottom_back"),
        (315, "top_back"),
    ):
        put, out = diagonal(deg), np.array(diagonal(deg)(0, 0, 1))
        pole, coil = Mesh(), Mesh()
        # the face: distance from the middle sqrt(a^2 + p^2) along the pole's own axis is the hyperbola of radius a
        face = [
            (p, math.sqrt(a * a + p * p))
            for p in np.linspace(-width - 0.004, width + 0.004, 15)
        ]
        shoulder = face[-1][1] + 0.007
        pole.prism(
            "iron",
            [
                *face,
                (width, shoulder),
                (width, root - 0.0003),
                (-width, root - 0.0003),
                (-width, shoulder),
            ],
            put,
            -half,
            half,
            0.0015,
        )
        on = lambda p, q, s, put=put: put(q, p, s)
        for layer, (s0, s1) in enumerate(
            (
                (shoulder + 0.004, root - 0.003),
                (shoulder + 0.0085, root - 0.003),
                (shoulder + 0.0175, root - 0.003),
            )
        ):
            coil.winding(
                "wire",
                2 * width + 0.003 + layer * 0.0075,
                length + 0.003 + layer * 0.0075,
                0.006,
                s0,
                s1,
                round((s1 - s0) / 0.0037),
                on,
                0.0044,
            )
        nodes[f"pole_{where}"] = (pole, out * 0.1)
        nodes[f"coil_{where}"] = (coil, out * 0.045)
    leads = Mesh()
    leads.box("dark", (half + 0.012, 0.03, 0.128), (0.022, 0.06, 0.03))
    for s in (0, 1):
        leads.rod(
            "steel",
            (half + 0.023, 0.018 + s * 0.026, 0.128),
            (half + 0.031, 0.018 + s * 0.026, 0.128),
            0.0045,
            6,
        )
        leads.tube(
            "dark" if s else "rubber",
            _curve(
                [
                    (half + 0.027, 0.018 + s * 0.026, 0.13),
                    (half + 0.03, 0.03 + s * 0.02, 0.17),
                    (half * 0.6, -0.02, 0.2),
                    (half * 0.2, -0.17, 0.2),
                ]
            ),
            0.0045,
            8,
        )
    nodes["leads"] = (leads, (0.05, 0, 0.1))
    return nodes


def solenoid(length, name, peak, current):
    """Pancakes of hollow copper conductor with iron plates between them, in an iron shell. The number of turns follows
    from the twin's field map: at least peak field * length / (mu0 * current)."""
    turns = peak * length / MU0 / current
    pancakes, pitch = 8, 0.0102
    rows = max(3, round(turns / (2 * pancakes)))
    r0, bore, end = 0.066, 0.058, 0.013
    r1, half = r0 + rows * pitch, length / 2
    step = (length - 2 * end) / pancakes
    nodes = {}
    cut_from, cut_to = 25, 140
    for show, (a, b) in (("whole", (0, 360)), ("cut", (cut_to, 360 + cut_from))):
        shell, coils = Mesh(), Mesh()
        steps = 72
        for s in (-1, 1):
            x0, x1 = sorted((s * half, s * (half - end)))
            shell.lathe(
                "blue",
                [
                    (x0, bore + 0.002),
                    (x0 + 0.002, bore),
                    (x1 - 0.002, bore),
                    (x1, bore + 0.002),
                    (x1, r1 + 0.026),
                    (x1 - 0.002, r1 + 0.028),
                    (x0 + 0.002, r1 + 0.028),
                    (x0, r1 + 0.026),
                ],
                a,
                b,
                steps,
                "iron",
            )
        shell.lathe(
            "blue",
            [
                (-half + end, r1 + 0.008),
                (half - end, r1 + 0.008),
                (half - end, r1 + 0.022),
                (-half + end, r1 + 0.022),
            ],
            a,
            b,
            steps,
            "iron",
        )
        shell.lathe(
            "steel",
            [
                (-half + end, bore),
                (half - end, bore),
                (half - end, bore + 0.004),
                (-half + end, bore + 0.004),
            ],
            a,
            b,
            steps,
        )
        for deg in range(0, 360, 30):
            if show == "whole" or not cut_from - 6 < deg + 15 < cut_to + 6:
                p = diagonal(deg + 15)(0, 0, r1 + 0.016)
                bolt(shell, half, p[1], p[2], 0.0055)
                bolt(shell, -half, p[1], p[2], 0.0055, -1)
        for i in range(pancakes):
            x = -half + end + i * step
            if i:
                coils.lathe(
                    "iron",
                    [
                        (x - 0.002, r0 - 0.002),
                        (x + 0.002, r0 - 0.002),
                        (x + 0.002, r1 + 0.005),
                        (x - 0.002, r1 + 0.005),
                    ],
                    a,
                    b,
                    steps,
                )
            c0, c1 = x + 0.0032, x + step - 0.0032
            coils.lathe(
                "epoxy",
                [(c0, r0), (c1, r0), (c1, r1 + 0.001), (c0, r1 + 0.001)],
                a,
                b,
                steps,
            )
            if show == "cut":
                w = (c1 - c0) / 2
                for deg, away in ((cut_from, 1), (cut_to, -1)):
                    put, lift = diagonal(deg), 0.0006 * away
                    way = np.array(put(0, away, 0))
                    for j in range(rows):
                        for h in (0, 1):
                            xm, rm = c0 + (h + 0.5) * w, r0 + (j + 0.5) * pitch
                            s = _rounded(w - 0.0011, pitch - 0.0011, 0.0016, 2)
                            coils.flat(
                                "copper",
                                s,
                                lambda p, q: put(xm + p, lift, rm + q),
                                face=way,
                            )
                            o = [
                                (0.0026 * math.cos(f), 0.0026 * math.sin(f))
                                for f in np.arange(10) * math.pi / 5
                            ]
                            coils.flat(
                                "hole",
                                o,
                                lambda p, q: put(xm + p, 1.6 * lift, rm + q),
                                face=way,
                            )
        nodes[f"shell_{show}"] = (shell, (0, 0, 0), show)
        nodes[f"coils_{show}"] = (coils, (0, 0, 0), show)
    # water in and out of every pancake, the two copper bars for the current
    w = Mesh()
    top = r1 + 0.028
    for s, z in ((-1, -0.05), (1, -0.085)):
        w.tube(
            "steel",
            [(-half + 0.01, top + 0.052, z), (half - 0.01, top + 0.052, z)],
            0.0095,
            14,
        )
        for i in range(pancakes):
            x = -half + end + (i + 0.5) * step + s * 0.005
            y0 = math.sqrt((r1 + 0.02) ** 2 - z * z)
            w.rod("copper", (x, y0 - 0.004, z), (x, y0 + 0.018, z), 0.0045, 10)
            w.rod("rubber", (x, y0 + 0.012, z), (x, top + 0.045, z), 0.0062, 10)
    for i in (0, 1):
        x = half + 0.012
        w.box(
            "copper",
            (x, top - 0.02 + 0.03, -0.03 + i * 0.034),
            (0.006, 0.12, 0.022),
            0.001,
        )
        w.rod(
            "steel",
            (x + 0.003, top + 0.055, -0.03 + i * 0.034),
            (x + 0.012, top + 0.055, -0.03 + i * 0.034),
            0.006,
            6,
        )
    w.box("iron", (0, -r1 - 0.036, 0), (length * 0.9, 0.018, 0.2))
    nodes["water_and_current"] = (w, (0, 0, 0))
    return nodes


def pieces():
    """{file: nodes}"""
    return {
        "steering-magnet": lambda: steering(0.085852, "DT8"),
        "quadrupole": lambda: quadrupole(0.168402, "DQ4"),
        "solenoid": lambda: solenoid(0.273333, "SolM", 0.28604, 440.0),
    }


def _curve(points, n=7):
    """A soft line through `points`."""
    p = np.asarray([points[0], *points, points[-1]], float)
    res = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, c, d = p[i - 1 : i + 3]
            res.append(
                0.5
                * (
                    2 * b
                    + (c - a) * t
                    + (2 * a - 5 * b + 4 * c - d) * t**2
                    + (3 * b - a - 3 * c + d) * t**3
                )
            )
    return [*res, p[-1]]


def _ccw(o):
    s = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(o, [*o[1:], o[0]]))
    return [tuple(p) for p in (o if s > 0 else o[::-1])]


def _ears(outline):
    """The polygon's triangles, by cutting off its ears."""
    p, idx = np.asarray(outline, float), list(range(len(outline)))
    s = sum(p[i][0] * p[i - 1][1] - p[i - 1][0] * p[i][1] for i in idx)
    if s > 0:
        idx.reverse()
    area = lambda a, b, c: (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    res = []
    while len(idx) > 3:
        for k in range(len(idx)):
            a, b, c = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            if area(p[a], p[b], p[c]) <= 1e-14:
                continue
            if any(
                min(
                    area(p[a], p[b], p[q]),
                    area(p[b], p[c], p[q]),
                    area(p[c], p[a], p[q]),
                )
                > -1e-15
                for q in idx
                if q not in (a, b, c)
            ):
                continue
            break
        else:
            k = 0
            a, b, c = idx[-1], idx[0], idx[1]
        res.append((a, b, c))
        idx.pop(k)
    return [*res, tuple(idx)]


def _inset(o, d):
    n = _normals(o, False)
    return [(p[0] - m[0] * d, p[1] - m[1] * d) for p, m in zip(o, n)]


def _normals(o, unit=True):
    """Outward at each corner of the counter-clockwise `o`; not `unit`: as long as a mitre needs."""
    res = []
    for i, p in enumerate(o):
        a, b = np.subtract(p, o[i - 1]), np.subtract(o[(i + 1) % len(o)], p)
        a, b = (np.array([v[1], -v[0]]) / (np.hypot(*v) or 1) for v in (a, b))
        m = a + b
        m /= np.hypot(*m) or 1
        res.append(m if unit else m / max(0.35, m.dot(a)))
    return res


def _rounded(w, h, r, n):
    """A rectangle with round corners, counter-clockwise."""
    return [
        (x * (w / 2 - r) + r * math.cos(a + f), y * (h / 2 - r) + r * math.sin(a + f))
        for x, y, a in (
            (1, -1, -math.pi / 2),
            (1, 1, 0),
            (-1, 1, math.pi / 2),
            (-1, -1, math.pi),
        )
        for f in np.linspace(0, math.pi / 2, n)
    ]


def _smooth(tris, crease=38):
    """(positions, normals, indices): corners closer in direction than `crease` [deg] share their normal."""
    n = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    size = np.linalg.norm(n, axis=1)
    tris, n = tris[size > 1e-14], n[size > 1e-14]
    unit = n / np.linalg.norm(n, axis=1)[:, None]
    at = {}
    keys = np.round(tris.reshape(-1, 3) * 2e5).astype(int)
    for i, k in enumerate(map(tuple, keys)):
        at.setdefault(k, []).append(i // 3)
    limit, seen, pos, nrm, idx = math.cos(math.radians(crease)), {}, [], [], []
    for i, k in enumerate(map(tuple, keys)):
        f = i // 3
        near = [g for g in at[k] if unit[g].dot(unit[f]) > limit]
        m = n[near].sum(0)
        m /= np.linalg.norm(m)
        key = (k, *np.round(m * 60).astype(int))
        if key not in seen:
            seen[key] = len(pos)
            pos.append(tris[f, i % 3])
            nrm.append(m)
        idx.append(seen[key])
    return np.array(pos), np.array(nrm), np.array(idx)


def write(path, nodes):
    """The GLB `path`: positions as 16 bit and normals as 8 bit whole numbers (KHR_mesh_quantization)."""
    blob, views, acc = bytearray(), [], []
    names = [m for m in MATERIALS if any(m in v[0].t for v in nodes.values())]

    def put(a, target, **more):
        while len(blob) % 4:
            blob.append(0)
        views.append(
            {
                "buffer": 0,
                "byteOffset": len(blob),
                "byteLength": a.nbytes,
                "target": target,
                **({"byteStride": more.pop("stride")} if "stride" in more else {}),
            }
        )
        blob.extend(a.tobytes())
        acc.append(
            {
                "bufferView": len(views) - 1,
                "count": len(a) if a.ndim > 1 else a.size,
                **more,
            }
        )
        return len(acc) - 1

    out, meshes, total = [], [], 0
    for name, (mesh, apart, *show) in nodes.items():
        parts = {
            m: _smooth(np.concatenate([t.reshape(-1, 3, 3) for t in ts]))
            for m, ts in mesh.t.items()
        }
        every = np.concatenate([p for p, _, _ in parts.values()])
        lo, span = every.min(0), float((every.max(0) - every.min(0)).max())
        prims = []
        for m, (p, n, i) in parts.items():
            total += len(i) // 3
            q = np.zeros((len(p), 4), "<u2")
            q[:, :3] = np.round((p - lo) / span * 65535)
            u = np.zeros((len(n), 4), "i1")
            u[:, :3] = np.round(n * 127)
            prims.append(
                {
                    "attributes": {
                        "POSITION": put(
                            q,
                            34962,
                            stride=8,
                            componentType=5123,
                            normalized=True,
                            type="VEC3",
                            min=(q[:, :3].min(0) / 1).tolist(),
                            max=(q[:, :3].max(0) / 1).tolist(),
                        ),
                        "NORMAL": put(
                            u,
                            34962,
                            stride=4,
                            componentType=5120,
                            normalized=True,
                            type="VEC3",
                        ),
                    },
                    "indices": put(
                        i.astype("<u2" if len(p) < 65536 else "<u4"),
                        34963,
                        componentType=5123 if len(p) < 65536 else 5125,
                        type="SCALAR",
                    ),
                    "material": names.index(m),
                }
            )
        meshes.append({"name": name, "primitives": prims})
        out.append(
            {
                "name": name,
                "mesh": len(meshes) - 1,
                "translation": lo.tolist(),
                "scale": [span] * 3,
                "extras": {
                    "apart": [round(float(v), 4) for v in apart],
                    **({"show": show[0]} if show else {}),
                },
            }
        )
    doc = {
        "asset": {
            "version": "2.0",
            "generator": "awa_twin_apps web_demo/shared/models/make.py",
        },
        "extensionsUsed": ["KHR_mesh_quantization"],
        "extensionsRequired": ["KHR_mesh_quantization"],
        "scene": 0,
        "scenes": [{"nodes": list(range(len(out)))}],
        "nodes": out,
        "meshes": meshes,
        "accessors": acc,
        "bufferViews": views,
        "materials": [
            {
                "name": m,
                "pbrMetallicRoughness": {
                    "baseColorFactor": [*MATERIALS[m][0], 1],
                    "metallicFactor": MATERIALS[m][1],
                    "roughnessFactor": MATERIALS[m][2],
                },
            }
            for m in names
        ],
        "buffers": [{"byteLength": len(blob) + (-len(blob)) % 4}],
    }
    j = json.dumps(doc, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    blob += b"\0" * (-len(blob) % 4)
    path.write_bytes(
        struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(blob))
        + struct.pack("<II", len(j), 0x4E4F534A)
        + j
        + struct.pack("<II", len(blob), 0x004E4942)
        + bytes(blob)
    )
    print(f"{path.name}: {total} triangles, {path.stat().st_size // 1024} kB")


if __name__ == "__main__":
    here = pathlib.Path(__file__).resolve().parent
    for k, f in pieces().items():
        if len(sys.argv) < 2 or k in sys.argv[1:]:
            write(here / f"{k}.glb", f())
