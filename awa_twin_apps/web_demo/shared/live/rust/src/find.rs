//! The best setting by the quickest calculation (`envelope`): from many starts down the exact slopes. A first answer in
//! seconds; the tracker then decides among the best few.

use crate::bunch::PHOTON_EV;
use crate::dual::{Dual, Num};
use crate::envelope::{run, Answer, Options};
use crate::knobs::*;
use crate::{FIELD, MASS_MEV};

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum What {
    /// the rms size at the last screen, both directions: sqrt((x^2 + y^2) / 2) [mm]
    Spot,
    /// the narrowest tube of 0.3 m, 4.6 m behind the fourth screen, which the beam still fits: its largest rms radius [mm]
    Tube,
    /// the normalized rms emittance at the fourth screen, geometric mean [mm mrad]
    Emittance,
    /// the rms size at the fourth screen [mm]
    Fourth,
}

/// What a slower simulator taught about the quick one: the logarithm of their ratio, learned at settings that both computed
/// (a Gaussian process's mean, and how unsure it is there)
#[derive(Clone, Default)]
pub struct Lesson {
    /// {knob, low, high, how far it reaches as a part of the range}
    pub knobs: Vec<(usize, f64, f64, f64)>,
    pub mean: f64,
    /// the settings, each 0 to 1, and their weights
    pub at: Vec<Vec<f64>>,
    pub weight: Vec<f64>,
}

impl Lesson {
    /// Text: a line `knob NAME LOW HIGH REACH` for each, `mean X`, and `at WEIGHT X X ...` for each setting
    pub fn read(text: &str) -> Self {
        let mut l = Lesson::default();
        for w in text.lines().map(|l| l.split_whitespace().collect::<Vec<_>>()).filter(|w| !w.is_empty()) {
            let v = |i: usize| w[i].parse::<f64>().expect("a number");
            match w[0] {
                "knob" => l.knobs.push((NAMES.iter().position(|n| *n == w[1]).expect("a knob"), v(2), v(3), v(4))),
                "mean" => l.mean = v(1),
                _ => {
                    l.weight.push(v(1));
                    l.at.push((2..w.len()).map(v).collect());
                }
            }
        }
        l
    }

    fn says<T: Num>(&self, k: &[T]) -> T {
        let x: Vec<T> = self.knobs.iter().map(|(i, a, b, r)| (k[*i] - *a) * (1.0 / ((b - a) * r))).collect();
        let mut s = T::of(self.mean);
        for (p, w) in self.at.iter().zip(&self.weight) {
            let mut d = T::of(0.0);
            for ((x, p), n) in x.iter().zip(p).zip(&self.knobs) {
                let e = *x - p / n.3;
                d += e * e;
            }
            s += (d * -0.5).exp() * *w;
        }
        s
    }
}

/// What is looked for, and within what
#[derive(Clone)]
pub struct Goal {
    pub what: What,
    /// the pipe's radius [mm]
    pub pipe: f64,
    /// the most of `crowding()`: up to 0.3 RF-Track and the tracker keep 98 percent of the electrons
    pub crowd: f64,
    pub lesson: Option<Lesson>,
}

/// A knob that may be turned: which, and from where to where
#[derive(Clone, Copy)]
pub struct Free {
    pub knob: usize,
    pub low: f64,
    pub high: f64,
}

/// The goal's own number
pub fn value<T: Num>(a: &Answer<T>, what: What) -> T {
    match what {
        What::Spot => ((a.at[5].size[0] * a.at[5].size[0] + a.at[5].size[1] * a.at[5].size[1]) * 0.5).sqrt(),
        What::Fourth => ((a.at[3].size[0] * a.at[3].size[0] + a.at[3].size[1] * a.at[3].size[1]) * 0.5).sqrt(),
        What::Emittance => (a.at[3].emittance[0] * a.at[3].emittance[1]).sqrt(),
        What::Tube => {
            let b = &a.at[4];
            let g = b.energy * (1.0 / MASS_MEV) + 1.0;
            let u = (g * g - 1.0).sqrt();
            let mid = 4600.0 - (crate::line::machine().screens[4].1 - crate::line::machine().zone2());
            let end = |z: f64| {
                let mut s = T::of(0.0);
                for a in 0..2 {
                    let (xx, xp, e) = (b.size[a] * b.size[a], b.tilt[a], b.emittance[a] * 1e-3);
                    s += xx + xp / u * (2.0 * z) + (e * e + xp * xp) / xx / (u * u) * (z * z);
                }
                s
            };
            end(mid - 150.0).max(end(mid + 150.0)).sqrt()
        }
    }
}

/// The goal's logarithm, and more for a beam that touches the pipe or asks the cathode for more than its field can give
pub fn cost<T: Num>(k: &[T], goal: &Goal) -> T {
    let o = Options { after_yag4: true, ..Options::default() };
    let a = run::<T, 10>(k, o);
    let mut c = value(&a, goal.what).max(T::of(1e-9)).ln();
    for (i, w) in a.widest.iter().enumerate() {
        if i == 0 || matches!(goal.what, What::Spot | What::Tube) {
            let over = *w * (2.3 / goal.pipe) - 1.0;
            if over.v() > 0.0 {
                c += over * over * 30.0 + over * 3.0;
            }
        }
    }
    let over = crowding(k) * (1.0 / goal.crowd) - 1.0;
    if over.v() > 0.0 {
        c += over * over * 30.0 + over * 3.0;
    }
    if let Some(l) = &goal.lesson {
        c += l.says(k);
    }
    c + (-a.at[3].kept + 1.0) * 10.0
}

