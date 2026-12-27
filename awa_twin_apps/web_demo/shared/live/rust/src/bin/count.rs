//! count even|split ranges=FILE charge=PC|LOW:HIGH out=NAME [n=N] [seed=N] [threads=N] [goal=spot|tube] [from=FILE] [chain=N] [levels=N]
//!
//! How common are good settings? `even`: settings drawn evenly over the ranges, only counts are kept (and the settings that give
//! a small spot or tube, for `split`, and a few of every size, to be checked by the tracker). `split`: from such settings on to
//! ever smaller ones, a fifth at a time (subset simulation): each level's settings are walked about inside it, so that they
//! stay evenly spread over all settings that good; the product of the parts is the share.

use fast_twin::envelope::{run, Options, SLICES};
use fast_twin::find::{value, What};
use fast_twin::knobs;
use std::fmt::Write as _;
use std::sync::atomic::{AtomicUsize, Ordering};

/// splitmix64
struct Rng(u64);
impl Rng {
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x9e3779b97f4a7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d049bb133111eb);
        ((z ^ (z >> 31)) >> 11) as f64 / (1u64 << 53) as f64
    }
}

const PIPE: f64 = 15.0;
/// a setting counts if this part of the electrons is at the last screen
const KEPT: f64 = 0.97;
/// bins: of a size, `PER` a factor of ten from 0.001 mm (emittance from 0.1 mm mrad); of a setting along its range
const PER: usize = 20;
const BINS: usize = 100;
const ALONG: usize = 20;
/// the classes of a spot [mm]: from 10 up, 3, 1, 0.3, 0.1, 0.03 and under; then those that lose too many, by the part kept
const CLASS: [f64; 6] = [10.0, 3.0, 1.0, 0.3, 0.1, 0.03];
const LOSE: [f64; 5] = [0.8, 0.5, 0.2, 0.05, 0.005];
const CLASSES: usize = 13;

fn bin(v: f64, from: f64) -> usize {
    (((v / from).log10() * PER as f64).max(0.0) as usize).min(BINS - 1)
}
fn class(spot: f64, kept: f64) -> usize {
    if kept < KEPT { 7 + LOSE.iter().filter(|c| kept < **c).count() } else { CLASS.iter().filter(|c| spot < **c).count() }
}

struct Space {
    /// {knob, low, high}, the charge last
    free: Vec<(usize, f64, f64)>,
    base: Vec<f64>,
}
impl Space {
    /// {kept, spot, tube, emittance}
    fn at(&self, x: &[f32]) -> [f64; 4] {
        let mut k = self.base.clone();
        for (f, x) in self.free.iter().zip(x) {
            k[f.0] = f.1 + *x as f64 * (f.2 - f.1);
        }
        let a = run::<f64, SLICES>(&k, Options { after_yag4: true, pipe: PIPE, ..Default::default() });
        let r = [a.at[5].kept, value(&a, What::Spot), value(&a, What::Tube), value(&a, What::Emittance)];
        if r.iter().all(|v| v.is_finite()) { r } else { [0.0, 1e3, 1e3, 1e3] }
    }
}

/// `f(i)` for each of `n` on all threads, in order
fn all<T: Send>(n: usize, threads: usize, f: impl Fn(usize) -> T + Sync) -> Vec<T> {
    let next = AtomicUsize::new(0);
    let mut r: Vec<(usize, T)> = std::thread::scope(|s| {
        let h: Vec<_> = (0..threads)
            .map(|_| {
                s.spawn(|| {
                    let mut r = vec![];
                    loop {
                        let i = next.fetch_add(1, Ordering::Relaxed);
                        if i >= n {
                            break r;
                        }
                        r.push((i, f(i)));
                    }
                })
            })
            .collect();
        h.into_iter().flat_map(|h| h.join().unwrap()).collect()
    });
    r.sort_by_key(|a| a.0);
    r.into_iter().map(|a| a.1).collect()
}

fn save(name: &str, rows: &[Vec<f32>]) {
    let mut b = vec![];
    for r in rows {
        for x in r {
            b.extend(x.to_le_bytes());
        }
    }
    std::fs::write(name, b).unwrap();
}

