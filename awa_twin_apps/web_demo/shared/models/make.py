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
    "blue": ((0.03, 0.17, 0.68), 0.05, 0.32),
    "turquoise": ((0.012, 0.2, 0.36), 0.05, 0.36),
    "aluminium": ((0.55, 0.56, 0.57), 0.9, 0.55),
    "red": ((0.55, 0.045, 0.03), 0.05, 0.4),
    "yellow": ((0.85, 0.42, 0.02), 0.05, 0.4),
    "dark": ((0.03, 0.033, 0.037), 0.1, 0.6),
    "hole": ((0.006, 0.006, 0.007), 0.0, 1.0),
    "rubber": ((0.02, 0.09, 0.22), 0.0, 0.55),
    "hose_red": ((0.6, 0.02, 0.03), 0.0, 0.45),
    "hose_green": ((0.02, 0.3, 0.16), 0.0, 0.45),
    "crystal": ((0.62, 0.7, 0.3), 0.0, 0.12),
    "glass": ((0.35, 0.42, 0.47), 0.1, 0.05),
    "beam": ((0.36, 0.85, 0.14), 0.0, 0.5),
    "figure": ((0.13, 0.17, 0.22), 0.0, 0.85),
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


def drum(length, turns):
    """A linac solenoid as on the photographs: a smooth bright-blue drum, shorter than wide, bolts on its flat faces,
    lifting eyes, sockets for current and water on its upper side. Inside, not to be seen there and so a guess: flat
    coils of hollow square copper with iron between them, as many turns as the field map needs.
    """
    pancakes, pitch, r0 = 8, 0.0102, 0.054
    rows = round(turns / (2 * pancakes))
    r1, half = r0 + rows * pitch, length / 2
    nodes = {}
    for show, a, b in (("whole", 0, 360), ("cut", CUT[1], 360 + CUT[0])):
        shell, coils = Mesh(), Mesh()
        _disc(
            shell,
            coils,
            "blue",
            (-half, half),
            (0.041, r1 + 0.022),
            (r0, rows, pitch),
            pancakes,
            a,
            b,
        )
        for deg in range(20, 380, 45):
            if show == "whole" or not CUT[0] - 5 < deg % 360 < CUT[1] + 5:
                p = diagonal(deg)(0, 0, r1 - 0.004)
                for s in (-1, 1):
                    bolt(shell, s * half, p[1], p[2], 0.0065, s, "steel")
        nodes[f"shell_{show}"] = (shell, (0, 0, 0), show)
        nodes[f"coils_{show}"] = (coils, (0, 0, 0), show)
    m, top = Mesh(), r1 + 0.022
    for x, deg in ((-half * 0.55, -28), (half * 0.55, -28)):
        put = diagonal(deg)
        m.rod("steel", put(x, 0, top - 0.004), put(x, 0, top + 0.016), 0.013, 20)
        for q in (-1, 1):
            m.rod(
                "copper",
                put(x, q * 0.006, top + 0.014),
                put(x, q * 0.006, top + 0.022),
                0.003,
                8,
            )
        # two hoses each: red and green, as they are there
        for q, k in ((-1, "hose_red"), (1, "hose_green")):
            e = np.array(put(x, q * 0.006, top + 0.02))
            m.tube(
                k,
                _curve(
                    [
                        e,
                        e + (0, 0.05, -0.012),
                        e + (q * 0.012, 0.11, -0.06),
                        e + (q * 0.02, 0.12, -0.13),
                    ]
                ),
                0.0055,
                10,
            )
    for x in (-half * 0.5, half * 0.5):
        put = diagonal(8)
        ang = np.linspace(0, 2 * math.pi, 25)
        m.tube(
            "steel",
            [
                np.array(put(x, 0.012 * math.cos(u), top + 0.011 + 0.012 * math.sin(u)))
                for u in ang
            ],
            0.0032,
            8,
            False,
        )
    for z in (-1, 1):
        for x in (-half * 0.6, half * 0.6):
            m.box("aluminium", (x, -top - 0.006, z * 0.06), (0.03, 0.05, 0.012))
    m.box("aluminium", (0, -top - 0.036, 0), (length, 0.012, 0.18))
    nodes["fittings"] = (m, (0, 0, 0))
    return nodes


