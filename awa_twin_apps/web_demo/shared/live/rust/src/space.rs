//! The electric potential of a bunch in its own rest frame, on a grid, by the convolution
//! of its charge with the integrated Green's function of 1/r on a doubled grid (Hockney's method), and the same of the
//! bunch's image behind the cathode.

use crate::four::F4;
use std::collections::VecDeque;
use std::sync::{Arc, Mutex};

/// The nodes along x, y and z, powers of 2
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Size(pub usize, pub usize, pub usize);

impl Size {
    /// The reference's
    pub const USUAL: Size = Size(16, 16, 32);

    pub fn nodes(&self) -> usize {
        self.0 * self.1 * self.2
    }
}

/// Cell sizes are rounded up to powers of this, so that a kernel serves many steps
const SNAP: f64 = 1.03;

/// Complex numbers as two arrays, four at once
#[derive(Clone)]
struct Cx {
    re: Vec<F4>,
    im: Vec<F4>,
}

impl Cx {
    fn new(n: usize) -> Self {
        Cx { re: vec![F4::all(0.0); n], im: vec![F4::all(0.0); n] }
    }
}

/// A transform of length n (Stockham's, by fours, with one step by two if it must be), its steps' cosines and sines
struct Plan {
    /// {by how many, the length left, exp(-2 pi i p k / length) for k 1, 2, 3 at each p}
    steps: Vec<(usize, usize, Vec<[f32; 6]>)>,
}

impl Plan {
    fn new(n: usize) -> Self {
        let twos = n.trailing_zeros() as usize;
        // by four first and last, where half of the numbers are zero or not needed
        let mut by = vec![4; twos / 2];
        if twos % 2 == 1 {
            by.insert(1, 2);
        }
        let mut left = n;
        let steps = by
            .into_iter()
            .map(|r| {
                let l = left;
                left /= r;
                let w = (0..l / r)
                    .map(|p| {
                        let a = |k: usize| -2.0 * std::f64::consts::PI * (p * k) as f64 / l as f64;
                        [a(1).cos() as f32, a(1).sin() as f32, a(2).cos() as f32, a(2).sin() as f32, a(3).cos() as f32, a(3).sin() as f32]
                    })
                    .collect();
                (r, l, w)
            })
            .collect();
        Plan { steps }
    }

    /// `b` fours of transforms at once of `x`, [index][which], into `y` or `z`: true if into `z`. `half_in`: the upper half of
    /// `x` is zero and is not read; `half_out`: the upper half of the result is not made. Swap re and im for the inverse
    #[inline(always)]
    #[allow(clippy::type_complexity)]
    fn run(&self, b: usize, x: (&[F4], &[F4]), y: (&mut [F4], &mut [F4]), z: (&mut [F4], &mut [F4]), half_in: bool, half_out: bool) -> bool {
        let last = self.steps.len() - 1;
        let mut s = b;
        for (i, (r, l, w)) in self.steps.iter().enumerate() {
            let (to, from): (_, (&[F4], &[F4])) = if i % 2 == 0 {
                ((&mut *y.0, &mut *y.1), if i == 0 { x } else { (&*z.0, &*z.1) })
            } else {
                ((&mut *z.0, &mut *z.1), (&*y.0, &*y.1))
            };
            match (r, i == 0 && half_in, i == last && half_out) {
                (2, _, _) => by_two(l / 2, s, w, from, to),
                (_, true, _) => by_four::<true, false>(l / 4, s, w, from, to),
                (_, _, true) => by_four::<false, true>(l / 4, s, w, from, to),
                _ => by_four::<false, false>(l / 4, s, w, from, to),
            }
            s *= r;
        }
        last % 2 == 1
    }
}

