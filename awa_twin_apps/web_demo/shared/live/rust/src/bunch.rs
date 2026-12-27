//! The electrons at the cathode: a round spot, a plateau in time and the momenta photons leave them (three-step model:
//! the excess energies along and across the surface uniform in a triangle), drawn from a quasi-random sequence, so the
//! same settings are the same bunch.

use crate::knobs::*;
use crate::C_MM_PS;

/// The photons' energy [eV]
pub const PHOTON_EV: f64 = 4.73;
const MASS_EV: f64 = 510998.95069;

/// Macroparticles: positions [mm], momenta [m c], and the time each appears or was last moved to [mm/c]
#[derive(Default, Clone)]
pub struct Bunch {
    pub x: Vec<f64>,
    pub y: Vec<f64>,
    pub z: Vec<f64>,
    pub ux: Vec<f64>,
    pub uy: Vec<f64>,
    pub uz: Vec<f64>,
    pub t0: Vec<f64>,
}

impl Bunch {
    pub fn len(&self) -> usize {
        self.x.len()
    }

    /// `n` macroparticles at the cathode with the settings `k`
    pub fn at_cathode(k: &[f64], n: usize) -> Self {
        Self::drawn(k, n, 0, false)
    }

    /// The same as another draw (`seed`, 0 the usual one), or with the directions in which RF-Track 2.7.3's `fd_300` sends
    /// the electrons off (`as_reference`): cos of the angle to the axis as 5 c^2 - 10/3 c^4 at every energy, found from
    /// 50,000 of its electrons. Its intrinsic emittance is 2.4 % under the published (hv - work function) / 3 (Dowell and
    /// Schmerge, PRST-AB 12, 074201), which the usual ones have
    pub fn drawn(k: &[f64], n: usize, seed: u32, as_reference: bool) -> Self {
        let mut b = Bunch::default();
        // every other draw is the same sequence turned round by a number of its own in each direction
        let halton = |i: u32, b: u32| {
            let turn = if seed == 0 { 0.0 } else { (seed as f64 * 0.754877666 + b as f64 * 0.569840291 * seed as f64).fract() };
            (halton(i, b) + turn).fract()
        };
        // the disk's radius is twice its rms
        let radius = 2.0 * k[LASER_SIGMA];
        let excess = (PHOTON_EV - k[WORK_FUNCTION]).max(0.0) / MASS_EV;
        let time = plateau(k[LASER_LENGTH], k[LASER_RISE]);
        for i in 0..n as u32 {
            let i = i + 20;
            let (r, a) = (radius * halton(i, 2).sqrt(), 2.0 * std::f64::consts::PI * halton(i, 3));
            let (s, f) = (halton(i, 7).sqrt(), halton(i, 11));
            // the energies across and along the surface
            let f = if as_reference { 1.0 - reference_cos(f).powi(2) } else { f };
            let (e, l) = (excess * s * f, excess * s * (1.0 - f));
            let (p, q) = ((e * (e + 2.0)).sqrt(), 2.0 * std::f64::consts::PI * halton(i, 13));
            b.x.push(r * a.cos());
            b.y.push(r * a.sin());
            b.z.push(0.0);
            b.ux.push(p * q.cos());
            b.uy.push(p * q.sin());
            b.uz.push((l * (l + 2.0)).sqrt());
            b.t0.push(time(halton(i, 5)) * C_MM_PS);
        }
        b.shape(k, radius);
        b
    }

    /// The bunch of a file: rows of x [mm], px [m c], y, py, z, pz and t0 [mm/c]
    pub fn from_rows(v: &[f64]) -> Self {
        let mut b = Bunch::default();
        for r in v.chunks_exact(7) {
            b.x.push(r[0]);
            b.ux.push(r[1]);
            b.y.push(r[2]);
            b.uy.push(r[3]);
            b.z.push(r[4]);
            b.uz.push(r[5]);
            b.t0.push(r[6]);
        }
        b
    }

