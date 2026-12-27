//! The layer at the cathode, thinner than a cell. Electrons start slowly and pile up there, their density like 1/sqrt(z).
//! A grid holds too little push in it: the charge it puts on the cathode's own node cancels with its image. Across a few
//! cells, a small part of the spot's width, the field is that of flat sheets, which is known: an electron is held back by
//! all the charge farther out than itself and by that charge's image, and feels nothing of what lies nearer. `Sheet` adds
//! the difference between this and what the grid makes of the same sheets.

use crate::four::F4;
use std::f64::consts::PI;

/// How many cells from the cathode electrons are corrected, and how many the charges are taken from
const REACH: f64 = 4.0;
const FROM: f64 = 7.0;
/// Bins of the charge along z, their edges at FROM (i / BINS)^2 cells
const BINS: usize = 96;

pub struct Sheet {
    /// how many squares' nodes across the spot, along x and along y
    across: usize,
    /// the squares' first node and their number per mm
    lo: [f64; 2],
    per: [f64; 2],
    /// a cell along z [mm, where the electrons are measured]
    cell: f64,
    /// what is added to the slope of the potential [1/mm^2 for charges in units of one], [y][x][bin's edge]
    v: Vec<f64>,
}

/// The slope of the potential in units of 2 pi charge / area at `z` of a sheet at `s` and its image, both in cells
fn exact(z: f64, s: f64) -> f64 {
    if z < s {
        2.0
    } else if z > s {
        0.0
    } else {
        1.0
    }
}

/// The same as the grid has it at its node `i`: the sheet shared between the two nodes about it, the potential of each
/// averaged over a cell, its slope from the nodes' neighbours. The first node is at `first` cells
fn slope(i: f64, s: f64, first: f64) -> f64 {
    // -|d| averaged over a cell about d
    let g = |d: f64| if d.abs() >= 0.5 { -d.abs() } else { -(d * d + 0.25) };
    let j = (s - first).floor();
    let w = s - first - j;
    let phi = |i: f64| {
        let at = first + i;
        [(j, 1.0 - w), (j + 1.0, w)].iter().map(|(n, w)| w * (g(at - first - n) - g(at + first + n))).sum::<f64>()
    };
    0.5 * (phi(i + 1.0) - phi(i - 1.0))
}

/// And between two nodes in proportion
#[cfg(test)]
fn by_grid(z: f64, s: f64, first: f64) -> f64 {
    let i = (z - first).floor();
    let f = z - first - i;
    (1.0 - f) * slope(i, s, first) + f * slope(i + 1.0, s, first)
}

fn edge(i: usize) -> f64 {
    FROM * (i as f64 / BINS as f64).powi(2)
}

impl Sheet {
    /// Of the charges (each one unit) at `p`, [x, y, z] in mm; the grid's first node along z `first` and its cell `cell`
    /// [mm], which is `rest` in the frame of the bunch. None if there is no such layer: the bunch has left the cathode, or
    /// is not flat enough for sheets
    pub fn new(p: impl Iterator<Item = [f64; 3]> + Clone, lo: [f64; 3], hi: [f64; 2], first: f64, cell: f64, rest: f64, across: usize) -> Option<Self> {
        let w = [(hi[0] - lo[0]).max(1e-6), (hi[1] - lo[1]).max(1e-6)];
        if lo[2] > REACH * cell || FROM * rest > 0.5 * w[0].min(w[1]) {
            return None;
        }
        let per = w.map(|w| (across - 1) as f64 / (w * 1.0001));
        let mut r = Sheet { across, lo: [lo[0], lo[1]], per, cell, v: vec![0.0; across * across * (BINS + 1)] };
        let mut q = vec![0.0; across * across * BINS];
        for a in p.filter(|a| a[2] >= 0.0 && a[2] < FROM * cell) {
            let b = ((a[2] / cell / FROM).sqrt() * BINS as f64) as usize;
            for (c, w) in r.squares(a[0], a[1]) {
                q[c * BINS + b.min(BINS - 1)] += w;
            }
        }
        let area = 1.0 / (per[0] * per[1]);
        let f = first / cell;
        // the difference at each edge from each bin's sheet, [edge][bin]; the grid's part from its slopes at the nodes
        let mut d = vec![F4::all(0.0); (BINS + 1) * BINS / 4];
        let nodes = (FROM - f).max(0.0) as usize + 2;
        for b in 0..BINS {
            let s = 0.5 * (edge(b) + edge(b + 1));
            let slopes: Vec<f64> = (0..nodes).map(|i| slope(i as f64, s, f)).collect();
            for i in 0..=BINS {
                let t = (edge(i) - f).max(0.0);
                let (n, w) = (t as usize, t.fract());
                let grid = (1.0 - w) * slopes[n] + w * slopes[n + 1];
                let to = &mut d[(i * BINS + b) / 4];
                let mut v = to.get();
                v[b % 4] = (2.0 * PI * (exact(edge(i), s) - grid) / area) as f32;
                *to = F4::new(v);
            }
        }
        for c in 0..across * across {
            let q: Vec<F4> = q[c * BINS..(c + 1) * BINS].chunks_exact(4).map(|q| F4::new([q[0] as f32, q[1] as f32, q[2] as f32, q[3] as f32])).collect();
            for i in 0..=BINS {
                let sum = d[i * BINS / 4..(i + 1) * BINS / 4].iter().zip(&q).fold(F4::all(0.0), |s, (d, q)| s + *d * *q);
                r.v[c * (BINS + 1) + i] = sum.sum() as f64;
            }
        }
        Some(r)
    }

    fn squares(&self, x: f64, y: f64) -> [(usize, f64); 4] {
        let c = |v: f64, a: usize| {
            let t = ((v - self.lo[a]) * self.per[a]).clamp(0.0, (self.across - 1) as f64);
            let i = (t as usize).min(self.across - 2);
            (i, t - i as f64)
        };
        let ((i, f), (j, g)) = (c(x, 0), c(y, 1));
        let k = j * self.across + i;
        [
            (k, (1.0 - f) * (1.0 - g)),
            (k + 1, f * (1.0 - g)),
            (k + self.across, (1.0 - f) * g),
            (k + self.across + 1, f * g),
        ]
    }

    /// What to add to the slope of the potential along z at a place [mm]
    pub fn at(&self, x: f64, y: f64, z: f64) -> f64 {
        let t = (z / self.cell).max(0.0);
        if t >= REACH {
            return 0.0;
        }
        let b = (t / FROM).sqrt() * BINS as f64;
        let i = (b as usize).min(BINS - 1);
        let f = (t - edge(i)) / (edge(i + 1) - edge(i));
        self.squares(x, y).iter().map(|(c, w)| w * ((1.0 - f) * self.v[c * (BINS + 1) + i] + f * self.v[c * (BINS + 1) + i + 1])).sum()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Far from the sheet and from the cathode the grid's slope is the sheet's
    #[test]
    fn grid_is_right_away_from_the_sheet() {
        for z in [0.2, 1.0, 6.3, 9.0] {
            assert!((by_grid(z, 4.0, -1.0) - exact(z, 4.0)).abs() < 1e-9, "{z}");
        }
        // and holds nothing of a sheet on the cathode, which is the fault
        assert!(by_grid(0.0, 1e-6, -1.0).abs() < 1.01);
    }
}
