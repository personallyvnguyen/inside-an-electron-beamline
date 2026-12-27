//! envelope [slices=N] [threads=N] [after_yag4=1] [push=0] [first=] [growth=] [slopes=KNOB,KNOB...] [repeat=N] [machine=FILE] [maps=FILE] < rows > rows
//!
//! With tracker=N the tracker computes the same rows with N macroparticles (fine=1: on the finer grid).
//! Each row of standard input is every knob's value (8-byte numbers, little end first); each row of standard output has for each
//! screen kept, size x y, emittance x y, length, energy, spread, x, y, the slices' own emittance x y, <x p> x y, then the widest
//! sizes: 86 numbers, and with `slopes` the same 86 again for each knob named. The time a run took goes to standard error.

use fast_twin::dual::{Dual, Num};
use fast_twin::envelope::{run, Answer, Options};
use fast_twin::space::Size;
use fast_twin::track::{Run, Steps};
use fast_twin::{knobs, line};
use std::io::{Read, Write};

fn row<T: Num>(a: &Answer<T>) -> Vec<T> {
    let mut v = vec![];
    for b in &a.at {
        v.extend([b.kept, b.size[0], b.size[1], b.emittance[0], b.emittance[1], b.length, b.energy, b.spread, b.x[0], b.x[1], b.slice[0], b.slice[1], b.tilt[0], b.tilt[1]]);
    }
    v.extend(a.widest);
    v
}

fn one(k: &[f64], o: Options, slices: usize) -> Vec<f64> {
    row(&match slices {
        8 => run::<f64, 8>(k, o),
        10 => run::<f64, 10>(k, o),
        12 => run::<f64, 12>(k, o),
        16 => run::<f64, 16>(k, o),
        24 => run::<f64, 24>(k, o),
        40 => run::<f64, 40>(k, o),
        _ => panic!("slices: 8, 10, 12, 16, 24 or 40"),
    })
}

/// The same row from the tracker: `n` macroparticles
fn tracked(k: &[f64], n: usize, fine: bool, after_yag4: bool) -> Vec<f64> {
    let mut r = Run::new(k, n, Steps { after_yag4, grid: if fine { Size(32, 32, 64) } else { Size::USUAL }, ..Steps::FINE });
    while !r.done {
        r.step();
    }
    let mut v = vec![];
    for i in 0..6 {
        let s = r.stats(i);
        v.extend([s[1] / k[knobs::CHARGE], s[4], s[5], s[6], s[7], s[8], s[9], s[10], s[2], s[3], f64::NAN, f64::NAN]);
        let p: Vec<_> = r.screens[i].0.iter().filter(|v| v[0].is_finite()).collect();
        for a in 0..2 {
            let m = |c: usize| p.iter().map(|v| v[c]).sum::<f64>() / p.len() as f64;
            let (x, u) = (m(a), m(a + 2));
            v.push(p.iter().map(|v| (v[a] - x) * (v[a + 2] - u)).sum::<f64>() / p.len() as f64);
        }
    }
    let w = |two: bool| r.envelope(two, 160)[..320].iter().cloned().fold(0.0, f64::max);
    v.extend([w(false), w(true)]);
    v
}

/// The row and its slopes by the knobs `by`, eight at a time
fn slopes(k: &[f64], o: Options, by: &[usize]) -> Vec<f64> {
    let (mut v, mut d) = (vec![], vec![]);
    for some in by.chunks(8) {
        let mut x: Vec<Dual<8>> = k.iter().map(|v| Dual::of(*v)).collect();
        for (i, j) in some.iter().enumerate() {
            x[*j] = Dual::var(k[*j], i);
        }
        let r = row(&run::<Dual<8>, 12>(&x, o));
        v = r.iter().map(|x| x.v).collect();
        for i in 0..some.len() {
            d.extend(r.iter().map(|x| x.d[i]));
        }
    }
    v.extend(d);
    v
}