    /// The spot stretched, thinned on one side and moved, as the twin's `_shaped()` and `_offset()` do
    fn shape(&mut self, k: &[f64], radius: f64) {
        let n = self.len();
        for i in 0..n {
            self.x[i] *= k[LASER_SCALE_X];
            self.y[i] *= k[LASER_SCALE_Y];
        }
        if k[LASER_THIN] > 0.0 && n > 0 {
            let r = (0..n).map(|i| self.x[i].hypot(self.y[i])).fold(1e-9, f64::max);
            let a = k[LASER_THIN_DEG].to_radians();
            let f = 2.0 * k[LASER_THIN] / (4.0 / (3.0 * std::f64::consts::PI));
            let gone: Vec<bool> = (0..n)
                .map(|i| {
                    let s = (self.x[i] * a.cos() + self.y[i] * a.sin()).max(0.0) / r;
                    halton(i as u32 + 20, 17) < (f * s).min(1.0)
                })
                .collect();
            let kept: Vec<usize> = (0..n).filter(|&i| !gone[i]).collect();
            let w = r / (n as f64).sqrt();
            for i in (0..n).filter(|&i| gone[i]) {
                let q = i as u32 + 20;
                let j = kept[((halton(q, 19) * kept.len() as f64) as usize).min(kept.len() - 1)];
                let g = w * (-2.0 * halton(q, 23).max(1e-9).ln()).sqrt();
                let b = 2.0 * std::f64::consts::PI * halton(q, 29);
                (self.x[i], self.y[i]) = (self.x[j] + g * b.cos(), self.y[j] + g * b.sin());
            }
        }
        let _ = radius;
        for i in 0..n {
            self.x[i] += k[LASER_X];
            self.y[i] += k[LASER_Y];
        }
    }
}

/// The `i`-th of the van der Corput sequence of base `b`
fn halton(mut i: u32, b: u32) -> f64 {
    let (mut f, mut r) = (1.0, 0.0);
    while i > 0 {
        f /= b as f64;
        r += f * (i % b) as f64;
        i /= b;
    }
    r
}

/// The inverse of 5/3 c^3 - 2/3 c^5
fn reference_cos(u: f64) -> f64 {
    let (mut a, mut b) = (0.0, 1.0);
    for _ in 0..40 {
        let c: f64 = 0.5 * (a + b);
        if (5.0 - 2.0 * c * c) * c * c * c < 3.0 * u {
            a = c;
        } else {
            b = c;
        }
    }
    0.5 * (a + b)
}

/// The inverse of the distribution in time [ps] of a plateau with edges of `rise`, half as high at `length` / 2 from its
/// middle, 0: 1 / (1 + exp(2 (2 |t| - length) / rise)), as RF-Track's
fn plateau(length: f64, rise: f64) -> impl Fn(f64) -> f64 {
    let rise = rise.max(1e-4);
    let e = length / 2.0 + 3.0 * rise;
    const N: usize = 4000;
    let mut c = vec![0.0; N + 1];
    for i in 0..N {
        let t = -e + 2.0 * e * (i as f64 + 0.5) / N as f64;
        c[i + 1] = c[i] + (1.0 + (2.0 / rise * (2.0 * t.abs() - length)).exp()).recip();
    }
    move |u| {
        let u = u * c[N];
        let i = c.partition_point(|&v| v <= u).clamp(1, N);
        2.0 * e * (i as f64 - 1.0 + (u - c[i - 1]) / (c[i] - c[i - 1]).max(1e-30)) / N as f64 - e
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn plateau_is_about_zero() {
        let f = plateau(6.0, 0.3);
        assert!(f(0.5).abs() < 0.01 && (f(0.25) + 1.5).abs() < 0.05 && (f(0.75) - 1.5).abs() < 0.05);
        // the quantiles of 50,000 of RF-Track's own
        for (u, t) in [(0.01, -2.98492), (0.02, -2.89706), (0.05, -2.70149), (0.1, -2.40015)] {
            assert!((f(u) - t).abs() < 0.002, "{u} {}", f(u));
        }
    }

    /// The rms momenta across: the published formula, and RF-Track's own for the same settings
    #[test]
    fn intrinsic_emittance() {
        for (reference, want) in [(false, (1.23 / MASS_EV / 3.0).sqrt()), (true, 0.87413e-3)] {
            for seed in [0, 1, 2] {
                let b = Bunch::drawn(&START, 20000, seed, reference);
                let s = (b.ux.iter().map(|u| u * u).sum::<f64>() / 20000.0).sqrt();
                assert!((s / want - 1.0).abs() < 0.003, "{reference} {seed} {s} {want}");
            }
        }
    }
}
