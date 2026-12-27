//! fast_twin [particles=N] [threads=N] [steps=fine|rough] [KNOB=VALUE...] < settings
//!
//! One setting a line of standard input, KNOB=VALUE pairs over the start state; one JSON line for each on standard output.

use fast_twin::{bunch::Bunch, knobs, line, track};
use std::io::Read;

fn main() {
    let mut text = String::new();
    let mut n = 2000;
    let mut threads = 1;
    let mut steps = track::Steps::FINE;
    let mut base = knobs::START;
    let mut file: Option<Vec<f64>> = None;
    let mut dump = false;
    let set = |k: &mut [f64], a: &str| {
        let (n, v) = a.split_once('=').unwrap_or_else(|| panic!("not KNOB=VALUE: {a}"));
        let i = knobs::NAMES.iter().position(|x| *x == n).unwrap_or_else(|| panic!("not a knob: {n}"));
        k[i] = v.parse().unwrap_or_else(|_| panic!("not a number: {a}"));
    };
    for a in std::env::args().skip(1) {
        let (k, v) = a.split_once('=').unwrap_or((&a, ""));
        let f = || v.parse::<f64>().unwrap_or_else(|_| panic!("not a number: {a}"));
        match k {
            "particles" => n = f() as usize,
            "threads" => threads = f() as usize,
            "steps" => steps = if v == "rough" { track::Steps::ROUGH } else { track::Steps::FINE },
            "first" => steps.first = f(),
            "largest" => steps.largest = f(),
            "growth" => steps.growth = f(),
            "solve" => steps.solve = f(),
            "solve_most" => steps.solve_most = f(),
            "solve_fixed" => steps.solve_fixed = f(),
            "space_charge" => steps.space_charge = f() != 0.0,
            "bunch" => {
                file = Some(std::fs::read_to_string(v).unwrap().split_whitespace().map(|x| x.parse().unwrap()).collect())
            }
            "dump" => dump = true,
            _ => set(&mut base, &a),
        }
    }
    std::io::stdin().read_to_string(&mut text).unwrap();
    let all: Vec<&str> = text.lines().collect();
    let next = std::sync::atomic::AtomicUsize::new(0);
    eprintln!("crests [deg] {:?}", track::crests().map(|x| x.to_degrees()));
    std::thread::scope(|s| {
        for _ in 0..threads {
            s.spawn(|| loop {
                let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                if i >= all.len() {
                    break;
                }
                let mut k = base;
                all[i].split_whitespace().for_each(|a| set(&mut k, a));
                let t = std::time::Instant::now();
                let mut r = match &file {
                    Some(v) => track::Run::with(&k, Bunch::from_rows(v), steps),
                    None => track::Run::new(&k, n, steps),
                };
                while !r.done {
                    r.step();
                }
                let num = |v: f64| if v.is_finite() { format!("{v:.6}") } else { "null".into() };
                let row = |v: &[f64]| format!("[{}]", v.iter().map(|x| num(*x)).collect::<Vec<_>>().join(","));
                let at: Vec<String> =
                    line::SCREENS.iter().enumerate().map(|(j, x)| format!("\"{}\":{}", x.0, row(&r.stats(j)))).collect();
                let env: Vec<String> = r.envelope.iter().map(|v| row(v)).collect();
                let mut more = String::new();
                if dump {
                    let v: Vec<String> = r.screens.iter().map(|s| format!("[{}]", s.0.iter().map(|p| row(p)).collect::<Vec<_>>().join(","))).collect();
                    more = format!(",\"particles\":[{}]", v.join(","));
                }
                println!(
                    "{{\"i\":{i},\"seconds\":{:.3},\"steps\":{},\"solves\":{},\"kernels\":{},\"at\":{{{}}},\"envelope\":[{}]{more}}}",
                    t.elapsed().as_secs_f64(),
                    r.count,
                    r.solves().0,
                    r.solves().1,
                    at.join(","),
                    env.join(",")
                );
            });
        }
    });
}