#[inline(always)]
fn by_two(m: usize, s: usize, w: &[[f32; 6]], (xr, xi): (&[F4], &[F4]), (yr, yi): (&mut [F4], &mut [F4])) {
    for (p, w) in w.iter().enumerate() {
        let (c, d) = (F4::all(w[0]), F4::all(w[1]));
        let (ar, ai) = (&xr[s * p..][..s], &xi[s * p..][..s]);
        let (br, bi) = (&xr[s * (p + m)..][..s], &xi[s * (p + m)..][..s]);
        let (y0r, y1r) = yr[2 * s * p..][..2 * s].split_at_mut(s);
        let (y0i, y1i) = yi[2 * s * p..][..2 * s].split_at_mut(s);
        for q in 0..s {
            let (er, ei) = (ar[q] - br[q], ai[q] - bi[q]);
            y0r[q] = ar[q] + br[q];
            y0i[q] = ai[q] + bi[q];
            y1r[q] = er * c - ei * d;
            y1i[q] = er * d + ei * c;
        }
    }
}

/// `IN`: the upper half of x is zero; `OUT`: only the lower half of y is needed (the last step)
#[inline(always)]
fn by_four<const IN: bool, const OUT: bool>(m: usize, s: usize, w: &[[f32; 6]], (xr, xi): (&[F4], &[F4]), (yr, yi): (&mut [F4], &mut [F4])) {
    for (p, w) in w.iter().enumerate() {
        let w = w.map(F4::all);
        let part = |x: &'_ [F4], k: usize| -> *const F4 { x[s * (p + k * m)..][..s].as_ptr() };
        let (ar, ai, br, bi) = (part(xr, 0), part(xi, 0), part(xr, 1), part(xi, 1));
        let (cr, ci, dr, di) = if IN { (ar, ai, br, bi) } else { (part(xr, 2), part(xi, 2), part(xr, 3), part(xi, 3)) };
        let (yr, yi) = (&mut yr[4 * s * p..][..if OUT { 2 } else { 4 } * s], &mut yi[4 * s * p..][..if OUT { 2 } else { 4 } * s]);
        for q in 0..s {
            // each is `s` long, as cut above
            let (ar, ai, br, bi) = unsafe { (*ar.add(q), *ai.add(q), *br.add(q), *bi.add(q)) };
            let (pr, pi, mr, mi, qr, qi, nr, ni) = if IN {
                (ar, ai, ar, ai, br, bi, br, bi)
            } else {
                let (cr, ci, dr, di) = unsafe { (*cr.add(q), *ci.add(q), *dr.add(q), *di.add(q)) };
                (ar + cr, ai + ci, ar - cr, ai - ci, br + dr, bi + di, br - dr, bi - di)
            };
            // y0 = p + q, y1 = w (m - i n), y2 = w^2 (p - q), y3 = w^3 (m + i n)
            let (r, i) = (mr + ni, mi - nr);
            let two = (pr - qr, pi - qi);
            let three = (mr - ni, mi + nr);
            unsafe {
                *yr.get_unchecked_mut(q) = pr + qr;
                *yi.get_unchecked_mut(q) = pi + qi;
                if OUT {
                    // the last step has no factors
                    *yr.get_unchecked_mut(s + q) = r;
                    *yi.get_unchecked_mut(s + q) = i;
                } else {
                    *yr.get_unchecked_mut(s + q) = r * w[0] - i * w[1];
                    *yi.get_unchecked_mut(s + q) = r * w[1] + i * w[0];
                    *yr.get_unchecked_mut(2 * s + q) = two.0 * w[2] - two.1 * w[3];
                    *yi.get_unchecked_mut(2 * s + q) = two.0 * w[3] + two.1 * w[2];
                    *yr.get_unchecked_mut(3 * s + q) = three.0 * w[4] - three.1 * w[5];
                    *yi.get_unchecked_mut(3 * s + q) = three.0 * w[5] + three.1 * w[4];
                }
            }
        }
    }
}

/// A grid's cells [mm, in the rest frame], as powers of `SNAP`
#[derive(Clone, Copy, PartialEq)]
pub struct Cells(i32, i32, i32);

