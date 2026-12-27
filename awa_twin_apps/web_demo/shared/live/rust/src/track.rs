//! The tracker: zone 1 step by step in time, the external fields and the bunch's own, then zone 2's magnets.

use crate::bunch::Bunch;
use crate::four::F4;
use crate::knobs::*;
use crate::line::{self, machine, Field, Kind, Map, Trim, Two, K};
#[cfg(test)]
use crate::line::{SCREENS, TWO, ZONE2};
use crate::sheet::Sheet;
use crate::space::{Cells, Size, Solver};
use crate::{C_MM_PS, MASS_MEV};
use std::sync::OnceLock;

#[path = "again.rs"]
mod again;
#[path = "fast.rs"]
mod fast;
#[path = "flock.rs"]
mod flock;

/// What a charge of 1 pC does to an electron 1 mm away, over m c^2 [1/mm]
const COULOMB: f64 = 8.9875517923e-6 / MASS_MEV;
/// Zone 2's design momentum, which its K1s are for [m c]
const TWO_P: f64 = 60.0 / MASS_MEV;
/// The envelope's columns
pub const COLUMNS: usize = 10;

/// How finely a run is tracked
#[derive(Clone, Copy, PartialEq)]
pub struct Steps {
    /// the time step while electrons leave the cathode [mm/c], and the largest one
    pub first: f64,
    pub largest: f64,
    /// its growth per mm/c after that
    pub growth: f64,
    /// the largest once all are fast, by `fast`'s averages of the fields over each step; 0 for never
    pub long: f64,
    /// a long step is at most this part of the way on which a solenoid turns an electron by 1 rad
    pub turn: f64,
    /// they are fast at this momentum [m c]
    pub swift: f64,
    /// the time between two solutions of the bunch's own field: this part of its distance from the cathode, at most
    /// `solve_most` [mm/c]
    pub solve: f64,
    pub solve_most: f64,
    /// every solution at this interval instead, if not 0, as the reference does
    pub solve_fixed: f64,
    pub space_charge: bool,
    /// the image behind the cathode as well
    pub image: bool,
    /// a control, wrong on purpose: the image's magnetic push as if it flew along with the bunch
    pub image_along: bool,
    /// the layer at the cathode, thinner than a cell, from flat sheets (`sheet`)
    pub sheet: bool,
    /// a judge for the emission: up to this time [mm/c] the field is summed over every pair, each charge and its image with
    /// its own velocity; slow, 0 for never
    pub direct: f64,
    /// in that sum each charge is a flat disk of about this radius [mm] (Kuzmin's, whose field is known): sharp along the
    /// flight, smooth across, so that a few big charges do not stand for a grainy sheet
    pub disk: f64,
    pub grid: Size,
    /// the solenoids' fields only to first order in r, as RF-Track's 1D maps have them: Bz the same at every r. False:
    /// with the next order, which Maxwell's equations ask for
    pub first_order: bool,
    /// the bunch's own field after YAG4 as well; the twin leaves it out
    pub after_yag4: bool,
}

impl Steps {
    pub const FINE: Steps = Steps {
        first: 0.05,
        largest: 2.0,
        growth: 0.02,
        long: 16.0,
        swift: 0.5,
        turn: 0.005,
        solve: 0.06,
        solve_most: 100.0,
        solve_fixed: 0.0,
        space_charge: true,
        image: true,
        image_along: false,
        sheet: true,
        direct: 0.0,
        disk: 0.015,
        grid: Size::USUAL,
        first_order: false,
        after_yag4: false,
    };
    pub const ROUGH: Steps =
        Steps { first: 0.15, largest: 4.0, growth: 0.04, long: 32.0, turn: 0.02, solve: 0.08, solve_most: 200.0, ..Steps::FINE };
}

/// The places in zone 1 at which every macroparticle is kept (`Run::planes`), closer together near the cathode
pub const PLANES: usize = 96;

/// Where plane `i` is [mm]; the last is the last screen of zone 1
pub fn plane(i: usize) -> f64 {
    machine().zone2() * ((i + 1) as f64 / PLANES as f64).powf(1.5)
}

/// The macroparticles that crossed a screen: x, y [mm], ux, uy, uz [m c], t [mm/c]; NaN for one that did not
#[derive(Clone)]
pub struct Screen(pub Vec<[f64; 6]>);

/// A run under way
pub struct Run {
    k: Vec<f64>,
    fields: Vec<Field>,
    trims: Vec<Trim>,
    /// how far the parts behind YAG4 are from their places, in the order of `Machine::two`: x, y, z [mm], roll, pitch, yaw [rad]
    off: Vec<[f64; 6]>,
    /// where each was lost [mm]; NaN for one that was not
    lost: Vec<f64>,
    steps: Steps,
    /// each macroparticle's charge [pC]
    charge: f64,
    p: Bunch,
    /// 0 not yet emitted, 1 under way, 2 lost
    is: Vec<u8>,
    time: f64,
    emitted: f64,
    /// the bunch in columns, in place of `p`, if the steps may be long
    flock: Option<flock::Flock>,
    /// the next screen or plane that some have not come to [mm]
    watch: f64,
    /// the bunch is the settings' own, not a file's: `again`. The elements ahead before which it is kept [mm], the last first,
    /// and where it was
    usual: bool,
    stops: Vec<f64>,
    places: Vec<again::Place>,
    /// how strongly the solenoids turn and whether there is a linac, `fast::STIFF` mm apart; the bunch's ends and its mean
    /// energy after the last long step, and that step
    stiff: Vec<[f64; 2]>,
    last: f64,
    place: [f64; 3],
    solved: f64,
    e: [Vec<f64>; 3],
    b: [Vec<f64>; 3],
    /// the bunch's own field on each: Ex, Ey, Ez, and the parts of Ex and Ey that a magnetic field goes with (the
    /// charges' less their image's, which flies the other way); as last solved, and the solution before
    own: [Vec<f64>; 5],
    before: [Vec<f64>; 5],
    /// when that one was
    solved_before: f64,
    grid: Grid,
    pub screens: Vec<Screen>,
    /// at EYG1, at the end of the side line behind the bending magnet EEX_D1, in the bent line's own axes
    pub side: Screen,
    /// the macroparticles at each `plane()`, if they are wanted (`keep_planes()`), and the next plane of each
    pub planes: Vec<Screen>,
    plane: Vec<usize>,
    /// [z, rms x, rms y, x, y, kinetic energy MeV, emittances x, y mm mrad, rms length ps, rms spread keV, charge pC]
    pub envelope: Vec<[f64; COLUMNS + 1]>,
    two: Vec<[f64; COLUMNS + 1]>,
    next: f64,
    pub done: bool,
    pub count: usize,
}

struct Grid {
    solver: Solver,
    rho: Vec<f32>,
    phi: Vec<f32>,
    /// the gradient of the charges' potential and of their image's, three numbers a node (and one unused)
    grad: [Vec<F4>; 2],
    /// where the grid was last: its first node [mm] and its nodes per mm; what a unit of its gradient is on an electron
    /// across and along the flight; whether the image was solved
    first: [f64; 3],
    per_mm: [f64; 3],
    unit: [f64; 2],
    image: bool,
    along: bool,
    /// its cells in the bunch's own frame, that frame's gamma, and the bunch's largest width there [mm]
    cells: Cells,
    gamma: f64,
    most: f64,
    solved: bool,
    sheet: Option<Sheet>,
    /// the electrons emitted when it was solved
    count: f64,
}

impl Grid {
    fn new(n: Size) -> Self {
        let m = n.nodes();
        Grid {
            solver: Solver::new(n),
            rho: vec![0.0; m],
            phi: vec![0.0; m],
            grad: [vec![F4::all(0.0); m], vec![F4::all(0.0); m]],
            first: [0.0; 3],
            per_mm: [0.0; 3],
            unit: [0.0; 2],
            image: false,
            along: false,
            cells: Cells::around([1.0; 3], n),
            gamma: 1.0,
            most: 0.0,
            solved: false,
            sheet: None,
            count: 0.0,
        }
    }
}

impl Grid {
    /// Lays the grid about a bunch from `lo` to `hi` [mm] of the speed `beta`, empty
    fn lay(&mut self, steps: &Steps, lo: [f64; 3], hi: [f64; 3], beta: f64) {
        let Size(nx, ny, nz) = steps.grid;
        self.gamma = 1.0 / (1.0 - beta * beta).sqrt();
        let w = [hi[0] - lo[0], hi[1] - lo[1], (hi[2] - lo[2]) * self.gamma];
        // no flat grids: a cell not under a hundredth of another
        self.most = w.iter().cloned().fold(0.0, f64::max);
        // the charges stay one node away from the edges, where the potential's slope is known from one side only and
        // would hold a push of each charge on itself
        self.cells = Cells::around(w.map(|v| v.max(0.01 * self.most) * 1.0001), Size(nx - 2, ny - 2, nz - 2));
        let h = self.cells.sizes();
        self.per_mm = [1.0 / h[0], 1.0 / h[1], self.gamma / h[2]];
        for (a, n) in [nx, ny, nz].into_iter().enumerate() {
            self.first[a] = 0.5 * (lo[a] + hi[a]) - 0.5 * (n - 1) as f64 / self.per_mm[a];
        }
        self.rho.fill(0.0);
    }