fn main() {
    let (mut o, mut slices, mut threads, mut by, mut repeat, mut tracker, mut fine, mut bench) = (Options::default(), 12, 1, vec![], 1, 0, false, 0);
    for a in std::env::args().skip(1) {
        let (k, v) = a.split_once('=').expect("NAME=VALUE");
        let f = || v.parse::<f64>().expect("a number");
        match k {
            "slices" => slices = f() as usize,
            "threads" => threads = f() as usize,
            "tracker" => tracker = f() as usize,
            "bench" => bench = f() as usize,
            "fine" => fine = f() != 0.0,
            "repeat" => repeat = f() as usize,
            "after_yag4" => o.after_yag4 = f() != 0.0,
            "push" => o.push = f() != 0.0,
            "pipe" => o.pipe = f(),
            "stop" => o.stop = f(),
            "first" => o.first = f(),
            "growth" => o.growth = f(),
            "slopes" => by = v.split(',').map(|n| knobs::NAMES.iter().position(|x| *x == n).expect("a knob")).collect(),
            "machine" => line::use_machine(&std::fs::read_to_string(v).unwrap()).unwrap(),
            "maps" => line::use_maps(std::fs::read(v).unwrap()),
            _ => panic!("{k}?"),
        }
    }
    let mut b = vec![];
    std::io::stdin().read_to_end(&mut b).unwrap();
    let v: Vec<f64> = b.chunks_exact(8).map(|b| f64::from_le_bytes(b.try_into().unwrap())).collect();
    let rows: Vec<&[f64]> = v.chunks_exact(knobs::COUNT).collect();
    let go = |k: &[f64]| if tracker > 0 { tracked(k, tracker, fine, o.after_yag4) } else if by.is_empty() { one(k, o, slices) } else { slopes(k, o, &by) };
    one(&knobs::START, o, 12);
    if bench > 0 {
        // the first row again and again: the middle and the least time, with the push, without it, and with slopes
        for (what, o, by) in [("as asked", o, vec![]), ("without the push", Options { push: false, ..o }, vec![]), ("push behind YAG4 too", Options { after_yag4: true, ..o }, vec![]), ("8 slopes", o, (11..19).collect())] {
            let mut t: Vec<f64> = (0..bench)
                .map(|_| {
                    let t = std::time::Instant::now();
                    std::hint::black_box(if by.is_empty() { one(rows[0], o, slices) } else { slopes(rows[0], o, &by) });
                    t.elapsed().as_secs_f64() * 1e6
                })
                .collect();
            t.sort_by(f64::total_cmp);
            eprintln!("{what}: {:.0} us in the middle, least {:.0}", t[bench / 2], t[0]);
        }
        return;
    }
    let next = std::sync::atomic::AtomicUsize::new(0);
    let t = std::time::Instant::now();
    let mut out: Vec<(usize, Vec<f64>)> = std::thread::scope(|s| {
        let h: Vec<_> = (0..threads)
            .map(|_| {
                s.spawn(|| {
                    let mut r = vec![];
                    loop {
                        let i = next.fetch_add(16, std::sync::atomic::Ordering::Relaxed);
                        if i >= rows.len() {
                            break r;
                        }
                        for i in i..(i + 16).min(rows.len()) {
                            for _ in 1..repeat {
                                std::hint::black_box(go(rows[i]));
                            }
                            r.push((i, go(rows[i])));
                        }
                    }
                })
            })
            .collect();
        h.into_iter().flat_map(|h| h.join().unwrap()).collect()
    });
    let s = t.elapsed().as_secs_f64();
    eprintln!("runs {} threads {threads} each {:.1} us, steps {:?}", rows.len(), 1e6 * s * threads as f64 / (rows.len() * repeat).max(1) as f64, fast_twin::envelope::steps());
    out.sort_by_key(|r| r.0);
    let mut w = std::io::stdout().lock();
    for (_, r) in out {
        for x in r {
            w.write_all(&x.to_le_bytes()).unwrap();
        }
    }
}