impl Cells {
    /// The smallest cells that hold a bunch of these widths
    pub fn around(w: [f64; 3], n: Size) -> Self {
        let f = |w: f64, n: usize| ((w.max(1e-7) / (n as f64 - 1.0)).ln() / SNAP.ln()).ceil() as i32;
        Cells(f(w[0], n.0), f(w[1], n.1), f(w[2], n.2))
    }

    pub fn sizes(&self) -> [f64; 3] {
        [SNAP.powi(self.0), SNAP.powi(self.1), SNAP.powi(self.2)]
    }
}

type Stored = ((Size, i32, i32), Cells, Arc<Cx>);
/// The kernels made so far, for grids and their cells' proportions
static KERNELS: Mutex<VecDeque<Stored>> = Mutex::new(VecDeque::new());

/// The solver, its kernel kept as long as the cells keep their proportions. Along x and z it transforms (on the doubled
/// grid); along y, the short side, it sums the pushes of all layers on all directly, which is less work: the potential's
/// even and odd part about the middle layer apart, each half as many. The even part is the real, the odd one the
/// imaginary number of what is transformed
pub struct Solver {
    n: Size,
    px: Plan,
    pz: Plan,
    /// for each kx, 0 to nx, and each four kz the transformed Green's function at `ny` distances along y
    kernel: Arc<Cx>,
    /// the cells the kernel was made for
    made: Option<Cells>,
    /// [x][z][layer]
    a: Cx,
    b: Cx,
    c: Cx,
    /// [kz][layer] of one kx and of its opposite, and to work in
    rows: [Cx; 6],
    /// the inverse's result is in `c`, not `b`
    in_c: bool,
    pub solves: usize,
    pub kernels: usize,
}

impl Solver {
    pub fn new(n: Size) -> Self {
        // the transform is for these only; another grid would give wrong fields without a word
        assert!([n.0, n.1, n.2].iter().all(|n| n.is_power_of_two() && *n >= 8), "a grid of powers of two only");
        let Size(nx, ny, nz) = n;
        let all = 2 * nx * 2 * nz * ny / 8;
        Solver {
            n,
            px: Plan::new(2 * nx),
            pz: Plan::new(2 * nz),
            kernel: Arc::new(Cx::new(0)),
            made: None,
            a: Cx::new(all),
            b: Cx::new(all),
            c: Cx::new(all),
            rows: std::array::from_fn(|_| Cx::new(2 * nz * ny / 8)),
            in_c: false,
            solves: 0,
            kernels: 0,
        }
    }

    /// The potential at the nodes, [x][z][y], of the charges `rho` at them: sum of rho / r, in rho's unit over mm
    pub fn potential(&mut self, rho: &[f32], cells: Cells, phi: &mut [f32]) {
        if !self.made.is_some_and(|m| m.1 - m.0 == cells.1 - cells.0 && m.2 - m.0 == cells.2 - cells.0) {
            self.make_kernel(cells);
        }
        let g = SNAP.powi(self.made.unwrap().0 - cells.0) as f32;
        self.solves += 1;
        self.fold(rho, false);
        let k = self.kernel.clone();
        self.convolve::<false>(&k);
        self.unfold(phi, g);
    }

    /// The potential at the nodes of the image of `rho` (the opposite charges, mirrored), the first nodes `z0` [mm, in
    /// the rest frame] from the cathode
    pub fn image_potential(&mut self, rho: &[f32], cells: Cells, z0: f64, phi: &mut [f32]) {
        let h = cells.sizes();
        let shift = 2.0 * z0 / h[2] + (self.n.2 - 1) as f64;
        green(self.n, h, shift, true, &mut self.a);
        let k = self.spectrum(true);
        self.fold(rho, true);
        self.convolve::<true>(&k);
        self.unfold(phi, -1.0);
    }