    /// The gradients of the potentials of the charges on it, `charge` [pC] each unit, and of their image; its places are from
    /// `z` [mm] on
    fn solve(&mut self, steps: &Steps, charge: f64, z: f64) {
        let (s, h, gamma) = (COULOMB * charge, self.cells.sizes(), self.gamma);
        self.unit = [-s * gamma, -s];
        self.solver.potential(&self.rho, self.cells, &mut self.phi);
        gradient(steps.grid, &self.phi, h, &mut self.grad[0]);
        self.along = steps.image_along;
        // the bunch starts one and a half cells after the first node
        let first = z + self.first[2];
        self.image = steps.image && 2.0 * (gamma * first + 1.5 * h[2]) < 10.0 * self.most;
        if self.image {
            self.solver.image_potential(&self.rho, self.cells, first * gamma, &mut self.phi);
            gradient(steps.grid, &self.phi, h, &mut self.grad[1]);
        }
    }

    /// The first of the eight nodes about a place [mm], and how far it is into their cell
    #[inline(always)]
    fn place(&self, n: Size, v: [f64; 3]) -> (usize, [f32; 3]) {
        let c: [f64; 3] = std::array::from_fn(|a| (v[a] - self.first[a]) * self.per_mm[a]);
        let i = [(c[0] as usize).min(n.0 - 2), (c[1] as usize).min(n.1 - 2), (c[2] as usize).min(n.2 - 2)];
        ((i[0] * n.2 + i[2]) * n.1 + i[1], std::array::from_fn(|a| (c[a] - i[a] as f64).clamp(0.0, 1.0) as f32))
    }

    /// The field at a place as `Run::own` has it, from the last solution
    fn at(&self, n: Size, v: [f64; 3]) -> [f64; 5] {
        let (j, [x, y, z]) = self.place(n, v);
        let c = corners(n, x, y, z);
        let mut r = [0.0; 5];
        for (g, sign) in self.grad.iter().zip([1.0, if self.along { 1.0 } else { -1.0 }]).take(1 + self.image as usize) {
            let mut e = [0f32; 3];
            for (k, w) in c {
                for a in 0..3 {
                    e[a] += w * g[j + k].get()[a];
                }
            }
            let (ex, ey) = (self.unit[0] * e[0] as f64, self.unit[0] * e[1] as f64);
            r[0] += ex;
            r[1] += ey;
            r[2] += self.unit[1] * e[2] as f64;
            // an image flies the other way: its magnetic field is turned
            r[3] += sign * ex;
            r[4] += sign * ey;
        }
        if let Some(s) = &self.sheet {
            r[2] += self.unit[1] * s.at(v[0], v[1], v[2]);
        }
        r
    }
}

impl Run {
    pub fn new(k: &[f64], n: usize, steps: Steps) -> Self {
        let mut r = Self::with(k, again::bunch(k, n), steps);
        r.usual = true;
        r
    }

    /// A run of the cathode bunch `p`
    pub fn with(k: &[f64], mut p: Bunch, steps: Steps) -> Self {
        let n = p.len();
        let (a, b) = (-k[GUN_YAW] * 1e-3, k[GUN_PITCH] * 1e-3);
        if a != 0.0 || b != 0.0 {
            // onto the tilted gun's cathode, as the twin's `_on_cathode()`
            for i in 0..n {
                p.z[i] = (a * p.x[i] + b * p.y[i]).max(0.0) + 1e-6;
                p.ux[i] -= a * p.uz[i];
                p.uy[i] -= b * p.uz[i];
            }
        }
        let first = p.t0.iter().cloned().fold(f64::MAX, f64::min);
        let last = p.t0.iter().cloned().fold(f64::MIN, f64::max);
        let z = || vec![0.0; n];
        let mut r = Run {
            fields: line::fields(k, crests()).into_iter().filter(|f| f.strength != 0.0).collect(),
            trims: line::trims(k),
            off: vec![[0.0; 6]; machine().two.len()],
            lost: vec![f64::NAN; n],
            k: k.to_vec(),
            steps,
            charge: k[CHARGE] / n as f64,
            is: vec![0; n],
            time: first - 1e-9,
            emitted: last,
            flock: None,
            watch: 0.0,
            usual: false,
            stops: vec![],
            places: vec![],
            stiff: vec![],
            last: 0.0,
            place: [0.0; 3],
            solved: f64::MIN,
            e: [z(), z(), z()],
            b: [z(), z(), z()],
            own: [z(), z(), z(), z(), z()],
            before: [z(), z(), z(), z(), z()],
            solved_before: f64::MIN,
            grid: Grid::new(steps.grid),
            screens: vec![Screen(vec![[f64::NAN; 6]; n]); machine().screens.len()],
            side: Screen(vec![[f64::NAN; 6]; n]),
            planes: vec![],
            plane: vec![0; n],
            envelope: vec![],
            two: vec![],
            next: 0.0,
            done: n == 0,
            count: 0,
            p,
        };
        for (i, o) in &machine().offsets {
            r.misalign(*i, [o[0], o[1], o[2]], [o[3], o[4], o[5]]);
        }
        r
    }

    /// Moves an element by `m` [mm] and turns it by `t` (roll, pitch, yaw [rad]); `element` as `capi::ft_misalign`. False if
    /// there is none
    pub fn misalign(&mut self, element: usize, m: [f64; 3], t: [f64; 3]) -> bool {
        let o = [m[0], m[1], m[2], t[0], t[1], t[2]];
        match element {
            1..=11 => {
                for f in self.fields.iter_mut().filter(|f| Some(f.name) == line::tube(element)) {
                    f.moved = m;
                    f.turned = [t[1], t[2]];
                }
                true
            }
            101..=110 => {
                let two = machine().two.iter().zip(&mut self.off).filter(|(e, _)| matches!(e, Two::Quad(..)));
                two.map(|(_, o)| o).nth(element - 101).map(|x| *x = o).is_some()
            }
            // a steering magnet's field is the same everywhere across: only its roll and its place along the line count
            201..=212 => {
                let i = line::steer(element).unwrap();
                for x in machine().two.iter().zip(&mut self.off).filter(|(e, _)| matches!(e, Two::Kick(_, _, j) if *j == i)) {
                    *x.1 = o;
                }
                if let Some(at) = machine().trims.iter().find(|x| x.2 == i) {
                    for x in self.trims.iter_mut().filter(|x| x.knob == i) {
                        x.z0 = at.0 + m[2];
                        x.kick = rolled(line::kick(&self.k, i, x.length), t[0]);
                    }
                }
                true
            }
            _ => false,
        }
    }

    /// The own field on a grid of `size`, and after YAG4 as well or not; before the first step
    pub fn own_field_with(&mut self, size: Size, after_yag4: bool) {
        self.steps.after_yag4 = after_yag4;
        if size != self.steps.grid {
            self.steps.grid = size;
            self.grid = Grid::new(size);
        }
    }

    /// Every macroparticle is kept at each `plane()` too; before the first step
    pub fn keep_planes(&mut self) {
        self.planes = vec![Screen(vec![[f64::NAN; 6]; self.p.len()]); PLANES];
    }

    pub fn solves(&self) -> (usize, usize) {
        (self.grid.solver.solves, self.grid.solver.kernels)
    }

    /// How far the time is [mm/c], from the middle of the emission
    pub fn time(&self) -> f64 {
        self.time
    }

    /// Those under way now: x, y, z [mm], ux, uy, uz [m c] and the bunch's own field solved here, `own`'s five [1/mm]
    pub fn snapshot(&mut self) -> Vec<[f64; 11]> {
        self.own_field();
        let (p, o) = (&self.p, &self.own);
        (0..p.len())
            .filter(|&i| self.is[i] == 1)
            .map(|i| {
                [p.x[i], p.y[i], p.z[i], p.ux[i], p.uy[i], p.uz[i], o[0][i], o[1][i], o[2][i], o[3][i], o[4][i]]
            })
            .collect()
    }

    /// How far the bunch is, 0 to 1
    pub fn progress(&self) -> f64 {
        if self.done {
            1.0
        } else {
            (self.time / machine().zone2()).clamp(0.0, 0.999)
        }
    }

