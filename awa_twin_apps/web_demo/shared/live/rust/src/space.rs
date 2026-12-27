//! The electric potential of a bunch in its own rest frame, on a grid, by the convolution
//! of its charge with the integrated Green's function of 1/r on a doubled grid (Hockney's method), and the same of the
//! bunch's image behind the cathode.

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

/// Complex numbers as two arrays
#[derive(Clone)]
struct Cx {
    re: Vec<f32>,
    im: Vec<f32>,
}

impl Cx {
    fn new(n: usize) -> Self {
        Cx { re: vec![0.0; n], im: vec![0.0; n] }
    }
}

/// The cosines and sines of a transform of length n
struct Plan {
    n: usize,
    c: Vec<f32>,
    s: Vec<f32>,
}

impl Plan {
    fn new(n: usize) -> Self {
        let a = |i: usize| -2.0 * std::f64::consts::PI * i as f64 / n as f64;
        Plan {
            n,
            c: (0..n).map(|i| a(i).cos() as f32).collect(),
            s: (0..n).map(|i| a(i).sin() as f32).collect(),
        }
    }

    /// `b` transforms at once of `re`, `im` ([index][which]), in place with the scratch `tr`, `ti` (Stockham, radix 2;
    /// swap re and im for the inverse)
    fn run(&self, b: usize, re: &mut [f32], im: &mut [f32], tr: &mut [f32], ti: &mut [f32]) {
        let l = self.n * b;
        let (mut n, mut s, mut flip) = (self.n, b, false);
        while n > 1 {
            if flip {
                self.pass(n, s, b, &tr[..l], &ti[..l], &mut re[..l], &mut im[..l]);
            } else {
                self.pass(n, s, b, &re[..l], &im[..l], &mut tr[..l], &mut ti[..l]);
            }
            flip = !flip;
            n /= 2;
            s *= 2;
        }
        if flip {
            re[..l].copy_from_slice(&tr[..l]);
            im[..l].copy_from_slice(&ti[..l]);
        }
    }

