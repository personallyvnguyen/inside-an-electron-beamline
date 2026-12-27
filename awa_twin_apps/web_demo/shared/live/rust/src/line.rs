//! The beamline: where its elements are and their fields.

use crate::knobs::*;
use crate::{C_MM_NS, FIELD};
use std::sync::OnceLock;

/// RF frequency [GHz], and its wave number [1/mm]
pub const GHZ: f64 = 1.3;
pub const K: f64 = 2.0 * std::f64::consts::PI * GHZ / C_MM_NS;
/// The largest on-axis field of the gun and of a linac [MV/m] at power 1
const GUN_MV: f64 = 80.0;
const LINAC_MV: f64 = 22.0;
/// The currents the solenoids' maps are for [A]
const SOL_A: [f64; 5] = [550.0, 440.0, 500.0, 500.0, 500.0];

/// How a map's fields depend on the distance from the axis
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind {
    /// from the on-axis Ez
    Gun,
    /// polynomials in r fitted to the 2D map
    Linac,
    /// from the on-axis Bz
    Solenoid,
}

/// A field map: `cols` coefficients at each of `n` nodes, `step` [mm] apart, one node's after another's
pub struct Map {
    pub n: usize,
    pub cols: usize,
    pub step: f64,
    pub v: Vec<f64>,
}

impl Map {
    pub fn length(&self) -> f64 {
        (self.n - 1) as f64 * self.step
    }
}

static OTHER_MAPS: OnceLock<Vec<u8>> = OnceLock::new();

/// Another machine's maps in place of the usual ones, in `maps.bin`'s form; before the first run
pub fn use_maps(v: Vec<u8>) {
    let _ = OTHER_MAPS.set(v);
}

/// The gun, SolBF, SolM, SolL1, SolL2 and SolL4, the linac
pub fn maps() -> &'static [Map] {
    static M: OnceLock<Vec<Map>> = OnceLock::new();
    M.get_or_init(|| {
        let f: Vec<f64> =
            OTHER_MAPS.get().map_or(&include_bytes!("maps.bin")[..], |v| v).chunks_exact(4).map(|b| f32::from_le_bytes([b[0], b[1], b[2], b[3]]) as f64).collect();
        let (mut i, mut res) = (0, vec![]);
        while i < f.len() {
            let (n, c, step) = (f[i] as usize, f[i + 1] as usize, f[i + 2]);
            let a = &f[i + 3..i + 3 + n * c];
            i += 3 + n * c;
            let cols: Vec<Vec<f64>> = if c > 1 {
                a.chunks_exact(n).map(|x| x.to_vec()).collect()
            } else {
                // the on-axis field and its first three derivatives
                let d = |x: &[f64]| -> Vec<f64> {
                    (0..n)
                        .map(|j| {
                            let (l, r) = (j.saturating_sub(1), (j + 1).min(n - 1));
                            (x[r] - x[l]) / ((r - l) as f64 * step)
                        })
                        .collect()
                };
                let (b1, b2);
                b1 = d(a);
                b2 = d(&b1);
                vec![a.to_vec(), b1.clone(), b2.clone(), d(&b2)]
            };
            let c = cols.len();
            let mut v = vec![0.0; n * c];
            for (k, x) in cols.iter().enumerate() {
                for j in 0..n {
                    v[j * c + k] = x[j];
                }
            }
            res.push(Map { n, cols: c, step, v });
        }
        res
    })
}

/// An element with a map, from `z0` [mm]
#[derive(Clone)]
pub struct Field {
    pub name: &'static str,
    pub kind: Kind,
    pub map: usize,
    pub z0: f64,
    /// [1/mm], the force on an electron of the field 1 of its map, over m c^2
    pub strength: f64,
    /// of the field at time 0 [rad]
    pub phase: f64,
    /// Its place's error: moved [mm] and turned about x and y [rad], about its map's `pivot` [mm]
    pub moved: [f64; 3],
    pub turned: [f64; 2],
}

/// A steering magnet: from `z0`, `length` [mm]; its field on an electron [1/mm]
#[derive(Clone)]
pub struct Trim {
    pub z0: f64,
    pub length: f64,
    pub kick: [f64; 2],
}