    /// One step in time
    pub fn step(&mut self) {
        if self.done {
            return;
        }
        if self.count == 0 {
            self.begin_again();
        } else {
            self.mark();
        }
        self.count += 1;
        let s = self.steps;
        if self.count == 1 && s.long > 0.0 && s.direct == 0.0 {
            self.flock = Some(flock::Flock::from(self));
        }
        let grown = self.flock.as_ref().is_some_and(|f| !f.young);
        let largest = if grown { self.limit() } else { s.largest };
        let dt = if self.time < self.emitted {
            s.first
        } else {
            (s.first + s.growth * (self.time - self.emitted)).min(largest)
        };
        if s.space_charge {
            let every = if s.solve_fixed > 0.0 { s.solve_fixed } else { (s.solve * self.time).min(s.solve_most).max(dt) };
            if self.time >= self.solved + every - 1e-6 {
                self.solved_before = self.solved;
                if let Some(f) = &mut self.flock {
                    f.solve(&mut self.grid, &s, self.charge);
                } else {
                    std::mem::swap(&mut self.own, &mut self.before);
                    self.own_field();
                }
                self.solved = self.time;
            }
        }
        if self.flock.is_some() {
            return self.flock_step(dt);
        }
        let n = self.p.len();
        // each one's own time step: from its emission
        let mut d = vec![dt; n];
        let end = self.time + dt;
        // those that left since the last solution hold a new one back as well
        let new = (0..n).filter(|&i| self.is[i] == 0 && self.p.t0[i] < end).count() as f64;
        for i in 0..n {
            if self.is[i] == 0 {
                if self.p.t0[i] < end {
                    self.is[i] = 1;
                    d[i] = end - self.p.t0[i];
                    // the field of those before it, from the last solution
                    if s.space_charge && self.grid.solved {
                        let mut v = self.grid.at(s.grid, [self.p.x[i], self.p.y[i], self.p.z[i]]);
                        // by its place in time among those of this step
                        v[2] *= 1.0 + (new * ((self.p.t0[i] - self.time) / dt).clamp(0.0, 1.0) / self.grid.count.max(1.0)).min(1.0);
                        for (o, v) in self.own.iter_mut().zip(v) {
                            o[i] = v;
                        }
                    }
                } else {
                    d[i] = 0.0;
                }
            } else if self.is[i] == 2 {
                d[i] = 0.0;
            }
        }
        self.drift(&d, end, 1.0);
        self.force(&d, end);
        self.push(&d);
        self.drift(&d, end, 0.0);
        self.time = end;
        self.after();
    }

    /// Half a step of straight flight, which ends `after` halves before `end`
    fn drift(&mut self, d: &[f64], end: f64, after: f64) {
        let p = &mut self.p;
        for i in 0..d.len() {
            if d[i] == 0.0 {
                continue;
            }
            let h = 0.5 * d[i] / (1.0 + p.ux[i] * p.ux[i] + p.uy[i] * p.uy[i] + p.uz[i] * p.uz[i]).sqrt();
            let z = p.z[i] + h * p.uz[i];
            if z > machine().screens[0].1 - 1.0 {
                for (j, s) in machine().screens[..4].iter().enumerate() {
                    if p.z[i] < s.1 && z >= s.1 {
                        let f = (s.1 - p.z[i]) / p.uz[i];
                        let t = end - 0.5 * d[i] * (after + 1.0 - f / h);
                        self.screens[j].0[i] =
                            [p.x[i] + f * p.ux[i], p.y[i] + f * p.uy[i], p.ux[i], p.uy[i], p.uz[i], t];
                    }
                }
            }
            while self.plane[i] < self.planes.len() && z >= plane(self.plane[i]) {
                let j = self.plane[i];
                let f = (plane(j) - p.z[i]) / p.uz[i];
                let t = end - 0.5 * d[i] * (after + 1.0 - f / h);
                self.planes[j].0[i] = [p.x[i] + f * p.ux[i], p.y[i] + f * p.uy[i], p.ux[i], p.uy[i], p.uz[i], t];
                self.plane[i] += 1;
            }
            p.x[i] += h * p.ux[i];
            p.y[i] += h * p.uy[i];
            p.z[i] = z;
        }
    }

    /// The fields on each macroparticle, `self.e` and `self.b`, half its step before `end`
    fn force(&mut self, d: &[f64], end: f64) {
        self.b[2].fill(0.0);
        if self.steps.space_charge {
            // the last two solutions carried on to now
            let (now, last) = (end - 0.5 * (end - self.time), self.solved - self.solved_before);
            let f = if self.solved_before > -1e300 && last > 0.0 { (now - self.solved) / last } else { 0.0 };
            let (mut pz, mut en) = (0.0, 1e-300);
            let p = &self.p;
            for i in 0..d.len() {
                if self.is[i] == 1 {
                    pz += p.uz[i];
                    en += (1.0 + p.ux[i] * p.ux[i] + p.uy[i] * p.uy[i] + p.uz[i] * p.uz[i]).sqrt();
                }
            }
            let beta = pz / en;
            for i in 0..d.len() {
                // one that was not there two solutions ago has only the last
                let f = if self.before[2][i] == 0.0 { 0.0 } else { f };
                let v = |c: usize| self.own[c][i] + f * (self.own[c][i] - self.before[c][i]);
                self.e[0][i] = v(0);
                self.e[1][i] = v(1);
                self.e[2][i] = v(2);
                self.b[0][i] = -beta * v(4);
                self.b[1][i] = beta * v(3);
            }
        } else {
            for c in 0..3 {
                self.e[c].fill(0.0);
                self.b[c].fill(0.0);
            }
        }
        let (lo, hi) = self.extent();
        for f in &self.fields {
            let m = &line::maps()[f.map];
            let z0 = f.z0 + f.moved[2];
            if hi < z0 - 1.0 || lo > z0 + m.length() + 1.0 {
                continue;
            }
            match f.kind {
                Kind::Gun => add::<0>(f, m, &self.p, d, end, &mut self.e, &mut self.b),
                Kind::Linac => add::<1>(f, m, &self.p, d, end, &mut self.e, &mut self.b),
                Kind::Solenoid if self.steps.first_order => add::<3>(f, m, &self.p, d, end, &mut self.e, &mut self.b),
                Kind::Solenoid => add::<2>(f, m, &self.p, d, end, &mut self.e, &mut self.b),
            }
        }
    }

    fn push(&mut self, d: &[f64]) {
        let p = &mut self.p;
        let ([ex, ey, ez], [bx, by, bz]) = (&self.e, &self.b);
        for i in 0..d.len() {
            let h = 0.5 * d[i];
            let (x, y, z) = (p.ux[i] + h * ex[i], p.uy[i] + h * ey[i], p.uz[i] + h * ez[i]);
            let g = h / (1.0 + x * x + y * y + z * z).sqrt();
            let (a, b, c) = (g * bx[i], g * by[i], g * bz[i]);
            let s = 2.0 / (1.0 + a * a + b * b + c * c);
            let (vx, vy, vz) = (x + y * c - z * b, y + z * a - x * c, z + x * b - y * a);
            p.ux[i] = x + s * (vy * c - vz * b) + h * ex[i];
            p.uy[i] = y + s * (vz * a - vx * c) + h * ey[i];
            p.uz[i] = z + s * (vx * b - vy * a) + h * ez[i];
        }
        for t in &self.trims {
            for i in 0..d.len() {
                if d[i] == 0.0 {
                    continue;
                }
                // the part of the step inside the magnet
                let v = p.uz[i] / (1.0 + p.ux[i] * p.ux[i] + p.uy[i] * p.uy[i] + p.uz[i] * p.uz[i]).sqrt();
                let h = 0.5 * d[i] * v;
                let l = (p.z[i] + h).min(t.z0 + t.length) - (p.z[i] - h).max(t.z0);
                if l > 0.0 {
                    // a magnet turns the momentum, it does not change its size
                    let u2 = p.ux[i] * p.ux[i] + p.uy[i] * p.uy[i] + p.uz[i] * p.uz[i];
                    p.ux[i] += t.kick[0] * l;
                    p.uy[i] += t.kick[1] * l;
                    p.uz[i] = (u2 - p.ux[i] * p.ux[i] - p.uy[i] * p.uy[i]).max(1e-12).sqrt();
                }
            }
        }
    }

    /// The first and the last z of those under way
    fn extent(&self) -> (f64, f64) {
        let mut r = (f64::MAX, f64::MIN);
        for i in 0..self.is.len() {
            if self.is[i] == 1 {
                r = (r.0.min(self.p.z[i]), r.1.max(self.p.z[i]));
            }
        }
        r
    }

    /// Losses, the envelope, and zone 2 once all are at its start
    fn after(&mut self) {
        let (mut left, mut z, mut m) = (false, 0.0, 0.0);
        for i in 0..self.is.len() {
            if self.is[i] == 1 {
                if self.p.z[i] < 0.0 || self.p.x[i].hypot(self.p.y[i]) > machine().radius(self.p.z[i]) {
                    self.is[i] = 2;
                    self.lost[i] = self.p.z[i];
                    for o in self.own.iter_mut().chain(&mut self.before) {
                        o[i] = 0.0;
                    }
                    continue;
                }
                m += 1.0;
                z += self.p.z[i];
                left |= self.p.z[i] < machine().zone2();
            } else {
                left |= self.is[i] == 0;
            }
        }
        let z = z / f64::max(m, 1.0);
        if m > 1.0 && z >= self.next {
            let v = self.is.iter().enumerate().filter(|a| *a.1 == 1).map(|(i, _)| {
                let p = &self.p;
                let g = (1.0 + p.ux[i] * p.ux[i] + p.uy[i] * p.uy[i] + p.uz[i] * p.uz[i]).sqrt();
                [p.x[i], p.y[i], p.ux[i], p.uy[i], p.z[i] / C_MM_PS, (g - 1.0) * MASS_MEV]
            });
            self.envelope.push(moments(z, v, self.charge));
            self.next = z + 25.0;
        }
        if !left || self.time > machine().zone2() + 1000.0 {
            self.zone2();
            self.done = true;
        }
    }

