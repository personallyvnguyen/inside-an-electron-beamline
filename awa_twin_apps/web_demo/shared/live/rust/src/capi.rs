//! The plain C interface: the browser's module (../fast_twin.js) and the Python one (../python/fast_twin.py) use it. Every
//! pointer is to memory the caller made (`ft_alloc` in the browser).

use crate::track::{Run, Steps, COLUMNS};
use crate::{knobs, C_MM_PS, MASS_MEV};

/// A run's numbers at a screen (`Run::stats`)
const STATS: usize = 11;
/// The screens
const SCREENS: usize = crate::line::SCREENS.len();

fn steps(rough: i32) -> Steps {
    if rough != 0 {
        Steps::ROUGH
    } else {
        Steps::FINE
    }
}

#[no_mangle]
pub extern "C" fn ft_alloc(numbers: usize) -> *mut f64 {
    Box::into_raw(vec![0f64; numbers].into_boxed_slice()) as *mut f64
}

/// # Safety
/// `p` is `ft_alloc(numbers)`'s
#[no_mangle]
pub unsafe extern "C" fn ft_release(p: *mut f64, numbers: usize) {
    drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(p, numbers)));
}

/// Another beamline for every run of this module: a machine file's text (`line::Machine::read()`), `bytes` long, in memory
/// of `ft_alloc()`; once, before the first run. 0, or 1: it is not one, or a run was there before
///
/// # Safety
/// `p` has that many bytes
#[no_mangle]
pub unsafe extern "C" fn ft_machine(p: *const u8, bytes: usize) -> i32 {
    match std::str::from_utf8(std::slice::from_raw_parts(p, bytes)) {
        Ok(t) => crate::line::use_machine(t).is_err() as i32,
        _ => 1,
    }
}

#[no_mangle]
pub extern "C" fn ft_knobs() -> usize {
    knobs::COUNT
}

/// The start state's value of knob `i`
#[no_mangle]
pub extern "C" fn ft_start(i: usize) -> f64 {
    knobs::START.get(i).copied().unwrap_or(f64::NAN)
}

/// Letter `j` of knob `i`'s name, 0 past its end
#[no_mangle]
pub extern "C" fn ft_name(i: usize, j: usize) -> u8 {
    knobs::NAMES.get(i).and_then(|n| n.as_bytes().get(j)).copied().unwrap_or(0)
}

/// A run at the `ft_knobs()` values `k` with `n` macroparticles
///
/// # Safety
/// `k` has that many numbers
#[no_mangle]
pub unsafe extern "C" fn ft_new(k: *const f64, n: usize, rough: i32) -> *mut Run {
    let k = std::slice::from_raw_parts(k, knobs::COUNT);
    Box::into_raw(Box::new(Run::new(k, n, steps(rough))))
}

/// The own field's grid (16 by 16 by 32 times `grid`: 1, 2 or 4) and whether it goes on after YAG4 (the twin's does not);
/// before the first step
///
/// # Safety
/// `r` is `ft_new()`'s
#[no_mangle]
pub unsafe extern "C" fn ft_own_field(r: *mut Run, grid: usize, after_yag4: i32) {
    let g = grid.clamp(1, 4).next_power_of_two();
    (*r).own_field_with(crate::space::Size(16 * g, 16 * g, 32 * g), after_yag4 != 0);
}

/// A run of a start bunch of the caller's: `rows` of x [mm], px [m c], y, py, z, pz and t0 [mm/c], `n` of them. Nothing of it is
/// kept for later runs
///
/// # Safety
/// `k` has `ft_knobs()` numbers, `rows` 7 `n`
#[no_mangle]
pub unsafe extern "C" fn ft_new_from(k: *const f64, rows: *const f64, n: usize, rough: i32) -> *mut Run {
    let b = crate::bunch::Bunch::from_rows(std::slice::from_raw_parts(rows, 7 * n));
    Box::into_raw(Box::new(Run::with(std::slice::from_raw_parts(k, knobs::COUNT), b, steps(rough))))
}

