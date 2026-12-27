//! Millions of magnet settings behind one beam at the fourth screen, without computing the beam again.
//!
//! What the four-pole magnets do to a slice is a two by two matrix each way. Cut the magnets into a first and a second group:
//! a setting of the first gives each slice's three moments behind it, one of the second gives what the last screen makes of
//! three moments. The square of the size is then one sum of products, and all pairs of N first and M second settings are one
//! matrix product: N + M settings are worked out, N times M are answered. Without the electrons' push and the pipe (`behind`
//! has both, for those worth it); steering is left out, places are counted from the bunch's middle.

use crate::envelope::Front;
use crate::line::{machine, Two};
use crate::MASS_MEV;

/// Numbers a setting: three moments of each slice, x then y
pub const fn width(slices: usize) -> usize {
    6 * slices
}
const TWO_P: f64 = 60.0 / MASS_MEV;

/// The magnets behind the fourth screen: {start, length, knob}, and the last screen, from there [mm]
pub fn magnets() -> (Vec<(f64, f64, usize)>, f64) {
    let m = machine();
    let v = m.two.iter().filter_map(|e| if let Two::Quad(z, l, i) = e { Some((*z, *l, *i)) } else { None }).collect();
    (v, m.screens[5].1 - m.zone2())
}

/// The matrix {a, b, c, d} through magnets of the strengths `k` [1/m^2] and the ways between, from `z0` to `z1`, for a slice
/// whose momentum is `1 / slope`; `sign` -1 for y
fn through(q: &[(f64, f64, usize)], k: &[f64], slope: f64, sign: f64, z0: f64, z1: f64) -> [f64; 4] {
    let mut m = [1.0, 0.0, 0.0, 1.0];
    let mut z = z0;
    let drift = |m: [f64; 4], l: f64| [m[0] + l * m[2], m[1] + l * m[3], m[2], m[3]];
    for (&(start, l, _), k) in q.iter().zip(k) {
        m = drift(m, start - z);
        let q = sign * k * slope * 1e-6 * TWO_P;
        let x = -q * l * l;
        let (mut c, mut s, mut n) = (1.0, 1.0, 1.0);
        for i in 1..8 {
            n *= x / (2 * i * (2 * i - 1)) as f64;
            c += n;
            s += n / (2 * i + 1) as f64;
        }
        let (b, d) = (s * l, -q * s * l);
        m = [c * m[0] + b * m[2], c * m[1] + b * m[3], d * m[0] + c * m[2], d * m[1] + c * m[3]];
        z = start + l;
    }
    drift(m, z1 - z)
}

/// The beam's moments about its middle behind the first group, for one setting of it, weighted by charge
pub fn first<const S: usize>(f: &Front<f64, S>, q: &[(f64, f64, usize)], k: &[f64], z1: f64, out: &mut [f32]) {
    let n: f64 = f.charge().iter().sum();
    let mean = |a: usize, i: usize| (0..S).map(|j| f.charge()[j] * f.mids[j][a][i]).sum::<f64>() / n;
    for a in 0..2 {
        let (x0, p0) = (mean(a, 0), mean(a, 1));
        for j in 0..S {
            let [m, b, c, d] = through(q, k, f.slope[j], if a == 0 { 1.0 } else { -1.0 }, 0.0, z1);
            let (x, p, w) = (f.mids[j][a][0] - x0, f.mids[j][a][1] - p0, f.charge()[j] / n);
            let [xx, xp, pp] = [f.moments[j][a][0] + x * x, f.moments[j][a][1] + x * p, f.moments[j][a][2] + p * p];
            let o = (a * S + j) * 3;
            out[o] = (w * (m * m * xx + 2.0 * m * b * xp + b * b * pp)) as f32;
            out[o + 1] = (w * (m * c * xx + (m * d + b * c) * xp + b * d * pp)) as f32;
            out[o + 2] = (w * (c * c * xx + 2.0 * c * d * xp + d * d * pp)) as f32;
        }
    }
}

/// What the last screen makes of them, for one setting of the second group
pub fn second<const S: usize>(slope: &[f64; S], q: &[(f64, f64, usize)], k: &[f64], z0: f64, z1: f64, out: &mut [f32]) {
    for a in 0..2 {
        for j in 0..S {
            let [m, b, _, _] = through(q, k, slope[j], if a == 0 { 1.0 } else { -1.0 }, z0, z1);
            let o = (a * S + j) * 3;
            // half: the mean of both directions
            out[o] = (0.5 * m * m) as f32;
            out[o + 1] = (m * b) as f32;
            out[o + 2] = (0.5 * b * b) as f32;
        }
    }
}

/// How many second settings are worked on at once
pub const TOGETHER: usize = 512;

/// The squares of the size [mm^2] of the first setting `a` with each of up to `TOGETHER` second ones, whose numbers `b` lie one
/// kind after another
#[inline(never)]
pub fn row(a: &[f32], b: &[[f32; TOGETHER]], out: &mut [f32; TOGETHER]) {
    out.fill(0.0);
    let mut k = 0;
    while k + 4 <= a.len() {
        let (p, q, r, s) = (a[k], a[k + 1], a[k + 2], a[k + 3]);
        let (e, f, g, h) = (&b[k], &b[k + 1], &b[k + 2], &b[k + 3]);
        for i in 0..TOGETHER {
            out[i] += p * e[i] + q * f[i] + r * g[i] + s * h[i];
        }
        k += 4;
    }
}