    /// The bunch's own field on each macroparticle: the potential in the frame that moves with it (`space`), its
    /// charges and its image's put on the grid, and back, by the nearest eight nodes
    fn own_field(&mut self) {
        if self.steps.direct != 0.0 && self.time < self.steps.direct {
            return self.own_field_by_pairs();
        }
        let size = self.steps.grid;
        let nx = size.0;
        let (mut lo, mut hi, mut n) = ([f64::MAX; 3], [f64::MIN; 3], 0);
        let (mut pz, mut en) = (0.0, 0.0);
        let p = &self.p;
        for i in 0..p.len() {
            if self.is[i] != 1 {
                continue;
            }
            for (a, v) in [p.x[i], p.y[i], p.z[i]].into_iter().enumerate() {
                lo[a] = lo[a].min(v);
                hi[a] = hi[a].max(v);
            }
            pz += p.uz[i];
            en += (1.0 + p.ux[i] * p.ux[i] + p.uy[i] * p.uy[i] + p.uz[i] * p.uz[i]).sqrt();
            n += 1;
        }
        for v in &mut self.own {
            v.fill(0.0);
        }
        self.grid.solved = false;
        if n < 2 {
            return;
        }
        let g = &mut self.grid;
        g.lay(&self.steps, lo, hi, pz / en);
        for i in 0..p.len() {
            if self.is[i] == 1 {
                let (j, [x, y, z]) = g.place(size, [p.x[i], p.y[i], p.z[i]]);
                for (k, w) in corners(size, x, y, z) {
                    g.rho[j + k] += w;
                }
            }
        }
        g.solve(&self.steps, self.charge, 0.0);
        g.sheet = None;
        if g.image && self.steps.sheet {
            let q = (0..p.len()).filter(|&i| self.is[i] == 1).map(|i| [p.x[i], p.y[i], p.z[i]]);
            g.sheet = Sheet::new(q, lo, [hi[0], hi[1]], g.first[2], 1.0 / g.per_mm[2], g.cells.sizes()[2], (nx / 2).max(8));
        }
        g.count = n as f64;
        g.solved = true;
        for i in 0..p.len() {
            if self.is[i] == 1 {
                let v = g.at(size, [p.x[i], p.y[i], p.z[i]]);
                for (o, v) in self.own.iter_mut().zip(v) {
                    o[i] = v;
                }
            }
        }
    }

    /// The same by the sum over every pair: each charge flies on with its own velocity, and so does its image, mirrored
    fn own_field_by_pairs(&mut self) {
        let p = &self.p;
        let on: Vec<usize> = (0..p.len()).filter(|&i| self.is[i] == 1).collect();
        // those about to leave the cathode need it as well
        let soon = self.time + self.steps.first;
        let to: Vec<usize> = (0..p.len()).filter(|&i| self.is[i] == 1 || self.is[i] == 0 && p.t0[i] < soon).collect();
        for v in &mut self.own {
            v.fill(0.0);
        }
        self.grid.solved = false;
        if on.len() < 2 {
            return;
        }
        let row = |i: usize| {
            let g = (1.0 + p.uz[i] * p.uz[i]).sqrt();
            [p.x[i], p.y[i], p.z[i], p.ux[i], p.uy[i], p.uz[i], g]
        };
        let a: Vec<[f64; 7]> = on.iter().map(|&i| row(i)).collect();
        let beta = a.iter().map(|v| v[5]).sum::<f64>() / a.iter().map(|v| v[6]).sum::<f64>();
        let (s, disk) = (COULOMB * self.charge, self.steps.disk);
        // E and B at a place, the next electron's own share left out by its distance 0
        let at = |me: usize, x: f64, y: f64, z: f64| {
            let mut e = [0.0; 5];
            for (v, &j) in a.iter().zip(&on) {
                // a macroparticle's own image pulls thousands of times harder than an electron's: left out
                if j == me {
                    continue;
                }
                for (m, q) in [(1.0, 1.0), (-1.0, -1.0)] {
                    let g = v[6];
                    let (dx, dy, dz) = (x - v[0], y - v[1], g * (z - m * v[2]));
                    let h = disk + dz.abs();
                    let r2 = dx * dx + dy * dy + h * h;
                    let k = q / (r2 * r2.sqrt());
                    let (ex, ey) = (g * k * dx, g * k * dy);
                    e[0] += ex;
                    e[1] += ey;
                    e[2] += if dz == 0.0 { 0.0 } else { k * h * dz.signum() };
                    // By and -Bx
                    e[3] += m * v[5] / g * ex;
                    e[4] += m * v[5] / g * ey;
                }
            }
            [s * e[0], s * e[1], s * e[2], s * e[3] / beta, s * e[4] / beta]
        };
        let w = std::thread::available_parallelism().map_or(1, |n| n.get()).min(4);
        let out: Vec<Vec<[f64; 5]>> = std::thread::scope(|t| {
            let at = &at;
            let h: Vec<_> = to.chunks(to.len().div_ceil(w)).map(|c| t.spawn(move || c.iter().map(|&i| at(i, p.x[i], p.y[i], p.z[i])).collect())).collect();
            h.into_iter().map(|h| h.join().unwrap()).collect()
        });
        for (&i, v) in to.iter().zip(out.iter().flatten()) {
            for (o, v) in self.own.iter_mut().zip(v) {
                o[i] = *v;
            }
        }
    }

    /// Zone 2 from the last screen of zone 1: straight flight, steering and four-pole magnets, no own field, as the twin
    fn zone2(&mut self) {
        let mut a: Vec<(usize, [f64; 6])> =
            self.screens[3].0.iter().cloned().enumerate().filter(|(_, v)| v[0].is_finite()).collect();
        // slopes in place of the transverse momenta
        for (_, v) in a.iter_mut() {
            v[2] /= v[4];
            v[3] /= v[4];
        }
        let mut stops: Vec<(f64, usize)> = vec![(machine().screens[4].1 - machine().zone2(), 4), (machine().screens[5].1 - machine().zone2(), 5), (machine().side.entrance, 8)];
        let end = stops[1].0;
        stops.extend((0..=128).map(|i| (end * i as f64 / 128.0, 9)));
        stops.sort_by(|a, b| a.0.total_cmp(&b.0));
        let mut z = 0.0;
        let off = self.off.clone();
        let mut el = machine().two.iter().zip(&off).peekable();
        for (s, what) in stops {
            while z < s - 1e-9 {
                // the element here, or the drift to the next one
                let (kind, z1) = match el.peek() {
                    None => (None, s),
                    Some((e, off)) => {
                        let (Two::Quad(b, l, _) | Two::Kick(b, l, _)) = e;
                        if z < b - 1e-9 {
                            (None, *b)
                        } else if z > b + l - 1e-9 {
                            el.next();
                            continue;
                        } else {
                            (Some((*e, *off, z - b)), b + l)
                        }
                    }
                };
                let l = z1.min(s) - z;
                for (_, v) in a.iter_mut() {
                    self::two(kind, &self.k, l, v);
                }
                z += l;
                let radius = machine().radius(machine().zone2() + z);
                a.retain(|(i, v)| {
                    let stays = v[0].hypot(v[1]) < radius;
                    if !stays {
                        self.lost[*i] = machine().zone2() + z;
                    }
                    stays
                });
            }
            if what == 9 && self.steps.space_charge && self.steps.after_yag4 && z < end - 1.0 {
                self.push_at_one_place(&mut a, if z == 0.0 { 0.5 } else { 1.0 } * end / 128.0);
            }
            if what == 8 {
                for (i, v) in &a {
                    if let Some(v) = machine().side.through(&[v[0], v[1], v[2] * v[4], v[3] * v[4], v[4], v[5]], self.k[EEX_D1_P] / MASS_MEV) {
                        self.side.0[*i] = v;
                    }
                }
            } else if what < 9 {
                for (i, v) in &a {
                    self.screens[what].0[*i] = [v[0], v[1], v[2] * v[4], v[3] * v[4], v[4], v[5]];
                }
            } else if a.len() > 1 {
                let v = a.iter().map(|(_, v)| {
                    let (x, y) = (v[2] * v[4], v[3] * v[4]);
                    let e = ((1.0 + x * x + y * y + v[4] * v[4]).sqrt() - 1.0) * MASS_MEV;
                    [v[0], v[1], x, y, v[5] / C_MM_PS, e]
                });
                self.two.push(moments(machine().zone2() + z, v, self.charge));
            }
        }
    }

