//! find goal=spot|tube|emittance|fourth [lesson=FILE] [begin=FILE] [starts=N] [most=N] [threads=N] [pipe=MM] [crowd=PART] [KNOB=LOW:HIGH ...] [KNOB=VALUE ...] [machine=FILE] [maps=FILE]
//!
//! From many starts down the slopes of the quickest calculation. One line a start, the best first: cost, the goal's number, the
//! free knobs' values. Of `starts` places only the best quarter goes down.

use fast_twin::envelope::{run, Options};
use fast_twin::find::*;
use fast_twin::{knobs, line};
use std::sync::atomic::{AtomicUsize, Ordering};

fn main() {
    let (mut goal, mut starts, mut most, mut threads) = (Goal { what: What::Spot, pipe: 15.0, crowd: 0.3, lesson: None }, 64, 80, 1);
    let mut from = 0;
    let mut begin: Vec<Vec<f64>> = vec![];
    let (mut base, mut free) = (knobs::START.to_vec(), vec![]);
    for a in std::env::args().skip(1) {
        let (k, v) = a.split_once('=').expect("NAME=VALUE");
        let f = || v.parse::<f64>().expect("a number");
        match k {
            "goal" => goal.what = match v { "spot" => What::Spot, "tube" => What::Tube, "emittance" => What::Emittance, _ => What::Fourth },
            "starts" => starts = f() as usize,
            "from" => from = f() as usize,
            "most" => most = f() as usize,
            "threads" => threads = f() as usize,
            "lesson" => goal.lesson = Some(Lesson::read(&std::fs::read_to_string(v).unwrap())),
            // a file of settings to go down from as well: the free knobs from 0 to 1, a line each
            "begin" => begin = std::fs::read_to_string(v).unwrap().lines().map(|l| l.split_whitespace().map(|x| x.parse().unwrap()).collect()).collect::<Vec<Vec<f64>>>(),
            "crowd" => goal.crowd = f(),
            "pipe" => goal.pipe = f(),
            "machine" => line::use_machine(&std::fs::read_to_string(v).unwrap()).unwrap(),
            "maps" => line::use_maps(std::fs::read(v).unwrap()),
            _ => {
                let knob = knobs::NAMES.iter().position(|x| *x == k).unwrap_or_else(|| panic!("{k}?"));
                match v.split_once(':') {
                    Some((a, b)) => free.push(Free { knob, low: a.parse().unwrap(), high: b.parse().unwrap() }),
                    None => base[knob] = f(),
                }
            }
        }
    }
    let t = std::time::Instant::now();
    let each = |n: usize, f: &(dyn Fn(usize) -> (f64, Vec<f64>, [usize; 2]) + Sync)| {
        let next = AtomicUsize::new(0);
        let mut r: Vec<(f64, Vec<f64>, [usize; 2])> = std::thread::scope(|s| {
            let h: Vec<_> = (0..threads)
                .map(|_| {
                    s.spawn(|| {
                        let mut r = vec![];
                        loop {
                            let i = next.fetch_add(1, Ordering::Relaxed);
                            if i >= n {
                                break r;
                            }
                            r.push(f(i));
                        }
                    })
                })
                .collect();
            h.into_iter().flat_map(|h| h.join().unwrap()).collect()
        });
        r.sort_by(|a, b| a.0.total_cmp(&b.0));
        r
    };
    let first = each(starts, &|i| {
        let x = start(from + i, free.len());
        let c = cost(&settings(&base, &free, &x), &goal);
        (if c.is_finite() { c } else { 1e9 }, x, [0, 1])
    });
    let r = each(starts.div_ceil(4) + begin.len(), &|i| {
        let (c, x, n) = down(&base, &free, &goal, if i < begin.len() { &begin[i] } else { &first[i - begin.len()].1 }, most);
        (if c.is_finite() { c } else { 1e9 }, x, n)
    });
    let n = r.iter().fold([0, starts], |a, b| [a[0] + b.2[0], a[1] + b.2[1]]);
    eprintln!("{} starts, {} went down, {} runs with slopes and {} without, {:.2} s on {threads} threads", starts, r.len(), n[0], n[1], t.elapsed().as_secs_f64());
    for (c, x, n) in &r {
        let k = settings(&base, &free, x);
        let a = run::<f64, 12>(&k, Options { after_yag4: true, ..Options::default() });
        let v: Vec<String> = free.iter().map(|f| format!("{}={:.6}", knobs::NAMES[f.knob], k[f.knob])).collect();
        println!("{c:.5} {:.5} wide {:.2} {:.2} runs {} {} {}", value(&a, goal.what), a.widest[0], a.widest[1], n[0], n[1], v.join(" "));
    }
}
