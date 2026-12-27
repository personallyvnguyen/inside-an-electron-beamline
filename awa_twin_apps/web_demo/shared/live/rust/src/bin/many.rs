//! many test|count|beams|plan ranges=FILE [fronts=N] [first=N] [second=N] [threads=N] [seed=N] out=NAME
//!
//! `test`: the matrix product against the quick Pocketbeam's own way behind the fourth screen, and settings a second.
//! `count`: for each beam at the fourth screen drawn evenly, first x second magnet settings; counts of the spot without the push,
//! and a thinned draw of them worked out in full (push, pipe) for what is really kept.

use fast_twin::envelope::{behind, front, Options, SLICES as S};
use fast_twin::find::{value, What};
use fast_twin::many::*;
use fast_twin::{knobs, track};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Instant;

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
/// bins of the spot: 20 a factor of ten from 0.001 mm
const BINS: usize = 100;
fn bin(v: f64) -> usize {
    (((v / 1e-3).log10() * 20.0).max(0.0) as usize).min(BINS - 1)
}

#[derive(Clone)]
struct Out {
    fronts: u64,
    /// beams that keep their electrons to the fourth screen
    good: u64,
    settings: u64,
    /// without the push and the pipe; then those worked out in full, by the bin without (row) and with (column), the last column: lost
    plain: Vec<u64>,
    full: Vec<u64>,
    seconds: [f64; 4],
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let get = |k: &str, d: &str| a.iter().find_map(|x| x.strip_prefix(&format!("{k}=")[..])).unwrap_or(d).to_string();
    let num = |k: &str, d: &str| get(k, d).parse::<f64>().unwrap() as usize;
    let free: Vec<(usize, f64, f64)> = std::fs::read_to_string(get("ranges", "box/ranges-centred.txt")).unwrap().lines().map(|l| {
        let w: Vec<&str> = l.split_whitespace().collect();
        (knobs::NAMES.iter().position(|n| *n == w[0]).unwrap(), w[1].parse().unwrap(), w[2].parse().unwrap())
    }).collect();
    let (q, end) = magnets();
    // half of the magnets in each group, cut between the fifth and the sixth
    let (qa, qb) = q.split_at(q.len() / 2);
    let cut = qa.last().unwrap().0 + qa.last().unwrap().1;
    let range = |i: usize| free.iter().find(|f| f.0 == i).map_or((0.0, 0.0), |f| (f.1, f.2));
    let (fronts, na, nb, threads, seed) = (num("fronts", "100"), num("first", "1024"), num("second", "1024"), num("threads", "1"), num("seed", "1") as u64);
    let nb = nb.div_ceil(TOGETHER) * TOGETHER;
    let o = Options { after_yag4: true, pipe: 15.0, ..Default::default() };
    track::crests();
    front::<f64, S>(&knobs::START, o);
    if a[0] == "plan" {
        println!("{}", fast_twin::envelope::plan_text());
        return;
    }
    let test = a[0] == "test";
    if a[0] == "beams" {
        // beams that keep their electrons, for a graphics card: the moments at the fourth screen, weighted, then each slice's slope
        let (mut b, mut n, mut i) = (vec![], 0, 0u64);
        while n < fronts {
            let mut r = Rng((seed << 40) + (i << 12));
            i += 1;
            let mut k = knobs::START.to_vec();
            for f in &free {
                k[f.0] = f.1 + r.next() * (f.2 - f.1);
            }
            let f = front::<f64, S>(&k, o);
            if f.at[3].kept >= 0.97 {
                n += 1;
                let mut v = vec![0f32; width(S)];
                first(&f, &[], &[], 0.0, &mut v);
                v.iter().map(|v| *v as f64).chain(f.slope).for_each(|x| b.extend(x.to_le_bytes()));
            }
        }
        std::fs::write(get("out", "out/beams.f64"), b).unwrap();
        println!("{n} beams of {i} drawn");
        return;
    }
    let next = AtomicUsize::new(0);
    let none = Out { fronts: 0, good: 0, settings: 0, plain: vec![0; BINS], full: vec![0; BINS * (BINS + 1)], seconds: [0.0; 4] };
    let clock = Instant::now();
    let parts: Vec<(Out, Vec<[f64; 4]>)> = std::thread::scope(|s| {
        let h: Vec<_> = (0..threads).map(|_| s.spawn(|| {
            let (mut c, mut pairs) = (none.clone(), vec![]);
            let w = width(S);
            let mut fa = vec![0f32; na * w];
            let mut fb = vec![[0f32; TOGETHER]; nb / TOGETHER * w];
            let mut one = vec![0f32; w];
            let mut r2 = [0f32; TOGETHER];
            loop {
                let i = next.fetch_add(1, Ordering::Relaxed);
                if i >= fronts {
                    break (c, pairs);
                }
                let mut r = Rng((seed << 40) + ((i as u64) << 12));
                let mut k = knobs::START.to_vec();
                for f in &free {
                    k[f.0] = f.1 + r.next() * (f.2 - f.1);
                }
                let t = Instant::now();
                let f = front::<f64, S>(&k, o);
                c.seconds[0] += t.elapsed().as_secs_f64();
                c.fronts += 1;
                if !(f.at[3].kept >= 0.97) {
                    continue;
                }
                c.good += 1;
                let t = Instant::now();
                let draw = |q: &[(f64, f64, usize)], n: usize, r: &mut Rng| -> Vec<Vec<f64>> { (0..n).map(|_| q.iter().map(|q| { let (a, b) = range(q.2); a + r.next() * (b - a) }).collect()).collect() };
                let (ka, kb) = (draw(qa, na, &mut r), draw(qb, nb, &mut r));
                for (k, o) in ka.iter().zip(fa.chunks_exact_mut(w)) {
                    first(&f, qa, k, cut, o);
                }
                for (j, k) in kb.iter().enumerate() {
                    second(&f.slope, qb, k, cut, end, &mut one);
                    for (n, v) in one.iter().enumerate() {
                        fb[j / TOGETHER * w + n][j % TOGETHER] = *v;
                    }
                }
                c.seconds[1] += t.elapsed().as_secs_f64();
                let mut picked = vec![];
                // how many of each bin are still to come before the next one that is worked out in full
                let every: [u32; BINS] = std::array::from_fn(|g| if test { 997 } else { EVERY[g / 10] });
                let mut wait: [u32; BINS] = std::array::from_fn(|g| 1 + (r.next() * every[g] as f64) as u32);
                let (lut, mut plain) = (LUT.get_or_init(lut), [0u32; BINS]);
                let t = Instant::now();
                // the bin from the number's own bits: a table over the exponent and 9 bits behind it
                for i in 0..na {
                    for b in 0..nb / TOGETHER {
                        row(&fa[i * w..(i + 1) * w], &fb[b * w..(b + 1) * w], &mut r2);
                        for (j, v) in r2.iter().enumerate() {
                            let g = lut[(v.to_bits() >> 14) as usize & 0x1ffff] as usize;
                            plain[g % BINS] += 1;
                            wait[g % BINS] -= 1;
                            if wait[g % BINS] == 0 {
                                wait[g] = every[g];
                                picked.push((i, b * TOGETHER + j, g, *v));
                            }
                        }
                    }
                }
                c.plain.iter_mut().zip(&plain).for_each(|(a, b)| *a += *b as u64);
                c.settings += (na * nb) as u64;
                c.seconds[2] += t.elapsed().as_secs_f64();
                let t = Instant::now();
                for (i, j, g, v) in picked {
                    for (q, k2) in qa.iter().zip(&ka[i]).chain(qb.iter().zip(&kb[j])) {
                        k[q.2] = *k2;
                    }
                    let a = behind(&k, o, f.clone());
                    let spot = value(&a, What::Spot);
                    c.full[g * (BINS + 1) + if a.at[5].kept >= 0.97 { bin(spot) } else { BINS }] += 1;
                    if test && pairs.len() < 200000 {
                        let p = behind(&k, Options { after_yag4: false, ..o }, f.clone());
                        pairs.push([(v as f64).sqrt(), value(&p, What::Spot), spot, a.at[5].kept]);
                    }
                }
                c.seconds[3] += t.elapsed().as_secs_f64();
            }
        })).collect();
        h.into_iter().map(|h| h.join().unwrap()).collect()
    });
    let mut c = none.clone();
    let mut pairs = vec![];
    for (p, q) in parts {
        c.fronts += p.fronts;
        c.good += p.good;
        c.settings += p.settings;
        c.plain.iter_mut().zip(&p.plain).for_each(|(a, b)| *a += b);
        c.full.iter_mut().zip(&p.full).for_each(|(a, b)| *a += b);
        c.seconds.iter_mut().zip(&p.seconds).for_each(|(a, b)| *a += b);
        pairs.extend(q);
    }
    let s = c.seconds;
    println!("{} beams ({} keep 97 % to the fourth screen), {:.3e} settings in {:.1} s on {threads} threads; a thread: beam {:.0} us, both groups {:.0} us a beam, the product {:.2} ns a setting, in full {:.1} us each",
        c.fronts, c.good, c.settings as f64, clock.elapsed().as_secs_f64(), 1e6 * s[0] / c.fronts as f64, 1e6 * s[1] / c.good as f64, 1e9 * s[2] / c.settings as f64, 1e6 * s[3] / c.full.iter().sum::<u64>().max(1) as f64);
    if test {
        let mut b = vec![];
        for p in &pairs {
            for x in p {
                b.extend(x.to_le_bytes());
            }
        }
        std::fs::write(format!("{}.pairs", get("out", "out/many")), b).unwrap();
    } else {
        std::fs::write(format!("{}.json", get("out", "out/many")), format!("{{\"fronts\":{},\"good\":{},\"settings\":{},\"seed\":{seed},\"seconds\":{:.1},\"threads\":{threads},\"plain\":{:?},\"full\":{:?}}}", c.fronts, c.good, c.settings, clock.elapsed().as_secs_f64(), c.plain, c.full)).unwrap();
    }
}

/// By tens of bins (half a factor of ten): how thinly those are drawn that are worked out in full
const EVERY: [u32; 10] = [1, 1, 1, 1, 31, 1009, 100003, 1000003, 1000003, 1000003];
static LUT: std::sync::OnceLock<Vec<u8>> = std::sync::OnceLock::new();
/// The bin of a size from the first bits of its square
fn lut() -> Vec<u8> {
    (0..0x20000u32).map(|i| bin((f32::from_bits((i << 14) | 0x2000) as f64).abs().sqrt()) as u8).collect()
}
