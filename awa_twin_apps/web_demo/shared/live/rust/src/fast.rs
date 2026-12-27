//! The long steps, once every electron flies at nearly the speed of light. The elements' fields, averaged over the way of a
//! step, are put into one table along the bunch at each step, and each electron takes its kick from that table: the maps are
//! read a few hundred times a step and not many times an electron, and no sharp place of a map is stepped over, however
//! long the step.

use super::*;

/// The table's numbers a row: what the elements' fields are, near the axis, at a place along the bunch. Ez, Er/r and
/// c Bt/r as 1, r^2, r^4; then the solenoids' Br/r as 1, r^2 and Bz as 1, r^2; then their first moments about the step's
/// middle [times mm], Br/r and Bz. (A cavity's push needs none: kicks of its mean in the middle of even steps focus as its
/// wave does)
const COLS: usize = 16;
/// The distance of its rows [mm] and their largest number
const ROW: f64 = 0.5;
const ROWS: usize = 96;
/// The ways within a step that the maps are averaged over [mm]
const PIECE: f64 = 1.0;

/// The places at which it is known how strong the elements are, this far apart [mm]
const STIFF: f64 = 4.0;

/// The averaged fields of elements that share an axis
struct Table {
    /// the first row's place and the rows a mm
    first: f64,
    per: f64,
    v: Vec<[f32; COLS]>,
    moved: [f64; 3],
    turned: [f64; 2],
    z0: f64,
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
        self.time > self.emitted && (0..self.is.len()).all(|i| self.is[i] == 2 || self.p.uz[i] > 2.0)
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
    fn tables(&self, lo: f64, hi: f64, time: f64, dt: f64, beta: f64) -> Vec<Table> {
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
            let v = v.iter().map(|r| r.map(|x| x as f32)).collect();
            res.push(Table { first: lo, per: 1.0 / gap, v, moved, turned, z0 });
        }
        res
    }

    /// One long step
    pub(super) fn long_step(&mut self, dt: f64) {
        let end = self.time + dt;
        let h = 0.5 * dt;
        let p = &self.p;
        let (mut lo, mut hi, mut pz, mut en) = (f64::MAX, f64::MIN, 0.0, 1e-300);
        for i in 0..p.len() {
            if self.is[i] == 1 {
                let g = (1.0 + p.ux[i] * p.ux[i] + p.uy[i] * p.uy[i] + p.uz[i] * p.uz[i]).sqrt();
                lo = lo.min(p.z[i]);
                hi = hi.max(p.z[i]);
                pz += p.uz[i];
                en += g;
            }
        }
        let beta: f64 = pz / en;
        self.last = dt;
        self.place = [lo + dt, hi + dt, en / self.is.iter().filter(|i| **i == 1).count().max(1) as f64];
        if lo > hi {
            return self.end_step(end);
        }
        let tables = self.tables(lo + 0.8 * h, hi + h, self.time + h, dt, beta);
        let crossing = (self.planes.len() > 0) || machine().screens[..4].iter().any(|s| lo < s.1 && hi + dt >= s.1);
        let trims: Vec<Trim> = self.trims.iter().filter(|t| hi + dt > t.z0 && lo < t.z0 + t.length).cloned().collect();
        let own = if self.steps.space_charge {
            let last = self.solved - self.solved_before;
            Some(if self.solved_before > -1e300 && last > 0.0 { (self.time + h - self.solved) / last } else { 0.0 })
        } else {
            None
        };
        match (crossing, tables.len()) {
            (false, 0) => self.move_all::<false, 0>(end, h, beta, own, &tables, &trims),
            (false, 1) if tables[0].plain() => self.move_all::<false, 1>(end, h, beta, own, &tables, &trims),
            _ => self.move_all::<true, 2>(end, h, beta, own, &tables, &trims),
        }
        self.end_step(end);
    }

    fn end_step(&mut self, end: f64) {
        self.time = end;
        self.after();
    }

    /// Half a step of flight, the kick, half a step of flight. `TABLES`: 0 none, 1 one of elements in their places, 2 any
    fn move_all<const CROSS: bool, const TABLES: usize>(&mut self, end: f64, h: f64, beta: f64, own: Option<f64>, tables: &[Table], trims: &[Trim]) {
        let n = self.p.len();
        let ([ax, ay, az, cx, cy], [bx, by, bz, dx, dy]) = (&self.own, &self.before);
        for i in 0..n {
            if self.is[i] != 1 {
                continue;
            }
            let p = &mut self.p;
            let (mut ux, mut uy, mut uz) = (p.ux[i], p.uy[i], p.uz[i]);
            let g = h / (1.0 + ux * ux + uy * uy + uz * uz).sqrt();
            let from = p.z[i];
            let (x, y, z) = (p.x[i] + g * ux, p.y[i] + g * uy, from + g * uz);
            if CROSS {
                cross(&mut self.screens, &mut self.planes, &mut self.plane, i, [p.x[i], p.y[i], from], [ux, uy, uz], g, end - 2.0 * h, h);
            }
            let (mut e, mut b, mut one) = ([0.0; 3], [0.0; 3], [0.0; 2]);
            if let Some(f) = own {
                let f = if bz[i] == 0.0 { 0.0 } else { f };
                e = [ax[i] + f * (ax[i] - bx[i]), ay[i] + f * (ay[i] - by[i]), az[i] + f * (az[i] - bz[i])];
                b = [-beta * (cy[i] + f * (cy[i] - dy[i])), beta * (cx[i] + f * (cx[i] - dx[i])), 0.0];
            }
            if TABLES == 1 {
                one = tables[0].add::<false>(x, y, z, [ux, uy, uz], &mut e, &mut b);
            } else if TABLES == 2 {
                for t in tables {
                    let v = t.add::<true>(x, y, z, [ux, uy, uz], &mut e, &mut b);
                    one = [one[0] + v[0], one[1] + v[1]];
                }
            }
            // the electric push in two halves about the magnetic turn
            ux += h * e[0];
            uy += h * e[1];
            uz += h * e[2];
            let g = h / (1.0 + ux * ux + uy * uy + uz * uz).sqrt();
            let b = [g * b[0], g * b[1], g * b[2]];
            let s = 2.0 / (1.0 + b[0] * b[0] + b[1] * b[1] + b[2] * b[2]);
            let (vx, vy, vz) = (ux + uy * b[2] - uz * b[1], uy + uz * b[0] - ux * b[2], uz + ux * b[1] - uy * b[0]);
            ux += s * (vy * b[2] - vz * b[1]) + h * e[0];
            uy += s * (vz * b[0] - vx * b[2]) + h * e[1];
            uz += s * (vx * b[1] - vy * b[0]) + h * e[2];
            for t in trims {
                let l = h * uz / (1.0 + ux * ux + uy * uy + uz * uz).sqrt();
                let l = (z + l).min(t.z0 + t.length) - (z - l).max(t.z0);
                if l > 0.0 {
                    // a magnet turns the momentum, it does not change its size
                    let u2 = ux * ux + uy * uy + uz * uz;
                    ux += t.kick[0] * l;
                    uy += t.kick[1] * l;
                    uz = (u2 - ux * ux - uy * uy).max(1e-12).sqrt();
                }
            }
            let g = h / (1.0 + ux * ux + uy * uy + uz * uz).sqrt();
            // where the push came earlier or later in the step than its middle
            let (x, y) = (x - 2.0 * g * one[0], y - 2.0 * g * one[1]);
            if CROSS {
                cross(&mut self.screens, &mut self.planes, &mut self.plane, i, [x, y, z], [ux, uy, uz], g, end - h, h);
            }
            (p.x[i], p.y[i], p.z[i]) = (x + g * ux, y + g * uy, z + g * uz);
            (p.ux[i], p.uy[i], p.uz[i]) = (ux, uy, uz);
        }
    }
}

