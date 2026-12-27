//! The bunch in columns of four numbers at once, single precision. At first, while electrons leave the cathode and until all
//! are fast, their places along the beam are from the cathode (`young`); then from a point that flies at the speed of light, so
//! that little is lost to rounding.

use super::fast::{Table, COLS};
use super::*;
use crate::four::F4;

/// How far apart the envelope's points are [mm]
const APART: f64 = 40.0;

#[derive(Clone)]
pub struct Flock {
    /// how many, and which macroparticles they are, in the order in which they leave the cathode; the columns' last block is
    /// filled up with the last one
    n: usize,
    id: Vec<u32>,
    pub young: bool,
    /// how many have left the cathode, when each does [mm/c], and half of each one's own time step
    out: usize,
    t0: Vec<f64>,
    half: Vec<F4>,
    /// the point that flies at the speed of light, 0 while they are young [mm]
    pub z: f64,
    x: Vec<F4>,
    y: Vec<F4>,
    s: Vec<F4>,
    ux: Vec<F4>,
    uy: Vec<F4>,
    uz: Vec<F4>,
    /// 1 over the energy [1/(m c^2)], and how much slower than light along z
    slow: Vec<F4>,
    slip: Vec<F4>,
    /// `Run::own` and `Run::before`
    own: [Vec<F4>; 5],
    before: [Vec<F4>; 5],
    /// the ends of the bunch from `z`, its mean speed and energy
    pub lo: f64,
    pub hi: f64,
    pub beta: f64,
    pub energy: f64,
    /// the slopes that make the beam upright, of the last envelope point: keeps rounding out of the emittance
    lean: [f32; 2],
}

/// The parts of the step's time `t`: 1 over the energy and what is missing to the speed of light, of the momenta
#[inline(always)]
fn speeds(ux: F4, uy: F4, uz: F4) -> (F4, F4) {
    let a = F4::all(1.0) + ux * ux + uy * uy;
    let g = (a + uz * uz).sqrt();
    let w = F4::all(1.0) / (g * (g + uz));
    (w * (g + uz), w * a)
}

impl Flock {
    fn column(v: impl Iterator<Item = f64>) -> Vec<F4> {
        let mut a: Vec<f32> = v.map(|v| v as f32).collect();
        while a.len() % 4 != 0 {
            a.push(a[a.len() - 1]);
        }
        a.chunks_exact(4).map(|c| F4::new([c[0], c[1], c[2], c[3]])).collect()
    }

    /// Of the run's electrons, before its first step
    pub fn from(r: &Run) -> Self {
        let mut on: Vec<usize> = (0..r.p.len()).collect();
        on.sort_by(|&a, &b| r.p.t0[a].total_cmp(&r.p.t0[b]));
        let c = |v: &[f64]| Self::column(on.iter().map(|&i| v[i]));
        let (ux, uy, uz) = (c(&r.p.ux), c(&r.p.uy), c(&r.p.uz));
        let (slow, slip) = (0..uz.len()).map(|i| speeds(ux[i], uy[i], uz[i])).unzip();
        let none = vec![F4::all(0.0); uz.len()];
        Flock {
            n: on.len(),
            young: true,
            out: 0,
            t0: on.iter().map(|&i| r.p.t0[i]).collect(),
            half: none.clone(),
            z: 0.0,
            x: c(&r.p.x),
            y: c(&r.p.y),
            s: c(&r.p.z),
            ux,
            uy,
            uz,
            slow,
            slip,
            own: std::array::from_fn(|_| none.clone()),
            before: std::array::from_fn(|_| none.clone()),
            lo: 0.0,
            hi: 0.0,
            beta: 0.0,
            energy: 1.0,
            lean: [0.0; 2],
            id: on.iter().map(|&i| i as u32).collect(),
        }
    }