    /// What the bunch's own field does over `l` [mm] to macroparticles that are all at one place along zone 2 (`zone2()`'s
    /// rows), each ahead of or behind the mean by its time
    fn push_at_one_place(&mut self, a: &mut [(usize, [f64; 6])], l: f64) {
        self.is.fill(2);
        let t = a.iter().map(|(_, v)| v[5]).sum::<f64>() / a.len().max(1) as f64;
        let g = |v: &[f64; 6]| (1.0 + v[4] * v[4] * (1.0 + v[2] * v[2] + v[3] * v[3])).sqrt();
        for (i, v) in a.iter() {
            let (i, p) = (*i, &mut self.p);
            self.is[i] = 1;
            (p.x[i], p.y[i], p.z[i]) = (v[0], v[1], 1e6 - (v[5] - t) * v[4] / g(v));
            (p.ux[i], p.uy[i], p.uz[i]) = (v[2] * v[4], v[3] * v[4], v[4]);
        }
        self.own_field();
        let beta = a.iter().map(|(_, v)| v[4]).sum::<f64>() / a.iter().map(|(_, v)| g(v)).sum::<f64>();
        for (i, v) in a.iter_mut() {
            let b = v[4] / g(v);
            let o = |c: usize| self.own[c][*i];
            // the electric push less the magnetic one
            let (x, y) = (o(0) - b * beta * o(3), o(1) - b * beta * o(4));
            let u = [v[2] * v[4] + x * l / b, v[3] * v[4] + y * l / b, v[4] + o(2) * l / b];
            (v[2], v[3], v[4]) = (u[0] / u[2], u[1] / u[2], u[2]);
        }
    }

    /// The numbers at screen `i`: macroparticles, charge pC, then x, y, rms x, rms y, emittances x, y, rms length ps,
    /// mean energy MeV and its rms spread keV (NaN if fewer than two arrived)
    pub fn stats(&self, i: usize) -> [f64; 11] {
        self.stats_of(&self.screens[i])
    }

    /// The same of any screen, such as `side`
    pub fn stats_of(&self, s: &Screen) -> [f64; 11] {
        let s: Vec<_> = s.0.iter().filter(|v| v[0].is_finite()).collect();
        let n = s.len() as f64;
        if s.len() < 2 {
            let mut r = [f64::NAN; 11];
            r[0] = n;
            r[1] = 0.0;
            return r;
        }
        let m = moments(
            0.0,
            s.iter().map(|v| {
                let e = ((1.0 + v[2] * v[2] + v[3] * v[3] + v[4] * v[4]).sqrt() - 1.0) * MASS_MEV;
                [v[0], v[1], v[2], v[3], v[5] / C_MM_PS, e]
            }),
            self.charge,
        );
        [n, m[10], m[3], m[4], m[1], m[2], m[6], m[7], m[8], m[5], m[9]]
    }

    /// What an eye on screen `i` sees: the spot's middle x, y and its rms sizes [mm] on the screen's own scale, whose middle is off
    pub fn seen(&self, i: usize) -> [f64; 4] {
        let (s, [x, y, a, b]) = (self.stats(i), machine().shown[i]);
        [(s[2] - x) * a, (s[3] - y) * b, s[4] * a, s[5] * b]
    }

    /// Where each macroparticle was lost [mm]; NaN for one that was not
    pub fn lost(&self) -> &[f64] {
        &self.lost
    }

    /// The Twiss parameters at screen `i` of all its macroparticles, from their positions and slopes: alpha x, y, beta x,
    /// y [m]
    pub fn twiss(&self, i: usize) -> [f64; 4] {
        let mut r = [f64::NAN; 4];
        let s: Vec<_> = self.screens[i].0.iter().filter(|v| v[0].is_finite()).collect();
        let n = s.len() as f64;
        if s.len() < 3 {
            return r;
        }
        for a in 0..2 {
            let m = |f: &dyn Fn(&[f64; 6]) -> f64| s.iter().map(|v| f(v)).sum::<f64>() / n;
            let (x0, p0) = (m(&|v| v[a]), m(&|v| v[a + 2] / v[4]));
            let xx = m(&|v| (v[a] - x0).powi(2));
            let pp = m(&|v| (v[a + 2] / v[4] - p0).powi(2));
            let xp = m(&|v| (v[a] - x0) * (v[a + 2] / v[4] - p0));
            let e = (xx * pp - xp * xp).max(0.0).sqrt();
            r[a] = -xp / e;
            r[a + 2] = xx / e * 1e-3;
        }
        r
    }

    /// Zone 1's (`two` false) or zone 2's envelope at `n` evenly spaced points, column after column
    pub fn envelope(&self, two: bool, n: usize) -> Vec<f64> {
        let (a, z0, z1) = if two { (&self.two, machine().zone2(), machine().screens[5].1) } else { (&self.envelope, 0.0, machine().zone2()) };
        let mut r = vec![f64::NAN; n * COLUMNS];
        if a.is_empty() {
            return r;
        }
        for i in 0..n {
            let z = z0 + (z1 - z0) * i as f64 / (n - 1) as f64;
            let j = a.partition_point(|v| v[0] < z).clamp(1, a.len().max(2) - 1);
            let (p, q) = (&a[j - 1], &a[j.min(a.len() - 1)]);
            let f = if q[0] > p[0] { ((z - p[0]) / (q[0] - p[0])).clamp(0.0, 1.0) } else { 0.0 };
            for c in 0..COLUMNS {
                r[c * n + i] = p[c + 1] + f * (q[c + 1] - p[c + 1]);
            }
        }
        r
    }
}

/// A steering magnet's push, the magnet turned by `roll` [rad] about the axis
fn rolled(q: [f64; 2], roll: f64) -> [f64; 2] {
    let (s, c) = roll.sin_cos();
    [c * q[0] - s * q[1], c * q[1] + s * q[0]]
}

/// One macroparticle, x, y [mm], its slopes, uz and t, through `l` [mm] of an element of zone 2 or a drift. The element: how far
/// it is from its place (`Run::off`), and how far into it the way begins [mm]
fn two(e: Option<(&Two, &[f64; 6], f64)>, k: &[f64], l: f64, v: &mut [f64; 6]) {
    let u = v[4] * (1.0 + v[2] * v[2] + v[3] * v[3]).sqrt();
    let b = u / (1.0 + u * u).sqrt();
    let u0 = u;
    let path = l * (1.0 + v[2] * v[2] + v[3] * v[3]).sqrt() / b;
    match e {
        Some((Two::Quad(_, length, i), [dx, dy, dz, roll, pitch, yaw], from)) => {
            // K1 is for the design momentum; positive focuses in x
            let q = k[*i] * 1e-6 * TWO_P / u;
            let (s, c) = roll.sin_cos();
            // into the magnet's own axes, and back
            let turn = |v: &mut [f64; 6], s: f64| {
                (v[0], v[1]) = (c * v[0] + s * v[1], c * v[1] - s * v[0]);
                (v[2], v[3]) = (c * v[2] + s * v[3], c * v[3] - s * v[2]);
            };
            // its axis leans this much toward x and y a mm, about its middle
            let (ax, ay, s0) = (*yaw, -pitch, from - 0.5 * length);
            v[0] += dz * v[2] - dx - ax * s0;
            v[1] += dz * v[3] - dy - ay * s0;
            v[2] -= ax;
            v[3] -= ay;
            turn(v, s);
            for (a, q) in [(0, q), (1, -q)] {
                let (x, s) = (v[a], v[a + 2]);
                let w = q.abs().sqrt();
                let (c, d, g) = if q > 1e-15 {
                    ((w * l).cos(), (w * l).sin() / w, -w * (w * l).sin())
                } else if q < -1e-15 {
                    ((w * l).cosh(), (w * l).sinh() / w, w * (w * l).sinh())
                } else {
                    (1.0, l, 0.0)
                };
                v[a] = c * x + d * s;
                v[a + 2] = g * x + c * s;
            }
            turn(v, -s);
            v[2] += ax;
            v[3] += ay;
            v[0] += dx + ax * (s0 + l) - dz * v[2];
            v[1] += dy + ay * (s0 + l) - dz * v[3];
        }
        Some((Two::Kick(_, m, i), off, _)) => {
            let q = rolled(line::kick(k, *i, *m), off[3]);
            for a in 0..2 {
                v[a] += off[2] * v[a + 2];
                let d = q[a] * l / u;
                v[a] += l * (v[a + 2] + 0.5 * d);
                v[a + 2] += d;
                v[a] -= off[2] * v[a + 2];
            }
        }
        None => {
            v[0] += l * v[2];
            v[1] += l * v[3];
        }
    }
    v[5] += path;
    // a magnet turns the momentum, it does not change its size
    v[4] = u0 / (1.0 + v[2] * v[2] + v[3] * v[3]).sqrt();
}