/// What the screens show, their errors in it (the machine file's `offset YAG...`): 6 screens by x, y, rms x, rms y [mm]; to
/// `lost`, if it is not null, where each macroparticle was lost [mm], NaN if it was not
///
/// # Safety
/// `r` is `ft_new()`'s of n macroparticles, `out` has 24 numbers, `lost` n
#[no_mangle]
pub unsafe extern "C" fn ft_seen(r: *const Run, out: *mut f64, lost: *mut f64) {
    for (i, o) in std::slice::from_raw_parts_mut(out, 4 * SCREENS).chunks_exact_mut(4).enumerate() {
        o.copy_from_slice(&(*r).seen(i));
    }
    if !lost.is_null() {
        let l = (*r).lost();
        std::slice::from_raw_parts_mut(lost, l.len()).copy_from_slice(l);
    }
}

/// Moves a part [mm] and turns it [mrad]: 1 to 6 are L1 to L6, 7 to 11 SolBF, SolM, SolL1, SolL2, SolL4 (about the start of their
/// maps), 101 to 110 DQ1 to DQ10 (about their middle), 201 to 212 the steering magnets DT1 to DT10, DT12 and ET2 (only z and roll
/// matter); in place of the machine file's `offset`. Before the first step. 0 if there is none
///
/// # Safety
/// `r` is `ft_new()`'s
#[no_mangle]
#[allow(clippy::too_many_arguments)]
pub unsafe extern "C" fn ft_misalign(
    r: *mut Run,
    element: usize,
    dx: f64,
    dy: f64,
    dz: f64,
    roll: f64,
    pitch: f64,
    yaw: f64,
) -> i32 {
    (*r).misalign(element, [dx, dy, dz], [roll * 1e-3, pitch * 1e-3, yaw * 1e-3]) as i32
}

/// At most `count` more steps in time; how far the run is, 1 when it is done
///
/// # Safety
/// `r` is `ft_new()`'s
#[no_mangle]
pub unsafe extern "C" fn ft_step(r: *mut Run, count: usize) -> f64 {
    for _ in 0..count {
        (*r).step();
    }
    (*r).progress()
}

/// # Safety
/// `r` is `ft_new()`'s, `out` has 6 screens by 11 numbers
#[no_mangle]
pub unsafe extern "C" fn ft_stats(r: *const Run, out: *mut f64) {
    let o = std::slice::from_raw_parts_mut(out, SCREENS * STATS);
    for (i, o) in o.chunks_exact_mut(STATS).enumerate() {
        o.copy_from_slice(&(*r).stats(i));
    }
}

/// Zone 1's (`two` 0) or zone 2's envelope at `n` even points: 10 columns of `n`
///
/// # Safety
/// `r` is `ft_new()`'s, `out` has 10 `n` numbers
#[no_mangle]
pub unsafe extern "C" fn ft_envelope(r: *const Run, two: i32, n: usize, out: *mut f64) {
    std::slice::from_raw_parts_mut(out, COLUMNS * n).copy_from_slice(&(*r).envelope(two != 0, n));
}

/// Each macroparticle at a screen: x, y [mm], the slopes [mrad], time [ps] and energy [keV] from the means; NaN if it did not
/// arrive
///
/// # Safety
/// `r` is `ft_new()`'s of n macroparticles, `out` has 6 n numbers
#[no_mangle]
pub unsafe extern "C" fn ft_particles(r: *const Run, screen: usize, out: *mut f64) {
    rows(&(&(*r).screens)[screen].0, out);
}

/// The side line's screen EYG1: its 11 numbers (`ft_stats`'s) to `stats`, and its macroparticles to `out` as `ft_particles`
///
/// # Safety
/// `r` is `ft_new()`'s of n macroparticles, `stats` has 11 numbers, `out` 6 n
#[no_mangle]
pub unsafe extern "C" fn ft_side(r: *const Run, stats: *mut f64, out: *mut f64) {
    std::slice::from_raw_parts_mut(stats, STATS).copy_from_slice(&(*r).stats_of(&(*r).side));
    rows(&(*r).side.0, out);
}