    /// Lets those that leave the cathode in the step from `time` to `end` go, in the field `grid` of those before them
    pub(super) fn leave(&mut self, time: f64, end: f64, grid: Option<&Grid>, size: Size) {
        let from = self.out;
        while self.out < self.n && self.t0[self.out] < end {
            self.out += 1;
        }
        let new = (self.out - from) as f64;
        self.half[..].fill(F4::all((0.5 * (end - time)) as f32));
        let set = |v: &mut F4, k: usize, to: f64| {
            let mut a = v.get();
            a[k] = to as f32;
            *v = F4::new(a);
        };
        for i in from..self.out {
            let (b, k) = (i / 4, i % 4);
            set(&mut self.half[b], k, 0.5 * (end - self.t0[i]));
            if let Some(g) = grid.filter(|g| g.solved) {
                let mut v = g.at(size, [self.x[b].get()[k] as f64, self.y[b].get()[k] as f64, self.s[b].get()[k] as f64]);
                // those that left since the last solution hold a new one back as well, by its place in time among them
                v[2] *= 1.0 + (new * ((self.t0[i] - time) / (end - time)).clamp(0.0, 1.0) / g.count.max(1.0)).min(1.0);
                for (c, v) in v.into_iter().enumerate() {
                    set(&mut self.own[c][b], k, v);
                    set(&mut self.before[c][b], k, v);
                }
            }
        }
        for i in self.out..self.n.min(self.out.next_multiple_of(4)) {
            set(&mut self.half[i / 4], i % 4, 0.0);
        }
    }

    /// All have left the cathode and are faster than `u` [m c]: from here on the flying point is where their middle is
    pub(super) fn grown(&mut self, u: f64) -> bool {
        if self.out < self.n || self.uz.iter().any(|v| v.least() < u as f32) {
            return false;
        }
        self.young = false;
        self.ends();
        self.z = 0.5 * (self.lo + self.hi);
        for s in &mut self.s {
            *s = *s - F4::all(self.z as f32);
        }
        self.ends();
        true
    }