    /// The transformed kernel of `cells`, from the store if it was made before, in this run or another
    fn make_kernel(&mut self, cells: Cells) {
        let key = (self.n, cells.1 - cells.0, cells.2 - cells.0);
        let mut all = KERNELS.lock().unwrap();
        if let Some((_, c, k)) = all.iter().find(|v| v.0 == key) {
            self.kernel = k.clone();
            self.made = Some(*c);
            return;
        }
        self.kernels += 1;
        green(self.n, cells.sizes(), 0.0, false, &mut self.a);
        self.kernel = Arc::new(self.spectrum(false));
        self.made = Some(cells);
        // about 64 MB of them, the oldest out first
        if all.len() * self.kernel.re.len() > 1 << 22 {
            all.pop_front();
        }
        all.push_back((key, cells, self.kernel.clone()));
    }

    /// The even and the odd part of `rho` along y into `a`, back to front along z if `turned`
    fn fold(&mut self, rho: &[f32], turned: bool) {
        let Size(nx, ny, nz) = self.n;
        let h = ny / 8;
        for i in 0..nx * nz {
            let z = if turned { i / nz * nz + nz - 1 - i % nz } else { i };
            let r = &rho[z * ny..(z + 1) * ny];
            let (re, im) = (&mut self.a.re[i * h..(i + 1) * h], &mut self.a.im[i * h..(i + 1) * h]);
            for j in 0..h {
                let (p, q) = (F4::of(&r[4 * j..]), F4::of(&r[ny - 4 - 4 * j..]).back());
                re[j] = p + q;
                im[j] = p - q;
            }
        }
    }

    /// The other way, times `f`
    fn unfold(&mut self, phi: &mut [f32], f: f32) {
        let Size(nx, ny, nz) = self.n;
        let h = ny / 8;
        let f = F4::all(f * 0.5 / (4 * nx * nz) as f32);
        let from = if self.in_c { &self.c } else { &self.b };
        for (i, r) in phi.chunks_exact_mut(ny).enumerate() {
            for j in 0..h {
                let (e, o) = (from.re[i * h + j] * f, from.im[i * h + j] * f);
                r[4 * j..4 * j + 4].copy_from_slice(&(e + o).get());
                r[ny - 4 - 4 * j..ny - 4 * j].copy_from_slice(&(e - o).back().get());
            }
        }
    }

    /// The transform along x and z of `a`, whose layers are the distances along y, the upper half as imaginary numbers. The
    /// imaginary part is empty unless `moved`: a function that is even along z has none
    fn spectrum(&mut self, moved: bool) -> Cx {
        let Size(nx, ny, nz) = self.n;
        let (fx, fz, h) = (2 * nx, 2 * nz, ny / 8);
        let mut k = Cx { re: Vec::with_capacity((nx + 1) * fz / 4 * ny), im: vec![] };
        let in_c = self.px.run(fz * h, (&self.a.re, &self.a.im), (&mut self.b.re, &mut self.b.im), (&mut self.c.re, &mut self.c.im), false, false);
        let from = if in_c { &self.c } else { &self.b };
        let [p, q, r, s, ..] = &mut self.rows;
        let row = |x: usize| x * fz * h..(x + 1) * fz * h;
        for x in 0..=nx {
            let m = (fx - x) % fx;
            let one = self.pz.run(h, (&from.re[row(x)], &from.im[row(x)]), (&mut p.re, &mut p.im), (&mut q.re, &mut q.im), false, false);
            self.pz.run(h, (&from.re[row(m)], &from.im[row(m)]), (&mut r.re, &mut r.im), (&mut s.re, &mut s.im), false, false);
            let (a, b) = if one { (&*q, &*s) } else { (&*p, &*r) };
            for z in (0..fz).step_by(4) {
                let mut out = [vec![], vec![]];
                for upper in [false, true] {
                    for j in 0..h {
                        let pick = |v: &[F4]| F4::turned(std::array::from_fn(|k| v[(z + k) * h + j]));
                        let mirror = |v: &[F4]| F4::turned(std::array::from_fn(|k| v[(fz - z - k) % fz * h + j]));
                        let (ar, ai, br, bi) = (pick(&a.re), pick(&a.im), mirror(&b.re), mirror(&b.im));
                        for k in 0..4 {
                            let half = F4::all(0.5);
                            let (re, im) = if upper { (ai[k] + bi[k], br[k] - ar[k]) } else { (ar[k] + br[k], ai[k] - bi[k]) };
                            out[0].push(re * half);
                            out[1].push(im * half);
                        }
                    }
                }
                k.re.append(&mut out[0]);
                if moved {
                    k.im.append(&mut out[1]);
                }
            }
        }
        k
    }

