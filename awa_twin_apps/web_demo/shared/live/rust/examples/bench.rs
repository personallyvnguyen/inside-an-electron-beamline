//! Times of the parts of a solution of the bunch's own field: `cargo run --release --example bench`
use fast_twin::space::{Cells, Size, Solver};
use std::time::Instant;

fn main() {
    for n in [Size(16, 16, 32), Size(32, 32, 64)] {
        let mut s = Solver::new(n);
        let rho: Vec<f32> = (0..n.nodes()).map(|i| (i * 7919 % 101) as f32 / 101.0).collect();
        let mut phi = vec![0f32; n.nodes()];
        let mut time = |what: &str, f: &mut dyn FnMut(usize)| {
            let mut t: Vec<f64> = (0..60)
                .map(|i| {
                    let t = Instant::now();
                    f(i);
                    t.elapsed().as_secs_f64() * 1e6
                })
                .collect();
            t.sort_by(f64::total_cmp);
            println!("{n:?} {what}: {:.0} us", t[20]);
        };
        let c = |i: usize| Cells::around([1.0, 1.0 + 0.07 * (i % 7) as f64, 3.0 + 0.4 * i as f64], n);
        time("same kernel", &mut |_| s.potential(&rho, c(0), &mut phi));
        time("new kernel", &mut |i| s.potential(&rho, c(i), &mut phi));
        time("image", &mut |i| s.image_potential(&rho, c(i), 0.3, &mut phi));
    }
}
