//! The quick Pocketbeam (`../rust/src/envelope.rs`) as a small WebAssembly module of its own. `fast.js` beside it is how to call it.
#![allow(dead_code)]

#[path = "../rust/src/bunch.rs"]
pub mod bunch;
#[path = "../rust/src/dual.rs"]
pub mod dual;
#[path = "../rust/src/envelope.rs"]
pub mod envelope;
#[path = "../rust/src/find.rs"]
pub mod find;
#[path = "../rust/src/knobs.rs"]
pub mod knobs;
#[path = "../rust/src/line.rs"]
pub mod line;
#[path = "../rust/src/sheet.rs"]
pub mod sheet;
#[path = "../rust/src/space.rs"]
pub mod space;
#[path = "../rust/src/track.rs"]
pub mod track;

pub const C_MM_PS: f64 = 0.299792458;
pub const C_MM_NS: f64 = 299.792458;
pub const MASS_MEV: f64 = 0.51099895069;
pub const FIELD: f64 = 1e-3 / MASS_MEV;

/// The most places along the line, the numbers at a screen and at a place
const PLACES: usize = 1024;
const AT: usize = 8;
const WAY: usize = 6;

static mut SETTINGS: [f64; knobs::COUNT] = knobs::START;
static mut ANSWER: [f64; 6 * AT + PLACES * WAY] = [0.0; 6 * AT + PLACES * WAY];

#[no_mangle]
pub extern "C" fn fp_knobs() -> usize {
    knobs::COUNT
}

/// Letter `j` of knob `i`'s name, 0 past its end
#[no_mangle]
pub extern "C" fn fp_name(i: usize, j: usize) -> u8 {
    knobs::NAMES.get(i).and_then(|n| n.as_bytes().get(j)).copied().unwrap_or(0)
}

/// Where the settings go in, `fp_knobs()` numbers, at first the start state's
#[no_mangle]
pub extern "C" fn fp_settings() -> *mut f64 {
    &raw mut SETTINGS as *mut f64
}

/// Runs the settings; `push` not 0: the electrons' push behind YAG4 as well; `pipe` its radius [mm]
/// beyond which electrons are lost, 0 for the tracker's wide one, and then `kept` says nothing of what is lost behind YAG4. The answer: for each of the six screens the part
/// kept, size x, y [mm], emittance x, y [mm mrad], length [ps], energy [MeV], spread [keV]; then for `places` even places
/// from the cathode to the last screen z [mm], size x, y, emittance x, y, energy
#[no_mangle]
pub extern "C" fn fp_run(places: usize, push: i32, pipe: f64) -> *const f64 {
    let n = places.min(PLACES);
    // one thread, and nothing else holds these
    let (k, out) = unsafe { (&*(&raw const SETTINGS), &mut *(&raw mut ANSWER)) };
    let a = envelope::run::<f64, { envelope::SLICES }>(k, envelope::Options { way: n > 0, after_yag4: push != 0, pipe, stop: if pipe > 0.0 && n == 0 { 0.5 } else { 1.0 }, ..Default::default() });
    for (o, b) in out.chunks_exact_mut(AT).zip(&a.at) {
        o.copy_from_slice(&[b.kept, b.size[0], b.size[1], b.emittance[0], b.emittance[1], b.length, b.energy, b.spread]);
    }
    let (w, end) = (&a.way, line::machine().screens[5].1);
    for i in 0..n {
        let z = end * i as f64 / (n.max(2) - 1) as f64;
        let j = w.partition_point(|v| v[0] < z).clamp(1, w.len() - 1);
        let (p, q) = (&w[j - 1], &w[j]);
        let f = ((z - p[0]) / (q[0] - p[0]).max(1e-9)).clamp(0.0, 1.0);
        let o = &mut out[6 * AT + i * WAY..][..WAY];
        o[0] = z;
        for c in 1..WAY {
            o[c] = p[c] + f * (q[c] - p[c]);
        }
    }
    out.as_ptr()
}

/// The knobs that `fp_find` may turn, {knob, low, high} each, and what it found: the goal's number, then every setting
static mut FREE: [f64; 3 * knobs::COUNT] = [0.0; 3 * knobs::COUNT];
static mut FOUND: [f64; 1 + knobs::COUNT] = [0.0; 1 + knobs::COUNT];

/// Where the free knobs go in, three numbers each
#[no_mangle]
pub extern "C" fn fp_free() -> *mut f64 {
    &raw mut FREE as *mut f64
}

/// Looks at places number `from` to `from + tries` of an even spread over the first `count` knobs of `fp_free()` (the others as
/// in `fp_settings()`), goes down from the best of them by the slopes, at most `most` steps. `goal`: 0 the spot at the last
/// screen, 1 the tube, 2 the emittance. The answer: the goal's number in mm or mm mrad, then every knob
#[no_mangle]
pub extern "C" fn fp_find(goal: i32, count: usize, from: usize, tries: usize, most: usize, pipe: f64) -> *const f64 {
    let (k, free, out) = unsafe { (&*(&raw const SETTINGS), &*(&raw const FREE), &mut *(&raw mut FOUND)) };
    let free: Vec<find::Free> = free.chunks_exact(3).take(count).map(|v| find::Free { knob: v[0] as usize, low: v[1], high: v[2] }).collect();
    let what = [find::What::Spot, find::What::Tube, find::What::Emittance][goal.clamp(0, 2) as usize];
    let goal = find::Goal { what, pipe, crowd: 0.7, lesson: None };
    let cost = |x: &[f64]| find::cost(&find::settings(k, &free, x), &goal);
    let best = (from..from + tries.max(1)).map(|i| find::start(i, free.len())).map(|x| (cost(&x), x)).filter(|v| v.0.is_finite()).min_by(|a, b| a.0.total_cmp(&b.0));
    out[0] = f64::NAN;
    if let Some((_, x)) = best {
        let (_, x, _) = find::down(k, &free, &goal, &x, most);
        let k = find::settings(k, &free, &x);
        let a = envelope::run::<f64, { envelope::SLICES }>(&k, envelope::Options { after_yag4: true, ..Default::default() });
        out[0] = find::value(&a, what);
        out[1..].copy_from_slice(&k);
    }
    out.as_ptr()
}
