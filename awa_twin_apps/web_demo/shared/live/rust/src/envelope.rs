//! The quickest calculation of the beamline: no macroparticles, only the bunch cut into slices one behind another, each with
//! its place, energy and size. It reads the same machine (`line`) and the same settings (`knobs`) as the tracker and answers in
//! well under a millisecond, with exact slopes by the settings if asked (`dual`). For a first look and for a search; the
//! tracker (`track`) then decides.
//!
//! A slice's electrons are round about their middle. Their places come from a disk on the cathode, their directions from the
//! heat of the emission. In fields that grow evenly with r each part goes its own way, so few rays say all: `RAYS` rays that
//! leave the cathode at rest at different radii, and one that leaves the axis with the rms push of the heat (and of the
//! magnetic field on the cathode). The rays also feel what the solenoids' field does not do evenly with r.
//! Rays are seen in the frame that turns with the solenoids' field (Larmor's). The push between electrons is that of uniform
//! cylinders, one a slice, each with its own radius, and of their images behind the cathode; on a slice only what grows evenly
//! with r is taken. (What does not, taken from a disk that stays uniform, made the emittance half too large and the ranking of
//! settings worse: a real bunch smooths its edge.)

use crate::dual::Num;
use crate::knobs::*;
use crate::line::{self, machine, Two, K};
use crate::track::crests;
use crate::{C_MM_NS, C_MM_PS, FIELD, MASS_MEV};
use std::sync::OnceLock;

/// The slices, a usual number
pub const SLICES: usize = 12;
const RAYS: usize = 3;
/// The rays and the heat's
const LANES: usize = RAYS + 1;
/// Gauss's places and weights for them on 0 to 1, in the square of the radius over the disk's
const PLACE: [f64; RAYS] = [0.1127016653792583, 0.5, 0.8872983346207417];
const WEIGHT: [f64; RAYS] = [5.0 / 18.0, 8.0 / 18.0, 5.0 / 18.0];
/// What a charge of 1 pC does to an electron 1 mm away, over m c^2 [1/mm]
const COULOMB: f64 = 8.9875517923e-6 / MASS_MEV;
const TWO_P: f64 = 60.0 / MASS_MEV;
const PHOTON_EV: f64 = 4.73;
/// The pipe, as the tracker's [mm]
const APERTURE: f64 = 60.0;

/// The bunch at a screen
#[derive(Clone, Copy)]
pub struct Beam<T> {
    /// the part of the electrons that is still there
    pub kept: T,
    pub x: [T; 2],
    /// rms sizes [mm] and normalized rms emittances [mm mrad]
    pub size: [T; 2],
    pub emittance: [T; 2],
    /// <x p> [mm m c]
    pub tilt: [T; 2],
    /// the same without what the slices do differently: the mean of the slices' own
    pub slice: [T; 2],
    /// rms [ps], mean kinetic energy [MeV], rms spread [keV]
    pub length: T,
    pub energy: T,
    pub spread: T,
}

#[derive(Clone)]
pub struct Answer<T> {
    /// at the machine's six screens
    pub at: [Beam<T>; 6],
    /// the largest rms size on the way before the fourth screen, and behind it [mm]
    pub widest: [T; 2],
    /// z [mm], rms size x, y [mm], normalized rms emittance x, y [mm mrad], mean kinetic energy [MeV] on the way, if wanted
    pub way: Vec<[f64; 6]>,
}

/// How a run is made
#[derive(Clone, Copy)]
pub struct Options {
    pub push: bool,
    /// the push behind the fourth screen as well
    pub after_yag4: bool,
    pub way: bool,
    /// the pipe's radius [mm], beyond which electrons are lost, their middle's place counted; 0: only the tracker's 60 mm and
    /// only by the size. A slice counts as a round Gaussian; what is lost is not cut out of its size
    pub pipe: f64,
    /// end the run as soon as more than this part of the electrons is lost on the pipe before the fourth screen (what is lost
    /// stays lost, so no setting that would keep them is given up); 1: never. Then every number behind is 0 and `kept` too
    pub stop: f64,
    /// the first time step [mm/c] and its growth a mm/c in the gun
    pub first: f64,
    pub growth: f64,
}

impl Default for Options {
    fn default() -> Self {
        Options { push: true, after_yag4: false, way: false, pipe: 0.0, stop: 1.0, first: 0.12, growth: 0.05 }
    }
}

/// Integrals along the axis over one step of the way behind the gun
struct Step {
    z0: f64,
    z1: f64,
    /// pairs of solenoids: which two, the integrals of B B and of B B''
    pairs: Vec<(usize, usize, f64, f64)>,
    turns: Vec<(usize, f64)>,
    /// a linac: which, and the integrals of its columns 0, 3, 4, 6, 7 with cos and sin about the step's middle
    linacs: Vec<(usize, [[f64; 2]; 5])>,
    /// the push between electrons is given here for this length of the way
    push: f64,
    screen: Option<usize>,
    trim: Option<usize>,
}

/// What a machine's runs share
struct Plan {
    /// the gun's field, and its integral from the cathode
    gun: Vec<[f64; 2]>,
    gun_per: f64,
    /// where the calculation goes over from steps in time to steps in place
    from: f64,
    /// pairs of solenoids before that: integrals from the cathode of B B and B B'', a mm apart; and of each B
    pairs: Vec<(usize, usize, Vec<[f64; 2]>)>,
    turns: Vec<(usize, Vec<f64>)>,
    /// each solenoid's field on the cathode
    cathode: [f64; 5],
    steps: Vec<Step>,
}

/// A map's column at a place from its start, 0 outside
fn at(m: &line::Map, z: f64, c: usize) -> f64 {
    let q = z / m.step;
    if q < 0.0 || q > (m.n - 1) as f64 {
        return 0.0;
    }
    let j = (q as usize).min(m.n - 2);
    let (a, b) = (m.v[j * m.cols + c], m.v[(j + 1) * m.cols + c]);
    a + (q - j as f64) * (b - a)
}

/// The integrals of f from a to b, by Simpson's rule in pieces of about half a mm
fn integral<const N: usize>(a: f64, b: f64, f: impl Fn(f64) -> [f64; N]) -> [f64; N] {
    let n = (((b - a) / 0.5).ceil() as usize).max(1) * 2;
    let h = (b - a) / n as f64;
    let mut s = [0.0; N];
    for i in 0..=n {
        let w = h / 3.0 * if i == 0 || i == n { 1.0 } else if i % 2 == 1 { 4.0 } else { 2.0 };
        let v = f(a + i as f64 * h);
        for k in 0..N {
            s[k] += w * v[k];
        }
    }
    s
}