struct Counts {
    n: u64,
    kept: Vec<u64>,
    /// spot, tube, emittance of settings that keep their electrons; spot against emittance
    size: [Vec<u64>; 3],
    two: Vec<u64>,
    knob: Vec<u64>,
    hits: Vec<Vec<f32>>,
    some: Vec<Vec<Vec<f32>>>,
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let get = |k: &str, d: &str| a.iter().find_map(|x| x.strip_prefix(&format!("{k}=")[..])).unwrap_or(d).to_string();
    let num = |k: &str, d: &str| get(k, d).parse::<f64>().unwrap();
    let mut s = Space { free: vec![], base: knobs::START.to_vec() };
    for l in std::fs::read_to_string(get("ranges", "box/ranges.txt")).unwrap().lines() {
        let w: Vec<&str> = l.split_whitespace().collect();
        let i = knobs::NAMES.iter().position(|n| *n == w[0]).expect("a knob");
        s.free.push((i, w[1].parse().unwrap(), w[2].parse().unwrap()));
    }
    match get("charge", "2000").split_once(':') {
        Some((a, b)) => s.free.push((knobs::CHARGE, a.parse().unwrap(), b.parse().unwrap())),
        None => s.base[knobs::CHARGE] = num("charge", "2000"),
    }
    let (d, out, threads, seed, n) = (s.free.len(), get("out", "out/count"), num("threads", "1") as usize, num("seed", "1") as u64, num("n", "100000") as usize);
    s.at(&vec![0.5; d]);
    let t = std::time::Instant::now();
    let goal = if get("goal", "spot") == "tube" { 2 } else { 1 };
    if a[0] == "even" {
        const BLOCK: usize = 2000;
        let parts = all(n / BLOCK, threads, |b| {
            let mut r = Rng(seed.wrapping_mul(1 << 40) + ((b as u64) << 20));
            let mut c = Counts { n: 0, kept: vec![0; 21], size: [vec![0; BINS], vec![0; BINS], vec![0; BINS]], two: vec![0; BINS * BINS], knob: vec![0; d * ALONG * CLASSES], hits: vec![], some: vec![vec![]; CLASSES] };
            for _ in 0..BLOCK {
                let x: Vec<f32> = (0..d).map(|_| r.next() as f32).collect();
                let v = s.at(&x);
                c.n += 1;
                c.kept[(v[0] * 20.0) as usize] += 1;
                let k = class(v[1], v[0]);
                for (i, x) in x.iter().enumerate() {
                    c.knob[(i * ALONG + ((*x as f64 * ALONG as f64) as usize).min(ALONG - 1)) * CLASSES + k] += 1;
                }
                if k < 7 {
                    let b = [bin(v[1], 1e-3), bin(v[2], 1e-3), bin(v[3], 0.1)];
                    for i in 0..3 {
                        c.size[i][b[i]] += 1;
                    }
                    c.two[b[0] * BINS + b[2]] += 1;
                }
                let row = || x.iter().cloned().chain(v.map(|v| v as f32)).collect::<Vec<f32>>();
                if k < 7 && (v[1] < 1.0 || v[2] < 1.0) {
                    c.hits.push(row());
                }
                if c.some[k].is_empty() {
                    c.some[k].push(row());
                }
            }
            c
        });
        let mut c = Counts { n: 0, kept: vec![0; 21], size: [vec![0; BINS], vec![0; BINS], vec![0; BINS]], two: vec![0; BINS * BINS], knob: vec![0; d * ALONG * CLASSES], hits: vec![], some: vec![vec![]; CLASSES] };
        for p in parts {
            c.n += p.n;
            let add = |a: &mut Vec<u64>, b: &Vec<u64>| a.iter_mut().zip(b).for_each(|(a, b)| *a += b);
            add(&mut c.kept, &p.kept);
            for i in 0..3 {
                add(&mut c.size[i], &p.size[i]);
            }
            add(&mut c.two, &p.two);
            add(&mut c.knob, &p.knob);
            c.hits.extend(p.hits);
            for (a, b) in c.some.iter_mut().zip(p.some) {
                if a.len() < 400 {
                    a.extend(b);
                }
            }
        }
        let names: Vec<String> = s.free.iter().map(|f| format!("[\"{}\",{},{}]", knobs::NAMES[f.0], f.1, f.2)).collect();
        let j = format!(
            "{{\"n\":{},\"seed\":{seed},\"seconds\":{:.1},\"threads\":{threads},\"pipe\":{PIPE},\"kept_rule\":{KEPT},\"knobs\":[{}],\"kept\":{:?},\"spot\":{:?},\"tube\":{:?},\"emittance\":{:?},\"two\":{:?},\"knob\":{:?}}}",
            c.n, t.elapsed().as_secs_f64(), names.join(","), c.kept, c.size[0], c.size[1], c.size[2], c.two, c.knob
        );
        std::fs::write(format!("{out}.json"), j).unwrap();
        save(&format!("{out}.hits"), &c.hits);
        save(&format!("{out}.some"), &c.some.concat());
        println!("{} settings in {:.0} s on {threads} threads, {} kept, {} with a spot or tube under 1 mm; classes {:?}", c.n, t.elapsed().as_secs_f64(), c.size[0].iter().sum::<u64>(), c.hits.len(), (0..CLASSES).map(|k| (0..ALONG).map(|i| c.knob[i * CLASSES + k]).sum::<u64>()).collect::<Vec<_>>());
        return;
    }
    // split: the settings of `from` with the goal under `top`, evenly spread over all such
    let (top, chain, levels) = (num("top", "1"), num("chain", "20") as usize, num("levels", "8") as usize);
    let b = std::fs::read(get("from", "")).unwrap();
    let v: Vec<f32> = b.chunks_exact(4).map(|b| f32::from_le_bytes(b.try_into().unwrap())).collect();
    let mut pool: Vec<Vec<f32>> = v.chunks_exact(d + 4).filter(|r| (r[d + goal] as f64) < top && r[d] as f64 >= KEPT).map(|r| r.to_vec()).collect();
    let first = pool.len();
    let (mut level, mut share, mut width, mut log) = (top, 1.0, 0.2f64, String::new());
    let mut pick = Rng(seed ^ 0xabcdef);
    for l in 0..=levels {
        // `n` walkers from the pool, each `chain` steps inside the level
        let starts: Vec<Vec<f32>> = (0..n).map(|_| pool[(pick.next() * pool.len() as f64) as usize].clone()).collect();
        let step = |i: usize, w: f64, long: usize| {
            let mut r = Rng((seed << 44) ^ ((l as u64) << 36) ^ (((w * 1e6) as u64) << 56) ^ i as u64);
            for _ in 0..3 {
                r.next();
            }
            let (mut x, mut ok, mut kept) = (starts[i].clone(), 0, vec![]);
            for m in 0..long {
                let mut y = x.clone();
                // about a fifth of the settings moved at a time, round the ends of their ranges
                for v in y[..d].iter_mut() {
                    if r.next() < 0.2 {
                        *v = ((*v as f64 + w * (2.0 * r.next() - 1.0)).rem_euclid(1.0) as f32).min(0.99999994);
                    }
                }
                let v = s.at(&y);
                if v[0] >= KEPT && v[goal] < level {
                    y[d..].copy_from_slice(&v.map(|v| v as f32));
                    x = y;
                    ok += 1;
                }
                // the second half of the way counts, every fifth place
                if 2 * m >= long && (long - 1 - m) % 5 == 0 {
                    kept.push(x.clone());
                }
            }
            (ok, kept)
        };
        // how far to step so that about three in ten stay inside
        for _ in 0..6 {
            let m = n.min(400);
            let r = all(m, threads, |i| step(i, width, 6).0).iter().sum::<usize>() as f64 / (6 * m) as f64;
            if (0.2..0.45).contains(&r) {
                break;
            }
            width = (width * if r < 0.2 { 0.6 } else { 1.5 }).clamp(0.002, 0.5);
        }
        let r = all(n, threads, |i| step(i, width, chain));
        let ok = r.iter().map(|r| r.0).sum::<usize>() as f64 / (n * chain) as f64;
        pool = r.into_iter().flat_map(|r| r.1).collect();
        let mut g: Vec<f32> = pool.iter().map(|r| r[d + goal]).collect();
        g.sort_by(f32::total_cmp);
        // the share under fixed sizes, too
        let under: Vec<String> = [1.0, 0.7, 0.5, 0.3, 0.2, 0.15, 0.1, 0.07, 0.05, 0.04, 0.03, 0.02].iter().filter(|t| **t <= level).map(|t| format!("[{t},{:e}]", share * g.partition_point(|v| (*v as f64) < *t) as f64 / g.len() as f64)).collect();
        let _ = writeln!(log, "{{\"level\":{level:.6},\"share\":{share:e},\"width\":{width:.4},\"accepted\":{ok:.3},\"settings\":{},\"least\":{},\"under\":[{}]}}", g.len(), g[0], under.join(","));
        let thin: Vec<Vec<f32>> = pool.iter().step_by((pool.len() / 4000).max(1)).cloned().collect();
        save(&format!("{out}.level{l}"), &thin);
        level = g[g.len() / 5] as f64;
        share *= g.partition_point(|v| (*v as f64) < level) as f64 / g.len() as f64;
        pool.retain(|r| (r[d + goal] as f64) < level);
    }
    std::fs::write(format!("{out}.jsonl"), format!("{{\"first\":{first},\"top\":{top},\"n\":{n},\"chain\":{chain},\"seconds\":{:.1},\"threads\":{threads}}}\n{log}", t.elapsed().as_secs_f64())).unwrap();
    print!("{first} starts, {:.0} s\n{log}", t.elapsed().as_secs_f64());
}