/// An envelope's row at `z` [mm] of [x, y, ux, uy, t or z ps, energy MeV] of each macroparticle
fn moments(z: f64, v: impl Iterator<Item = [f64; 6]>, charge: f64) -> [f64; COLUMNS + 1] {
    let v: Vec<[f64; 6]> = v.collect();
    let (n, mut m) = (v.len() as f64, [0.0; 6]);
    for a in &v {
        for i in 0..6 {
            m[i] += a[i];
        }
    }
    m = m.map(|x| x / n);
    // variances, then x's with ux and y's with uy
    let mut s = [0.0; 8];
    for a in v {
        let d: [f64; 6] = std::array::from_fn(|i| a[i] - m[i]);
        for i in 0..6 {
            s[i] += d[i] * d[i];
        }
        s[6] += d[0] * d[2];
        s[7] += d[1] * d[3];
    }
    let s = s.map(|x| x / n);
    let e = |a: f64, b: f64, c: f64| (a * b - c * c).max(0.0).sqrt() * 1e3;
    [
        z,
        s[0].sqrt(),
        s[1].sqrt(),
        m[0],
        m[1],
        m[5],
        e(s[0], s[2], s[6]),
        e(s[1], s[3], s[7]),
        s[4].sqrt(),
        s[5].sqrt() * 1e3,
        n * charge,
    ]
}

/// The eight nodes about a point and their weights, from its cell's first node
#[inline(always)]
fn corners(n: Size, x: f32, y: f32, z: f32) -> [(usize, f32); 8] {
    let (a, b, c) = (1.0 - x, 1.0 - y, 1.0 - z);
    let (ny, plane) = (n.1, n.2 * n.1);
    [
        (0, a * b * c),
        (1, a * y * c),
        (ny, a * b * z),
        (ny + 1, a * y * z),
        (plane, x * b * c),
        (plane + 1, x * y * c),
        (plane + ny, x * b * z),
        (plane + ny + 1, x * y * z),
    ]
}

/// The gradient of `phi` at the nodes: from both sides inside, from one at the edges (second order)
fn gradient(size: Size, phi: &[f32], h: [f64; 3], g: &mut [F4]) {
    let Size(nx, ny, nz) = size;
    let f = h.map(|h| (0.5 / h) as f32);
    let (three, four) = (F4::all(3.0), F4::all(4.0));
    // of the four rows' numbers from `j` on, the step to the next node `s` and which one of `n` it is
    let side = |i: usize, n: usize, s: usize, j: usize| {
        let at = |j: usize| F4::of(&phi[j..]);
        if i == 0 {
            four * at(j + s) - three * at(j) - at(j + 2 * s)
        } else if i == n - 1 {
            three * at(j) - four * at(j - s) + at(j - 2 * s)
        } else {
            at(j + s) - at(j - s)
        }
    };
    let (fx, fy, fz) = (F4::all(f[0]), F4::all(f[1]), F4::all(f[2]));
    for x in 0..nx {
        for z in 0..nz {
            let o = (x * nz + z) * ny;
            let row = &phi[o..o + ny];
            for y in (0..ny).step_by(4) {
                let along = F4::new(std::array::from_fn(|k| match y + k {
                    0 => -3.0 * row[0] + 4.0 * row[1] - row[2],
                    i if i == ny - 1 => 3.0 * row[i] - 4.0 * row[i - 1] + row[i - 2],
                    i => row[i + 1] - row[i - 1],
                }));
                let v = [side(x, nx, nz * ny, o + y) * fx, along * fy, side(z, nz, ny, o + y) * fz, F4::all(0.0)];
                g[o + y..o + y + 4].copy_from_slice(&F4::turned(v));
            }
        }
    }
}

/// Adds the field of `f` (0 the gun, 1 a linac, 2 a solenoid, 3 one to first order) half a step `d` before `end`
fn add<const KIND: u8>(
    f: &Field,
    m: &Map,
    p: &Bunch,
    d: &[f64],
    end: f64,
    e: &mut [Vec<f64>; 3],
    b: &mut [Vec<f64>; 3],
) {
    let z0 = f.z0 + f.moved[2];
    // the element's axis leans this much toward x and y a mm
    let (ax, ay) = (f.turned[1], -f.turned[0]);
    let q = 1.0 / m.step;
    let last = m.n - 2;
    for i in 0..d.len() {
        let (x, y) = (p.x[i] - f.moved[0], p.y[i] - f.moved[1]);
        let z = p.z[i] - z0 + ax * x + ay * y;
        if d[i] == 0.0 || z < 0.0 || z > (last + 1) as f64 * m.step {
            continue;
        }
        let (x, y) = (x - ax * z, y - ay * z);
        let j = ((z * q) as usize).min(last);
        let w = z * q - j as f64;
        let c = &m.v[j * m.cols..(j + 2) * m.cols];
        let v = |k: usize| c[k] + w * (c[k + m.cols] - c[k]);
        let r2 = x * x + y * y;
        // the mean of a coefficient's slope along the step's path, from its difference: a map's sharp places are neither
        // missed nor hit by chance
        let g2 = 1.0 + p.ux[i] * p.ux[i] + p.uy[i] * p.uy[i] + p.uz[i] * p.uz[i];
        let half = (0.5 * d[i] * p.uz[i] / g2.sqrt()).abs().max(1e-3);
        let at = |k: usize, z: f64| {
            let z = z.clamp(0.0, (last + 1) as f64 * m.step) * q;
            let j = (z as usize).min(last);
            let (a, b) = (m.v[j * m.cols + k], m.v[(j + 1) * m.cols + k]);
            a + (z - j as f64) * (b - a)
        };
        let slope = |k: usize| {
            let (a, b) = ((z - half).max(0.0), (z + half).min((last + 1) as f64 * m.step));
            (at(k, b) - at(k, a)) / (b - a)
        };
        let mean = |k: usize| (at(k, z - half) + 4.0 * v(k) + at(k, z + half)) / 6.0;
        if KIND >= 2 {
            // div B = 0 and curl B = 0 off the axis
            let (r, bz) = if KIND == 2 {
                (-0.5 * slope(0) + r2 / 16.0 * slope(2), v(0) - 0.25 * r2 * v(2))
            } else {
                (-0.5 * slope(0), v(0))
            };
            let (r, bz) = (f.strength * r, f.strength * bz);
            b[0][i] += r * x + ax * bz;
            b[1][i] += r * y + ay * bz;
            b[2][i] += bz - r * (x * ax + y * ay);
        } else {
            let (s, o) = (K * (end - 0.5 * d[i]) + f.phase).sin_cos();
            // Ez, and Er and c B about the axis over r
            let (ez, er, bt) = if KIND == 0 {
                (v(0) * (1.0 - 0.25 * K * K * r2), -0.5 * slope(0), 0.5 * K * v(0))
            } else {
                (v(0) + r2 * (v(1) + r2 * v(2)), mean(3) + r2 * (mean(4) + r2 * mean(5)), v(6) + r2 * (v(7) + r2 * v(8)))
            };
            let (ez, er, bt) = (f.strength * ez * o, f.strength * er * o, -f.strength * bt * s);
            e[0][i] += er * x + ax * ez;
            e[1][i] += er * y + ay * ez;
            e[2][i] += ez - er * (x * ax + y * ay);
            b[0][i] -= bt * y;
            b[1][i] += bt * x;
        }
    }
}

/// The cavities' phases [rad] that give an electron at rest at the cathode at time 0 the most energy, one after another at
/// power 1, the ones before at their own: the twin's autophase
pub fn crests() -> &'static [f64; 7] {
    static C: OnceLock<[f64; 7]> = OnceLock::new();
    C.get_or_init(|| if line::is_usual() { USUAL } else { find_crests() })
}

/// `find_crests()` of the usual line, whose search takes longer than a run
const USUAL: [f64; 7] = [
    2.3594942955143665,
    1.9505910325385214,
    4.653748326531507,
    0.13022365348268822,
    5.25327434971822,
    0.2512698893042391,
    5.823175062001225,
];