    /// Which macroparticle and where [mm], one after another
    pub(super) fn each(&self) -> impl Iterator<Item = (usize, f64)> + '_ {
        self.id.iter().enumerate().map(|(i, &id)| (id as usize, self.z + self.s[i / 4].get()[i % 4] as f64))
    }

    /// Its ends and means anew
    fn ends(&mut self) {
        let (mut lo, mut hi, mut u, mut g) = (F4::all(f32::MAX), F4::all(f32::MIN), F4::all(0.0), F4::all(0.0));
        for i in 0..if self.young { self.out.div_ceil(4) } else { self.s.len() } {
            lo = lo.min(self.s[i]);
            hi = hi.max(self.s[i]);
            u = u + self.slip[i] / self.slow[i];
            g = g + F4::all(1.0) / self.slow[i];
        }
        self.means(lo, hi, u, g);
    }

    /// Of the ends and the sums of the energy, and of it times what is missing to the speed of light
    fn means(&mut self, lo: F4, hi: F4, u: F4, g: F4) {
        (self.lo, self.hi) = (lo.least() as f64, hi.most() as f64);
        self.beta = 1.0 - u.sum() as f64 / g.sum() as f64;
        self.energy = g.sum() as f64 / (4 * if self.young { self.out.div_ceil(4) } else { self.s.len() }).max(1) as f64;
    }

    fn columns(&mut self) -> [&mut Vec<F4>; 18] {
        let [a, b, c, d, e] = &mut self.own;
        let [f, g, h, i, j] = &mut self.before;
        [
            &mut self.x, &mut self.y, &mut self.s, &mut self.ux, &mut self.uy, &mut self.uz, &mut self.slow, &mut self.slip,
            a, b, c, d, e, f, g, h, i, j,
        ]
    }

    /// Takes out those too far from the axis or back at the cathode, whose numbers it gives
    fn lose(&mut self, radius: f64) -> Vec<u32> {
        let far = |i: usize| {
            let v = |v: &[F4]| v[i / 4].get()[i % 4] as f64;
            !(v(&self.x).powi(2) + v(&self.y).powi(2) <= radius * radius) || self.young && v(&self.s) < 0.0
        };
        let (gone, kept): (Vec<usize>, Vec<usize>) = (0..self.n).partition(|&i| far(i));
        let res = gone.iter().map(|&i| self.id[i]).collect();
        for c in self.columns() {
            *c = Self::column(kept.iter().map(|&i| c[i / 4].get()[i % 4] as f64));
        }
        self.id = kept.iter().map(|&i| self.id[i]).collect();
        self.t0 = kept.iter().map(|&i| self.t0[i]).collect();
        self.half.truncate(kept.len().div_ceil(4));
        self.out = kept.partition_point(|&i| i < self.out);
        self.n = kept.len();
        self.ends();
        res
    }

    /// An envelope's row of `moments()`
    fn moments(&mut self, charge: f64) -> [f64; COLUMNS + 1] {
        // sums of a few hundred at a time in single precision, of these in double
        let blocks = self.s.len();
        let total = |f: &dyn Fn(usize) -> [F4; 6]| {
            let mut r = [0f64; 6];
            for from in (0..blocks).step_by(64) {
                let mut a = [F4::all(0.0); 6];
                for i in from..(from + 64).min(blocks) {
                    let v = f(i);
                    for k in 0..6 {
                        a[k] = a[k] + v[k];
                    }
                }
                for k in 0..6 {
                    r[k] += a[k].sum() as f64;
                }
            }
            r.map(|v| v / (4 * blocks).max(1) as f64)
        };
        let [lx, ly] = self.lean.map(F4::all);
        let g0 = F4::all(self.energy as f32);
        let row = |i: usize| {
            let g = F4::all(1.0) / self.slow[i];
            [self.x[i], self.y[i], self.ux[i] - lx * self.x[i], self.uy[i] - ly * self.y[i], self.s[i], g - g0]
        };
        let m = total(&row);
        let mean = m.map(|v| F4::all(v as f32));
        let d = |i: usize| {
            let r = row(i);
            std::array::from_fn::<F4, 6, _>(|k| r[k] - mean[k])
        };
        let v = total(&|i| d(i).map(|a| a * a));
        let c = total(&|i| {
            let d = d(i);
            [d[0] * d[2], d[1] * d[3], F4::all(0.0), F4::all(0.0), F4::all(0.0), F4::all(0.0)]
        });
        let e = |a: usize| (v[a] * v[a + 2] - c[a] * c[a]).max(0.0).sqrt() * 1e3;
        let res = [
            self.z + m[4],
            v[0].sqrt(),
            v[1].sqrt(),
            m[0],
            m[1],
            (self.energy + m[5] - 1.0) * MASS_MEV,
            e(0),
            e(1),
            v[4].sqrt() / C_MM_PS,
            v[5].sqrt() * MASS_MEV * 1e3,
            self.n as f64 * charge,
        ];
        for a in 0..2 {
            self.lean[a] += (c[a] / v[a].max(1e-30)) as f32;
        }
        res
    }

    /// The bunch's own field on each, `grid`'s solution
    pub(super) fn solve(&mut self, grid: &mut Grid, steps: &Steps, charge: f64) {
        std::mem::swap(&mut self.own, &mut self.before);
        let n = if self.young { self.out } else { self.n };
        let blocks = n.div_ceil(4);
        grid.solved = false;
        grid.sheet = None;
        if n < 2 {
            self.own.iter_mut().for_each(|o| o.fill(F4::all(0.0)));
            return;
        }
        let big = F4::all(f32::MAX);
        let mut e = [(big, F4::all(0.0) - big); 2];
        for i in 0..self.x.len() {
            for (e, v) in e.iter_mut().zip([self.x[i], self.y[i]]) {
                *e = (e.0.min(v), e.1.max(v));
            }
        }
        let mut lo = [e[0].0.least() as f64, e[1].0.least() as f64, self.lo];
        let mut hi = [e[0].1.most() as f64, e[1].1.most() as f64, self.hi];
        if self.young {
            // only those that have left the cathode
            (lo, hi) = ([f64::MAX; 3], [f64::MIN; 3]);
            let (mut u, mut g) = (0.0, 0.0);
            for i in 0..n {
                let v = |v: &[F4]| v[i / 4].get()[i % 4] as f64;
                for (a, v) in [v(&self.x), v(&self.y), v(&self.s)].into_iter().enumerate() {
                    lo[a] = lo[a].min(v);
                    hi[a] = hi[a].max(v);
                }
                u += v(&self.uz);
                g += 1.0 / v(&self.slow);
            }
            self.beta = u / g;
        }
        let size = steps.grid;
        grid.lay(steps, lo, hi, self.beta);
        let (first, per) = (grid.first.map(|v| F4::all(v as f32)), grid.per_mm.map(|v| F4::all(v as f32)));
        let top = [size.0, size.1, size.2].map(|n| F4::all((n - 2) as f32 + 0.999));
        let (ny, plane) = (size.1, size.2 * size.1);
        // the first node of each one's cell, and how far it is into it
        let place = |i: usize| {
            let c = |v: F4, a: usize| ((v - first[a]) * per[a]).max(F4::all(0.0)).min(top[a]).get();
            (c(self.x[i], 0), c(self.y[i], 1), c(self.s[i], 2))
        };
        for i in 0..blocks {
            let (x, y, z) = place(i);
            for k in 0..(n - 4 * i).min(4) {
                let (a, b, c) = (x[k] as u32, y[k] as u32, z[k] as u32);
                let (x, y, z) = (x[k] - a as f32, y[k] - b as f32, z[k] - c as f32);
                let j = (a as usize * size.2 + c as usize) * ny + b as usize;
                for (j, w) in [(j, (1.0 - x) * (1.0 - z)), (j + ny, (1.0 - x) * z), (j + plane, x * (1.0 - z)), (j + plane + ny, x * z)] {
                    grid.rho[j] += w * (1.0 - y);
                    grid.rho[j + 1] += w * y;
                }
            }
        }
        grid.solve(steps, charge, self.z);
        grid.count = n as f64;
        grid.solved = true;
        if self.young && grid.image && steps.sheet {
            let q = (0..n).map(|i| [&self.x, &self.y, &self.s].map(|v| v[i / 4].get()[i % 4] as f64));
            grid.sheet = Sheet::new(q, lo, [hi[0], hi[1]], grid.first[2], 1.0 / grid.per_mm[2], grid.cells.sizes()[2], (size.0 / 2).max(8));
        }
        let (across, along) = (F4::all(grid.unit[0] as f32), F4::all(grid.unit[1] as f32));
        for i in 0..blocks {
            let (x, y, z) = place(i);
            let mut e = [[F4::all(0.0); 4]; 2];
            for k in 0..4 {
                let (a, b, c) = (x[k] as u32, y[k] as u32, z[k] as u32);
                let (x, y, z) = (x[k] - a as f32, y[k] - b as f32, z[k] - c as f32);
                let j = (a as usize * size.2 + c as usize) * ny + b as usize;
                let w = [(1.0 - x) * (1.0 - z), (1.0 - x) * z, x * (1.0 - z), x * z];
                let (p, q) = (F4::all(1.0 - y), F4::all(y));
                for (e, g) in e.iter_mut().zip(&grid.grad).take(1 + grid.image as usize) {
                    let at = |j: usize, w: f32| (g[j] * p + g[j + 1] * q) * F4::all(w);
                    e[k] = at(j, w[0]) + at(j + ny, w[1]) + at(j + plane, w[2]) + at(j + plane + ny, w[3]);
                }
            }
            let [a, b, c, _] = F4::turned(e[0]);
            let (a, b, mut c) = (a * across, b * across, c * along);
            if let Some(t) = &grid.sheet {
                let (x, y, z) = (self.x[i].get(), self.y[i].get(), self.s[i].get());
                c = c + F4::new(std::array::from_fn(|k| t.at(x[k] as f64, y[k] as f64, z[k] as f64) as f32)) * along;
            }
            if grid.image {
                let [p, q, r, _] = F4::turned(e[1]);
                let (p, q, r) = (p * across, q * across, r * along);
                // an image flies the other way: its magnetic field is turned
                let (d, e) = if grid.along { (a + p, b + q) } else { (a - p, b - q) };
                for (o, v) in self.own.iter_mut().zip([a + p, b + q, c + r, d, e]) {
                    o[i] = v;
                }
            } else {
                for (o, v) in self.own.iter_mut().zip([a, b, c, a, b]) {
                    o[i] = v;
                }
            }
        }
    }
}

