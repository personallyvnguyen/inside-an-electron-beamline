//! A run that begins where an earlier one was. Settings of elements far down the line change nothing before them, so a run
//! keeps the bunch before each element, and the next one starts from the last place where both are still the same.

use super::flock::Flock;
use super::*;
use std::collections::VecDeque;
use std::sync::Mutex;

/// A run's own settings end before it is this far from an element [mm]: no step, table or trim looks farther
const AHEAD: f64 = 64.0;
/// All kept runs together hold at most this many macroparticles
const MOST: usize = 30000;

/// The bunch at one time, and what the run needs beside it
#[derive(Clone)]
pub struct Place {
    /// nothing from here on [mm] has had a part in it
    reach: f64,
    flock: Flock,
    time: f64,
    solved: f64,
    solved_before: f64,
    count: usize,
    next: f64,
    last: f64,
    place: [f64; 3],
    envelope: usize,
}

struct Kept {
    k: Vec<f64>,
    steps: Steps,
    fields: Vec<Field>,
    trims: Vec<Trim>,
    screens: Vec<Screen>,
    lost: Vec<f64>,
    planes: Vec<Screen>,
    envelope: Vec<[f64; COLUMNS + 1]>,
    places: Vec<Place>,
}

static KEPT: Mutex<VecDeque<Kept>> = Mutex::new(VecDeque::new());

/// The knobs that make the bunch at the cathode
fn start(k: &[f64]) -> Vec<f64> {
    (CHARGE..=WORK_FUNCTION).chain([GUN_PITCH, GUN_YAW]).map(|i| k[i]).collect()
}

/// The bunch at the cathode, the last one again if its settings are the same
pub fn bunch(k: &[f64], n: usize) -> Bunch {
    static LAST: Mutex<Option<(Vec<f64>, Bunch)>> = Mutex::new(None);
    let key = start(k);
    let mut last = LAST.lock().unwrap();
    match &*last {
        Some((k, b)) if *k == key && b.len() == n => b.clone(),
        _ => {
            let b = Bunch::at_cathode(k, n);
            *last = Some((key, b.clone()));
            b
        }
    }
}

/// Where the first element is that is not the same in both [mm]
fn differ(a: &[Field], b: &[Field], c: &[Trim], d: &[Trim]) -> f64 {
    let mut z = f64::MAX;
    for (a, b) in [(a, b), (b, a)] {
        for f in a {
            let same = |g: &&Field| g.name == f.name && (g.strength, g.phase, g.moved, g.turned) == (f.strength, f.phase, f.moved, f.turned);
            if !b.iter().any(|g| same(&g)) {
                z = z.min(f.z0 + f.moved[2]);
            }
        }
    }
    for (a, b) in [(c, d), (d, c)] {
        for t in a {
            if !b.iter().any(|s| (s.z0, s.length, s.kick) == (t.z0, t.length, t.kick)) {
                z = z.min(t.z0);
            }
        }
    }
    z
}