fn plan() -> &'static Plan {
    static P: OnceLock<Plan> = OnceLock::new();
    P.get_or_init(|| {
        let (m, maps) = (machine(), line::maps());
        let g = &maps[0];
        let mut gun = vec![[0.0; 2]; g.n];
        for j in 0..g.n {
            let v = g.v[j * g.cols];
            gun[j] = [v, if j == 0 { 0.0 } else { gun[j - 1][1] + 0.5 * g.step * (v + gun[j - 1][0]) }];
        }
        let from = g.length() + 8.0;
        let sol = |i: usize, z: f64, c: usize| at(&maps[m.solenoids[i].1], z - m.solenoids[i].2, c);
        let span = |i: usize| (m.solenoids[i].2, m.solenoids[i].2 + maps[m.solenoids[i].1].length());
        let near = |i: usize, a: f64, b: f64| span(i).0 < b && span(i).1 > a;
        // B B'' by parts, so that a map's kinks do no harm
        let two = |i: usize, j: usize, a: f64, b: f64| {
            let [bb, dd] = integral(a, b, |z| [sol(i, z, 0) * sol(j, z, 0), sol(i, z, 1) * sol(j, z, 1)]);
            let e = |z: f64| 0.5 * (sol(i, z, 0) * sol(j, z, 1) + sol(j, z, 0) * sol(i, z, 1));
            [bb, e(b) - e(a) - dd]
        };
        let n = from as usize + 40;
        let (mut pairs, mut turns) = (vec![], vec![]);
        for i in 0..5 {
            if !near(i, 0.0, n as f64) {
                continue;
            }
            let mut v = vec![0.0; n + 1];
            for z in 0..n {
                v[z + 1] = v[z] + integral(z as f64, z as f64 + 1.0, |z| [sol(i, z, 0)])[0];
            }
            turns.push((i, v));
            for j in i..5 {
                if near(j, 0.0, n as f64) {
                    let mut v = vec![[0.0; 2]; n + 1];
                    for z in 0..n {
                        let d = two(i, j, z as f64, z as f64 + 1.0);
                        v[z + 1] = [v[z][0] + d[0], v[z][1] + d[1]];
                    }
                    pairs.push((i, j, v));
                }
            }
        }
        // the way behind the gun: cut at every screen, linac and steering magnet
        let end = m.zone2();
        let mut cuts: Vec<f64> = vec![from, end];
        cuts.extend(m.screens[..3].iter().map(|s| s.1));
        cuts.extend(m.trims.iter().map(|t| t.0 + 0.5 * t.1));
        let l = maps[5].length();
        for c in &m.cavities[1..] {
            cuts.extend([c.1, c.1 + l]);
        }
        cuts.retain(|z| *z >= from && *z <= end);
        cuts.sort_by(f64::total_cmp);
        cuts.dedup_by(|a, b| (*a - *b).abs() < 1e-6);
        let mut steps = vec![];
        for w in cuts.windows(2) {
            let middle = 0.5 * (w[0] + w[1]);
            let linac = m.cavities[1..].iter().any(|c| c.1 < middle && c.1 + l > middle);
            let solenoid = (0..5).any(|i| near(i, w[0], w[1]));
            let most = if linac { 17.0 } else if solenoid { 40.0 } else { 120.0 };
            let mut z = w[0];
            while z < w[1] - 1e-6 {
                let d = most.min(0.06 * z);
                let d = (w[1] - z) / ((w[1] - z) / d).ceil();
                let (a, b) = (z, if z + d > w[1] - 1e-6 { w[1] } else { z + d });
                let mut s = Step { z0: a, z1: b, pairs: vec![], turns: vec![], linacs: vec![], push: 0.0, screen: None, trim: None };
                for i in 0..5 {
                    if near(i, a, b) {
                        s.turns.push((i, integral(a, b, |z| [sol(i, z, 0)])[0]));
                        for j in i..5 {
                            if near(j, a, b) {
                                let [x, y] = two(i, j, a, b);
                                s.pairs.push((i, j, x, y));
                            }
                        }
                    }
                }
                for (i, c) in m.cavities.iter().enumerate().skip(1) {
                    if c.1 < b && c.1 + l > a {
                        let o = 0.5 * (a + b);
                        let v = integral::<10>(a, b, |z| {
                            let (sin, cos) = (K * (z - o)).sin_cos();
                            std::array::from_fn(|k| at(&maps[5], z - c.1, [0, 3, 4, 6, 7][k / 2]) * if k % 2 == 0 { cos } else { sin })
                        });
                        s.linacs.push((i, std::array::from_fn(|k| [v[2 * k], v[2 * k + 1]])));
                    }
                }
                s.trim = m.trims.iter().position(|t| (t.0 + 0.5 * t.1 - a).abs() < 1e-6);
                s.screen = m.screens[..4].iter().position(|t| (t.1 - b).abs() < 1e-6);
                steps.push(s);
                z = b;
            }
        }
        // the push for groups of steps, given at the step in their middle
        let mut i = 0;
        while i < steps.len() {
            let far = steps[i].z0 + (0.08 * steps[i].z0).min(170.0);
            let mut j = i + 1;
            while j < steps.len() && steps[j].z1 < far && steps[j - 1].screen.is_none() {
                j += 1;
            }
            let (a, b) = (steps[i].z0, steps[j - 1].z1);
            let o = (i..j).min_by(|p, q| {
                let d = |k: &usize| (0.5 * (steps[*k].z0 + steps[*k].z1) - 0.5 * (a + b)).abs();
                d(p).total_cmp(&d(q))
            });
            steps[o.unwrap()].push = b - a;
            i = j;
        }
        Plan { gun, gun_per: 1.0 / g.step, from, pairs, turns, cathode: std::array::from_fn(|i| sol(i, 0.0, 0)), steps }
    })
}

/// The plan in words of a file (JSON), for the same calculation elsewhere, such as on a graphics card
pub fn plan_text() -> String {
    let (p, m) = (plan(), machine());
    let steps: Vec<String> = p.steps.iter().map(|s| format!(
        "{{\"z0\":{},\"z1\":{},\"push\":{},\"screen\":{},\"trim\":{},\"pairs\":[{}],\"turns\":[{}],\"linacs\":[{}]}}",
        s.z0, s.z1, s.push, s.screen.map_or(-1, |i| i as i32), s.trim.map_or(-1, |i| i as i32),
        s.pairs.iter().map(|p| format!("[{},{},{:e},{:e}]", p.0, p.1, p.2, p.3)).collect::<Vec<_>>().join(","),
        s.turns.iter().map(|t| format!("[{},{:e}]", t.0, t.1)).collect::<Vec<_>>().join(","),
        s.linacs.iter().map(|l| format!("[{},{:?}]", l.0, l.1)).collect::<Vec<_>>().join(","),
    )).collect();
    format!(
        "{{\"gun\":{:?},\"gun_per\":{},\"from\":{},\"near_pairs\":[{}],\"near_turns\":[{}],\"cathode\":{:?},\"crests\":{:?},\"cavities\":{:?},\"solenoids\":{:?},\"trims\":{:?},\"steps\":[{}]}}",
        p.gun, p.gun_per, p.from,
        p.pairs.iter().map(|(i, j, v)| format!("[{i},{j},{v:?}]")).collect::<Vec<_>>().join(","),
        p.turns.iter().map(|(i, v)| format!("[{i},{v:?}]")).collect::<Vec<_>>().join(","),
        p.cathode, crests(),
        m.cavities.iter().zip(m.peak).map(|(c, p)| (-FIELD * p, c.2, if c.3 < COUNT { c.3 as i32 } else { -1 })).map(|c| [c.0, c.1 as f64, c.2 as f64]).collect::<Vec<_>>(),
        m.solenoids.iter().zip(m.amperes).map(|(s, a)| [-FIELD * C_MM_NS / a, s.3 as f64]).collect::<Vec<_>>(),
        m.trims.iter().map(|t| [t.1, t.2 as f64]).collect::<Vec<_>>(),
        steps.join(",")
    )
}

