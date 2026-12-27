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
    let mut again = false;
    let mut planes = false;
    let (mut seed, mut reference) = (0, false);
    let mut snap: Vec<f64> = vec![];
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
            "long" => steps.long = f(),
            "swift" => steps.swift = f(),
            "turn" => steps.turn = f(),
            "solve" => steps.solve = f(),
            "solve_most" => steps.solve_most = f(),
            "solve_fixed" => steps.solve_fixed = f(),
            "space_charge" => steps.space_charge = f() != 0.0,
            "image" => steps.image = f() != 0.0,
            "image_along" => steps.image_along = f() != 0.0,
            "sheet" => steps.sheet = f() != 0.0,
            "disk" => steps.disk = f(),
            "direct" => steps.direct = f(),
            "first_order" => steps.first_order = f() != 0.0,
            "after_yag4" => steps.after_yag4 = f() != 0.0,
            "grid" => {
                let g: Vec<usize> = v.split('x').map(|x| x.parse().unwrap()).collect();
                steps.grid = fast_twin::space::Size(g[0], g[1], g[2]);
            }
            "bunch" => {
                file = Some(std::fs::read_to_string(v).unwrap().split_whitespace().map(|x| x.parse().unwrap()).collect())
            }
            "dump" => dump = true,
            // runs begin where the ones before them are the same (`track::again`), as in the browser
            "again" => again = true,
            "planes" => planes = true,
            "machine" => line::use_machine(&std::fs::read_to_string(v).unwrap()).unwrap(),
            "maps" => line::use_maps(std::fs::read(v).unwrap()),
            // another draw of the start bunch; RF-Track's directions of the electrons
            "seed" => seed = f() as u32,
            "start_as_reference" => reference = f() != 0.0,
            // the bunch and its own field at these times [mm/c] instead of the run, rows of `Run::snapshot()`
            "snap" => snap = v.split(',').map(|x| x.parse().unwrap()).collect(),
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
                let mut moved = vec![];
                for a in all[i].split_whitespace() {
                    match a.strip_prefix("move=") {
                        // element (its number or its name),dx,dy,dz,roll,pitch,yaw [mm, mrad]
                        Some(v) => moved.push(
                            v.split(',')
                                .enumerate()
                                .map(|(i, x)| line::part(x).filter(|_| i == 0).map_or_else(|| x.parse::<f64>().unwrap(), |n| n as f64))
                                .collect::<Vec<_>>(),
                        ),
                        None => set(&mut k, a),
                    }
                }
                let t = std::time::Instant::now();
                let mut r = match &file {
                    None if again => track::Run::new(&k, n, steps),
                    Some(v) => track::Run::with(&k, Bunch::from_rows(v), steps),
                    None => track::Run::with(&k, Bunch::drawn(&k, n, seed, reference), steps),
                };
                for m in &moved {
                    r.misalign(m[0] as usize, [m[1], m[2], m[3]], [m[4] * 1e-3, m[5] * 1e-3, m[6] * 1e-3]);
                }
                for t in &snap {
                    while r.time() < *t {
                        r.step();
                    }
                    for v in r.snapshot() {
                        println!("@S {t} {}", v.map(|x| format!("{x:.8e}")).join(" "));
                    }
                }
                if !snap.is_empty() {
                    continue;
                }
                if planes {
                    r.keep_planes();
                }
                while !r.done {
                    r.step();
                }
                let num = |v: f64| if v.is_finite() { format!("{v:.6}") } else { "null".into() };
                let row = |v: &[f64]| format!("[{}]", v.iter().map(|x| num(*x)).collect::<Vec<_>>().join(","));
                let at: Vec<String> =
                    line::machine().screens.iter().enumerate().map(|(j, x)| format!("\"{}\":{}", x.0, row(&[&r.stats(j)[..], &r.twiss(j)[..]].concat()))).collect();
                let at = [at, vec![format!("\"EYG1\":{}", row(&r.stats_of(&r.side)))]].concat();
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
                r.keep();
            });
        }
    });
}