    /// `a`'s lower half along x and z transformed, times the kernel, summed over the layers, and transformed back to `b` or
    /// `c`. `MOVED`: the kernel is not even along z, it has an imaginary part
    fn convolve<const MOVED: bool>(&mut self, kernel: &Cx) {
        let Size(nx, ny, nz) = self.n;
        let (fx, fz, h, l) = (2 * nx, 2 * nz, ny / 8, ny / 2);
        let in_c = self.px.run(nz * h, (&self.a.re, &self.a.im), (&mut self.b.re, &mut self.b.im), (&mut self.c.re, &mut self.c.im), true, false);
        let from = if in_c { &self.c } else { &self.b };
        let [p, q, r, s, u, w] = &mut self.rows;
        let row = |x: usize| x * nz * h..(x + 1) * nz * h;
        let zero = F4::all(0.0);
        // even and odd {re, im} of each layer, and the sums
        let mut v = vec![[zero; 4]; l];
        let mut o = vec![[zero; 4]; l];
        for x in 0..=nx {
            let m = (fx - x) % fx;
            let one = self.pz.run(h, (&from.re[row(x)], &from.im[row(x)]), (&mut p.re, &mut p.im), (&mut q.re, &mut q.im), true, false);
            if m != x {
                self.pz.run(h, (&from.re[row(m)], &from.im[row(m)]), (&mut r.re, &mut r.im), (&mut s.re, &mut s.im), true, false);
            }
            let (a, b) = match (one, m != x) {
                (true, true) => (&*q, &*s),
                (true, false) => (&*q, &*q),
                (false, true) => (&*p, &*r),
                (false, false) => (&*p, &*p),
            };
            for z in (0..fz).step_by(4) {
                let half = F4::all(0.5);
                for j in 0..h {
                    let pick = |v: &[F4]| F4::turned(std::array::from_fn(|k| v[(z + k) * h + j]));
                    let mirror = |v: &[F4]| F4::turned(std::array::from_fn(|k| v[(fz - z - k) % fz * h + j]));
                    let (ar, ai, br, bi) = (pick(&a.re), pick(&a.im), mirror(&b.re), mirror(&b.im));
                    for k in 0..4 {
                        v[4 * j + k] = [(ar[k] + br[k]) * half, (ai[k] - bi[k]) * half, (ai[k] + bi[k]) * half, (br[k] - ar[k]) * half];
                    }
                }
                let at = (x * fz + z) / 4 * ny;
                let t = &kernel.re[at..at + ny];
                let ti = if MOVED { &kernel.im[at..at + ny] } else { t };
                for (i, o) in o.iter_mut().enumerate() {
                    let mut e = [zero; 4];
                    for (j, v) in v.iter().enumerate() {
                        let (near, far) = (i.abs_diff(j), ny - 1 - i - j);
                        let (a, b) = (t[near] + t[far], t[near] - t[far]);
                        e = [e[0] + a * v[0], e[1] + a * v[1], e[2] + b * v[2], e[3] + b * v[3]];
                        if MOVED {
                            let (a, b) = (ti[near] + ti[far], ti[near] - ti[far]);
                            e = [e[0] - a * v[1], e[1] + a * v[0], e[2] - b * v[3], e[3] + b * v[2]];
                        }
                    }
                    *o = e;
                }
                // even + i odd here, and what is opposite
                for j in 0..h {
                    let c = |f: &dyn Fn([F4; 4]) -> F4| F4::turned(std::array::from_fn(|k| f(o[4 * j + k])));
                    let (re, im) = (c(&|o| o[0] - o[3]), c(&|o| o[1] + o[2]));
                    for k in 0..4 {
                        (u.re[(z + k) * h + j], u.im[(z + k) * h + j]) = (re[k], im[k]);
                    }
                    if m != x {
                        let (re, im) = (c(&|o| o[0] + o[3]), c(&|o| o[2] - o[1]));
                        for k in 0..4 {
                            let to = (fz - z - k) % fz * h + j;
                            (w.re[to], w.im[to]) = (re[k], im[k]);
                        }
                    }
                }
            }
            // back along z, the lower half
            for (from, x) in [(&*u, x), (&*w, m)].into_iter().take(1 + (m != x) as usize) {
                let two = self.pz.run(h, (&from.im, &from.re), (&mut p.im, &mut p.re), (&mut q.im, &mut q.re), false, true);
                let t = if two { &*q } else { &*p };
                self.a.re[row(x)].copy_from_slice(&t.re[..nz * h]);
                self.a.im[row(x)].copy_from_slice(&t.im[..nz * h]);
            }
        }
        self.in_c = self.px.run(nz * h, (&self.a.im, &self.a.re), (&mut self.b.im, &mut self.b.re), (&mut self.c.im, &mut self.c.re), false, true);
    }
}