def gun_pair(apart, turns):
    """The two coils round the gun as on the photographs: two thick turquoise discs with a gap, a wide bore, a cradle of
    grey aluminium. Their fields run against each other and are zero at the cathode, midway (SolBF's field map).
    """
    thick, bore, r0, pitch, pancakes = 0.092, 0.122, 0.142, 0.0125, 3
    rows = round(turns / (2 * pancakes))
    r1 = r0 + rows * pitch
    out = r1 + 0.028
    nodes = {}
    for show, a, b in (("whole", 0, 360), ("cut", CUT[1], 360 + CUT[0])):
        for name, s in (("bucking", -1), ("focusing", 1)):
            shell, coils, x = Mesh(), Mesh(), s * apart / 2
            _disc(
                shell,
                coils,
                "turquoise",
                (x - thick / 2, x + thick / 2),
                (bore, out),
                (r0, rows, pitch),
                pancakes,
                a,
                b,
            )
            for ring, n in ((out - 0.02, 8), (r0 - 0.008, 8)):
                for k in range(n):
                    deg = 22.5 + k * 360 / n
                    if show == "whole" or not CUT[0] - 5 < deg < CUT[1] + 5:
                        p = diagonal(deg)(0, 0, ring)
                        bolt(shell, x + s * thick / 2, p[1], p[2], 0.006, s, "dark")
            nodes[f"{name}_{show}"] = (shell, (s * 0.07, 0, 0), show)
            nodes[f"{name}_coil_{show}"] = (coils, (s * 0.07, 0, 0), show)
    m = Mesh()
    for s in (-1, 1):
        # a plate cut out round the disc, standing at its outer face
        x = s * (apart / 2 + thick / 2)
        arc = [
            ((out + 0.001) * math.sin(u), -(out + 0.001) * math.cos(u))
            for u in np.linspace(-1.25, 1.25, 25)
        ]
        plate = [
            *[(p, q) for p, q in arc],
            (out * 1.04, -0.04),
            (out * 1.04, -out - 0.05),
            (-out * 1.04, -out - 0.05),
            (-out * 1.04, -0.04),
        ]
        m.prism(
            "aluminium",
            plate,
            lambda u, p, q: (u, q, p),
            x - s * 0.03 - 0.006,
            x - s * 0.03 + 0.006,
            0.0008,
        )
        m.box("aluminium", (x, -out - 0.045, 0), (0.09, 0.012, 2.08 * out))
    for z in (-1, 1):
        for i in range(2):
            e = np.array([(-1) ** i * apart / 2, out * 0.86, -out * 0.52 - 0.02 * z])
            m.tube(
                "hose_red" if z > 0 else "hose_green",
                _curve(
                    [
                        e,
                        e + (0, 0.06, -0.01),
                        e + (0.01 * z, 0.16, -0.05),
                        e + (0.015 * z, 0.2, -0.16),
                    ]
                ),
                0.007,
                10,
            )
    nodes["cradle"] = (m, (0, 0, 0))
    return nodes


def cavity(length):
    """A linac tank. Inside as published for this machine (J. G. Power and others, IPAC10, THPD016, table 1): seven cells
    115.305 mm long, iris radius 46 mm, iris 32.755 mm thick with a round tip, cell radius 97 to 98 mm. Outside as on the
    photographs: polished copper, tuning studs, wider end discs, a grey sheet cover, red and green hoses.
    """
    cell, iris, thick, radius, n = 0.115305, 0.046, 0.032755, 0.0975, 7
    half, wall, out = length / 2, n * cell / 2, 0.12
    # half of the inside, from the first cell's wall on, then mirrored walls between the cells
    inner = [(-half, iris)]
    for k in range(n):
        a, b = -wall + k * cell + thick / 2, -wall + (k + 1) * cell - thick / 2
        o = 0.012
        if k == 0:
            inner += _tip(-wall, iris, thick, True)
        inner += [
            (a, iris + thick / 2),
            (a, radius - o),
            (a + o * 0.3, radius - o * 0.3),
            (a + o, radius),
            (b - o, radius),
            (b - o * 0.3, radius - o * 0.3),
            (b, radius - o),
            (b, iris + thick / 2),
        ]
        inner += _tip(-wall + (k + 1) * cell, iris, thick, k == n - 1, k == n - 1)
    inner.append((half, iris))
    disc = wall + thick / 2 + 0.012
    outer = [
        (half, 0.056),
        (disc, 0.056),
        (disc, 0.142),
        (disc - 0.01, 0.142),
        (disc - 0.01, out),
        (-disc + 0.01, out),
        (-disc + 0.01, 0.142),
        (-disc, 0.142),
        (-disc, 0.056),
        (-half, 0.056),
    ]
    nodes = {}
    for show, a, b in (("whole", 0, 360), ("cut", CUT[1], 360 + CUT[0])):
        m = Mesh()
        m.lathe("copper", [*inner, *outer], a, b, 72, "copper")
        for s in (-1, 1):
            m.lathe(
                "steel",
                [
                    (p, q)
                    for p, q in sorted([(s * half, 0.05)])
                    for p, q in (
                        (s * (half - 0.02), 0.0565),
                        (s * half, 0.0565),
                        (s * half, 0.082),
                        (s * (half - 0.02), 0.082),
                    )
                ],
                a,
                b,
                48,
            )
            for deg in range(0, 360, 30):
                if show == "whole" or not CUT[0] - 8 < deg < CUT[1] + 8:
                    p = diagonal(deg)(0, 0, 0.071)
                    bolt(m, s * half, p[1], p[2], 0.0055, s, "dark")
        for k in range(1, n):
            m.lathe(
                "copper",
                [
                    (-wall + k * cell - 0.0012, out - 0.001),
                    (-wall + k * cell + 0.0012, out - 0.001),
                    (-wall + k * cell + 0.0012, out + 0.0016),
                    (-wall + k * cell - 0.0012, out + 0.0016),
                ],
                a,
                b,
                72,
            )
        for k in range(n):
            for deg in (62, 118, 242, 298):
                if show == "whole" or not CUT[0] - 4 < deg < CUT[1] + 4:
                    put = diagonal(deg)
                    x = -wall + (k + 0.5) * cell
                    m.rod(
                        "copper",
                        put(x, 0, out - 0.002),
                        put(x, 0, out + 0.012),
                        0.0075,
                        12,
                    )
        nodes[f"body_{show}"] = (m, (0, 0, 0), show)
    cover = Mesh()
    ang = np.radians(np.linspace(-88, 88, 33))
    arc = [(0.158 * math.sin(u), 0.158 * math.cos(u)) for u in ang] + [
        (0.1565 * math.sin(u), 0.1565 * math.cos(u)) for u in ang[::-1]
    ]
    cover.prism(
        "aluminium", arc, lambda x, p, q: (x, q, p), -disc + 0.03, disc - 0.03, 0
    )
    nodes["cover"] = (cover, (0, 0.17, 0))
    m = Mesh()
    # the guide for the radio wave comes in at the middle cell, from behind
    m.box("copper", (0, 0, -0.2), (0.17, 0.085, 0.17), 0.002)
    m.box("steel", (0, 0, -0.288), (0.225, 0.14, 0.012), 0.002)
    for deg, k, x in (
        (40, "hose_red", -0.3),
        (52, "hose_green", -0.24),
        (40, "hose_red", 0.2),
        (52, "hose_green", 0.26),
    ):
        put = diagonal(180 + deg)
        e = np.array(put(x, 0, out))
        m.rod("wire", e, np.array(put(x, 0, out + 0.02)), 0.007, 10)
        m.tube(
            k,
            _curve(
                [
                    put(x, 0, out + 0.016),
                    put(x, 0, out + 0.06),
                    (x + 0.05, -0.24, -0.16),
                    (x + 0.08, -0.33, -0.17),
                ]
            ),
            0.008,
            10,
        )
    for x in (-0.28, 0.28):
        m.box("aluminium", (x, -0.155, 0), (0.05, 0.05, 0.1))
        m.box("aluminium", (x, -0.215, 0), (0.03, 0.08, 0.06))
        m.box("aluminium", (x, -0.262, 0), (0.08, 0.014, 0.24))
    nodes["feed_and_feet"] = (m, (0, 0, 0))
    return nodes