/// `ft_particles`'s numbers, in single or double precision
unsafe fn rows<T: Rounded>(s: &[[f64; 6]], out: *mut T) {
    let o = std::slice::from_raw_parts_mut(out, 6 * s.len());
    let energy = |v: &[f64; 6]| ((1.0 + v[2] * v[2] + v[3] * v[3] + v[4] * v[4]).sqrt() - 1.0) * MASS_MEV;
    let (mut n, mut t, mut m) = (0.0, 0.0, 0.0);
    for v in s.iter().filter(|v| v[0].is_finite()) {
        n += 1.0;
        t += v[5];
        m += energy(v);
    }
    let (t, m) = (t / f64::max(n, 1.0), m / f64::max(n, 1.0));
    for (o, v) in o.chunks_exact_mut(6).zip(s) {
        let (e, u) = (energy(v), 1e3 / v[4]);
        for (o, v) in o.iter_mut().zip([v[0], v[1], v[2] * u, v[3] * u, (v[5] - t) / C_MM_PS, (e - m) * 1e3]) {
            *o = T::of(v);
        }
    }
}

trait Rounded {
    fn of(v: f64) -> Self;
}
impl Rounded for f64 {
    fn of(v: f64) -> f64 {
        v
    }
}
impl Rounded for f32 {
    fn of(v: f64) -> f32 {
        v as f32
    }
}

/// Keeps every macroparticle at each plane of zone 1 too (`ft_plane`); before the first step. How many planes
///
/// # Safety
/// `r` is `ft_new()`'s
#[no_mangle]
pub unsafe extern "C" fn ft_keep_planes(r: *mut Run) -> usize {
    (*r).keep_planes();
    crate::track::PLANES
}

/// Plane `i`'s place [mm]
#[no_mangle]
pub extern "C" fn ft_plane_at(i: usize) -> f64 {
    crate::track::plane(i)
}

/// As `ft_particles`, at plane `i`
///
/// # Safety
/// `r` is `ft_new()`'s of n macroparticles after `ft_keep_planes()`, `out` has 6 n numbers
#[no_mangle]
pub unsafe extern "C" fn ft_plane(r: *const Run, i: usize, out: *mut f64) {
    rows(&(&(*r).planes)[i].0, out);
}

/// Every plane as `ft_particles`, one after another, in single precision
///
/// # Safety
/// `r` is `ft_new()`'s of n macroparticles after `ft_keep_planes()`, `out` has 96 times 6 n numbers
#[no_mangle]
pub unsafe extern "C" fn ft_planes(r: *const Run, out: *mut f32) {
    let mut o = out;
    for s in &(*r).planes {
        rows(&s.0, o);
        o = o.add(6 * s.0.len());
    }
}

/// # Safety
/// `r` is `ft_new()`'s, not used again
#[no_mangle]
pub unsafe extern "C" fn ft_free(r: *mut Run) {
    (*r).keep();
    drop(Box::from_raw(r));
}

/// `m` runs, on `threads` threads, of the settings `k` (`m` rows of `ft_knobs()`), each run's `ft_stats()` to `out`
///
/// # Safety
/// `k` and `out` are that long
#[cfg(not(target_arch = "wasm32"))]
#[no_mangle]
pub unsafe extern "C" fn ft_many(k: *const f64, m: usize, n: usize, rough: i32, threads: usize, out: *mut f64) {
    use std::sync::Mutex;
    let k = std::slice::from_raw_parts(k, m * knobs::COUNT);
    let o = std::slice::from_raw_parts_mut(out, m * SCREENS * STATS);
    let todo = Mutex::new(k.chunks_exact(knobs::COUNT).zip(o.chunks_exact_mut(SCREENS * STATS)));
    std::thread::scope(|s| {
        for _ in 0..threads.max(1) {
            s.spawn(|| loop {
                let next = todo.lock().unwrap().next();
                let Some((k, o)) = next else { break };
                let mut r = Run::new(k, n, steps(rough));
                while !r.done {
                    r.step();
                }
                for (i, o) in o.chunks_exact_mut(STATS).enumerate() {
                    o.copy_from_slice(&r.stats(i));
                }
            });
        }
    });
}