/// How many steps in place there are, and how many of them ask for the push
pub fn steps() -> (usize, usize) {
    let s = &plan().steps;
    (s.len(), s.iter().filter(|s| s.push > 0.0).count())
}

/// A table of numbers a mm apart (or `per`) at `z`
#[inline(always)]
fn read<T: Num, const N: usize>(v: &[[f64; N]], per: f64, z: T) -> [T; N] {
    let q = z * per;
    let j = (q.v().max(0.0) as usize).min(v.len() - 2);
    let w = (q - j as f64).max(T::of(0.0)).min(T::of(1.0));
    std::array::from_fn(|k| w * (v[j + 1][k] - v[j][k]) + v[j][k])
}

/// The bunch: one number a slice, the rays `LANES` a slice
#[derive(Clone)]
struct Slices<T, const S: usize> {
    /// charge [pC]
    q: [T; S],
    /// place [mm] and time [mm/c]
    z: [T; S],
    t: [T; S],
    /// momentum along the flight [m c]
    u: [T; S],
    r: [[T; LANES]; S],
    p: [[T; LANES]; S],
    /// the middle's place across and momentum, x and y in the turning frame, and the frame's angle
    c: [[T; 2]; S],
    d: [[T; 2]; S],
    turned: [T; S],
}

/// The push on each slice across, over r, and along the flight, [1/mm], the magnetic part at the slice's speed taken off
struct Push<T, const S: usize> {
    across: [T; S],
    along: [T; S],
}

/// The field of a uniform disk, added up along its axis from 0 to h radii: fits to the exact integrals (rms 7 percent of it for
/// the thinnest disk, whose edge is sharp, under 1 percent for thick ones). Across over r as h grows: t (A0 + A1 s + A2 s^2),
/// each a polynomial in t^2, t = h / sqrt(1 + h^2), s the square of r over the radius; along: what is on the axis, plus
/// a like sum of |t|
const ACROSS: [[f64; 4]; 3] = [[0.315847, -0.560407, 1.112190, -0.620952], [-0.292512, 3.072724, -6.356229, 3.595107], [0.549368, -4.356233, 8.424066, -4.640824]];
const ALONG: [[f64; 4]; 3] = [[-0.026421, 0.069678, -0.071821, 0.025736], [0.234615, -0.710466, 0.399674, -0.021045], [-0.345660, 0.351445, 0.079982, -0.158877]];

/// Those sums at the distance `h` from a face (both in the source's radius), their mean over a disk with the square `s` of its
/// radius: what grows evenly with r across, and along
#[inline(always)]
fn face<T: Num>(h: T, s: T) -> (T, T) {
    // values and slopes worked out once: a `Dual` then needs only two products a slope
    let (x, q) = (h.v(), s.v());
    let i = 1.0 / (x * x + 1.0).sqrt();
    let t = x * i;
    let (n, a, sign) = (t.abs(), x.abs(), if x < 0.0 { -1.0 } else { 1.0 });
    let t2 = t * t;
    let dt = i * i * i;
    const fn mix(c: &[[f64; 4]; 3], w: [f64; 3], k: usize) -> [f64; 4] {
        [c[k][0] * w[k], c[k][1] * w[k], c[k][2] * w[k], c[k][3] * w[k]]
    }
    const A: [[f64; 4]; 3] = [mix(&ACROSS, [1.0, 2.0 / 3.0, 0.5], 0), mix(&ACROSS, [1.0, 2.0 / 3.0, 0.5], 1), mix(&ACROSS, [1.0, 2.0 / 3.0, 0.5], 2)];
    const B: [[f64; 4]; 3] = [mix(&ALONG, [1.0, 0.5, 1.0 / 3.0], 0), mix(&ALONG, [1.0, 0.5, 1.0 / 3.0], 1), mix(&ALONG, [1.0, 0.5, 1.0 / 3.0], 2)];
    // the coefficients at this s, and their slopes by it
    let c = |c: &[[f64; 4]; 3], m: usize| c[0][m] + q * (c[1][m] + q * c[2][m]);
    let d = |c: &[[f64; 4]; 3], m: usize| c[1][m] + 2.0 * q * c[2][m];
    let (a0, a1, a2, a3) = (c(&A, 0), c(&A, 1), c(&A, 2), c(&A, 3));
    let (b0, b1, b2, b3) = (c(&B, 0), c(&B, 1), c(&B, 2), c(&B, 3));
    let across = t * (((a3 * t2 + a2) * t2 + a1) * t2 + a0);
    let along = (a - x * t - i) * 0.5 + n * (((b3 * n + b2) * n + b1) * n + b0);
    let across_h = dt * (((7.0 * a3 * t2 + 5.0 * a2) * t2 + 3.0 * a1) * t2 + a0);
    let along_h = 0.5 * (sign - t) + sign * dt * (((4.0 * b3 * n + 3.0 * b2) * n + 2.0 * b1) * n + b0);
    let across_s = t * (((d(&A, 3) * t2 + d(&A, 2)) * t2 + d(&A, 1)) * t2 + d(&A, 0));
    let along_s = n * (((d(&B, 3) * n + d(&B, 2)) * n + d(&B, 1)) * n + d(&B, 0));
    (h.known(s, across, across_h, across_s), h.known(s, along, along_h, along_s))
}

/// How near each slice has come to the pipe: the least of its way to it over its rms size, and how far out its middle was
/// then, over that and the size
#[derive(Clone)]
struct Near<T, const S: usize>([[T; 2]; S]);

impl<T: Num, const S: usize> Near<T, S> {
    /// Slice `j` with its middle `x`, `y` and its rms size squared, the mean of both directions, in a pipe of radius `pipe`
    #[inline(always)]
    fn pass(&mut self, j: usize, x: T, y: T, size2: T, pipe: f64) {
        let c = (x * x + y * y + 1e-12).sqrt();
        let i = (size2 + 1e-12).sqrt().inv();
        let d = (-c + pipe) * i;
        if d.v() < self.0[j][0].v() {
            self.0[j] = [d, c / (c + i.inv())];
        }
    }

    /// The part of each slice that is lost: exact for a Gaussian on the axis, a half-plane's for one far out, mixed between
    fn lost(&self) -> [T; S] {
        self.0.map(|[d, w]| {
            let axis = if d.v() > 0.0 { (-(d * d) * 0.5).exp() } else { T::of(1.0) };
            let edge = if d.v() < -20.0 { T::of(1.0) } else { ((d * 1.702).exp() + 1.0).inv() };
            axis + w * (edge - axis)
        })
    }
}