impl Run {
    /// One step of the flock
    pub(super) fn flock_step(&mut self, dt: f64) {
        let mut f = self.flock.take().unwrap();
        let (h, end) = (0.5 * dt, self.time + dt);
        if f.young {
            f.leave(self.time, end, Some(&self.grid).filter(|_| self.steps.space_charge), self.steps.grid);
        }
        let (lo, hi) = (f.z + f.lo, f.z + f.hi);
        self.last = dt;
        self.place = [lo + dt, hi + dt, f.energy];
        // while they are young the fields where they are, later the means over the step
        let mut tables = if f.young {
            let lo = if f.out < f.n || self.time < self.emitted + dt { 2e-3 } else { lo.max(2e-3) };
            self.tables(lo, hi.max(lo) + h, self.time + h, 2e-3, 1.0)
        } else {
            self.tables(lo + 0.8 * h, hi + h, self.time + h, dt, f.beta)
        };
        // the table's rows from the flying point in the middle of the step
        let middle = if f.young { 0.0 } else { f.z + h };
        for t in &mut tables {
            t.first -= middle;
        }
        let crossing = hi + dt >= self.watch;
        let trims: Vec<Trim> = self.trims.iter().filter(|t| hi + dt > t.z0 && lo < t.z0 + t.length).cloned().collect();
        let last = self.solved - self.solved_before;
        let on = if self.solved_before > -1e300 && last > 0.0 { (self.time + h - self.solved) / last } else { 0.0 };
        let (odd, plain) = (crossing || !trims.is_empty(), tables.len() == 1 && tables[0].plain());
        let far = match (f.young, odd, plain, tables.len()) {
            (true, false, true, _) => self.fly::<false, 1, true>(&mut f, end, h, on as f32, &tables, &trims),
            (true, ..) => self.fly::<true, 2, true>(&mut f, end, h, on as f32, &tables, &trims),
            (_, false, _, 0) => self.fly::<false, 0, false>(&mut f, end, h, on as f32, &tables, &trims),
            (_, false, true, _) => self.fly::<false, 1, false>(&mut f, end, h, on as f32, &tables, &trims),
            _ => self.fly::<true, 2, false>(&mut f, end, h, on as f32, &tables, &trims),
        };
        self.time = end;
        let radius = machine().radius(if f.young { 0.0 } else { f.z });
        if !(far as f64 <= radius * radius) || f.young && f.lo < 0.0 {
            let at = f.z + 0.5 * (f.lo + f.hi);
            for i in f.lose(radius) {
                self.is[i as usize] = 2;
                self.lost[i as usize] = at;
            }
        }
        if !f.young {
            f.z += dt;
        } else if self.count % 8 == 0 && self.grid.sheet.is_none() {
            f.grown(self.steps.swift);
        }
        if f.out == f.n {
            if f.n > 1 && f.z + 0.5 * (f.lo + f.hi) >= self.next {
                let m = f.moments(self.charge);
                self.next = m[0] + APART;
                self.envelope.push(m);
            }
            // the next screen or plane that none has come to
            let z = f.z + f.lo;
            let next = |v: f64| if v >= z { v } else { f64::MAX };
            let screens = machine().screens[..4].iter().map(|s| next(s.1));
            self.watch = screens.chain((0..self.planes.len()).map(|i| next(plane(i)))).fold(f64::MAX, f64::min);
        }
        let there = machine().zone2();
        if f.n == 0 || f.out == f.n && f.z + f.lo >= there || self.time > there + 1000.0 {
            self.zone2();
            self.done = true;
        }
        self.flock = Some(f);
    }