def _tip(x, iris, thick, last=False, end=False):
    """The round tip of the wall between two cells, at `x`."""
    r = thick / 2
    f = np.linspace(math.pi, 0, 13)
    if last:
        f = (
            np.linspace(math.pi / 2, 0, 7)
            if not end
            else np.linspace(math.pi, math.pi / 2, 7)
        )
    return [(x + r * math.cos(u), iris + r - r * math.sin(u)) for u in f]


def gun(length):
    """The electron gun: a copper body with one cell and a half, the cathode at its closed end. Field length and the
    place of the wall between the cells are the machine's (the gun's field map); the copper cylinder, its flange and the
    box the radio wave comes in by are after the photograph of 2009. The origin is the middle, the cathode at -length/2.
    """
    x0, wall = -length / 2, -length / 2 + 0.0688
    r, iris, t, out = 0.09, 0.028, 0.02, 0.125
    e = wall + 0.1153
    inner = [
        (x0, 0.0165),
        (x0, r - 0.012),
        (x0 + 0.0036, r - 0.0036),
        (x0 + 0.012, r),
        (wall - t / 2 - 0.012, r),
        (wall - t / 2 - 0.0036, r - 0.0036),
        (wall - t / 2, r - 0.012),
        (wall - t / 2, iris + t / 2),
    ]
    inner += _tip(wall, iris, t) + [
        (wall + t / 2, iris + t / 2),
        (wall + t / 2, r - 0.012),
        (wall + t / 2 + 0.0036, r - 0.0036),
        (wall + t / 2 + 0.012, r),
        (e - 0.012, r),
        (e - 0.0036, r - 0.0036),
        (e, r - 0.012),
        (e, iris + 0.012),
        (e + 0.0036, iris + 0.0036),
        (e + 0.012, iris),
        (length / 2 + 0.05, iris),
    ]
    outer = [
        (length / 2 + 0.05, 0.036),
        (e + 0.02, 0.036),
        (e + 0.02, out),
        (x0 - 0.045, out),
        (x0 - 0.045, 0.0165),
    ]
    nodes = {}
    for show, a, b in (("whole", 0, 360), ("cut", CUT[1], 360 + CUT[0])):
        m = Mesh()
        m.lathe("copper", [*inner, *outer], a, b, 80, "copper")
        m.lathe(
            "steel",
            [
                (length / 2 + 0.032, 0.0365),
                (length / 2 + 0.05, 0.0365),
                (length / 2 + 0.05, 0.057),
                (length / 2 + 0.032, 0.057),
            ],
            a,
            b,
            48,
        )
        m.lathe(
            "steel",
            [
                (x0 - 0.063, 0.02),
                (x0 - 0.0455, 0.02),
                (x0 - 0.0455, 0.1),
                (x0 - 0.063, 0.1),
            ],
            a,
            b,
            64,
        )
        for deg in range(0, 360, 30):
            if show == "whole" or not CUT[0] - 8 < deg < CUT[1] + 8:
                p, q = diagonal(deg)(0, 0, 0.048), diagonal(deg)(0, 0, 0.088)
                bolt(m, length / 2 + 0.05, p[1], p[2], 0.0045, 1, "dark")
                bolt(m, x0 - 0.063, q[1], q[2], 0.006, -1, "dark")
        nodes[f"body_{show}"] = (m, (0, 0, 0), show)
    c = Mesh()
    # the plug with the thin film the light falls on, 31 mm across
    c.lathe(
        "steel",
        [
            (x0 - 0.11, 0.0002),
            (x0 - 0.0002, 0.0002),
            (x0 - 0.0002, 0.0155),
            (x0 - 0.012, 0.0162),
            (x0 - 0.11, 0.0162),
        ],
        steps=48,
    )
    c.lathe(
        "crystal",
        [
            (x0 - 0.0002, 0.0002),
            (x0 + 0.0005, 0.0002),
            (x0 + 0.0005, 0.0152),
            (x0 - 0.0002, 0.0152),
        ],
        steps=48,
    )
    c.rod("steel", (x0 - 0.17, 0, 0), (x0 - 0.11, 0, 0), 0.008, 16)
    nodes["cathode"] = (c, (-0.12, 0, 0))
    g = Mesh()
    x = wall + 0.058
    g.box("copper", (x, 0, -0.17), (0.085, 0.17, 0.12), 0.002)
    g.box("steel", (x, 0, -0.236), (0.14, 0.225, 0.012), 0.002)
    for k, z in (("hose_red", -0.05), ("hose_green", 0.0)):
        y = math.sqrt(out**2 - z * z)
        g.rod("wire", (x, y - 0.004, z), (x, y + 0.018, z), 0.007, 10)
        g.tube(
            k,
            _curve(
                [
                    (x, y + 0.014, z),
                    (x, y + 0.06, z),
                    (x + 0.02, y + 0.13, z - 0.05),
                    (x + 0.02, y + 0.15, z - 0.12),
                ]
            ),
            0.008,
            10,
        )
    nodes["feed"] = (g, (0, 0, 0))
    return nodes