/// The bunch's charge on its spot over the most that the gun's field holds off the cathode at once
pub fn crowding<T: Num>(k: &[T]) -> T {
    let m = crate::line::machine();
    let phase = k[m.cavities[0].3] * (std::f64::consts::PI / 180.0) + crate::track::crests()[0];
    let field = k[m.cavities[0].2].max(T::of(0.0)).sqrt() * (-FIELD * m.peak[0]) * phase.turn().1;
    let area = k[LASER_SIGMA] * k[LASER_SIGMA] * k[LASER_SCALE_X] * k[LASER_SCALE_Y] * (4.0 * std::f64::consts::PI);
    // 4 pi times the charge an area over the field, in the units of `envelope`
    k[CHARGE] / area * (4.0 * std::f64::consts::PI * 8.9875517923e-6 / MASS_MEV) / field.max(T::of(1e-9))
        + (k[WORK_FUNCTION] - PHOTON_EV).max(T::of(0.0))
}

/// The cost at `x` (each free knob from 0 to 1) and its slopes
pub fn slopes(base: &[f64], free: &[Free], goal: &Goal, x: &[f64]) -> (f64, Vec<f64>) {
    const N: usize = 8;
    let (mut c, mut g) = (0.0, vec![]);
    for (n, some) in free.chunks(N).enumerate() {
        let mut k: Vec<Dual<N>> = base.iter().map(|v| Dual::of(*v)).collect();
        for (i, f) in free.iter().enumerate() {
            k[f.knob] = Dual::of(f.low + x[i] * (f.high - f.low));
        }
        for (i, f) in some.iter().enumerate() {
            k[f.knob].d[i] = f.high - f.low;
        }
        let r = cost(&k, goal);
        debug_assert!(n * N < free.len());
        c = r.v;
        g.extend_from_slice(&r.d[..some.len()]);
    }
    (c, g)
}

/// The knobs at `x`
pub fn settings(base: &[f64], free: &[Free], x: &[f64]) -> Vec<f64> {
    let mut k = base.to_vec();
    for (f, x) in free.iter().zip(x) {
        k[f.knob] = f.low + x * (f.high - f.low);
    }
    k
}

/// Down from `x` by the slopes, a matrix of the bends learned on the way (BFGS), inside 0 to 1: {cost, place, how many times
/// the beam was calculated with and without slopes}
pub fn down(base: &[f64], free: &[Free], goal: &Goal, x: &[f64], most: usize) -> (f64, Vec<f64>, [usize; 2]) {
    let d = free.len();
    let mut x = x.to_vec();
    let (mut c, mut g) = slopes(base, free, goal, &x);
    let mut n = [1, 0];
    let unit = |s: f64| (0..d * d).map(|i| if i % (d + 1) == 0 { s } else { 0.0 }).collect::<Vec<f64>>();
    let mut h = unit(0.02);
    let mut calm = 0;
    while n[0] < most {
        // a knob at its end that wants further out stays there
        let held: Vec<bool> = (0..d).map(|i| x[i] <= 0.0 && g[i] > 0.0 || x[i] >= 1.0 && g[i] < 0.0).collect();
        let mut p: Vec<f64> = (0..d).map(|i| if held[i] { 0.0 } else { -(0..d).filter(|j| !held[*j]).map(|j| h[i * d + j] * g[j]).sum::<f64>() }).collect();
        let fall: f64 = p.iter().zip(&g).map(|(a, b)| a * b).sum();
        if !(fall < 0.0) {
            h = unit(0.02);
            p = (0..d).map(|i| if held[i] { 0.0 } else { -0.02 * g[i] }).collect();
        }
        let long = p.iter().fold(0.0f64, |a, b| a.max(b.abs()));
        if long < 1e-7 {
            break;
        }
        let mut s = (0.25 / long).min(1.0);
        let mut to = None;
        for _ in 0..12 {
            let y: Vec<f64> = (0..d).map(|i| (x[i] + s * p[i]).clamp(0.0, 1.0)).collect();
            let v = cost(&settings(base, free, &y), goal);
            n[1] += 1;
            let want: f64 = (0..d).map(|i| (y[i] - x[i]) * g[i]).sum();
            if v < c + 1e-4 * want.min(0.0) {
                to = Some(y);
                break;
            }
            s *= 0.35;
        }
        let Some(y) = to else {
            if calm > 0 {
                break;
            }
            h = unit(0.002);
            calm = 1;
            continue;
        };
        let (c2, g2) = slopes(base, free, goal, &y);
        n[0] += 1;
        let (a, b): (Vec<f64>, Vec<f64>) = (0..d).map(|i| (y[i] - x[i], g2[i] - g[i])).unzip();
        let ab: f64 = a.iter().zip(&b).map(|(a, b)| a * b).sum();
        if ab > 1e-12 {
            let hb: Vec<f64> = (0..d).map(|i| (0..d).map(|j| h[i * d + j] * b[j]).sum()).collect();
            let bhb: f64 = hb.iter().zip(&b).map(|(a, b)| a * b).sum();
            for i in 0..d {
                for j in 0..d {
                    h[i * d + j] += (1.0 + bhb / ab) * a[i] * a[j] / ab - (hb[i] * a[j] + a[i] * hb[j]) / ab;
                }
            }
        }
        calm = if c - c2 < 1e-4 { calm + 1 } else { 0 };
        (x, c, g) = (y, c2, g2);
        if calm > 3 {
            break;
        }
    }
    (c, x, n)
}

/// The `i`-th place of an even spread of starts over the free knobs (additive recurrence of the generalized golden ratio)
pub fn start(i: usize, d: usize) -> Vec<f64> {
    let mut r = 2.0f64;
    for _ in 0..40 {
        r = (1.0 + r).powf(1.0 / (d as f64 + 1.0));
    }
    (0..d).map(|j| (0.5 + (i + 1) as f64 * r.powi(-(j as i32) - 1)).fract()).collect()
}