    /// Half a step of flight, the kick, half a step of flight; the largest squared distance from the axis. `TABLES`: 0
    /// none, 1 one of elements in their places, 2 any; `ODD`: screens, planes or trims are on the way; `YOUNG`: each has its own time step
    fn fly<const ODD: bool, const TABLES: usize, const YOUNG: bool>(&mut self, f: &mut Flock, end: f64, h: f64, on: f32, tables: &[Table], trims: &[Trim]) -> f32 {
        let one = F4::all(1.0);
        let (t, on, beta) = (F4::all(h as f32), F4::all(on), F4::all(f.beta as f32));
        let zero = F4::all(0.0);
        let (mut lo, mut hi, mut sum, mut energy, mut far) = (F4::all(f32::MAX), F4::all(f32::MIN), zero, zero, zero);
        let m = if YOUNG { f.out.div_ceil(4) } else { f.x.len() };
        let middle = if YOUNG { 0.0 } else { f.z + h };
        for i in 0..m {
            let t = if YOUNG { f.half[i] } else { t };
            let (mut ux, mut uy, mut uz) = (f.ux[i], f.uy[i], f.uz[i]);
            let g = t * f.slow[i];
            let (x, y, s) = (f.x[i] + g * ux, f.y[i] + g * uy, if YOUNG { f.s[i] + g * uz } else { f.s[i] - t * f.slip[i] });
            if ODD {
                self.crossed(f, i, [f.x[i], f.y[i], f.s[i], ux, uy, uz, g], f.z, end - 2.0 * h, h);
            }
            let o = |c: usize| {
                let v = f.own[c][i];
                v + on * (v - f.before[c][i])
            };
            let mut e = [o(0), o(1), o(2)];
            let mut b = [zero - beta * o(4), beta * o(3), zero];
            let mut late = [zero; 2];
            if TABLES == 1 {
                late = tables[0].four(x, y, s, [ux, uy, uz], &mut e, &mut b);
            } else if TABLES == 2 {
                for a in tables {
                    if a.plain() {
                        let v = a.four(x, y, s, [ux, uy, uz], &mut e, &mut b);
                        late = [late[0] + v[0], late[1] + v[1]];
                    } else {
                        a.out(middle, [x, y, s, ux, uy, uz], &mut e, &mut b, &mut late);
                    }
                }
            }
            // the electric push in two halves about the magnetic turn
            let e = e.map(|e| t * e);
            ux = ux + e[0];
            uy = uy + e[1];
            uz = uz + e[2];
            let g = t / (one + ux * ux + uy * uy + uz * uz).sqrt();
            let b = b.map(|b| g * b);
            let q = F4::all(2.0) / (one + b[0] * b[0] + b[1] * b[1] + b[2] * b[2]);
            let (vx, vy, vz) = (ux + uy * b[2] - uz * b[1], uy + uz * b[0] - ux * b[2], uz + ux * b[1] - uy * b[0]);
            ux = ux + q * (vy * b[2] - vz * b[1]) + e[0];
            uy = uy + q * (vz * b[0] - vx * b[2]) + e[1];
            uz = uz + q * (vx * b[1] - vy * b[0]) + e[2];
            if ODD {
                for a in trims {
                    a.four(middle, h, s, &mut ux, &mut uy, &mut uz);
                }
            }
            let (slow, slip) = speeds(ux, uy, uz);
            let g = t * slow;
            // where the push came earlier or later in the step than its middle
            let (x, y) = (x - F4::all(2.0) * g * late[0], y - F4::all(2.0) * g * late[1]);
            if ODD {
                self.crossed(f, i, [x, y, s, ux, uy, uz, g], middle, end - h, h);
            }
            let (x, y, s) = (x + g * ux, y + g * uy, if YOUNG { s + g * uz } else { s - t * slip });
            (f.x[i], f.y[i], f.s[i]) = (x, y, s);
            (f.ux[i], f.uy[i], f.uz[i]) = (ux, uy, uz);
            (f.slow[i], f.slip[i]) = (slow, slip);
            lo = lo.min(s);
            hi = hi.max(s);
            let g = one / slow;
            sum = sum + slip * g;
            energy = energy + g;
            far = far.max(x * x + y * y);
        }
        f.means(lo, hi, sum, energy);
        far.most()
    }