/// How many of the largest cell's width two nodes must be apart for the series in `green`; it is then right to 1e-4
const FAR: f64 = 4.0;

/// 1/r averaged over a cell about each separation of two nodes, on the grid `g` doubled along x and z, [x][z][y], the
/// upper half of the distances along y as imaginary numbers; along z the
/// separations are moved by `shift` cells and, unless it is 0, not symmetric. Far apart by the series in the cell's size,
/// near by the integral
fn green(n: Size, h: [f64; 3], shift: f64, moved: bool, g: &mut Cx) {
    let Size(nx, ny, nzz) = n;
    let (fx, fz, half) = (2 * nx, 2 * nzz, ny / 8);
    let nz = if moved { fz } else { nzz + 1 };
    let z0 = if moved { shift - nzz as f64 } else { 0.0 };
    let far = FAR * h[0].max(h[1]).max(h[2]);
    // the series: 1/r + sum of h^2 / 24 times the second derivative
    let q = h.map(|h| h * h / 24.0);
    let (unit, qs) = ((q[0] + q[1] + q[2]) as f32, 3.0 * q[1] as f32);
    let y2: Vec<f32> = (0..ny).map(|j| (j as f64 * h[1]).powi(2) as f32).collect();
    let mut row = vec![0f32; ny];
    // the integral at the cells' corners, as many as are near
    let near = |h: f64, n: usize| ((far / h) as usize + 1).min(n);
    let (cx, cy) = (near(h[0], nx), near(h[1], ny - 1));
    let ks: Vec<usize> = (0..nz).filter(|&k| ((k as f64 + z0) * h[2]).abs() < far).collect();
    let (k0, kn) = (ks.first().copied().unwrap_or(0), ks.len());
    let (my, mz) = (cy + 2, kn + 1);
    let mut c = vec![];
    if kn > 0 {
        for i in 0..cx + 2 {
            for j in 0..my {
                for k in 0..mz {
                    c.push(primitive((i as f64 - 0.5) * h[0], (j as f64 - 0.5) * h[1], ((k0 + k) as f64 - 0.5 + z0) * h[2]));
                }
            }
        }
    }
    let v = 1.0 / (h[0] * h[1] * h[2]);
    let at = |i: usize, j: usize, k: usize| c[(i * my + j) * mz + k];
    for i in 0..=nx {
        let x = i as f64 * h[0];
        for k in 0..nz {
            let z = (k as f64 + z0) * h[2];
            let (b2, bs) = ((x * x + z * z) as f32, (3.0 * (q[0] * x * x + q[2] * z * z)) as f32);
            for (r, y2) in row.iter_mut().zip(&y2) {
                let i2 = 1.0 / (b2 + y2);
                *r = i2.sqrt() * (1.0 + i2 * ((bs + qs * y2) * i2 - unit));
            }
            let l = k.wrapping_sub(k0);
            if i <= cx && l < kn {
                let y = (far * far - x * x - z * z).max(0.0).sqrt() / h[1];
                for (j, r) in row.iter_mut().enumerate().take((y as usize + 1).min(cy + 1)) {
                    let d = |k: usize| at(i + 1, j + 1, k) - at(i, j + 1, k) - at(i + 1, j, k) + at(i, j, k);
                    *r = ((d(l + 1) - d(l)) * v) as f32;
                }
            }
            let (ks, n) = if moved { ([(k + fz - nzz) % fz, 0], 1) } else { ([k, (fz - k) % fz], 2) };
            for &z in &ks[..n] {
                for x in [i, (fx - i) % fx] {
                    let to = (x * fz + z) * half;
                    for j in 0..half {
                        g.re[to + j] = F4::of(&row[4 * j..]);
                        g.im[to + j] = F4::of(&row[ny / 2 + 4 * j..]);
                    }
                }
            }
        }
    }
}

