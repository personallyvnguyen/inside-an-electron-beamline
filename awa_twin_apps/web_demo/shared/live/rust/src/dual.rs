//! Numbers that carry their slopes: `Dual` is a value and its derivatives by `N` settings, so that a calculation written once
//! over `Num` gives its result, or its result and exact slopes, in one pass.

use std::ops::{Add, AddAssign, Div, Mul, Neg, Sub, SubAssign};

pub trait Num:
    Copy
    + Add<Output = Self>
    + Sub<Output = Self>
    + Mul<Output = Self>
    + Div<Output = Self>
    + Neg<Output = Self>
    + Add<f64, Output = Self>
    + Sub<f64, Output = Self>
    + Mul<f64, Output = Self>
    + AddAssign
    + SubAssign
{
    fn of(v: f64) -> Self;
    fn v(self) -> f64;
    fn sqrt(self) -> Self;
    /// sin and cos
    fn turn(self) -> (Self, Self);
    fn exp(self) -> Self;
    fn ln(self) -> Self;
    fn inv(self) -> Self;
    /// A function of `self` and `o` whose value `v` and slopes by the two, `a` and `b`, are known
    fn known(self, o: Self, v: f64, a: f64, b: f64) -> Self;
    fn abs(self) -> Self {
        if self.v() < 0.0 {
            -self
        } else {
            self
        }
    }
    fn min(self, o: Self) -> Self {
        if o.v() < self.v() {
            o
        } else {
            self
        }
    }
    fn max(self, o: Self) -> Self {
        if o.v() > self.v() {
            o
        } else {
            self
        }
    }
}

impl Num for f64 {
    #[inline(always)]
    fn of(v: f64) -> f64 {
        v
    }
    #[inline(always)]
    fn v(self) -> f64 {
        self
    }
    #[inline(always)]
    fn sqrt(self) -> f64 {
        f64::sqrt(self)
    }
    #[inline(always)]
    fn turn(self) -> (f64, f64) {
        self.sin_cos()
    }
    fn exp(self) -> f64 {
        f64::exp(self)
    }
    fn ln(self) -> f64 {
        f64::ln(self)
    }
    #[inline(always)]
    fn inv(self) -> f64 {
        1.0 / self
    }
    #[inline(always)]
    fn known(self, _: f64, v: f64, _: f64, _: f64) -> f64 {
        v
    }
    #[inline(always)]
    fn abs(self) -> f64 {
        f64::abs(self)
    }
    #[inline(always)]
    fn min(self, o: f64) -> f64 {
        if o < self { o } else { self }
    }
    #[inline(always)]
    fn max(self, o: f64) -> f64 {
        if o > self { o } else { self }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Dual<const N: usize> {
    pub v: f64,
    pub d: [f64; N],
}

impl<const N: usize> Dual<N> {
    /// The setting number `i`, whose slope by itself is 1
    pub fn var(v: f64, i: usize) -> Self {
        let mut d = [0.0; N];
        d[i] = 1.0;
        Dual { v, d }
    }
    /// A function's value here and its slope
    #[inline(always)]
    fn chain(self, v: f64, s: f64) -> Self {
        let mut d = self.d;
        for x in &mut d {
            *x *= s;
        }
        Dual { v, d }
    }
}

macro_rules! two {
    ($t:ident $f:ident, |$a:ident, $b:ident, $x:ident, $y:ident| $v:expr, $d:expr) => {
        impl<const N: usize> $t for Dual<N> {
            type Output = Self;
            #[inline(always)]
            fn $f(self, o: Self) -> Self {
                let ($a, $b) = (self.v, o.v);
                let v = $v;
                let mut d = [0.0; N];
                for i in 0..N {
                    let ($x, $y) = (self.d[i], o.d[i]);
                    d[i] = $d(v);
                }
                Dual { v, d }
            }
        }
    };
}
two!(Add add, |a, b, x, y| a + b, |_v| x + y);
two!(Sub sub, |a, b, x, y| a - b, |_v| x - y);
two!(Mul mul, |a, b, x, y| a * b, |_v| x * b + a * y);

impl<const N: usize> Div for Dual<N> {
    type Output = Self;
    #[inline(always)]
    fn div(self, o: Self) -> Self {
        let r = 1.0 / o.v;
        let v = self.v * r;
        let mut d = [0.0; N];
        for i in 0..N {
            d[i] = (self.d[i] - v * o.d[i]) * r;
        }
        Dual { v, d }
    }
}
impl<const N: usize> Neg for Dual<N> {
    type Output = Self;
    #[inline(always)]
    fn neg(self) -> Self {
        self.chain(-self.v, -1.0)
    }
}
impl<const N: usize> Add<f64> for Dual<N> {
    type Output = Self;
    #[inline(always)]
    fn add(self, o: f64) -> Self {
        Dual { v: self.v + o, d: self.d }
    }
}
impl<const N: usize> Sub<f64> for Dual<N> {
    type Output = Self;
    #[inline(always)]
    fn sub(self, o: f64) -> Self {
        Dual { v: self.v - o, d: self.d }
    }
}
impl<const N: usize> Mul<f64> for Dual<N> {
    type Output = Self;
    #[inline(always)]
    fn mul(self, o: f64) -> Self {
        self.chain(self.v * o, o)
    }
}
impl<const N: usize> AddAssign for Dual<N> {
    #[inline(always)]
    fn add_assign(&mut self, o: Self) {
        *self = *self + o;
    }
}
impl<const N: usize> SubAssign for Dual<N> {
    #[inline(always)]
    fn sub_assign(&mut self, o: Self) {
        *self = *self - o;
    }
}
impl<const N: usize> Num for Dual<N> {
    #[inline(always)]
    fn of(v: f64) -> Self {
        Dual { v, d: [0.0; N] }
    }
    #[inline(always)]
    fn v(self) -> f64 {
        self.v
    }
    #[inline(always)]
    fn sqrt(self) -> Self {
        let v = self.v.sqrt();
        self.chain(v, if v > 0.0 { 0.5 / v } else { 0.0 })
    }
    #[inline(always)]
    fn turn(self) -> (Self, Self) {
        let (s, c) = self.v.sin_cos();
        (self.chain(s, c), self.chain(c, -s))
    }
    fn exp(self) -> Self {
        let v = self.v.exp();
        self.chain(v, v)
    }
    fn ln(self) -> Self {
        self.chain(self.v.ln(), 1.0 / self.v)
    }
    #[inline(always)]
    fn inv(self) -> Self {
        let r = 1.0 / self.v;
        self.chain(r, -r * r)
    }
    #[inline(always)]
    fn known(self, o: Self, v: f64, a: f64, b: f64) -> Self {
        let mut d = [0.0; N];
        for i in 0..N {
            d[i] = a * self.d[i] + b * o.d[i];
        }
        Dual { v, d }
    }
}