/// Zone 1's cavities {name, map's start [mm], power's knob, phase's knob}. A linac's 2D map starts 3.565 mm after its
/// element's 1D map, so that the fields' centres agree (lattices/README.md)
const NO_PHASE: usize = usize::MAX;
const CAVITIES: [(&str, f64, usize, usize); 7] = [
    ("Gun", 0.0, GUN_P, GUN_PHID),
    ("L1", 583.883 + 3.565, L1_P, L1_PHID),
    ("L2", 3250.883 + 3.565, L2_P, L2_PHID),
    ("L3", 4800.283 + 3.565, L3_P, NO_PHASE),
    ("L4", 6918.135 + 3.565, L4_P, NO_PHASE),
    ("L5", 8254.683 + 3.565, L5_P, NO_PHASE),
    ("L6", 9664.383 + 3.565, L6_P, NO_PHASE),
];
/// Zone 1's solenoids {name, map, map's start [mm], current's knob}
const SOLENOIDS: [(&str, usize, f64, usize); 5] = [
    ("SolBF", 1, -500.0, SOLBF),
    ("SolM", 2, 0.0, SOLM),
    ("SolL1", 3, 1567.052, SOLL1),
    ("SolL2", 4, 4088.002, SOLL2),
    ("SolL4", 4, 6123.05, SOLL4),
];
/// Zone 1's trims {start, length [mm], the x kick's knob (y's is the next)}
const TRIMS: [(f64, f64, usize); 7] = [
    (701.802, 38.1, DT1_X),
    (1635.252, 38.1, DT2_X),
    (4305.3, 38.1, DT3_X),
    (5848.35, 38.1, DT4_X),
    (7035.8, 38.1, DT5_X),
    (9791.7, 38.1, DT6_X),
    (11120.374, 85.852, DT7_X),
];
/// The screens' positions [mm]
pub const SCREENS: [(&str, f64); 6] = [
    ("YAG1", 2990.1388),
    ("YAG2", 6292.85),
    ("YAG3", 9525.0),
    ("YAG4", ZONE2),
    ("YAG5", ZONE2 + 5111.75),
    ("YAG7", ZONE2 + 6419.85),
];
/// Where zone 2 starts [mm]
pub const ZONE2: f64 = 11372.85;

/// An element of zone 2: its start from the zone's and its length [mm]
pub enum Two {
    /// the K1's knob
    Quad(f64, f64, usize),
    /// the x kick's knob (y's is the next)
    Kick(f64, f64, usize),
}

/// Zone 2's elements in order; drifts are what is between them
pub const TWO: [Two; 15] = [
    Two::Kick(598.424, 85.852, DT8_X),
    Two::Quad(831.85, 101.6, DQ1_K1),
    Two::Quad(1076.452, 101.6, DQ2_K1),
    Two::Quad(1460.5, 101.6, DQ3_K1),
    Two::Kick(1696.974, 85.852, DT9_X),
    Two::Kick(1925.574, 85.852, DT10_X),
    Two::Quad(2135.251, 168.402, DQ4_K1),
    Two::Quad(2398.649, 168.402, DQ5_K1),
    Two::Quad(2652.649, 168.402, DQ6_K1),
    Two::Quad(2925.699, 168.402, DQ7_K1),
    Two::Kick(4732.274, 85.852, DT12_X),
    Two::Quad(5295.9, 76.2, DQ8_K1),
    Two::Quad(5645.15, 76.2, DQ9_K1),
    Two::Kick(5792.724, 85.852, ET2_X),
    Two::Quad(5953.252, 76.2, DQ10_K1),
];

/// The bending magnet EEX_D1, which sends the beam into the side line to the screen EYG1: its entrance from zone 2's start, its
/// length, half its gap and the way from its exit to the screen [mm], its angle [rad] and its fringe integral, the twin's
pub struct Side {
    pub entrance: f64,
    pub length: f64,
    pub half_gap: f64,
    pub to_screen: f64,
    pub angle: f64,
    pub fringe: f64,
}
pub const SIDE: Side = Side { entrance: 3902.774, length: 300.0, half_gap: 25.0, to_screen: 1000.0, angle: 0.3490658503988659, fringe: 0.5 };

impl Side {
    /// One electron from the magnet's entrance to the screen: x, y [mm], ux, uy, uz [m c], t [mm/c], in the end along the bent
    /// line; the magnet's field bends the momentum `p` [m c] by its angle, towards +x. Exact between its two parallel
    /// faces, whose fringes push along y. None if it does not come out
    pub fn through(&self, v: &[f64; 6], p: f64) -> Option<[f64; 6]> {
        let (sin, cos) = self.angle.sin_cos();
        let across = v[2].hypot(v[4]);
        let u = (across * across + v[3] * v[3]).sqrt();
        let beta = u / (1.0 + u * u).sqrt();
        let (h0, h) = (sin / self.length, sin / self.length * p / across);
        let kick = |edge: f64| h * (edge - self.fringe * 2.0 * self.half_gap * h0 * (1.0 + edge.sin().powi(2)) / edge.cos()).tan();
        let mut slope = v[3] / across - kick(0.0) * v[1];
        let a = (v[2] / across).asin();
        let out = v[2] / across + self.length * h;
        if out.abs() >= 1.0 {
            return None;
        }
        let b = out.asin();
        let x = v[0] + (a.cos() - b.cos()) / h;
        let mut path = (b - a) / h;
        let mut y = v[1] + slope * path;
        slope -= kick(self.angle) * y;
        let d = b - self.angle;
        let w = x - self.length * (1.0 - cos) / sin;
        let l = (self.to_screen - w * sin) / d.cos();
        y += slope * l;
        path += l;
        let n = across * (1.0 + (v[3] / across).powi(2)).sqrt() / (1.0 + slope * slope).sqrt();
        Some([w * cos + l * d.sin(), y, n * d.sin(), n * slope, n * d.cos(), v[5] + path * (1.0 + slope * slope).sqrt() / beta])
    }
}