/// Electron `i`, at `r` at the time `t0`, flies `g` times its momentum in the time `h`: kept at every screen and plane between
#[allow(clippy::too_many_arguments)]
#[inline(never)]
fn cross(screens: &mut [Screen], planes: &mut [Screen], plane_of: &mut [usize], i: usize, r: [f64; 3], u: [f64; 3], g: f64, t0: f64, h: f64) {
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
    fn plain(&self) -> bool {
        self.moved == [0.0; 3] && self.turned == [0.0; 2]
    }

    /// Adds the fields at a place to `e` and `b`, for an electron of momentum `u`; `OUT` for elements out of their places.
    /// Gives the first moment of the push across about the step's middle
    #[inline(always)]
    fn add<const OUT: bool>(&self, x: f64, y: f64, z: f64, u: [f64; 3], e: &mut [f64; 3], b: &mut [f64; 3]) -> [f64; 2] {
        // the element's axis leans this much toward x and y a mm
        let (ax, ay) = if OUT { (self.turned[1], -self.turned[0]) } else { (0.0, 0.0) };
        let (mut x, mut y, mut z) = (x, y, z);
        if OUT {
            x -= self.moved[0];
            y -= self.moved[1];
            let l = z - self.z0 + ax * x + ay * y;
            z = l + self.z0;
            x -= ax * l;
            y -= ay * l;
        }
        let t = ((z - self.first) * self.per).max(0.0);
        let j = (t as usize).min(self.v.len() - 2);
        let w = (t - j as f64) as f32;
        let (p, q) = (&self.v[j], &self.v[j + 1]);
        let v: [f32; COLS] = std::array::from_fn(|k| p[k] + w * (q[k] - p[k]));
        let r = (x * x + y * y) as f32;
        let ez = (v[0] + r * (v[1] + r * v[2])) as f64;
        let er = (v[3] + r * (v[4] + r * v[5])) as f64;
        let bt = (v[6] + r * (v[7] + r * v[8])) as f64;
        let br = (v[9] + r * v[10]) as f64;
        let bz = (v[11] + r * v[12]) as f64;
        e[0] += er * x;
        e[1] += er * y;
        e[2] += ez;
        b[0] += br * x - bt * y;
        b[1] += br * y + bt * x;
        b[2] += bz;
        let (br1, bz1) = (v[13] as f64, v[14] as f64);
        let (sx, sy) = (u[0] / u[2], u[1] / u[2]);
        // the electron is farther out before or after the middle, where the push is stronger or weaker
        e[0] -= br1 * sy;
        e[1] += br1 * sx;
        // a solenoid turns what the push has given: not the same for a push that comes early in the step as for a late one
        let (px, py) = (-br1 * y, br1 * x);
        let (qx, qy) = ((er - bt) * x - br * y, (er - bt) * y + br * x);
        e[0] -= (bz * py - bz1 * qy) / u[2];
        e[1] += (bz * px - bz1 * qx) / u[2];
        if OUT {
            e[0] += ax * ez;
            e[1] += ay * ez;
            e[2] -= er * (x * ax + y * ay);
            b[0] += ax * bz;
            b[1] += ay * bz;
            b[2] -= br * (x * ax + y * ay);
        }
        [px + sy * bz1, py - sx * bz1]
    }
}