impl<T: Num, const S: usize> Slices<T, S> {
    /// Twice the mean square across of a slice, the radius squared of the disk like it
    #[inline(always)]
    fn radius2(&self, j: usize) -> T {
        let r = &self.r[j];
        (r[0] * r[0] * WEIGHT[0] + r[1] * r[1] * WEIGHT[1] + r[2] * r[2] * WEIGHT[2] + r[3] * r[3] * 2.0) * 2.0
    }

    /// The push between electrons: `ends` the places of each slice's head and tail, `part` how much of it has left the cathode
    #[inline(never)]
    fn push(&self, ends: &[[T; 2]; S], part: &[T; S], u: T, image: bool) -> Push<T, S> {
        let g = (u * u + 1.0).sqrt();
        let beta = u / g;
        let zero = T::of(0.0);
        let mut res = Push { across: [zero; S], along: [zero; S] };
        // each slice's radius squared, and the magnetic part's share at its speed: of the bunch, and of its image, which
        // flies the other way
        let (mut r2, mut with, mut against) = ([zero; S], [zero; S], [zero; S]);
        for j in 0..S {
            r2[j] = self.radius2(j);
            let b = beta * self.u[j] / (self.u[j] * self.u[j] + 1.0).sqrt();
            with[j] = -b + 1.0;
            against[j] = -b - 1.0;
        }
        for i in 0..S {
            if part[i].v() <= 0.0 {
                continue;
            }
            let ir2 = r2[i].inv();
            let ir = ir2.sqrt();
            let scale = g * ir;
            let [head, tail] = ends[i];
            let thick = (head - tail).max(T::of(1e-6)) * scale;
            let amp = self.q[i] * part[i] * ir2 * (4.0 * COULOMB) / thick;
            let side = amp * ir * g;
            // the mean over a target slice's own disk
            let (mut near, mut out) = ([zero; S], [zero; S]);
            for j in 0..S {
                let s = r2[j] * ir2;
                near[j] = s.min(T::of(1.0));
                out[j] = s.max(T::of(1.0)).inv();
            }
            // the image's field is the bunch's own at the place mirrored, its push across the other way
            let mut add = |sign: f64, share: &[T; S]| {
                for j in 0..S {
                    let z = self.z[j] * sign;
                    let (xa, za) = face((z - tail) * scale, near[j]);
                    let (xb, zb) = face((z - head) * scale, near[j]);
                    res.across[j] += side * out[j] * share[j] * (xa - xb);
                    res.along[j] += amp * (za - zb);
                }
            };
            add(1.0, &with);
            if image {
                add(-1.0, &against);
            }
        }
        res
    }

    /// The bunch's numbers from the slices' own second moments {x x, x p, p p} for x and y, middles {x, p}, times and energies
    fn beam(&self, two: &[[[T; 3]; 2]; S], mid: &[[[T; 2]; 2]; S], kept: T) -> Beam<T> {
        let zero = T::of(0.0);
        let mut n = zero;
        for q in self.q {
            n += q;
        }
        let w = self.q.map(|q| q / n);
        let mut b = Beam { kept, x: [zero; 2], size: [zero; 2], emittance: [zero; 2], tilt: [zero; 2], slice: [zero; 2], length: zero, energy: zero, spread: zero };
        for a in 0..2 {
            let (mut m, mut s, mut own) = ([zero; 2], [zero; 3], zero);
            for j in 0..S {
                m[0] += w[j] * mid[j][a][0];
                m[1] += w[j] * mid[j][a][1];
            }
            for j in 0..S {
                let (x, p, v) = (mid[j][a][0] - m[0], mid[j][a][1] - m[1], two[j][a]);
                s[0] += w[j] * (v[0] + x * x);
                s[1] += w[j] * (v[1] + x * p);
                s[2] += w[j] * (v[2] + p * p);
                own += w[j] * (v[0] * v[2] - v[1] * v[1]).max(T::of(1e-18)).sqrt();
            }
            b.x[a] = m[0];
            b.size[a] = s[0].sqrt();
            b.emittance[a] = (s[0] * s[2] - s[1] * s[1]).max(T::of(1e-18)).sqrt() * 1e3;
            b.tilt[a] = s[1];
            b.slice[a] = own * 1e3;
        }
        let e = self.u.map(|u| (u * u + 1.0).sqrt());
        // the mean and the variance along the bunch, each slice's own width by the slope at it
        let along = |v: &[T; S]| {
            let mut m = zero;
            for j in 0..S {
                m += w[j] * v[j];
            }
            let mut s = zero;
            for j in 0..S {
                let (a, c) = (j.saturating_sub(1), (j + 1).min(S - 1));
                let gap = (w[a] + w[c]) * 0.5 + if c - a == 2 { w[j] } else { zero };
                let own = (v[c] - v[a]) / gap * w[j];
                s += w[j] * ((v[j] - m) * (v[j] - m) + own * own * (1.0 / 12.0));
            }
            (m, s.sqrt())
        };
        let (g, dg) = along(&e);
        b.energy = (g - 1.0) * MASS_MEV;
        b.spread = dg * (MASS_MEV * 1e3);
        b.length = along(&self.t).1 * (1.0 / C_MM_PS);
        b
    }
}

/// The time [mm/c] by which the part `y` of the electrons has left: `bunch::plateau`'s, in closed form
fn leaves<T: Num>(length: T, rise: T, y: f64) -> T {
    let (y, sign) = if y < 0.5 { (1.0 - 2.0 * y, -1.0) } else { (2.0 * y - 1.0, 1.0) };
    let a = rise.max(T::of(1e-3)).inv() * 4.0;
    let x = a * length * 0.5;
    // ln(1 + e^x)
    let all = if x.v() > 30.0 { x } else { (x.exp() + 1.0).ln() };
    let v = all * (1.0 - y);
    let l = if v.v() > 30.0 { v } else { (v.exp() - 1.0).max(T::of(1e-12)).ln() };
    (length * 0.5 - l / a) * (sign * C_MM_PS)
}

/// The bunch at the fourth screen: each slice's own second moments {x x, x x', x' x'} and middles {x, x'}, x and y, its charge
/// and what turns a K1 into its focusing, and the way before
#[derive(Clone)]
pub struct Front<T: Num, const S: usize> {
    b: Slices<T, S>,
    pub moments: [[[T; 3]; 2]; S],
    pub mids: [[[T; 2]; 2]; S],
    /// one over each slice's momentum
    pub slope: [T; S],
    near: Near<T, S>,
    lost: [T; S],
    pub at: [Beam<T>; 6],
    pub widest: [T; 2],
    pub way: Vec<[f64; 6]>,
}

impl<T: Num, const S: usize> Front<T, S> {
    pub fn charge(&self) -> &[T; S] {
        &self.b.q
    }
}

