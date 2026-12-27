//! The beamline: where its elements are and their fields.

use crate::knobs::*;
use crate::{C_MM_NS, FIELD};
use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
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

/// A beamline with this one's elements, each at its own place and with its own field: what `machine()` tracks through
pub struct Machine {
    /// the gun's and the linacs' {name, map's start [mm], power's knob, phase's knob}, and their largest field at power 1 [MV/m]
    pub cavities: [(&'static str, f64, usize, usize); 7],
    pub peak: [f64; 7],
    /// {name, map, map's start [mm], current's knob}, and the currents their maps are for [A]
    pub solenoids: [(&'static str, usize, f64, usize); 5],
    pub amperes: [f64; 5],
    pub trims: [(f64, f64, usize); 7],
    /// zone 1 ends at the fourth
    pub screens: [(&'static str, f64); 6],
    pub two: Vec<Two>,
    pub side: Side,
    /// {where it begins [mm], its radius [mm]}: an electron farther from the axis is lost
    pub pipe: Vec<(f64, f64)>,
    /// parts that are not in their places: {`part()`'s number, x, y, z [mm], roll, pitch, yaw [rad]}
    pub offsets: Vec<(usize, [f64; 6])>,
    /// how each screen shows the beam: its middle's x and y [mm], and what it shows for 1 mm across and up
    pub shown: [[f64; 4]; 6],
    /// in place of the usual maps {which, map}
    maps: Vec<(usize, Vec<f64>, f64)>,
}

/// The maps' names in a machine file, in the order of `maps()`; the linacs' fields are fits to a 2D map and stay
const MAP_NAMES: [&str; 5] = ["Gun", "SolBF", "SolM", "SolL1", "SolL2"];
const QUADS: [&str; 10] = ["DQ1", "DQ2", "DQ3", "DQ4", "DQ5", "DQ6", "DQ7", "DQ8", "DQ9", "DQ10"];
const STEERS: [&str; 12] = ["DT1", "DT2", "DT3", "DT4", "DT5", "DT6", "DT7", "DT8", "DT9", "DT10", "DT12", "ET2"];
const TUBES: [&str; 11] = ["L1", "L2", "L3", "L4", "L5", "L6", "SolBF", "SolM", "SolL1", "SolL2", "SolL4"];
/// The pipe's radius if nothing else is said [mm] (the twin's `APERTURE_MM`)
pub const APERTURE: f64 = 60.0;

/// The number of a part that can be moved: 1 to 11 the linacs and solenoids, 101 to 110 the four-pole magnets, 201 to 212 the
/// steering magnets, 301 to 306 the screens
pub fn part(name: &str) -> Option<usize> {
    let at = |a: &[&str], first: usize| a.iter().position(|x| *x == name).map(|i| first + i);
    at(&TUBES, 1).or(at(&QUADS, 101)).or(at(&STEERS, 201)).or(at(&SCREENS.map(|s| s.0), 301))
}

/// The linac or solenoid of the number `i`
pub fn tube(i: usize) -> Option<&'static str> {
    TUBES.get(i.wrapping_sub(1)).copied()
}

impl Machine {
    /// The beamline as it is now
    fn today() -> Self {
        let mut peak = [LINAC_MV; 7];
        peak[0] = GUN_MV;
        Machine {
            cavities: CAVITIES,
            peak,
            solenoids: SOLENOIDS,
            amperes: SOL_A,
            trims: TRIMS,
            screens: SCREENS,
            two: TWO.to_vec(),
            side: SIDE,
            pipe: vec![(f64::MIN, APERTURE)],
            offsets: vec![],
            shown: [[0.0, 0.0, 1.0, 1.0]; 6],
            maps: vec![],
        }
    }

    /// From a machine file: text, one thing a line, `#` starts a comment. What it does not name is as today. Lengths in mm,
    /// from the cathode:
    ///
    /// ```text
    /// cavity L1 at 587.448 peak 22       the map's start, the largest field on the axis at power 1 [MV/m]
    /// solenoid SolM at 0 amperes 440     the map's start, the current of the map's field
    /// screen YAG1 at 2990.1388
    /// trim DT1 at 701.802 length 38.1
    /// quad DQ1 at 12204.7 length 101.6
    /// bend at 15275.624 length 300 angle 20 half_gap 25 fringe 0.5 to_screen 1000
    /// map SolM step 1 values 0.01 0.02 ...     the field on the axis, from the map's start: the gun's over its value at
    ///                                          the cathode times its peak, a solenoid's in T at the map's current
    ///                                          (below 0, as today's solenoids are)
    /// offset SolM x 0.3 y -0.1 z 0 roll 0 pitch 0.1 yaw -0.2     the part is not in its place [mm] and turned [mrad]: a linac
    ///                                          or solenoid about the start of its map, a magnet behind YAG4 about its middle
    /// offset YAG7 x 0.3 y 0 scale 1.02         a screen's middle, and what it shows for 1 mm (`scale_x`, `scale_y`: each way)
    /// pipe at 11372.85 radius 15               the pipe's radius from there on [mm]
    /// ```
    pub fn read(text: &str) -> Result<Self, String> {
        let mut m = Machine::today();
        for (n, line) in text.lines().enumerate() {
            let bad = |what: &str| format!("machine file, line {}: {what}", n + 1);
            let w: Vec<&str> = line.split('#').next().unwrap_or("").split_whitespace().collect();
            let Some(&kind) = w.first() else { continue };
            let named = kind != "bend" && kind != "pipe";
            let name = if named { *w.get(1).ok_or_else(|| bad("no name"))? } else { "" };
            let mut rest = w[if named { 2 } else { 1 }..].iter();
            let mut v: Vec<(&str, f64)> = vec![];
            let mut values = vec![];
            while let Some(k) = rest.next() {
                let mut number = || {
                    let x = rest.next().ok_or_else(|| bad(&format!("{k} has no number")))?;
                    x.parse::<f64>().ok().filter(|x| x.is_finite()).ok_or_else(|| bad(&format!("{x} is no number")))
                };
                if *k == "values" {
                    while rest.len() > 0 {
                        let x = rest.next().unwrap();
                        values.push(x.parse::<f64>().ok().filter(|x| x.is_finite()).ok_or_else(|| bad(&format!("{x} is no number")))?);
                    }
                } else {
                    v.push((k, number()?));
                }
            }
            let known: &[&str] = match kind {
                "cavity" => &["at", "peak"],
                "solenoid" => &["at", "amperes"],
                "screen" => &["at"],
                "trim" | "quad" => &["at", "length"],
                "bend" => &["at", "length", "angle", "half_gap", "fringe", "to_screen"],
                "map" => &["step"],
                "offset" if name.contains("YAG") => &["x", "y", "scale", "scale_x", "scale_y"],
                "offset" => &["x", "y", "z", "roll", "pitch", "yaw"],
                "pipe" => &["at", "radius"],
                _ => return Err(bad(&format!("{kind} is not known"))),
            };
            if let Some((k, _)) = v.iter().find(|(k, _)| !known.contains(k)) {
                return Err(bad(&format!("{k} does not belong to a {kind}")));
            }
            if let Some((k, _)) = v.iter().find(|(k, x)| matches!(*k, "peak" | "amperes" | "length" | "step" | "half_gap" | "to_screen" | "radius" | "scale" | "scale_x" | "scale_y") && *x <= 0.0) {
                return Err(bad(&format!("{k} must be more than 0")));
            }
            let put = |k: &str, to: &mut f64| {
                if let Some((_, x)) = v.iter().find(|(n, _)| *n == k) {
                    *to = *x;
                }
            };
            let none = || bad(&format!("there is no {kind} {name}"));
            match kind {
                "offset" => {
                    let i = part(name).ok_or_else(none)?;
                    if i > 300 {
                        let s = &mut m.shown[i - 301];
                        put("x", &mut s[0]);
                        put("y", &mut s[1]);
                        put("scale", &mut s[2]);
                        put("scale", &mut s[3]);
                        put("scale_x", &mut s[2]);
                        put("scale_y", &mut s[3]);
                    } else {
                        let mut o = [0.0; 6];
                        for (o, k) in o.iter_mut().zip(["x", "y", "z", "roll", "pitch", "yaw"]) {
                            put(k, o);
                        }
                        for a in &mut o[3..] {
                            *a *= 1e-3;
                        }
                        m.offsets.retain(|x| x.0 != i);
                        m.offsets.push((i, o));
                    }
                }
                "pipe" => {
                    let (mut at, mut r) = (0.0, f64::NAN);
                    put("at", &mut at);
                    put("radius", &mut r);
                    if !(r > 0.0) {
                        return Err(bad("the pipe has no radius"));
                    }
                    if at <= 0.0 {
                        at = f64::MIN;
                    }
                    m.pipe.retain(|p| p.0 != at);
                    m.pipe.push((at, r));
                    m.pipe.sort_by(|a, b| a.0.total_cmp(&b.0));
                }
                "cavity" => {
                    let i = m.cavities.iter().position(|c| c.0 == name).ok_or_else(none)?;
                    put("at", &mut m.cavities[i].1);
                    put("peak", &mut m.peak[i]);
                }
                "solenoid" => {
                    let i = m.solenoids.iter().position(|c| c.0 == name).ok_or_else(none)?;
                    put("at", &mut m.solenoids[i].2);
                    put("amperes", &mut m.amperes[i]);
                }
                "screen" => {
                    let i = m.screens.iter().position(|c| c.0 == name).ok_or_else(none)?;
                    // zone 2's places are from the fourth screen: they stay where they are when it moves
                    let was = m.zone2();
                    put("at", &mut m.screens[i].1);
                    let d = was - m.zone2();
                    m.side.entrance += d;
                    for e in &mut m.two {
                        match e {
                            Two::Quad(z, _, _) | Two::Kick(z, _, _) => *z += d,
                        }
                    }
                }
                "trim" => {
                    let i = NAMES.iter().position(|x| x.strip_suffix("_strength_x") == Some(name)).ok_or_else(none)?;
                    let (z2, mut at) = (m.zone2(), f64::NAN);
                    put("at", &mut at);
                    if let Some(t) = m.trims.iter_mut().find(|t| t.2 == i) {
                        put("at", &mut t.0);
                        put("length", &mut t.1);
                    } else if let Some(Two::Kick(z, l, _)) = m.two.iter_mut().find(|e| matches!(e, Two::Kick(_, _, j) if *j == i)) {
                        if at.is_finite() {
                            *z = at - z2;
                        }
                        put("length", l);
                    }
                }
                "quad" => {
                    let i = QUADS.iter().position(|x| *x == name).ok_or_else(none)?;
                    let (z2, mut at) = (m.zone2(), f64::NAN);
                    put("at", &mut at);
                    if let Some(Two::Quad(z, l, _)) = m.two.iter_mut().filter(|e| matches!(e, Two::Quad(..))).nth(i) {
                        if at.is_finite() {
                            *z = at - z2;
                        }
                        put("length", l);
                    }
                }
                "bend" => {
                    let mut at = m.zone2() + m.side.entrance;
                    put("at", &mut at);
                    m.side.entrance = at - m.zone2();
                    put("length", &mut m.side.length);
                    put("half_gap", &mut m.side.half_gap);
                    put("fringe", &mut m.side.fringe);
                    put("to_screen", &mut m.side.to_screen);
                    let mut angle = m.side.angle.to_degrees();
                    put("angle", &mut angle);
                    if !(0.1..80.0).contains(&angle) {
                        return Err(bad("the bend's angle must be 0.1 to 80 degrees"));
                    }
                    m.side.angle = angle.to_radians();
                }
                _ => {
                    let i = MAP_NAMES.iter().position(|x| *x == name).ok_or_else(none)?;
                    let mut step = f64::NAN;
                    put("step", &mut step);
                    if !(step > 0.0) || values.len() < 4 {
                        return Err(bad("a map needs its step and at least 4 values"));
                    }
                    if i == 0 && values[0] == 0.0 {
                        return Err(bad("the gun's field at the cathode is 0"));
                    }
                    m.maps.retain(|x| x.0 != i);
                    m.maps.push((i, std::mem::take(&mut values), step));
                }
            }
        }
        // the tracker goes through them in order
        if m.screens.windows(2).any(|s| s[0].1 >= s[1].1) || m.screens[0].1 <= 0.0 {
            return Err("machine file: the screens are not one after another".into());
        }
        let ends: Vec<(f64, f64)> = m.two.iter().map(|e| match e { Two::Quad(z, l, _) | Two::Kick(z, l, _) => (*z, z + l) }).collect();
        if ends[0].0 < 0.0 || ends.windows(2).any(|e| e[0].1 > e[1].0 + 1e-6) {
            return Err("machine file: the elements after the fourth screen overlap or have changed places".into());
        }
        Ok(m)
    }

    /// The pipe's radius at `z` [mm]
    #[inline]
    pub fn radius(&self, z: f64) -> f64 {
        self.pipe.iter().rev().find(|p| p.0 <= z).map_or(APERTURE, |p| p.1)
    }

    /// Where zone 2 starts: the fourth screen
    pub fn zone2(&self) -> f64 {
        self.screens[3].1
    }
}

static MACHINE: OnceLock<Machine> = OnceLock::new();
static OTHER_MACHINE: AtomicBool = AtomicBool::new(false);

/// The beamline that is tracked: today's, or `use_machine()`'s
pub fn machine() -> &'static Machine {
    MACHINE.get_or_init(Machine::today)
}

/// Another beamline from now on; once, before the first run
pub fn use_machine(text: &str) -> Result<(), String> {
    MACHINE.set(Machine::read(text)?).map_err(|_| "a machine is in use already".to_string())?;
    OTHER_MACHINE.store(true, Relaxed);
    Ok(())
}

/// Neither another beamline nor other maps are in use
pub fn is_usual() -> bool {
    OTHER_MAPS.get().is_none() && !OTHER_MACHINE.load(Relaxed)
}

/// The slope of `x`, whose values are `step` apart
fn slopes(x: &[f64], step: f64) -> Vec<f64> {
    let n = x.len();
    (0..n)
        .map(|j| {
            let (l, r) = (j.saturating_sub(1), (j + 1).min(n - 1));
            (x[r] - x[l]) / ((r - l) as f64 * step)
        })
        .collect()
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
                let d = |x: &[f64]| slopes(x, step);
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
        for (i, a, step) in &machine().maps {
            let d = |x: &[f64]| slopes(x, *step);
            let (b1, b2) = (d(a), d(&d(a)));
            let cols = [a.clone(), b1, b2.clone(), d(&b2)];
            res[*i] = Map { n: a.len(), cols: 4, step: *step, v: (0..a.len()).flat_map(|j| cols.iter().map(move |x| x[j]).collect::<Vec<_>>()).collect() };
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
    /// the x kick's knob
    pub knob: usize,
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
#[derive(Clone)]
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
    let m = machine();
    for (i, &(name, z0, p, d)) in m.cavities.iter().enumerate() {
        let turned = if i == 0 { [k[GUN_PITCH] * 1e-3, k[GUN_YAW] * 1e-3] } else { [0.0; 2] };
        res.push(Field {
            name,
            kind: if i == 0 { Kind::Gun } else { Kind::Linac },
            map: if i == 0 { 0 } else { 5 },
            z0,
            strength: -FIELD * m.peak[i] * k[p].max(0.0).sqrt(),
            phase: crest[i] + if d == NO_PHASE { 0.0 } else { k[d].to_radians() },
            moved: [0.0; 3],
            turned,
        });
    }
    for (i, &(name, map, z0, c)) in m.solenoids.iter().enumerate() {
        res.push(Field {
            name,
            kind: Kind::Solenoid,
            map,
            z0,
            strength: -FIELD * C_MM_NS * k[c] / m.amperes[i],
            phase: 0.0,
            moved: [0.0; 3],
            turned: [0.0; 2],
        });
    }
    res
}

/// Zone 1's trims at the settings `k`
pub fn trims(k: &[f64]) -> Vec<Trim> {
    machine()
        .trims
        .iter()
        .filter(|t| k[t.2] != 0.0 || k[t.2 + 1] != 0.0)
        .map(|&(z0, length, i)| Trim { knob: i, z0, length, kick: kick(k, i, length) })
        .collect()
}

/// What a trim's integrated field [T mm] of the knobs `i`, `i` + 1 gives an electron a mm [m c / mm]: a positive one of x
/// steers it to -x, a positive one of y to +y, as RF-Track's
pub fn kick(k: &[f64], i: usize, length: f64) -> [f64; 2] {
    let f = -FIELD * C_MM_NS / length;
    [f * k[i], -f * k[i + 1]]
}

/// The x kick's knob of the steering magnet of the number `i` (`part()`)
pub fn steer(i: usize) -> Option<usize> {
    let name = STEERS.get(i.wrapping_sub(201))?;
    NAMES.iter().position(|x| x.strip_suffix("_strength_x") == Some(name))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_crooked_machine() {
        let m = Machine::read("offset SolM x 0.3 yaw -0.2\noffset YAG7 x 1 scale 1.02\npipe at 0 radius 20\npipe at 11372.85 radius 15\noffset ET2 roll 1").unwrap();
        assert!(m.offsets == vec![(8, [0.3, 0.0, 0.0, 0.0, 0.0, -0.2e-3]), (212, [0.0, 0.0, 0.0, 1e-3, 0.0, 0.0])]);
        assert!(m.shown[5] == [1.0, 0.0, 1.02, 1.02] && m.radius(-1.0) == 20.0 && m.radius(12000.0) == 15.0);
        assert!(steer(212) == Some(ET2_X) && steer(201) == Some(DT1_X) && part("DQ10") == Some(110) && tube(8) == Some("SolM"));
        for bad in ["offset Gun x 1", "offset YAG1 z 1", "offset SolM scale 2", "pipe at 3", "pipe radius -1", "offset DT11 x 1"] {
            assert!(Machine::read(bad).is_err(), "{bad}");
        }
    }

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

    #[test]
    fn a_machine_file() {
        // today's beamline written out is today's beamline
        let m = Machine::read("# nothing\ncavity L1 at 587.448 peak 22\nquad DQ1 at 12204.7 length 101.6\nbend at 15275.624 angle 20").unwrap();
        let t = Machine::today();
        assert!((m.cavities[1].1 - t.cavities[1].1).abs() < 1e-9 && (m.side.entrance - t.side.entrance).abs() < 1e-9 && (m.side.angle - t.side.angle).abs() < 1e-12);
        assert!(m.two.iter().zip(&t.two).all(|(a, b)| match (a, b) {
            (Two::Quad(a, b, c), Two::Quad(x, y, z)) | (Two::Kick(a, b, c), Two::Kick(x, y, z)) => (a - x).abs() < 1e-9 && b == y && c == z,
            _ => false,
        }));
        // the fourth screen moves, and nothing behind it
        let m = Machine::read("screen YAG4 at 11400\nmap SolM step 2 values 0 1 2 1 0").unwrap();
        let at = |m: &Machine| match m.two[1] { Two::Quad(z, _, _) | Two::Kick(z, _, _) => z + m.zone2() };
        assert!((at(&m) - at(&t)).abs() < 1e-9 && m.maps[0].0 == 2 && m.maps[0].1.len() == 5);
        for bad in ["cavity L9 at 3", "cavity L1 at x", "cavity L1 at", "solenoid SolM length 3", "screen YAG1 at 7000", "map Gun step 1 values 0 1 2 3",
            "map Gun values 1 1 1 1", "magnet X at 3", "quad DQ1 at 13000", "cavity L1 peak -2", "bend angle 0", "screen"] {
            assert!(Machine::read(bad).is_err(), "{bad}");
        }
    }
}