/// Zone 1's cavities and solenoids at the settings `k`, the cavities' crests at the phases `crest`
pub fn fields(k: &[f64], crest: &[f64; 7]) -> Vec<Field> {
    let mut res = vec![];
    for (i, &(name, z0, p, d)) in CAVITIES.iter().enumerate() {
        let peak = if i == 0 { GUN_MV } else { LINAC_MV };
        let turned = if i == 0 { [k[GUN_PITCH] * 1e-3, k[GUN_YAW] * 1e-3] } else { [0.0; 2] };
        res.push(Field {
            name,
            kind: if i == 0 { Kind::Gun } else { Kind::Linac },
            map: if i == 0 { 0 } else { 5 },
            z0,
            strength: -FIELD * peak * k[p].max(0.0).sqrt(),
            phase: crest[i] + if d == NO_PHASE { 0.0 } else { k[d].to_radians() },
            moved: [0.0; 3],
            turned,
        });
    }
    for (i, &(name, map, z0, c)) in SOLENOIDS.iter().enumerate() {
        res.push(Field {
            name,
            kind: Kind::Solenoid,
            map,
            z0,
            strength: -FIELD * C_MM_NS * k[c] / SOL_A[i],
            phase: 0.0,
            moved: [0.0; 3],
            turned: [0.0; 2],
        });
    }
    res
}

/// Zone 1's trims at the settings `k`
pub fn trims(k: &[f64]) -> Vec<Trim> {
    TRIMS
        .iter()
        .filter(|t| k[t.2] != 0.0 || k[t.2 + 1] != 0.0)
        .map(|&(z0, length, i)| Trim { z0, length, kick: kick(k, i, length) })
        .collect()
}

/// What a trim's integrated field [T mm] of the knobs `i`, `i` + 1 gives an electron a mm [m c / mm]: a positive one of x
/// steers it to -x, a positive one of y to +y, as RF-Track's
pub fn kick(k: &[f64], i: usize, length: f64) -> [f64; 2] {
    let f = -FIELD * C_MM_NS / length;
    [f * k[i], -f * k[i + 1]]
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Where the twin's RF-Track 2.7.3 puts single electrons on EYG1, [x mm, x' mrad, y, y', pc MeV] -> [x, y]; near the
    /// design momentum both are exact, further off its magnet is an expansion
    #[test]
    fn side_line() {
        let m = crate::MASS_MEV;
        for (v, want, within) in [
            ([0.0, 0.0, 0.0, 0.0, 60.0], [0.0, 0.0], 1e-6),
            ([1.0, 0.0, 0.0, 0.0, 60.0], [0.939693, 0.0], 1e-5),
            ([0.0, 1.0, 0.0, 0.0, 60.0], [1.364178, 0.0], 3e-4),
            ([0.0, 0.0, 1.0, 0.0, 60.0], [0.0, 0.667029], 1e-5),
            ([0.0, 0.0, 0.0, 1.0, 60.0], [0.0, 1.192365], 3e-4),
            ([0.0, 0.0, 0.0, 0.0, 60.6], [-4.126018, 0.0], 2e-3),
            ([0.0, 0.0, 0.0, 0.0, 57.0], [21.979708, 0.0], 3e-2),
        ] {
            let (a, b, u) = (v[1] * 1e-3, v[3] * 1e-3, v[4] / m);
            let z = u / (1.0f64 + a * a + b * b).sqrt();
            let r = SIDE.through(&[v[0], v[2], a * z, b * z, z, 0.0], 60.0 / m).unwrap();
            assert!((r[0] - want[0]).abs() < within && (r[1] - want[1]).abs() < within, "{v:?} {r:?} {want:?}");
            assert!((r[2].hypot(r[3]).hypot(r[4]) / u - 1.0).abs() < 1e-9);
        }
    }
}