/// One run at the settings `k` (`knobs`)
pub fn run<T: Num, const S: usize>(k: &[T], o: Options) -> Answer<T> {
    let f = front::<T, S>(k, o);
    if o.stop < 1.0 && f.at[3].kept.v() == 0.0 {
        return Answer { at: f.at, widest: f.widest, way: f.way };
    }
    behind(k, o, f)
}

/// From the cathode to the fourth screen: nine tenths of a run's time. Behind it only the magnets there matter
pub fn front<T: Num, const S: usize>(k: &[T], o: Options) -> Front<T, S> {
    let (m, plan, crest) = (machine(), plan(), crests());
    let (zero, one) = (T::of(0.0), T::of(1.0));
    let mut way = vec![];
    // the bunch on the cathode, its slices thinner at the ends
    let cut = |j: usize| {
        let x = j as f64 / S as f64;
        0.35 * x + 0.65 * 0.5 * (1.0 - (std::f64::consts::PI * x).cos())
    };
    let faces: [T; S] = std::array::from_fn(|j| if j == 0 { leaves(k[LASER_LENGTH], k[LASER_RISE], 0.003) } else { leaves(k[LASER_LENGTH], k[LASER_RISE], cut(j)) });
    let last = leaves(k[LASER_LENGTH], k[LASER_RISE], 0.997);
    let left: [T; S] = std::array::from_fn(|j| leaves(k[LASER_LENGTH], k[LASER_RISE], 0.5 * (cut(j) + cut(j + 1))));
    let excess = (-k[WORK_FUNCTION] + PHOTON_EV).max(T::of(1e-6)) * (1e-6 / MASS_MEV);
    let round = ((k[LASER_SCALE_X] * k[LASER_SCALE_X] + k[LASER_SCALE_Y] * k[LASER_SCALE_Y]) * 0.5).sqrt();
    let rms = k[LASER_SIGMA] * round;
    let stretch = [k[LASER_SCALE_X] / round, k[LASER_SCALE_Y] / round];
    let sol: [T; 5] = std::array::from_fn(|i| k[m.solenoids[i].3] * (-FIELD * C_MM_NS / m.amperes[i]));
    let mut b0 = zero;
    for i in 0..5 {
        b0 += sol[i] * plan.cathode[i];
    }
    let turning = b0 * rms * 0.5;
    let heat = (excess * (1.0 / 3.0) + turning * turning).sqrt();
    let offset = [k[LASER_X], k[LASER_Y]];
    let mut b = Slices::<T, S> {
        q: std::array::from_fn(|j| k[CHARGE] * (cut(j + 1) - cut(j))),
        z: [zero; S],
        t: left,
        u: [(excess * 2.0).sqrt() * (0.8 * 2.0 / 3.0); S],
        r: std::array::from_fn(|_| std::array::from_fn(|i| if i < RAYS { rms * (2.0 * PLACE[i].sqrt()) } else { zero })),
        p: [[zero, zero, zero, heat]; S],
        c: [offset; S],
        d: [[-(b0 * offset[1] * 0.5), b0 * offset[0] * 0.5]; S],
        turned: [zero; S],
    };
    let cavity: [T; 7] = std::array::from_fn(|i| k[m.cavities[i].2].max(zero).sqrt() * (-FIELD * m.peak[i]));
    let phase: [T; 7] = std::array::from_fn(|i| if m.cavities[i].3 < COUNT { k[m.cavities[i].3] * (std::f64::consts::PI / 180.0) + crest[i] } else { T::of(crest[i]) });
    let lean = [k[GUN_YAW] * 1e-3, -(k[GUN_PITCH] * 1e-3)];
    let mut widest = [zero; 2];
    let mut lost = [zero; S];
    let mut near = Near([[T::of(40.0), zero]; S]);
    // 1. through the gun, step by step in time
    let start = faces[0].v();
    let mut time = start;
    let mut push = Push { across: [zero; S], along: [zero; S] };
    let mut count = 0;
    loop {
        let mean = b.z.iter().zip(&b.q).map(|(z, q)| z.v() * q.v()).sum::<f64>() / k[CHARGE].v();
        if mean >= plan.from || count > 1500 {
            break;
        }
        let dt = (o.first + o.growth * (time - start)).min(6.0);
        let end = time + dt;
        // each slice's own step, from its emission, and half of its flight
        let d: [T; S] = std::array::from_fn(|j| if left[j].v() >= end { zero } else if left[j].v() > time { -left[j] + end } else { T::of(dt) });
        let mut h = [zero; S];
        for j in 0..S {
            if d[j].v() > 0.0 {
                h[j] = d[j] * 0.5 / (b.u[j] * b.u[j] + 1.0).sqrt();
                b.z[j] += h[j] * b.u[j];
                for i in 0..LANES {
                    b.r[j][i] += h[j] * b.p[j][i];
                }
                for a in 0..2 {
                    b.c[j][a] += h[j] * b.d[j][a];
                }
            }
        }
        if o.push {
            // where the slices' faces are now: the root of the way grows evenly with the time since the emission
            let now = time + 0.5 * dt;
            let root: [T; S] = std::array::from_fn(|j| b.z[j].max(zero).sqrt());
            let mut face = [zero; S];
            for j in 0..S {
                if faces[j].v() >= now {
                    continue;
                }
                let on = |j: usize| left[j].v() < now;
                let s = if j == 0 {
                    if !on(0) { continue }
                    if on(1) { root[0] + (root[0] - root[1]) * ((left[0] - faces[0]) / (left[1] - left[0])) } else { root[0] * ((-faces[0] + now) / (-left[0] + now)) }
                } else if on(j) {
                    root[j] + (root[j - 1] - root[j]) * ((left[j] - faces[j]) / (left[j] - left[j - 1]))
                } else {
                    root[j - 1] * ((-faces[j] + now) / (-left[j - 1] + now))
                };
                face[j] = s * s;
            }
            let ends: [[T; 2]; S] = std::array::from_fn(|j| {
                [face[j], if j + 1 < S { face[j + 1] } else if last.v() < now && left[S - 1].v() < now {
                    let s = (root[S - 1] - (root[S - 2] - root[S - 1]) * ((last - left[S - 1]) / (left[S - 1] - left[S - 2]))).max(zero);
                    s * s
                } else { zero }]
            });
            let part: [T; S] = std::array::from_fn(|j| {
                let to = if j + 1 < S { faces[j + 1] } else { last };
                if ends[j][0].v() <= 0.0 { zero } else { ((-faces[j] + now) / (to - faces[j])).min(one) }
            });
            let (mut u, mut n) = (zero, T::of(1e-30));
            for j in 0..S {
                if d[j].v() > 0.0 {
                    u += b.q[j] * b.u[j];
                    n += b.q[j];
                }
            }
            let u = u / n;
            // the images are far when the bunch is ten times its width away
            let image = (b.z[S - 1].v() * (1.0 + u.v() * u.v()).sqrt()) < 5.0 * rms.v().max(b.r[S / 2][RAYS - 1].v());
            push = b.push(&ends, &part, u, image);
        }
        for j in 0..S {
            if d[j].v() <= 0.0 {
                continue;
            }
            let (u, z) = (b.u[j], b.z[j]);
            let half = (h[j] * u).max(T::of(1e-4));
            let (za, zb) = ((z - half).max(zero), z + half);
            let per = (zb - za).inv();
            let (ga, gb) = (read(&plan.gun, plan.gun_per, za), read(&plan.gun, plan.gun_per, zb));
            let (sin, cos) = ((-(d[j] * 0.5) + end) * K + phase[0]).turn();
            let ez = cavity[0] * cos * (gb[1] - ga[1]) * per;
            let er = cavity[0] * cos * (gb[0] - ga[0]) * per * (-0.5);
            let bt = -(cavity[0] * sin * (gb[1] - ga[1]) * per * (0.5 * K));
            let along = ez + push.along[j];
            // the speed in the middle of the step
            let u1 = u + along * d[j] * 0.5;
            let g = (u1 * u1 + 1.0).sqrt();
            let beta = u1 / g;
            let (mut bb, mut cc, mut turn) = (zero, zero, zero);
            for (i, l, v) in &plan.pairs {
                let (x, y) = (read(v, 1.0, za), read(v, 1.0, zb));
                let s = sol[*i] * sol[*l] * if i == l { 1.0 } else { 2.0 };
                bb += s * (y[0] - x[0]);
                cc += s * (y[1] - x[1]);
            }
            for (i, v) in &plan.turns {
                let q = za.v() as usize;
                let q = q.min(v.len() - 2);
                turn += sol[*i] * (v[q + 1] - v[q]);
            }
            let even = er - beta * bt - bb * per / g * 0.25;
            // the cavity's part that grows with r^3 is in its middle field's bend; the solenoids'
            let cubic = cc * per / g * 0.125;
            for i in 0..LANES {
                let r = b.r[j][i];
                let f = if i < RAYS { even + cubic * r * r } else { even };
                b.p[j][i] += d[j] * (f + push.across[j]) * r;
            }
            let dc = [b.c[j][0], b.c[j][1]];
            for a in 0..2 {
                b.d[j][a] += d[j] * (even * (dc[a] - lean[a] * z) + lean[a] * ez);
            }
            b.turned[j] -= d[j] * turn / g * 0.5;
            b.u[j] += along * d[j];
            let h = d[j] * 0.5 / (b.u[j] * b.u[j] + 1.0).sqrt();
            b.z[j] += h * b.u[j];
            for i in 0..LANES {
                b.r[j][i] += h * b.p[j][i];
            }
            for a in 0..2 {
                b.c[j][a] += h * b.d[j][a];
            }
            if b.z[j].v() < 0.0 {
                // pulled back to the cathode
                lost[j] = one;
                b.z[j] = zero;
                b.u[j] = b.u[j].abs();
            }
        }
        time = end;
        count += 1;
        if o.way {
            way.push(b.on_the_way(mean, &stretch, |j| b.z[j].v() > 0.0));
        }
    }
    // each on its own to the same place, `t` from here on the time at which it is there
    for j in 0..S {
        let d = -b.z[j] + plan.from;
        let g = (b.u[j] * b.u[j] + 1.0).sqrt();
        b.t[j] = d * g / b.u[j] + time;
        let mut bb = zero;
        let (za, zb) = (b.z[j], T::of(plan.from));
        for (i, l, v) in &plan.pairs {
            let (x, y) = (read(v, 1.0, za), read(v, 1.0, zb));
            bb += sol[*i] * sol[*l] * (y[0] - x[0]) * if i == l { 1.0 } else { 2.0 };
        }
        let h = d * 0.5 / b.u[j];
        for i in 0..LANES {
            b.r[j][i] += h * b.p[j][i];
            b.p[j][i] -= bb / b.u[j] * 0.25 * b.r[j][i];
            b.r[j][i] += h * b.p[j][i];
        }
        for a in 0..2 {
            b.c[j][a] += h * b.d[j][a];
            b.d[j][a] -= bb / b.u[j] * 0.25 * b.c[j][a];
            b.c[j][a] += h * b.d[j][a];
        }
        b.z[j] = T::of(plan.from);
    }
    // 2. on to the fourth screen, step by step in place
    let mut g: [T; S] = std::array::from_fn(|j| (b.u[j] * b.u[j] + 1.0).sqrt());
    let nothing = Beam { kept: zero, x: [zero; 2], size: [zero; 2], emittance: [zero; 2], tilt: [zero; 2], slice: [zero; 2], length: zero, energy: zero, spread: zero };
    let mut at = [nothing; 6];
    let steer = |i: usize, l: f64| line_kick(k, i, l);
    let mut looked = 0;
    let mut moments = [[[zero; 3]; 2]; S];
    let mut mids = [[[zero; 2]; 2]; S];
    for s in &plan.steps {
        let half = 0.5 * (s.z1 - s.z0);
        if let Some(i) = s.trim {
            let (_, l, i) = m.trims[i];
            if k[i].v() != 0.0 || k[i + 1].v() != 0.0 {
                let f = steer(i, l);
                for j in 0..S {
                    let (sin, cos) = b.turned[j].turn();
                    b.d[j][0] += (f[0] * cos + f[1] * sin) * l;
                    b.d[j][1] += (f[1] * cos - f[0] * sin) * l;
                }
            }
        }
        for j in 0..S {
            let h = b.u[j].inv() * half;
            for i in 0..LANES {
                b.r[j][i] += h * b.p[j][i];
            }
            for a in 0..2 {
                b.c[j][a] += h * b.d[j][a];
            }
            b.t[j] += h * g[j];
        }
        if s.push > 0.0 {
            let mut w = zero;
            for j in 0..S {
                w += b.radius2(j) * b.q[j];
            }
            let w = (w / k[CHARGE]).sqrt() * 0.5;
            widest[0] = widest[0].max(w);
            looked += 1;
            if o.stop < 1.0 && o.pipe > 0.0 && looked % 4 == 0 {
                let (l, mut a) = (near.lost(), 0.0);
                for j in 0..S {
                    a += b.q[j].v() * l[j].v();
                }
                if a > o.stop * k[CHARGE].v() {
                    let slope = [one; S];
                    return Front { b, moments, mids: [[[T::of(1e3); 2]; 2]; S], slope, near, lost: [one; S], at: [nothing; 6], widest, way };
                }
            }
            for j in 0..S {
                let r2 = b.radius2(j);
                if o.pipe > 0.0 {
                    near.pass(j, b.c[j][0], b.c[j][1], r2 * 0.25, o.pipe);
                } else if r2.v() > APERTURE * APERTURE {
                    lost[j] = lost[j].max(-(r2.inv() * (APERTURE * APERTURE)) + 1.0);
                }
            }
        }
        if o.push && s.push > 0.0 {
            // all at the time of the middle one, their places behind and before it
            let (mut u, mut t) = (zero, zero);
            for j in 0..S {
                u += b.q[j] * b.u[j];
                t += b.q[j] * b.t[j];
            }
            let (u, t) = (u / k[CHARGE], t / k[CHARGE]);
            let beta = u / (u * u + 1.0).sqrt();
            b.z = std::array::from_fn(|j| (t - b.t[j]) * beta);
            let f = b.push(&b.ends(), &[one; S], u, false);
            let mut c = [zero; 2];
            for j in 0..S {
                for a in 0..2 {
                    c[a] += b.q[j] * b.c[j][a];
                }
            }
            let c = c.map(|c| c / k[CHARGE]);
            for j in 0..S {
                let d = g[j] / b.u[j] * s.push;
                for i in 0..LANES {
                    b.p[j][i] += d * f.across[j] * b.r[j][i];
                }
                for a in 0..2 {
                    b.d[j][a] += d * f.across[j] * (b.c[j][a] - c[a]);
                }
                g[j] += f.along[j] * s.push;
            }
        }
        // the solenoids' push the same for all but for their momenta
        let (mut bb, mut cc, mut turn) = (zero, zero, zero);
        for &(i, l, x, y) in &s.pairs {
            let f = sol[i] * sol[l] * if i == l { 1.0 } else { 2.0 };
            bb += f * x;
            cc += f * y;
        }
        for &(i, x) in &s.turns {
            turn += sol[i] * x;
        }
        let on = s.linacs.iter().any(|c| cavity[c.0].v() != 0.0);
        for j in 0..S {
            let mut even = zero;
            let mut cubic = zero;
            if on {
                let beta = b.u[j] / g[j];
                for (i, c) in &s.linacs {
                    let (sin, cos) = (b.t[j] * K + phase[*i]).turn();
                    let wave = |c: &[f64; 2]| cos * c[0] - sin * c[1];
                    let other = |c: &[f64; 2]| sin * c[0] + cos * c[1];
                    let f = cavity[*i];
                    g[j] += f * wave(&c[0]);
                    even += f * (wave(&c[1]) / beta + other(&c[3]));
                    cubic += f * (wave(&c[2]) / beta + other(&c[4]));
                }
            }
            let u = (g[j] * g[j] - 1.0).max(T::of(1e-6)).sqrt();
            let mean = ((b.u[j] + u) * 0.5).inv();
            even -= bb * mean * 0.25;
            cubic += cc * mean * 0.125;
            b.turned[j] -= turn * mean * 0.5;
            b.u[j] = u;
            let h = u.inv() * half;
            for i in 0..LANES {
                let r = b.r[j][i];
                let f = if i < RAYS { even + cubic * r * r } else { even };
                b.p[j][i] += f * r;
                b.r[j][i] += h * b.p[j][i];
            }
            for a in 0..2 {
                b.d[j][a] += even * b.c[j][a];
                b.c[j][a] += h * b.d[j][a];
            }
            b.t[j] += h * g[j];
        }
        if o.way {
            way.push(b.on_the_way(s.z1, &stretch, |_| true));
        }
        if let Some(i) = s.screen {
            for j in 0..S {
                let (r, p) = (&b.r[j], &b.p[j]);
                let (mut v, w) = ([zero; 3], [r[RAYS] * r[RAYS], r[RAYS] * p[RAYS], p[RAYS] * p[RAYS]]);
                for i in 0..RAYS {
                    v[0] += r[i] * r[i] * (0.5 * WEIGHT[i]);
                    v[1] += r[i] * p[i] * (0.5 * WEIGHT[i]);
                    v[2] += p[i] * p[i] * (0.5 * WEIGHT[i]);
                }
                let (sin, cos) = b.turned[j].turn();
                let (c, d) = (b.c[j], b.d[j]);
                mids[j] = [[c[0] * cos - c[1] * sin, d[0] * cos - d[1] * sin], [c[0] * sin + c[1] * cos, d[0] * sin + d[1] * cos]];
                for a in 0..2 {
                    let f = stretch[a] * stretch[a];
                    moments[j][a] = std::array::from_fn(|n| v[n] * f + w[n]);
                }
            }
            if o.pipe > 0.0 {
                let l = near.lost();
                lost = std::array::from_fn(|j| lost[j].max(l[j]));
            }
            at[i] = b.beam(&moments, &mids, b.left(&lost));
        }
    }
    // 3. behind it: thick four-pole magnets, each slice's moments with its own energy
    let slope: [T; S] = std::array::from_fn(|j| b.u[j].inv());
    for j in 0..S {
        for a in 0..2 {
            let v = &mut moments[j][a];
            v[1] = v[1] * slope[j];
            v[2] = v[2] * slope[j] * slope[j];
            mids[j][a][1] = mids[j][a][1] * slope[j];
        }
    }
    Front { b, moments, mids, slope, near, lost, at, widest, way }
}