impl Run {
    /// Before the first step: goes to the last place that this run has in common with one kept, if there is any
    pub(super) fn begin_again(&mut self) {
        if !self.usual {
            return;
        }
        let m = machine();
        let starts = m.cavities.iter().map(|c| c.1).chain(m.solenoids.iter().map(|s| s.2)).chain(m.trims.iter().map(|t| t.0));
        self.stops = starts.chain([m.zone2()]).filter(|z| *z > 2.0 * AHEAD).collect();
        self.stops.sort_by(|a, b| b.total_cmp(a));
        let all = KEPT.lock().unwrap();
        let best = all
            .iter()
            .filter(|o| {
                o.steps == self.steps
                    && o.screens[0].0.len() == self.is.len()
                    && o.planes.len() >= self.planes.len()
                    && start(&o.k) == start(&self.k)
            })
            .filter_map(|o| {
                let z = differ(&o.fields, &self.fields, &o.trims, &self.trims);
                let i = o.places.partition_point(|p| p.reach <= z);
                (i > 0).then(|| (o, i))
            })
            .max_by(|a, b| a.0.places[a.1 - 1].reach.total_cmp(&b.0.places[b.1 - 1].reach));
        let Some((o, i)) = best else { return };
        let p = o.places[i - 1].clone();
        self.is.fill(2);
        self.screens.clone_from(&o.screens);
        self.lost.clone_from(&o.lost);
        // the planes it has come to; the others are empty
        let there = p.flock.z + p.flock.hi;
        for (j, (to, from)) in self.planes.iter_mut().zip(&o.planes).enumerate() {
            if plane(j) <= there {
                to.0.copy_from_slice(&from.0);
            }
        }
        // what each has not come to yet is still open
        for (i, z) in p.flock.each() {
            self.is[i] = 1;
            self.lost[i] = f64::NAN;
            for (s, at) in self.screens.iter_mut().zip(m.screens.iter().map(|s| s.1)) {
                if z < at {
                    s.0[i] = [f64::NAN; 6];
                }
            }
            self.plane[i] = 0;
            for j in 0..self.planes.len() {
                if z >= plane(j) {
                    self.plane[i] = j + 1;
                } else if plane(j) <= there {
                    self.planes[j].0[i] = [f64::NAN; 6];
                } else {
                    break;
                }
            }
        }
        for s in &mut self.screens[4..] {
            s.0.fill([f64::NAN; 6]);
        }
        self.envelope = o.envelope[..p.envelope].to_vec();
        self.places = o.places[..i].to_vec();
        self.stops.retain(|z| *z > p.flock.z + p.flock.hi + AHEAD);
        (self.time, self.solved, self.solved_before, self.count) = (p.time, p.solved, p.solved_before, p.count);
        (self.next, self.last, self.place, self.watch) = (p.next, p.last, p.place, 0.0);
        self.flock = Some(p.flock);
    }

    /// Keeps the bunch if an element is near ahead
    pub(super) fn mark(&mut self) {
        let Some(f) = &self.flock else { return };
        let hi = f.z + f.hi;
        if f.young || self.stops.last().is_none_or(|z| hi + AHEAD <= *z) {
            return;
        }
        while self.stops.last().is_some_and(|z| hi + AHEAD > *z) {
            self.stops.pop();
        }
        self.places.push(Place {
            reach: hi + 40.0,
            flock: f.clone(),
            time: self.time,
            solved: self.solved,
            solved_before: self.solved_before,
            count: self.count,
            next: self.next,
            last: self.last,
            place: self.place,
            envelope: self.envelope.len(),
        });
    }

    /// Keeps the run's places, screens and planes for those after it, which it then has no more: when it is done with
    pub fn keep(&mut self) {
        let n = self.is.len();
        if self.places.is_empty() || n * (1 + self.planes.len() / 16) > MOST / 2 {
            return;
        }
        let mut all = KEPT.lock().unwrap();
        // one that has nothing the new one does not have goes
        let places = std::mem::take(&mut self.places);
        all.retain(|o| {
            !(o.steps == self.steps && o.screens[0].0.len() == n && start(&o.k) == start(&self.k) && o.planes.len() <= self.planes.len())
                || differ(&o.fields, &self.fields, &o.trims, &self.trims) < places[0].reach
        });
        while all.iter().map(|o| o.screens[0].0.len() * (1 + o.planes.len() / 16)).sum::<usize>() + n > MOST {
            all.pop_front();
        }
        all.push_back(Kept {
            k: self.k.clone(),
            steps: self.steps,
            fields: self.fields.clone(),
            trims: self.trims.clone(),
            screens: std::mem::take(&mut self.screens),
            lost: std::mem::take(&mut self.lost),
            planes: std::mem::take(&mut self.planes),
            envelope: std::mem::take(&mut self.envelope),
            places,
        });
    }
}