/// The threefold integral of 1/r
fn primitive(x: f64, y: f64, z: f64) -> f64 {
    let r = (x * x + y * y + z * z).sqrt();
    // ln(a + r), for a negative a from the other two, without loss
    let l = |a: f64, b2: f64| if a >= 0.0 { (a + r).ln() } else { (b2 / (r - a)).ln() };
    y * z * l(x, y * y + z * z) + x * z * l(y, x * x + z * z) + x * y * l(z, x * x + y * y)
        - 0.5
            * (z * z * (x * y / (z * r)).atan() + y * y * (x * z / (y * r)).atan() + x * x * (y * z / (x * r)).atan())
}

#[cfg(test)]
mod tests {
    use super::*;

    const NODES: usize = 16 * 16 * 32;
    const NY: usize = 16;
    const NZ: usize = 32;

    #[test]
    fn potential_of_one_charge() {
        let mut s = Solver::new(Size::USUAL);
        let c = Cells::around([1.0, 1.2, 3.0], Size::USUAL);
        let h = c.sizes();
        let mut rho = vec![0f32; NODES];
        rho[(3 * NZ + 5) * NY + 11] = 2.0;
        let mut phi = vec![0f32; NODES];
        s.potential(&rho, c, &mut phi);
        for (x, z, y) in [(13, 5, 11), (3, 28, 11), (3, 5, 0), (14, 30, 1)] {
            let r = ((x as f64 - 3.0) * h[0]).hypot((z as f64 - 5.0) * h[2]).hypot((y as f64 - 11.0) * h[1]);
            let p = phi[(x * NZ + z) * NY + y] as f64;
            assert!((p * r / 2.0 - 1.0).abs() < 0.01, "{x} {z} {y}: {p} against {}", 2.0 / r);
        }
        // its image, the first nodes 0.3 mm from the cathode
        s.image_potential(&rho, c, 0.3, &mut phi);
        for (x, z, y) in [(13, 5, 11), (3, 28, 11), (3, 5, 0), (14, 0, 1)] {
            let dz = 0.6 + (z as f64 + 5.0) * h[2];
            let r = ((x as f64 - 3.0) * h[0]).hypot(dz).hypot((y as f64 - 11.0) * h[1]);
            let p = phi[(x * NZ + z) * NY + y] as f64;
            assert!((p * r / 2.0 + 1.0).abs() < 0.01, "{x} {z} {y}: {p} against {}", -2.0 / r);
        }
    }
}
