//! The long steps, once every electron flies at nearly the speed of light. The elements' fields, averaged over the way of a
//! step, are put into one table along the bunch at each step, and each electron takes its kick from that table: the maps are
//! read a few hundred times a step and not many times an electron, and no sharp place of a map is stepped over, however
//! long the step.

use super::*;
use crate::four::F4;

/// The table's numbers a row: what the elements' fields are, near the axis, at a place along the bunch. Ez, Er/r and
/// c Bt/r as 1, r^2, r^4; then the solenoids' Br/r as 1, r^2 and Bz as 1, r^2; then their first moments about the step's
/// middle [times mm], Br/r and Bz. (A cavity's push needs none: kicks of its mean in the middle of even steps focus as its
/// wave does)
pub(super) const COLS: usize = 16;
/// The distance of its rows [mm] and their largest number
const ROW: f64 = 0.5;
const ROWS: usize = 96;
/// The ways within a step that the maps are averaged over [mm]
const PIECE: f64 = 1.0;

/// The places at which it is known how strong the elements are, this far apart [mm]
const STIFF: f64 = 4.0;

/// The averaged fields of elements that share an axis
pub(super) struct Table {
    /// the first row's place and the rows a mm
    pub first: f64,
    pub per: f64,
    pub v: Vec<[F4; COLS / 4]>,
    pub moved: [f64; 3],
    pub turned: [f64; 2],
    pub z0: f64,
}

/// One element's part of a row: its fields averaged from `half` before `z` to `half` after, both from the map's start, while
/// the wave goes on by `turn` a mm from `phase` at `z`
fn average(f: &Field, m: &Map, first_order: bool, z: f64, half: f64, phase: f64, turn: f64, out: &mut [f64; COLS]) {
    let length = m.length();
    let (a, b) = ((z - half).max(0.0), (z + half).min(length));
    if b <= a {
        return;
    }
    let n = ((b - a) / PIECE).ceil().max(1.0) as usize;
    let l = (b - a) / n as f64;
    let q = 1.0 / m.step;
    let c = m.cols;
    let at = |z: f64| {
        let t = (z * q).clamp(0.0, (m.n - 1) as f64);
        let j = (t as usize).min(m.n - 2);
        (&m.v[j * c..(j + 2) * c], t - j as f64)
    };
    let get = |(v, w): (&[f64], f64), k: usize| v[k] + w * (v[k + c] - v[k]);
    let part = f.strength / (2.0 * half);
    match f.kind {
        Kind::Solenoid => {
            let (p, r) = (at(a), at(b));
            let (d0, d2) = (get(r, 0) - get(p, 0), get(r, 2) - get(p, 2));
            out[9] -= 0.5 * part * d0;
            let (mut s0, mut s2) = (0.5 * (get(p, 0) + get(r, 0)), 0.5 * (get(p, 2) + get(r, 2)));
            let (mut m, mut last) = ([0.0; 2], get(p, 0));
            for i in 1..=n {
                let v = at(a + i as f64 * l);
                let now = get(v, 0);
                let middle = a + (i as f64 - 0.5) * l - z;
                m[0] -= 0.5 * middle * (now - last);
                m[1] += 0.5 * l * middle * (now + last);
                last = now;
                if i < n {
                    s0 += now;
                    s2 += get(v, 2);
                }
            }
            out[13] += part * m[0];
            out[14] += part * m[1];
            out[11] += part * l * s0;
            if !first_order {
                out[10] += part * d2 / 16.0;
                out[12] -= 0.25 * part * l * s2;
            }
        }
        _ => {
            // the wave at the pieces' ends, turned on from one to the next
            let (mut sin, mut cos) = (phase + turn * (a - z)).sin_cos();
            let (ds, dc) = (turn * l).sin_cos();
            let mut last = at(a);
            let gun = f.kind == Kind::Gun;
            for i in 0..=n {
                let v = if i == 0 { last } else { at(a + i as f64 * l) };
                let w = part * if i == 0 || i == n { 0.5 * l } else { l };
                let (e, s) = (w * cos, w * sin);
                if gun {
                    let v0 = get(v, 0);
                    out[0] += e * v0;
                    out[1] -= e * 0.25 * K * K * v0;
                    out[6] -= s * 0.5 * K * v0;
                    if i > 0 {
                        // the slope's integral over the piece, the wave at its middle
                        let (s, c) = (0.5 * turn * l).sin_cos();
                        out[3] -= 0.5 * part * (v0 - get(last, 0)) * (cos * c + sin * s);
                    }
                } else {
                    for k in 0..6 {
                        out[k] += e * get(v, k);
                    }
                    for k in 6..9 {
                        out[k] -= s * get(v, k);
                    }
                }
                last = v;
                (sin, cos) = (sin * dc + cos * ds, cos * dc - sin * ds);
            }
        }
    }
}