def _stand(mesh, axis, at=(0, 0, 0)):
    """`mesh`, made along x, stood up along `axis` ("y" or "z") and moved to `at`."""
    turn = {
        "y": lambda p: np.stack([-p[..., 1], p[..., 0], p[..., 2]], -1),
        "z": lambda p: np.stack([-p[..., 2], p[..., 1], p[..., 0]], -1),
    }[axis]
    res = Mesh()
    for m, ts in mesh.t.items():
        for x in ts:
            res.tri(m, turn(x) + np.asarray(at))
    return res


def _join(mesh, *others):
    for o in others:
        for m, ts in o.t.items():
            for x in ts:
                mesh.tri(m, x)
    return mesh


def screen():
    """A screen as on the photographs of 2012: a steel cross with a many-bolted window, above it a tall polished tube with
    a black head that moves the plate. Inside, after the project's notes on cameras (hints.yaml): the glowing plate, a
    mirror behind it, a camera at the window. Sizes guessed."""
    ring = lambda x0, x1, r0, r1: [(x0, r0), (x1, r0), (x1, r1), (x0, r1)]
    nodes = {}

    def port(reach, r, window, bolts=14):
        m = Mesh().lathe("steel", ring(0, reach - 0.018, r - 0.003, r), steps=48)
        m.lathe("steel", ring(reach - 0.018, reach, r - 0.003, r + 0.024), steps=56)
        for k in range(bolts):
            a = 2 * math.pi * k / bolts
            bolt(
                m,
                reach,
                (r + 0.012) * math.cos(a),
                (r + 0.012) * math.sin(a),
                0.0042,
                1,
                "dark",
            )
        if window:
            m.lathe(
                "glass", ring(reach - 0.012, reach - 0.007, 0.0002, r - 0.002), steps=48
            )
        return m

    body = Mesh()
    for s in (-1, 1):
        p = Mesh().lathe(
            "steel",
            ring(min(s * 0.05, s * 0.095), max(s * 0.05, s * 0.095), 0.026, 0.029),
            steps=40,
        )
        p.lathe(
            "steel",
            ring(min(s * 0.08, s * 0.095), max(s * 0.08, s * 0.095), 0.026, 0.05),
            steps=48,
        )
        _join(body, p)
    shell = Mesh().lathe("steel", ring(-0.09, 0.09, 0.055, 0.058), steps=64)
    cutshell = Mesh().lathe(
        "steel", ring(-0.09, 0.09, 0.055, 0.058), 60 - 90 + 360, 330 + 360 - 90, 64
    )
    for q in (-1, 1):
        _join(
            body,
            _stand(
                Mesh().lathe(
                    "steel",
                    ring(
                        q * 0.09 if q < 0 else 0.075,
                        0.09 if q > 0 else -0.075,
                        0.058,
                        0.082,
                    ),
                    steps=56,
                ),
                "y",
            ),
        )
    nodes["cross"] = (body, (0, 0, 0))
    nodes["shell_whole"] = (
        _join(_stand(shell, "y"), _stand(port(0.105, 0.05, True), "z")),
        (0, 0, 0),
        "whole",
    )
    nodes["shell_cut"] = (
        _stand(
            Mesh().lathe(
                "steel", ring(-0.09, 0.09, 0.055, 0.058), 90 + 70, 90 + 290, 64
            ),
            "y",
        ),
        (0, 0, 0),
        "cut",
    )
    up = Mesh().lathe("steel", ring(0.09, 0.106, 0.0002, 0.082), steps=56)
    for k in range(16):
        a = 2 * math.pi * k / 16
        bolt(up, 0.106, 0.07 * math.cos(a), 0.07 * math.sin(a), 0.0045, 1, "dark")
    up.lathe("steel", ring(0.106, 0.36, 0.0002, 0.03), steps=48).lathe(
        "dark",
        [
            (0.36, 0.0002),
            (0.48, 0.0002),
            (0.48, 0.034),
            (0.474, 0.04),
            (0.366, 0.04),
            (0.36, 0.034),
        ],
        steps=48,
    )
    up.lathe("dark", ring(0.48, 0.505, 0.0002, 0.012), steps=24)
    nodes["mover"] = (_stand(up, "y"), (0, 0.1, 0))
    p = Mesh()
    # the plate stands across the beam; behind it the mirror sends its light to the window
    p.lathe("crystal", ring(-0.0004, 0.0004, 0.0002, 0.0235), steps=48)
    p.lathe("steel", ring(-0.002, 0.002, 0.0236, 0.0275), steps=48)
    p.box("steel", (0.006, 0.034, 0), (0.05, 0.012, 0.016), 0.001)
    p.rod("steel", (0, 0.04, 0), (0, 0.1, 0), 0.005, 16)
    c = math.sqrt(0.5)
    mirror = [
        (0.024 * math.cos(u), 0.033 * math.sin(u))
        for u in np.arange(40) * 2 * math.pi / 40
    ]
    place = lambda x, y, z: (0.032 + c * (z + x), y, c * (z - x))
    p.prism("glass", mirror, lambda x, a, b: place(x, a, b), 0, 0.003, 0.0004)
    nodes["plate"] = (p, (0, 0.17, 0))
    cam = Mesh()
    cam.box("dark", (0.032, 0, 0.33), (0.05, 0.05, 0.08), 0.003)
    lens = (
        Mesh()
        .lathe("dark", ring(0.23, 0.292, 0.012, 0.021), steps=32)
        .lathe("glass", ring(0.236, 0.239, 0.0002, 0.012), steps=32)
    )
    _join(cam, _stand(lens, "z", (0.032, 0, 0)))
    cam.rod("aluminium", (0.032, -0.025, 0.33), (0.032, -0.2, 0.33), 0.008, 14)
    cam.tube(
        "rubber",
        _curve(
            [
                (0.032, 0, 0.37),
                (0.032, 0.01, 0.41),
                (0.05, -0.08, 0.43),
                (0.06, -0.2, 0.4),
            ]
        ),
        0.004,
        8,
    )
    nodes["camera"] = (cam, (0, 0, 0.1))
    f = (
        Mesh()
        .box("aluminium", (0, -0.155, 0), (0.08, 0.1, 0.08))
        .box("aluminium", (0.01, -0.208, 0.14), (0.14, 0.012, 0.5))
    )
    nodes["foot"] = (f, (0, 0, 0))
    return nodes