/// From the fourth screen to the last, with the magnets of `k` there
pub fn behind<T: Num, const S: usize>(k: &[T], o: Options, f: Front<T, S>) -> Answer<T> {
    let m = machine();
    let (zero, one) = (T::of(0.0), T::of(1.0));
    let steer = |i: usize, l: f64| line_kick(k, i, l);
    let Front { b, mut moments, mut mids, slope, mut near, mut lost, mut at, mut widest, mut way } = f;
    let end = m.screens[5].1 - m.zone2();
    let five = m.screens[4].1 - m.zone2();
    let pushed = o.push && o.after_yag4;
    let mut z = 0.0;
    let mut e = 0;
    let gap = 50.0;
    let mut given = 0.0;
    while z < end - 1e-9 {
        // the next place where something changes
        let mut to = if z < five - 1e-9 { five } else { end };
        let mut what = None;
        while e < m.two.len() {
            let (Two::Quad(a, l, _) | Two::Kick(a, l, _)) = &m.two[e];
            if z >= a + l - 1e-9 {
                e += 1;
                continue;
            }
            if z < a - 1e-9 {
                to = to.min(*a);
            } else {
                what = Some(&m.two[e]);
                to = to.min(a + l);
            }
            break;
        }
        if pushed || o.way {
            to = to.min(z + gap);
        }
        let l = to - z;
        for j in 0..S {
            let mut maps = [[one, T::of(l), zero]; 2];
            match what {
                Some(Two::Quad(_, _, i)) if k[*i].v() != 0.0 || std::mem::size_of::<T>() > 8 => {
                    let q = k[*i] * slope[j] * (1e-6 * TWO_P);
                    for (a, q) in [(0, q), (1, -q)] {
                        // cos and sin of sqrt(q) l, or cosh and sinh, as one series
                        let x = -(q * (l * l));
                        let (mut c, mut s, mut n) = (one, one, one);
                        for i in 1..9 {
                            n = n * x * (1.0 / (2 * i * (2 * i - 1)) as f64);
                            c += n;
                            s += n * (1.0 / (2 * i + 1) as f64);
                        }
                        maps[a] = [c, s * l, -(q * s * l)];
                    }
                }
                Some(Two::Kick(_, n, i)) if k[*i].v() != 0.0 || k[*i + 1].v() != 0.0 => {
                    let f = steer(*i, *n);
                    for a in 0..2 {
                        let d = f[a] * slope[j] * l;
                        mids[j][a][0] += d * (0.5 * l);
                        mids[j][a][1] += d;
                    }
                }
                _ => (),
            }
            for a in 0..2 {
                let [c, s, d] = maps[a];
                let [x, y, w] = moments[j][a];
                moments[j][a] = [c * c * x + c * s * y * 2.0 + s * s * w, c * d * x + (c * c + s * d) * y + s * c * w, d * d * x + d * c * y * 2.0 + c * c * w];
                let [x, y] = mids[j][a];
                mids[j][a] = [c * x + s * y, d * x + c * y];
            }
        }
        z = to;
        let (mut wx, mut wy) = (zero, zero);
        if o.pipe > 0.0 {
            for j in 0..S {
                near.pass(j, mids[j][0][0], mids[j][1][0], (moments[j][0][0] + moments[j][1][0]) * 0.5, o.pipe);
            }
        }
        for j in 0..S {
            wx += moments[j][0][0] * b.q[j];
            wy += moments[j][1][0] * b.q[j];
        }
        let (wx, wy) = ((wx / k[CHARGE]).max(zero).sqrt(), (wy / k[CHARGE]).max(zero).sqrt());
        widest[1] = widest[1].max(wx.max(wy));
        if o.way {
            way.push(row(m.zone2() + z, (0..S).map(|j| {
                let u = b.u[j].v();
                let f = |a: usize| ([moments[j][a][0].v(), moments[j][a][1].v() * u, moments[j][a][2].v() * u * u], [mids[j][a][0].v(), mids[j][a][1].v() * u]);
                (b.q[j].v(), u, f(0), f(1))
            })));
        }
        if pushed {
            let ends = b.ends();
            let l = z - given;
            given = z;
            for j in 0..S {
                let thick = (ends[j][0] - ends[j][1]).max(T::of(1e-6));
                let (x, y) = (moments[j][0][0].sqrt() * 2.0, moments[j][1][0].sqrt() * 2.0);
                // a long uniform ellipse: 4 lambda / (a (a + b)) x, the magnetic part taken off, over u beta
                let f = b.q[j] / thick * (4.0 * COULOMB) * slope[j] * slope[j] * slope[j] * l;
                for (a, r) in [(0, x), (1, y)] {
                    let f = f / (r * (x + y));
                    let v = &mut moments[j][a];
                    v[2] += f * v[1] * 2.0 + f * f * v[0];
                    v[1] += f * v[0];
                }
            }
        }
        for (i, s) in [(4, five), (5, end)] {
            if (z - s).abs() < 1e-9 {
                let mut v = moments;
                let mut c = mids;
                for j in 0..S {
                    for a in 0..2 {
                        v[j][a][1] = v[j][a][1] * b.u[j];
                        v[j][a][2] = v[j][a][2] * b.u[j] * b.u[j];
                        c[j][a][1] = c[j][a][1] * b.u[j];
                    }
                }
                if o.pipe > 0.0 {
                    let l = near.lost();
                    lost = std::array::from_fn(|j| lost[j].max(l[j]));
                }
                at[i] = b.beam(&v, &c, b.left(&lost));
            }
        }
    }
    Answer { at, widest, way }
}