fn find_crests() -> [f64; 7] {
    {
        let mut k = START;
        for i in [L1_P, L2_P, L3_P, L4_P, L5_P, L6_P, GUN_P] {
            k[i] = 1.0;
        }
        k[GUN_PHID] = 0.0;
        let mut res = [0.0; 7];
        let f = line::fields(&k, &res);
        // z, uz, t
        let mut at = (0.0, 0.0, 0.0);
        let maps = line::maps();
        for i in 0..7 {
            let (m, c) = (&maps[f[i].map], &f[i]);
            let go = |mut s: (f64, f64, f64), phase: f64| {
                let ez = |z: f64, t: f64| {
                    let q = (z - c.z0) / m.step;
                    if q < 0.0 || q > (m.n - 1) as f64 {
                        return 0.0;
                    }
                    let j = (q as usize).min(m.n - 2);
                    let (a, b) = (m.v[j * m.cols], m.v[(j + 1) * m.cols]);
                    c.strength * (a + (q - j as f64) * (b - a)) * (K * t + phase).cos()
                };
                let g = |u: f64| (1.0 + u * u).sqrt();
                while s.0 < c.z0 + m.length() && s.0 >= 0.0 && s.2 < 20000.0 {
                    let h = if s.1 < 3.0 { 0.05 } else { 0.5 };
                    let z = s.0 + 0.5 * h * s.1 / g(s.1);
                    let u = s.1 + h * ez(z, s.2 + 0.5 * h);
                    s = (z + 0.5 * h * u / g(u), u, s.2 + h);
                }
                s
            };
            if at.0 < c.z0 {
                let u: f64 = at.1;
                at.2 += (c.z0 - at.0) * (1.0 + u * u).sqrt() / u;
                at.0 = c.z0;
            }
            let energy = |p: f64| go(at, p).1;
            let mut best = (0..72).map(|j| j as f64 * 5f64.to_radians()).max_by(|a, b| energy(*a).total_cmp(&energy(*b))).unwrap();
            // narrowed by thirds
            let (mut a, mut b) = (best - 0.1, best + 0.1);
            for _ in 0..40 {
                let (p, q) = (a + (b - a) / 3.0, b - (b - a) / 3.0);
                if energy(p) < energy(q) {
                    a = p;
                } else {
                    b = q;
                }
            }
            best = 0.5 * (a + b);
            res[i] = best;
            at = go(at, best);
        }
        res
    }
}

/// The tracker against formulas: `cargo test --release -- --nocapture` prints each, what it gives and the difference
#[cfg(test)]
mod analytic {
    use super::*;

    fn check(what: &str, got: f64, formula: f64, percent: f64) {
        let e = 100.0 * (got / formula - 1.0);
        println!("ANALYTIC|{what}|{formula:.8}|{got:.8}|{e:.5}|{percent}");
        assert!(e.abs() < percent, "{what}: {got} against {formula}, {e} %");
    }

    /// Only the fields named, at the settings `k`, of the rows `v` (`Bunch::from_rows`)
    fn run(k: &[f64], v: &[f64], steps: Steps, names: &[&str]) -> Run {
        let mut r = Run::with(k, Bunch::from_rows(v), steps);
        r.fields.retain(|f| names.contains(&f.name));
        r.trims.clear();
        r
    }

    /// `n` even points in a ball of radius `a` about `z` [mm], with the momentum `u` along z
    fn ball(n: usize, a: f64, z: f64, u: f64) -> Vec<f64> {
        let g = (1.0 + u * u).sqrt();
        let mut v = vec![];
        // a lattice of the golden ratio's kind in three dimensions
        let q = 1.220744084605759_f64;
        for i in 0..n {
            let w = |p: i32| (0.5 + (i as f64 + 1.0) / q.powi(p)).fract();
            let r = a * w(1).cbrt();
            let c = 2.0 * w(2) - 1.0;
            let (s, f) = ((1.0 - c * c).sqrt(), 2.0 * std::f64::consts::PI * w(3));
            v.extend([r * s * f.cos(), 0.0, r * s * f.sin(), 0.0, z + r * c / g, u, 0.0]);
        }
        v
    }

    fn rms(p: &[f64]) -> f64 {
        let m = p.iter().sum::<f64>() / p.len() as f64;
        (p.iter().map(|x| (x - m).powi(2)).sum::<f64>() / p.len() as f64).sqrt()
    }

    #[test]
    fn the_usual_crests() {
        for (a, b) in find_crests().iter().zip(USUAL) {
            assert!((a - b).abs() < 1e-6, "{a} {b}");
        }
    }

    #[test]
    fn drift_and_quadrupole() {
        let k = START;
        let none = [0.0; 6];
        let mut v = [1.0, 2.0, 1e-3, -2e-3, 87.0, 0.0];
        two(None, &k, 3000.0, &mut v);
        check("drift of 3 m, x [mm]", v[0], 1.0 + 3.0, 1e-9);
        // u is a quad's design momentum times 1.5: a K1 of 2 is 2 / 1.5
        let u = 1.5 * TWO_P;
        let mut k = START;
        k[DQ4_K1] = 2.0;
        let q = TWO.iter().find(|e| matches!(e, Two::Quad(_, _, i) if *i == DQ4_K1)).map(|e| (e, &none, 0.0));
        let (s, l) = ((2e-6f64 / 1.5).sqrt(), 168.402);
        let mut v = [1.0, 1.0, 0.0, 0.0, u, 0.0];
        two(q, &k, l, &mut v);
        check("thick quadrupole, x after [mm]", v[0], (s * l).cos(), 1e-6);
        check("thick quadrupole, x' after [mrad]", v[2] * 1e3, -s * (s * l).sin() * 1e3, 1e-6);
        check("thick quadrupole, y after [mm]", v[1], (s * l).cosh(), 1e-6);
        // thin: x' = - K1 L x, to order K1 L^2 / 6
        k[DQ4_K1] = 0.02;
        let mut v = [1.0, 0.0, 0.0, 0.0, u, 0.0];
        two(q, &k, l, &mut v);
        check("thin quadrupole's focal length [m]", -1e-3 / v[2], 1e-3 / (0.02e-6 / 1.5 * l), 0.05);
    }

    #[test]
    fn solenoid() {
        let mut k = START;
        k[SOLL1] = 60.0;
        let u = 40.0 / MASS_MEV;
        let s = Steps { space_charge: false, ..Steps::FINE };
        let mut r = run(&k, &[1.0, 0.0, 0.0, 0.0, 1500.0, u, 0.0, -1.0, 0.0, 0.0, 0.0, 1500.0, u, 0.0], s, &["SolL1"]);
        let m = &line::maps()[3];
        let b: Vec<f64> = (0..m.n).map(|i| m.v[i * m.cols] * r.fields[0].strength).collect();
        while r.p.z[0] < 2700.0 {
            r.step();
        }
        let f = 4.0 * u * u / (b.iter().map(|x| x * x).sum::<f64>() * m.step);
        let angle = b.iter().sum::<f64>().abs() * m.step / (2.0 * u);
        let ur = r.p.ux[0].hypot(r.p.uy[0]) / r.p.uz[0];
        check("solenoid's focal length [m]", 1e-3 / ur, 1e-3 * f, 0.5);
        check("solenoid's turn of the beam [rad]", r.p.y[0].atan2(r.p.x[0]).abs(), angle, 0.5);
    }

    #[test]
    fn cavity() {
        // at nearly the speed of light, the largest energy gain is |integral of Ez exp(i k z)|
        let mut k = START;
        k[L1_P] = 1.0;
        let u = 2000.0 / MASS_MEV;
        let m = &line::maps()[5];
        let mut best: f64 = 0.0;
        for d in (0..360).step_by(2) {
            k[L1_PHID] = d as f64;
            let mut r = run(&k, &[0.0, 0.0, 0.0, 0.0, 500.0, u, 0.0], Steps { space_charge: false, ..Steps::FINE }, &["L1"]);
            while r.p.z[0] < 1900.0 {
                r.step();
            }
            best = best.max((r.p.uz[0] - u) * MASS_MEV);
        }
        let (mut a, mut b) = (0.0, 0.0);
        for i in 0..m.n {
            let (e, z) = (m.v[i * m.cols], K * i as f64 * m.step);
            a += e * z.cos();
            b += e * z.sin();
        }
        check("linac's energy gain on crest [MeV]", best, 22e-3 * a.hypot(b) * m.step, 0.03);
    }

    #[test]
    fn own_field_of_a_ball() {
        let mut k = START;
        k[CHARGE] = 1000.0;
        let (n, a) = (60000, 2.0);
        for (g, percent) in [(Size(8, 8, 16), 25.0), (Size(16, 16, 32), 6.0), (Size(32, 32, 64), 1.5), (Size(64, 64, 128), 0.7)] {
            let s = Steps { image: false, grid: g, ..Steps::FINE };
            let mut r = run(&k, &ball(n, a, 50.0, 0.0), s, &[]);
            r.is.fill(1);
            r.own_field();
            // inside, force = charge r / a^3: its mean over the ball along x
            let (mut f, mut q) = (0.0, 0.0);
            for i in 0..n {
                f += r.own[0][i] * r.p.x[i];
                q += r.p.x[i] * r.p.x[i];
            }
            check(&format!("uniform ball's field, grid {}x{}x{} [1/mm2]", g.0, g.1, g.2), f / q, COULOMB * 1000.0 / a.powi(3), percent);
        }
    }

    #[test]
    fn image_of_a_ball() {
        let mut k = START;
        k[CHARGE] = 1000.0;
        let (n, a, z) = (20000, 1.0, 2.0);
        let mut r = run(&k, &ball(n, a, z, 0.0), Steps::FINE, &[]);
        r.is.fill(1);
        r.own_field();
        let f = r.own[2].iter().sum::<f64>() / n as f64;
        check("pull of the cathode's image on a ball [1/mm]", f, -COULOMB * 1000.0 / (4.0 * z * z), 1.5);
    }