impl Run {
    /// Whether the long steps may be taken: all have left the cathode and are fast
    pub(super) fn all_fast(&self) -> bool {
        self.time > self.emitted && self.grid.sheet.is_none() && (0..self.is.len()).all(|i| self.is[i] == 2 || self.p.uz[i] > self.steps.swift)
    }

    /// The longest step from here on that the elements allow
    pub(super) fn limit(&mut self) -> f64 {
        if self.stiff.is_empty() {
            self.stiff = vec![[0.0; 2]; (machine().zone2() / STIFF) as usize + 20];
            for f in &self.fields {
                let m = &line::maps()[f.map];
                for j in 0..m.n {
                    let i = (f.z0 + f.moved[2] + j as f64 * m.step) / STIFF;
                    if i < 0.0 || i as usize >= self.stiff.len() {
                        continue;
                    }
                    let (s, v) = (&mut self.stiff[i as usize], |k: usize| (f.strength * m.v[j * m.cols + k]).abs());
                    match f.kind {
                        Kind::Solenoid => s[0] = s[0].max(v(0)),
                        Kind::Gun => (),
                        Kind::Linac => s[1] = 1.0,
                    }
                }
            }
        }
        let [lo, hi, g] = self.place;
        let s = self.steps;
        let mut d = s.long;
        let mut i = (lo.max(0.0) / STIFF) as usize;
        // no further than the step itself comes
        while i < self.stiff.len() && i as f64 * STIFF < hi + d {
            let [b, linac] = self.stiff[i];
            // even steps in a linac
            if linac > 0.0 && i as f64 * STIFF < hi {
                return self.last;
            }
            let l = s.turn * g / b.max(1e-12);
            d = d.min(l.max(i as f64 * STIFF - hi)).max(0.2);
            i += 1;
        }
        d
    }

    /// The tables of a step `dt` whose middle is at `time`, for electrons from `lo` to `hi` then, at the speed `beta`
    pub(super) fn tables(&self, lo: f64, hi: f64, time: f64, dt: f64, beta: f64) -> Vec<Table> {
        let rows = (((hi - lo) / ROW).ceil() as usize + 1).clamp(2, ROWS);
        let half = 0.5 * dt * beta;
        let (gap, mut res) = ((hi - lo).max(1e-6) / (rows - 1) as f64, Vec::<Table>::new());
        let mut sum: Vec<([f64; 3], [f64; 2], f64, Vec<[f64; COLS]>)> = vec![];
        for f in &self.fields {
            let m = &line::maps()[f.map];
            let z0 = f.z0 + f.moved[2];
            if hi + half < z0 - 1.0 || lo - half > z0 + m.length() + 1.0 {
                continue;
            }
            // those in line share a table; one out of its place has its own
            let own = f.moved != [0.0; 3] || f.turned != [0.0; 2];
            let i = match sum.iter().position(|s| !own && s.0 == [0.0; 3] && s.1 == [0.0; 2]) {
                Some(i) => i,
                None => {
                    sum.push((f.moved, f.turned, z0, vec![[0.0; COLS]; rows]));
                    sum.len() - 1
                }
            };
            for (j, out) in sum[i].3.iter_mut().enumerate() {
                average(f, m, self.steps.first_order, lo + j as f64 * gap - z0, half, K * time + f.phase, K / beta, out);
            }
        }
        for (moved, turned, z0, v) in sum {
            let v = v.iter().map(|r| std::array::from_fn(|i| F4::new(std::array::from_fn(|k| r[4 * i + k] as f32)))).collect();
            res.push(Table { first: lo, per: 1.0 / gap, v, moved, turned, z0 });
        }
        res
    }
}

/// Electron `i`, at `r` at the time `t0`, flies `g` times its momentum in the time `h`: kept at every screen and plane between
#[allow(clippy::too_many_arguments)]
#[inline(never)]
pub(super) fn cross(screens: &mut [Screen], planes: &mut [Screen], plane_of: &mut [usize], i: usize, r: [f64; 3], u: [f64; 3], g: f64, t0: f64, h: f64) {
    let z = r[2] + g * u[2];
    let at = |s: f64| {
        let f = (s - r[2]) / u[2];
        [r[0] + f * u[0], r[1] + f * u[1], u[0], u[1], u[2], t0 + h * f / g]
    };
    for (j, s) in machine().screens[..4].iter().enumerate() {
        if r[2] < s.1 && z >= s.1 {
            screens[j].0[i] = at(s.1);
        }
    }
    while plane_of[i] < planes.len() && z >= plane(plane_of[i]) {
        planes[plane_of[i]].0[i] = at(plane(plane_of[i]));
        plane_of[i] += 1;
    }
}

impl Table {
    pub(super) fn plain(&self) -> bool {
        self.moved == [0.0; 3] && self.turned == [0.0; 2]
    }
}