    /// Block `i`, at `v` {x, y, s, ux, uy, uz} from the flying point `z` at the time `t0`, flies `v[6]` times its momenta in the
    /// time `h`: kept at every screen and plane between
    #[inline(never)]
    fn crossed(&mut self, f: &Flock, i: usize, v: [F4; 7], z: f64, t0: f64, h: f64) {
        let v = v.map(|v| v.get());
        for k in 0..(f.n - 4 * i).min(4) {
            let v = v.map(|v| v[k] as f64);
            fast::cross(&mut self.screens, &mut self.planes, &mut self.plane, f.id[4 * i + k] as usize, [v[0], v[1], z + v[2]], [v[3], v[4], v[5]], v[6], t0, h);
        }
    }
}

impl Trim {
    /// Turns the momenta of four at `s` from the flying point `z` in a step of twice `h`
    fn four(&self, z: f64, h: f64, s: F4, ux: &mut F4, uy: &mut F4, uz: &mut F4) {
        let (s, mut u) = (s.get(), [ux.get(), uy.get(), uz.get()]);
        for k in 0..4 {
            let v = [u[0][k] as f64, u[1][k] as f64, u[2][k] as f64];
            let u2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
            let (z, l) = (z + s[k] as f64, h * v[2] / (1.0 + u2).sqrt());
            let l = (z + l).min(self.z0 + self.length) - (z - l).max(self.z0);
            if l > 0.0 {
                // a magnet turns the momentum, it does not change its size
                let (x, y) = (v[0] + self.kick[0] * l, v[1] + self.kick[1] * l);
                (u[0][k], u[1][k], u[2][k]) = (x as f32, y as f32, (u2 - x * x - y * y).max(1e-12).sqrt() as f32);
            }
        }
        (*ux, *uy, *uz) = (F4::new(u[0]), F4::new(u[1]), F4::new(u[2]));
    }
}