impl<T: Num, const S: usize> Slices<T, S> {
    /// The places of each slice's head and tail, halfway to its neighbours by charge
    fn ends(&self) -> [[T; 2]; S] {
        let face = |a: usize, c: usize| (self.z[a] * self.q[c] + self.z[c] * self.q[a]) / (self.q[a] + self.q[c]);
        std::array::from_fn(|j| {
            let h = if j == 0 { self.z[0] * 2.0 - face(0, 1) } else { face(j - 1, j) };
            let t = if j == S - 1 { self.z[j] * 2.0 - face(j - 1, j) } else { face(j, j + 1) };
            if h.v() >= t.v() { [h, t] } else { [t, h] }
        })
    }

    /// A row of `Answer::way` at `z`, of the slices that are `there`
    fn on_the_way(&self, z: f64, stretch: &[T; 2], there: impl Fn(usize) -> bool) -> [f64; 6] {
        row(z, (0..S).filter(|j| there(*j)).map(|j| {
            let (r, p) = (&self.r[j], &self.p[j]);
            let (sin, cos) = self.turned[j].v().sin_cos();
            let turn = |c: &[T; 2]| [c[0].v() * cos - c[1].v() * sin, c[0].v() * sin + c[1].v() * cos];
            let (c, d) = (turn(&self.c[j]), turn(&self.d[j]));
            let f = |a: usize| {
                let mut v = [r[RAYS] * r[RAYS], r[RAYS] * p[RAYS], p[RAYS] * p[RAYS]].map(|v| v.v());
                for i in 0..RAYS {
                    let w = 0.5 * WEIGHT[i] * stretch[a].v().powi(2);
                    v[0] += w * r[i].v() * r[i].v();
                    v[1] += w * r[i].v() * p[i].v();
                    v[2] += w * p[i].v() * p[i].v();
                }
                (v, [c[a], d[a]])
            };
            (self.q[j].v(), self.u[j].v(), f(0), f(1))
        }))
    }