    #[test]
    fn expansion_of_a_ball() {
        // R'' = q / R^2 from rest: the time to s times the radius
        let q = COULOMB * 100.0;
        let a: f64 = 2.0;
        let s: f64 = 1.5;
        let t = a.powf(1.5) / (2.0 * q).sqrt() * ((s * (s - 1.0)).sqrt() + (s.sqrt() + (s - 1.0).sqrt()).ln());
        let mut k = START;
        k[CHARGE] = 100.0;
        for (u, percent) in [(0.0, 1.0), (10.0, 1.0)] {
            // seen from the laboratory the ball is flat and its clock slow
            let g = (1.0f64 + u * u).sqrt();
            let v = ball(20000, a, 300.0, u);
            let st = Steps { first: 0.25 * g, largest: 0.25 * g, solve_fixed: 0.5 * g, image: false, grid: Size(32, 32, 32), ..Steps::FINE };
            let mut r = run(&k, &v, st, &[]);
            let x0 = rms(&r.p.x);
            while r.time < t * g {
                r.step();
            }
            check(&format!("ball's free expansion, gamma {g:.1}, rms x / start"), rms(&r.p.x) / x0, s, percent);
        }
    }
}

/// Faults an outside review found
#[cfg(test)]
mod review {
    use super::*;

    fn still(steps: Steps, x: &[f64], z: &[f64]) -> Run {
        let mut r = Run::new(&START, x.len(), steps);
        r.fields.clear();
        r.trims.clear();
        r.is.fill(1);
        r.p.x = x.to_vec();
        r.p.z = z.to_vec();
        for v in [&mut r.p.y, &mut r.p.ux, &mut r.p.uy, &mut r.p.uz] {
            v.fill(0.0);
        }
        r
    }

    #[test]
    fn a_charge_does_not_push_itself() {
        // two far apart: each has the other's push only, and they are at the bunch's edges
        let mut r = still(Steps { image: false, ..Steps::FINE }, &[-1.0, 1.0], &[100.0, 100.0]);
        r.own_field();
        let f = COULOMB * r.charge / 4.0;
        assert!((r.own[0][1] / f - 1.0).abs() < 0.03, "{} against {f}", r.own[0][1]);
        assert!((r.own[0][0] / f + 1.0).abs() < 0.03);
        assert!(r.own[2][0].abs() < 0.01 * f);
    }

    #[test]
    fn last_one_does_not_keep_the_field_of_the_lost() {
        let mut r = still(Steps::FINE, &[-1.0, 1.0], &[100.0, 100.0]);
        r.own_field();
        assert!(r.own[0][0].abs() > 0.0);
        r.p.x[1] = 61.0;
        r.after();
        assert_eq!(r.is[1], 2);
        r.own_field();
        assert!(r.own.iter().all(|a| a[0] == 0.0));
    }

    #[test]
    fn magnets_keep_the_energy() {
        let mut k = START;
        k[DQ4_K1] = 9.0;
        k[DT8_X] = 0.3;
        k[DT8_Y] = 0.3;
        for e in &TWO[..7] {
            let mut v = [10.0, -10.0, 1e-3, 2e-3, 88.0, 0.0];
            let u = |v: &[f64; 6]| v[4] * (1.0 + v[2] * v[2] + v[3] * v[3]).sqrt();
            let u0 = u(&v);
            super::two(Some((e, &[0.0; 6], 0.0)), &k, 85.852, &mut v);
            assert!((u(&v) / u0 - 1.0).abs() < 1e-12);
        }
    }

    #[test]
    fn a_magnet_out_of_its_place() {
        let mut k = START;
        k[DQ4_K1] = 2.0;
        k[DT8_X] = 0.3;
        let (u, start) = (1.5 * TWO_P, [1.0, -0.5, 1e-3, 2e-3, 1.5 * TWO_P, 0.0]);
        let off = [0.3, -0.2, 4.0, 0.05, 1e-3, -2e-3];
        for e in [&TWO[0], &TWO[6]] {
            let (Two::Quad(_, l, _) | Two::Kick(_, l, _)) = *e;
            // in one way or in three pieces
            let (mut a, mut b) = (start, start);
            super::two(Some((e, &off, 0.0)), &k, l, &mut a);
            for i in 0..3 {
                super::two(Some((e, &off, l * i as f64 / 3.0)), &k, l / 3.0, &mut b);
            }
            assert!((0..5).all(|i| (a[i] - b[i]).abs() < 1e-9), "{a:?} {b:?}");
        }
        // one moved by 1 mm pushes an electron on the axis as its place at the edge would
        let l = 168.402;
        let mut v = [0.0, 0.0, 0.0, 0.0, u, 0.0];
        super::two(Some((&TWO[6], &[1.0, 0.0, 0.0, 0.0, 0.0, 0.0], 0.0)), &k, l, &mut v);
        let w = (2e-6f64 / 1.5).sqrt();
        assert!((v[2] - w * (w * l).sin()).abs() < 1e-9 && (v[0] - (1.0 - (w * l).cos())).abs() < 1e-9);
    }

    #[test]
    fn a_positive_trim_steers_to_minus_x_and_plus_y() {
        // RF-Track 2.7.3 at 0.15 T mm: -7.38 mm in x, +7.39 mm in y at YAG1
        let mut k = START;
        k[DT1_X] = 0.15;
        k[DT1_Y] = 0.15;
        let mut r = Run::new(&k, 200, Steps { space_charge: false, ..Steps::ROUGH });
        while !r.done {
            r.step();
        }
        let s = r.stats(0);
        assert!((s[2] + 7.4).abs() < 0.2 && (s[3] - 7.4).abs() < 0.2, "{} {}", s[2], s[3]);
    }

    #[test]
    fn a_new_one_sees_the_bunch() {
        let mut r = still(Steps::FINE, &[-0.1, 0.1, 0.0], &[0.1, 0.1, 0.0]);
        r.time = 0.0;
        r.emitted = 0.01;
        r.is[2] = 0;
        r.p.t0 = vec![-1.0, -1.0, 0.01];
        r.step();
        assert!(r.p.uz[2] < 0.0, "{}", r.p.uz[2]);
    }
}

#[cfg(test)]
mod cathode {
    use super::*;

    /// A disk much wider than the bunch is long, emitted at once: the gun's field E holds eps0 E of charge an area, what is
    /// more falls back (the short-pulse limit)
    #[test]
    fn a_wide_disk_gives_the_short_pulse_limit() {
        // 1 pC/mm^2 is 0.112941 MV/m
        let (e, radius, over) = (58.21, 8.0, 1.6);
        let limit = e / 0.112941 * std::f64::consts::PI * radius * radius;
        for (sheet, size, n) in [
            (false, Size(32, 32, 64), 20000),
            (true, Size(16, 16, 32), 20000),
            (true, Size(32, 32, 64), 20000),
            (true, Size(64, 64, 64), 60000),
        ] {
            let mut k = START;
            k[LASER_SIGMA] = radius / 2.0;
            k[LASER_LENGTH] = 0.6;
            k[LASER_RISE] = 0.05;
            k[CHARGE] = limit * over;
            let s = Steps { sheet, first: 0.005, grid: size, ..Steps::FINE };
            let mut r = Run::new(&k, n, s);
            let mut left = [0.0; 3];
            // of the whole spot, and of its inner half, which knows nothing of the rim
            let mut inner = [0.0; 3];
            for (j, t) in [0.5, 1.0, 2.0].into_iter().enumerate() {
                while r.time < t {
                    r.step();
                }
                let here = |i: &usize| r.is[*i] == 1;
                left[j] = (0..n).filter(here).count() as f64 / n as f64 * over;
                inner[j] = (0..n).filter(here).filter(|&i| r.p.x[i].hypot(r.p.y[i]) < 0.5 * radius).count() as f64 / n as f64 * over * 4.0;
            }
            println!("ANALYTIC short-pulse limit, sheet {sheet}, grid {}: at 0.5, 1, 2 mm/c {left:.3?} of eps0 E0 A left the cathode, inner half {inner:.3?}; {over} came", size.0);
            if sheet && size.0 >= 32 {
                assert!((inner[1] - 1.0).abs() < 0.06, "{inner:?}");
            }
        }
    }

    /// The gun's field on an electron at rest on the cathode at time 0, for the loss's setting
    #[test]
    fn field_at_the_cathode() {
        for (d, power) in [(1.5, 1.0), (-6.846, 1.0), (-12.0, 1.0)] {
            let mut k = START;
            k[GUN_PHID] = d;
            k[GUN_P] = power;
            let f = &line::fields(&k, crests())[0];
            for t in [-1.17, 0.0, 1.17] {
                let e = f.strength * line::maps()[0].v[0] * (K * t + f.phase).cos() * MASS_MEV * 1e3;
                println!("ANALYTIC gun field on the cathode, phase {d}, t {t} mm/c: {e:.2} MV/m on an electron");
            }
        }
    }
}