impl Table {
    /// Adds the fields at four places to `e` and `b`, for electrons of momentum `u`. Gives the first moment of the push
    /// across about the step's middle
    #[inline(always)]
    fn four(&self, x: F4, y: F4, s: F4, u: [F4; 3], e: &mut [F4; 3], b: &mut [F4; 3]) -> [F4; 2] {
        let t = ((s - F4::all(self.first as f32)) * F4::all(self.per as f32)).max(F4::all(0.0)).min(F4::all(self.v.len() as f32 - 1.001)).get();
        let mut v = [[F4::all(0.0); 4]; COLS / 4];
        for k in 0..4 {
            let j = t[k] as u32 as usize;
            let w = F4::all(t[k] - j as f32);
            let (p, q) = (&self.v[j], &self.v[j + 1]);
            for (v, (p, q)) in v.iter_mut().zip(p.iter().zip(q)) {
                v[k] = *p + w * (*q - *p);
            }
        }
        let [a, c, d, f] = v.map(F4::turned);
        let r = x * x + y * y;
        let ez = a[0] + r * (a[1] + r * a[2]);
        let er = a[3] + r * (c[0] + r * c[1]);
        let bt = c[2] + r * (c[3] + r * d[0]);
        let br = d[1] + r * d[2];
        let bz = d[3] + r * f[0];
        let (br1, bz1) = (f[1], f[2]);
        let w = F4::all(1.0) / u[2];
        let (sx, sy) = (u[0] * w, u[1] * w);
        // a solenoid turns what the push has given: not the same for a push that comes early in the step as for a late one;
        // and the electron is farther out before or after the middle, where the push is stronger or weaker
        let (px, py) = (br1 * y, br1 * x);
        let out = er - bt;
        let (qx, qy) = (out * x - br * y, out * y + br * x);
        e[0] = e[0] + er * x - br1 * sy - (bz * py - bz1 * qy) * w;
        e[1] = e[1] + er * y + br1 * sx - (bz * px + bz1 * qx) * w;
        e[2] = e[2] + ez;
        b[0] = b[0] + br * x - bt * y;
        b[1] = b[1] + br * y + bt * x;
        b[2] = b[2] + bz;
        [sy * bz1 - px, py - sx * bz1]
    }

    /// The same of elements out of their places, one after another; `z` is the flying point
    #[inline(never)]
    fn out(&self, z: f64, v: [F4; 6], e: &mut [F4; 3], b: &mut [F4; 3], late: &mut [F4; 2]) {
        let v = v.map(F4::get);
        let (mut de, mut db, mut dl) = ([[0f32; 4]; 3], [[0f32; 4]; 3], [[0f32; 4]; 2]);
        for k in 0..4 {
            let v = v.map(|v| v[k] as f64);
            // the element's axis leans this much toward x and y a mm
            let (ax, ay) = (self.turned[1], -self.turned[0]);
            let (x, y) = (v[0] - self.moved[0], v[1] - self.moved[1]);
            let l = z + v[2] - self.z0 + ax * x + ay * y;
            let (x, y) = (x - ax * l, y - ay * l);
            let (mut p, mut q) = ([F4::all(0.0); 3], [F4::all(0.0); 3]);
            let one = |v: f64| F4::all(v as f32);
            let w = self.four(one(x), one(y), one(l + self.z0 - z), [one(v[3]), one(v[4]), one(v[5])], &mut p, &mut q);
            let (p, q, ax, ay) = (p.map(|v| v.get()[0]), q.map(|v| v.get()[0]), ax as f32, ay as f32);
            // the fields turned back from the element's axes
            for (d, p) in [(&mut de, p), (&mut db, q)] {
                d[0][k] = p[0] + ax * p[2];
                d[1][k] = p[1] + ay * p[2];
                d[2][k] = p[2] - ax * p[0] - ay * p[1];
            }
            (dl[0][k], dl[1][k]) = (w[0].get()[0], w[1].get()[0]);
        }
        for a in 0..3 {
            e[a] = e[a] + F4::new(de[a]);
            b[a] = b[a] + F4::new(db[a]);
        }
        for a in 0..2 {
            late[a] = late[a] + F4::new(dl[a]);
        }
    }
}