    fn left(&self, lost: &[T; S]) -> T {
        let (mut a, mut n) = (T::of(0.0), T::of(0.0));
        for j in 0..S {
            a += self.q[j] * (-lost[j] + 1.0);
            n += self.q[j];
        }
        a / n
    }
}

/// Second moments {x x, x p, p p} and middles {x, p} of a slice in one direction
type Part = ([f64; 3], [f64; 2]);

/// A row of `Answer::way` at `z` from {charge, momentum, x, y} of each slice
fn row(z: f64, v: impl Iterator<Item = (f64, f64, Part, Part)>) -> [f64; 6] {
    let v: Vec<_> = v.collect();
    let n = v.iter().map(|v| v.0).sum::<f64>().max(1e-30);
    let side = |f: &dyn Fn(&(f64, f64, Part, Part)) -> Part| {
        let mean = |g: &dyn Fn(&Part) -> f64| v.iter().map(|v| v.0 * g(&f(v))).sum::<f64>() / n;
        let (x, p) = (mean(&|a| a.1[0]), mean(&|a| a.1[1]));
        let xx = mean(&|a| a.0[0] + (a.1[0] - x).powi(2));
        let xp = mean(&|a| a.0[1] + (a.1[0] - x) * (a.1[1] - p));
        let pp = mean(&|a| a.0[2] + (a.1[1] - p).powi(2));
        [xx.max(0.0).sqrt(), (xx * pp - xp * xp).max(0.0).sqrt() * 1e3]
    };
    let (x, y) = (side(&|v| v.2), side(&|v| v.3));
    let e = v.iter().map(|v| v.0 * ((v.1 * v.1 + 1.0).sqrt() - 1.0)).sum::<f64>() / n * MASS_MEV;
    [z, x[0], y[0], x[1], y[1], e]
}

/// `line::kick` for `Num`
fn line_kick<T: Num>(k: &[T], i: usize, length: f64) -> [T; 2] {
    let f = -FIELD * C_MM_NS / length;
    [k[i] * f, k[i + 1] * -f]
}