CUT = (25, 140)


def _disc(shell, coils, paint, xs, radii, winding, pancakes, a, b):
    """An iron shell from `xs[0]` to `xs[1]` closed round `pancakes` flat coils of two layers, turned from `a` to `b`."""
    (x0, x1), (bore, out), (r0, rows, pitch), end, steps = xs, radii, winding, 0.012, 80
    r1 = r0 + rows * pitch
    for s, x in ((1, x0), (-1, x1)):
        p, q = sorted((x, x + s * end))
        shell.lathe(
            paint,
            [
                (p, bore + 0.002),
                (p + 0.002, bore),
                (q - 0.002, bore),
                (q, bore + 0.002),
                (q, out - 0.003),
                (q - 0.003, out),
                (p + 0.003, out),
                (p, out - 0.003),
            ],
            a,
            b,
            steps,
            "iron",
        )
    shell.lathe(
        paint,
        [
            (x0 + end, r1 + 0.004),
            (x1 - end, r1 + 0.004),
            (x1 - end, out),
            (x0 + end, out),
        ],
        a,
        b,
        steps,
        "iron",
    )
    shell.lathe(
        "steel",
        [
            (x0 + end, bore),
            (x1 - end, bore),
            (x1 - end, bore + 0.004),
            (x0 + end, bore + 0.004),
        ],
        a,
        b,
        steps,
    )
    step = (x1 - x0 - 2 * end) / pancakes
    for i in range(pancakes):
        x = x0 + end + i * step
        if i:
            coils.lathe(
                "iron",
                [
                    (x - 0.0015, r0 - 0.002),
                    (x + 0.0015, r0 - 0.002),
                    (x + 0.0015, r1 + 0.003),
                    (x - 0.0015, r1 + 0.003),
                ],
                a,
                b,
                steps,
            )
        c0, c1 = x + 0.0024, x + step - 0.0024
        coils.lathe(
            "epoxy",
            [(c0, r0), (c1, r0), (c1, r1 + 0.001), (c0, r1 + 0.001)],
            a,
            b,
            steps,
        )
        if b - a > 359:
            continue
        w = (c1 - c0) / 2
        for deg, away in ((CUT[0], 1), (CUT[1], -1)):
            put, lift = diagonal(deg), 0.0006 * away
            way = np.array(put(0, away, 0))
            for j in range(rows):
                for h in (0, 1):
                    xm, rm = c0 + (h + 0.5) * w, r0 + (j + 0.5) * pitch
                    s = _rounded(w - 0.0011, pitch - 0.0011, 0.0016, 2)
                    coils.flat(
                        "copper", s, lambda p, q: put(xm + p, lift, rm + q), face=way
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


def _cutaway(shells, axis="y"):
    """`shells` [(material, outline)] turned about the beam twice, whole and with a window, both stood up along `axis`."""
    whole, cut = Mesh(), Mesh()
    for m, o in shells:
        whole.lathe(m, o, steps=72)
        cut.lathe(m, o, 160, 405, 72)
    return _stand(whole, axis), _stand(cut, axis)


def klystron():
    """A klystron as in the textbooks (Carter, arXiv 1112.3209, Fig. 17): gun below, five cavities in a coil, collector on
    top, the wave taken off at the side. Sizes guessed."""
    ring = lambda x0, x1, r0, r1: [(x0, r0), (x1, r0), (x1, r1), (x0, r1)]
    nodes = {}
    low = Mesh().lathe("dark", ring(-0.92, -0.6, 0.0002, 0.25), steps=72)
    low.lathe("steel", ring(-0.6, -0.57, 0.0002, 0.28), steps=72)
    for k in range(16):
        a = 2 * math.pi * k / 16
        bolt(low, -0.57, 0.265 * math.cos(a), 0.265 * math.sin(a), 0.008, 1, "dark")
    nodes["tank"] = (_stand(low, "y"), (0, 0, 0))
    gun = [("ceramic", ring(-0.57, -0.4, 0.1, 0.115)), ("steel", ring(-0.4, -0.385, 0.03, 0.13))]
    w, c = _cutaway(gun)
    nodes["gun_whole"], nodes["gun_cut"] = (w, (0, 0, 0), "whole"), (c, (0, 0, 0), "cut")
    e = Mesh().lathe("steel", ring(-0.57, -0.49, 0.0002, 0.05), steps=40)
    e.lathe("yellow", [(-0.49, 0.0002), (-0.478, 0.0002), (-0.47, 0.05), (-0.49, 0.05)], steps=40)
    nodes["emitter"] = (_stand(e, "y"), (0, 0, 0), "cut")
    # the tube: a wall that widens to a cavity five times
    at = [-0.3, -0.16, 0.0, 0.16, 0.3]
    wall = [(-0.385, 0.018)]
    for x in at:
        wall += [(x - 0.03, 0.018), (x - 0.03, 0.075), (x + 0.03, 0.075), (x + 0.03, 0.018)]
    wall += [(0.4, 0.018), (0.4, 0.098), (-0.385, 0.098)]
    w, c = _cutaway([("copper", wall)])
    nodes["tube_whole"], nodes["tube_cut"] = (w, (0, 0, 0), "whole"), (c, (0, 0, 0), "cut")
    coils = [("blue", ring(-0.37 + i * 0.13, -0.26 + i * 0.13, 0.125, 0.22)) for i in range(5)]
    w, c = _cutaway(coils)
    nodes["coil_whole"], nodes["coil_cut"] = (w, (0, 0, 0), "whole"), (c, (0, 0, 0), "cut")
    beam = Mesh().lathe("beam", ring(-0.47, -0.2, 0.0002, 0.011), steps=20)
    for i, x in enumerate((-0.13, -0.04, 0.05, 0.14, 0.23, 0.32)):
        l = 0.034 - 0.004 * i
        beam.lathe("beam", ring(x - l, x + l, 0.0002, 0.011), steps=20)
    nodes["beam"] = (_stand(beam, "y"), (0, 0, 0), "cut")
    top = [("copper", [(0.42, 0.03), (0.5, 0.09), (0.86, 0.09), (0.86, 0.0002), (0.9, 0.0002), (0.9, 0.12), (0.48, 0.12), (0.42, 0.06)])]
    w, c = _cutaway(top)
    nodes["collector_whole"], nodes["collector_cut"] = (w, (0, 0, 0), "whole"), (c, (0, 0, 0), "cut")
    f = Mesh().lathe("steel", ring(0.4, 0.42, 0.018, 0.2), steps=64)
    for k in range(7):
        f.lathe("steel", ring(0.52 + k * 0.052, 0.526 + k * 0.052, 0.12, 0.15), 160, 405, 56)
    nodes["fins"] = (_stand(f, "y"), (0, 0, 0))
    out = Mesh().box("aluminium", (0.34, 0.3, -0.02), (0.34, 0.1, 0.18), 0.004)
    out.box("steel", (0.52, 0.3, -0.02), (0.02, 0.16, 0.24), 0.003)
    out.tube("hose_red", _curve([(-0.02, 0.86, -0.12), (-0.1, 0.8, -0.2), (-0.3, 0.3, -0.26), (-0.34, -0.5, -0.24), (-0.36, -0.9, -0.24)]), 0.014, 10)
    out.tube("hose_green", _curve([(-0.02, 0.56, -0.13), (-0.1, 0.5, -0.2), (-0.24, 0.1, -0.27), (-0.28, -0.5, -0.25), (-0.3, -0.9, -0.25)]), 0.014, 10)
    nodes["wave_out"] = (out, (0, 0, 0))
    return nodes


def pump():
    """A piece of pipe with a sputter ion pump under it (Baglin, arXiv 2601.11361): a flat steel box between two magnets,
    in it a comb of short tubes between titanium plates. Sizes guessed."""
    ring = lambda x0, x1, r0, r1: [(x0, r0), (x1, r0), (x1, r1), (x0, r1)]
    nodes = {}
    pipe = Mesh().lathe("steel", ring(-0.24, 0.24, 0.0235, 0.0254), steps=48)
    for s in (-1, 1):
        x = s * 0.2
        pipe.lathe("steel", ring(x - 0.011, x + 0.011, 0.0254, 0.05), steps=56)
        for k in range(8):
            a = 2 * math.pi * (k + 0.5) / 8
            bolt(pipe, x + 0.011, 0.04 * math.cos(a), 0.04 * math.sin(a), 0.0042, 1, "dark")
    neck = Mesh().lathe("steel", ring(-0.135, -0.02, 0.028, 0.031), steps=48)
    neck.lathe("steel", ring(-0.092, -0.07, 0.031, 0.056), steps=56)
    nodes["pipe"] = (_join(pipe, _stand(neck, "y")), (0, 0, 0))
    box = Mesh().box("steel", (0, -0.235, 0), (0.25, 0.2, 0.09), 0.004)
    nodes["box_whole"] = (box, (0, 0, 0), "whole")
    b = Mesh().box("steel", (0, -0.235, -0.043), (0.25, 0.2, 0.004), 0.001)
    b.box("steel", (0, -0.333, 0), (0.25, 0.004, 0.09), 0.001).box("steel", (0, -0.137, 0), (0.25, 0.004, 0.09), 0.001)
    for s in (-1, 1):
        b.box("steel", (s * 0.123, -0.235, 0), (0.004, 0.2, 0.09), 0.001)
    nodes["box_cut"] = (b, (0, 0, 0), "cut")
    comb = Mesh()
    for i in range(7):
        for j in range(5):
            o = Mesh().lathe("steel", ring(-0.014, 0.014, 0.0138, 0.0152), steps=24)
            _join(comb, _stand(o, "z", (-0.093 + i * 0.031, -0.297 + j * 0.031, 0)))
    nodes["comb"] = (comb, (0, 0, 0.05), "cut")
    plate = lambda z: Mesh().box("iron", (0, -0.235, z), (0.22, 0.165, 0.003), 0.0006)
    nodes["plate_back"] = (plate(-0.028), (0, 0, 0), "cut")
    nodes["plate_front"] = (plate(0.028), (0, 0, 0.13), "cut")
    for n, s in (("magnet_back", -1), ("magnet_front", 1)):
        m = Mesh().box("dark", (0, -0.235, s * 0.066), (0.23, 0.18, 0.034), 0.003)
        m.box("turquoise", (0, -0.235, s * 0.089), (0.27, 0.225, 0.01), 0.002)
        nodes[n] = (m, (0, 0, s * (0.22 if s > 0 else 0.06)))
    cable = Mesh().lathe("ceramic", ring(0.125, 0.16, 0.0002, 0.014), steps=28)
    k = Mesh()
    for m, ts in cable.t.items():
        for x in ts:
            k.tri(m, x + np.array([0, -0.2, 0]))
    k.tube("hose_red", _curve([(0.16, -0.2, 0), (0.2, -0.2, 0), (0.23, -0.25, 0.01), (0.24, -0.35, 0.02)]), 0.006, 10)
    nodes["cable"] = (k, (0, 0, 0))
    # the origin in the middle of it all, not in the pipe
    for mesh, *_ in nodes.values():
        for m, ts in mesh.t.items():
            mesh.t[m] = [x + np.array([0, 0.13, 0]) for x in ts]
    return nodes


def person():
    """A plain figure 1.7 m tall, to show how large the machine is: no face, no clothes in detail, the hands behind the
    back. It stands on the floor at the origin and looks towards the viewer. One surface round simple bodies that melt
    into each other, found on a grid and moved onto the true surface."""
    step, lo = 0.019, np.array([-0.34, -0.03, -0.3])
    n = (np.array([0.34, 1.76, 0.26]) - lo) // step + 2
    axes = [lo[i] + step * np.arange(int(n[i])) for i in range(3)]

    def rod(p, a, b, r, q):
        """How far `p` is from a rod from `a` to `b`, `r` thick at one end and `q` at the other"""
        a, b = np.array(a), np.array(b)
        t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        return np.linalg.norm(p - a - t[..., None] * (b - a), axis=-1) - r - t * (q - r)

    def egg(p, c, r):
        k = np.linalg.norm((p - np.array(c)) / r, axis=-1)
        return (k - 1) * k / (np.linalg.norm((p - np.array(c)) / np.square(r), axis=-1) + 1e-9)

    def melt(a, b, k):
        h = np.maximum(k - np.abs(a - b), 0) / k
        return np.minimum(a, b) - h * h * k / 4

    def far(p):
        d = melt(
            egg(p, (0, 1.245, 0), (0.158, 0.2, 0.104)),
            rod(p, (-0.135, 1.388, -0.012), (0.135, 1.388, -0.012), 0.054, 0.054),
            0.09,
        )
        d = melt(d, egg(p, (0, 1.06, 0.002), (0.136, 0.17, 0.095)), 0.08)
        d = melt(d, egg(p, (0, 0.93, -0.004), (0.163, 0.13, 0.112)), 0.08)
        d = melt(d, rod(p, (0, 1.4, -0.012), (0, 1.53, 0.004), 0.058, 0.05), 0.05)
        d = melt(d, egg(p, (0, 1.588, 0.014), (0.074, 0.112, 0.092)), 0.03)
        for s in (-1, 1):
            # one foot a little forward
            z = 0.035 * s
            leg = rod(p, (s * 0.083, 0.9, 0), (s * 0.098, 0.49, 0.012 + z), 0.088, 0.064)
            leg = melt(
                leg,
                rod(p, (s * 0.098, 0.49, 0.012 + z), (s * 0.108, 0.1, z - 0.01), 0.064, 0.05),
                0.04,
            )
            foot = rod(p, (s * 0.11, 0.045, z - 0.045), (s * 0.135, 0.03, z + 0.125), 0.045, 0.036)
            d = melt(d, melt(leg, foot, 0.04), 0.03)
            arm = rod(p, (s * 0.19, 1.372, -0.014), (s * 0.248, 1.105, -0.07), 0.052, 0.042)
            arm = melt(
                arm,
                rod(p, (s * 0.248, 1.105, -0.07), (s * 0.06, 0.93, -0.165), 0.042, 0.032),
                0.03,
            )
            d = melt(d, melt(arm, egg(p, (s * 0.02, 0.91, -0.17), (0.055, 0.04, 0.03)), 0.03), 0.055)
        # flat soles
        return np.maximum(d, -p[..., 1])

    g = np.stack(np.meshgrid(*axes, indexing="ij"), -1)
    v = far(g)
    cells = np.stack(
        [
            v[i : v.shape[0] - 1 + i, j : v.shape[1] - 1 + j, k : v.shape[2] - 1 + k]
            for i in (0, 1)
            for j in (0, 1)
            for k in (0, 1)
        ]
    )
    on = (cells.min(0) < 0) & (cells.max(0) >= 0)
    at = np.argwhere(on)
    points = lo + step * (at + 0.5)
    for _ in range(12):
        e = 1e-4
        d = far(points)
        slope = np.stack(
            [(far(points + e * u) - far(points - e * u)) / (2 * e) for u in np.eye(3)], -1
        )
        slope /= np.maximum(np.linalg.norm(slope, axis=1), 1e-6)[:, None]
        points = points - 0.8 * d[:, None] * slope
    place = -np.ones(on.shape, int)
    place[tuple(at.T)] = np.arange(len(at))
    m, tris = Mesh(), []
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        u, w = np.eye(3, dtype=int)[[b, c]]
        first = np.moveaxis(v, a, 0)[:-1] < 0
        cross = np.moveaxis(first != (np.moveaxis(v, a, 0)[1:] < 0), 0, a)
        inside = np.moveaxis(first, 0, a)
        for q in np.argwhere(cross):
            if min(q[b], q[c]) < 1:
                continue
            o = [place[tuple(x)] for x in (q - u - w, q - w, q, q - u)]
            if inside[tuple(q)]:
                tris += [(o[0], o[1], o[2]), (o[0], o[2], o[3])]
            else:
                tris += [(o[0], o[2], o[1]), (o[0], o[3], o[2])]
    m.tri("figure", points[np.array(tris)])
    return {"figure": (m, (0, 0, 0))}


def pieces():
    """{file: nodes}"""
    return {
        "steering-magnet": lambda: steering(0.085852, "DT8"),
        "quadrupole": lambda: quadrupole(0.168402, "DQ4"),
        "solenoid": lambda: drum(0.2, 111),
        "cavity": lambda: cavity(0.923462),
        "gun": lambda: gun(0.20917),
        "screen": screen,
        "gun-solenoids": lambda: gun_pair(0.13, 48),
        "pump": pump,
        "klystron": klystron,
        "person": person,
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