    #[inline(always)]
    fn pass(&self, n: usize, s: usize, b: usize, xr: &[f32], xi: &[f32], yr: &mut [f32], yi: &mut [f32]) {
        let m = n / 2;
        let h = s * m;
        for p in 0..m {
            let (c, d) = (self.c[p * s / b], self.s[p * s / b]);
            let (ar, ai) = (&xr[s * p..s * (p + 1)], &xi[s * p..s * (p + 1)]);
            let (br, bi) = (&xr[h + s * p..h + s * (p + 1)], &xi[h + s * p..h + s * (p + 1)]);
            let (y0r, y1r) = yr[2 * s * p..2 * s * (p + 1)].split_at_mut(s);
            let (y0i, y1i) = yi[2 * s * p..2 * s * (p + 1)].split_at_mut(s);
            for q in 0..s {
                let (er, ei) = (ar[q] - br[q], ai[q] - bi[q]);
                y0r[q] = ar[q] + br[q];
                y0i[q] = ai[q] + bi[q];
                y1r[q] = er * c - ei * d;
                y1i[q] = er * d + ei * c;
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

/// The solver, its kernel kept as long as the cells keep their proportions
pub struct Solver {
    n: Size,
    px: Plan,
    py: Plan,
    pz: Plan,
    kernel: Vec<f32>,
    /// the cells the kernel was made for
    made: Option<Cells>,
    image: Cx,
    t: Cx,
    u: Cx,
    v: Cx,
    w: Cx,
    s: Cx,
    pub solves: usize,
    pub kernels: usize,
}

impl Solver {
    pub fn new(n: Size) -> Self {
        // the transform is for these only; another grid would give wrong fields without a word
        assert!([n.0, n.1, n.2].iter().all(|n| n.is_power_of_two() && *n >= 4), "a grid of powers of two only");
        let Size(nx, ny, nz) = n;
        let (fx, fy, fz, kx) = (2 * nx, 2 * ny, 2 * nz, nx + 1);
        let b = kx * fy * fz;
        Solver {
            n,
            px: Plan::new(fx),
            py: Plan::new(fy),
            pz: Plan::new(fz),
            kernel: vec![0.0; b],
            made: None,
            image: Cx::new(b),
            t: Cx::new(b),
            u: Cx::new(fx * fz * fy / 2),
            v: Cx::new(fy * fz),
            w: Cx::new(fy * fz),
            s: Cx::new(fx * fz * fy / 2),
            solves: 0,
            kernels: 0,
        }
    }

    /// The potential at the nodes, [x][z][y], of the charges `rho` at them: sum of rho / r, in rho's unit over mm
    pub fn potential(&mut self, rho: &[f32], cells: Cells, phi: &mut [f32]) {
        let Size(nx, ny, nz) = self.n;
        let g = match self.made {
            Some(m) if m.1 - m.0 == cells.1 - cells.0 && m.2 - m.0 == cells.2 - cells.0 => SNAP.powi(m.0 - cells.0),
            _ => {
                self.make_kernel(cells);
                1.0
            }
        } as f32;
        self.solves += 1;
        self.forward(rho, ny, nz);
        for (i, k) in self.kernel.iter().enumerate() {
            self.t.re[i] *= k * g;
            self.t.im[i] *= k * g;
        }
        self.backward(phi);
    }

    /// The potential at the nodes of the image of `rho` (the opposite charges, mirrored), the first nodes `z0` [mm, in
    /// the rest frame] from the cathode
    pub fn image_potential(&mut self, rho: &[f32], cells: Cells, z0: f64, phi: &mut [f32]) {
        let Size(nx, ny, nz) = self.n;
        let (fx, fy, fz) = (2 * nx, 2 * ny, 2 * nz);
        let h = cells.sizes();
        let mut g = vec![0f32; fx * fz * fy];
        let shift = 2.0 * z0 / h[2] + (nz - 1) as f64;
        green(self.n, h, shift, true, &mut g);
        self.forward(&g, fy, fz);
        std::mem::swap(&mut self.t, &mut self.image);
        let mut f = vec![0f32; self.n.nodes()];
        for x in 0..nx {
            for z in 0..nz {
                let (a, b) = ((x * nz + z) * ny, (x * nz + nz - 1 - z) * ny);
                for y in 0..ny {
                    f[a + y] = -rho[b + y];
                }
            }
        }
        self.forward(&f, ny, nz);
        for i in 0..self.t.re.len() {
            let (a, b, c, d) = (self.t.re[i], self.t.im[i], self.image.re[i], self.image.im[i]);
            self.t.re[i] = a * c - b * d;
            self.t.im[i] = a * d + b * c;
        }
        self.backward(phi);
    }

    fn make_kernel(&mut self, cells: Cells) {
        let Size(nx, ny, nz) = self.n;
        let (fx, fy, fz) = (2 * nx, 2 * ny, 2 * nz);
        self.kernels += 1;
        let mut g = vec![0f32; fx * fz * fy];
        green(self.n, cells.sizes(), 0.0, false, &mut g);
        self.forward(&g, fy, fz);
        self.kernel.copy_from_slice(&self.t.re);
        self.made = Some(cells);
    }

    /// `self.t`, [kx][ky][kz], the transform of `a`, [x][z][y] of `ny` by `nz` (x's half, or all of it when they are
    /// the doubled grid's), zero elsewhere
    fn forward(&mut self, a: &[f32], my: usize, mz: usize) {
        let Size(nx, ny, nz) = self.n;
        let (fx, fy, fz) = (2 * nx, 2 * ny, 2 * nz);
        let kx = nx + 1;
        let mx = if my == fy { fx } else { nx };
        let h = my / 2;
        let b = mz * h;
        let (ur, ui) = (&mut self.u.re, &mut self.u.im);
        ur[..fx * b].fill(0.0);
        ui[..fx * b].fill(0.0);
        // two real rows as one complex
        for x in 0..mx {
            for z in 0..mz {
                let i = (x * mz + z) * my;
                let o = (x * mz + z) * h;
                ur[o..o + h].copy_from_slice(&a[i..i + h]);
                ui[o..o + h].copy_from_slice(&a[i + h..i + my]);
            }
        }
        self.px.run(b, ur, ui, &mut self.s.re, &mut self.s.im);
        for k in 0..kx {
            let m = (fx - k) % fx;
            let (vr, vi) = (&mut self.v.re, &mut self.v.im);
            vr.fill(0.0);
            vi.fill(0.0);
            for z in 0..mz {
                let (p, q, o) = ((k * mz + z) * h, (m * mz + z) * h, z * my);
                for y in 0..h {
                    let (ar, ai, br, bi) = (ur[p + y], ui[p + y], ur[q + y], ui[q + y]);
                    vr[o + y] = 0.5 * (ar + br);
                    vi[o + y] = 0.5 * (ai - bi);
                    vr[o + h + y] = 0.5 * (ai + bi);
                    vi[o + h + y] = 0.5 * (br - ar);
                }
            }
            self.pz.run(my, vr, vi, &mut self.w.re, &mut self.w.im);
            let r = k * fy * fz..(k + 1) * fy * fz;
            let (tr, ti) = (&mut self.t.re[r.clone()], &mut self.t.im[r]);
            tr.fill(0.0);
            ti.fill(0.0);
            for z in 0..fz {
                for y in 0..my {
                    tr[y * fz + z] = vr[z * my + y];
                    ti[y * fz + z] = vi[z * my + y];
                }
            }
            self.py.run(fz, tr, ti, &mut self.w.re, &mut self.w.im);
        }
    }

    /// The first `nx` x `nz` x `ny` of the inverse transform of `self.t`, which is overwritten
    fn backward(&mut self, phi: &mut [f32]) {
        let Size(nx, ny, nz) = self.n;
        let (fx, fy, fz) = (2 * nx, 2 * ny, 2 * nz);
        let kx = nx + 1;
        let h = ny / 2;
        let b = nz * h;
        let f = 1.0 / (fx * fy * fz) as f32;
        for k in 0..kx {
            let r = k * fy * fz..(k + 1) * fy * fz;
            let (tr, ti) = (&mut self.t.re[r.clone()], &mut self.t.im[r]);
            self.py.run(fz, ti, tr, &mut self.w.re, &mut self.w.im);
            let (vr, vi) = (&mut self.v.re, &mut self.v.im);
            for z in 0..fz {
                for y in 0..ny {
                    vr[z * ny + y] = tr[y * fz + z];
                    vi[z * ny + y] = ti[y * fz + z];
                }
            }
            self.pz.run(ny, vi, vr, &mut self.w.re, &mut self.w.im);
            let (ur, ui) = (&mut self.u.re, &mut self.u.im);
            let m = (fx - k) % fx;
            for z in 0..nz {
                let (p, q, o) = ((k * nz + z) * h, (m * nz + z) * h, z * ny);
                for y in 0..h {
                    let (ar, ai, br, bi) = (vr[o + y], vi[o + y], vr[o + h + y], vi[o + h + y]);
                    ur[p + y] = ar - bi;
                    ui[p + y] = ai + br;
                    if m != k {
                        ur[q + y] = ar + bi;
                        ui[q + y] = br - ai;
                    }
                }
            }
        }
        let (ur, ui) = (&mut self.u.re, &mut self.u.im);
        self.px.run(b, ui, ur, &mut self.s.re, &mut self.s.im);
        for x in 0..nx {
            for z in 0..nz {
                let (o, i) = ((x * nz + z) * h, (x * nz + z) * ny);
                for y in 0..h {
                    phi[i + y] = ur[o + y] * f;
                    phi[i + h + y] = ui[o + y] * f;
                }
            }
        }
    }
}

/// 1/r averaged over a cell about each separation of two nodes, on the doubled grid `g`, [x][z][y]; along z the
/// separations are moved by `shift` cells and, unless it is 0, not symmetric
fn green(n: Size, h: [f64; 3], shift: f64, moved: bool, g: &mut [f32]) {
    let Size(nx, ny, nzz) = n;
    let (fx, fy, fz) = (2 * nx, 2 * ny, 2 * nzz);
    let nz = if moved { fz } else { nzz + 1 };
    let z0 = if moved { shift - nzz as f64 } else { 0.0 };
    let (mx, my, mz) = (nx + 2, ny + 2, nz + 1);
    let mut c = vec![0f64; mx * my * mz];
    for i in 0..mx {
        for j in 0..my {
            for k in 0..mz {
                c[(i * my + j) * mz + k] =
                    primitive((i as f64 - 0.5) * h[0], (j as f64 - 0.5) * h[1], (k as f64 - 0.5 + z0) * h[2]);
            }
        }
    }
    let v = 1.0 / (h[0] * h[1] * h[2]);
    let at = |i: usize, j: usize, k: usize| c[(i * my + j) * mz + k];
    for i in 0..=nx {
        for j in 0..=ny {
            for k in 0..nz {
                let d = |k: usize| at(i + 1, j + 1, k) - at(i, j + 1, k) - at(i + 1, j, k) + at(i, j, k);
                let f = ((d(k + 1) - d(k)) * v) as f32;
                let (ks, n) = if moved { ([(k + fz - nzz) % fz, 0], 1) } else { ([k, (fz - k) % fz], 2) };
                for &z in &ks[..n] {
                    for x in [i, (fx - i) % fx] {
                        for y in [j, (fy - j) % fy] {
                            g[(x * fz + z) * fy + y] = f;
                        }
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
