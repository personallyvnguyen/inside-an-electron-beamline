//! Four numbers at once: the browser's and the processor's vectors where they are, plain numbers elsewhere.

#[cfg(target_arch = "aarch64")]
use std::arch::aarch64::*;
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
use std::arch::wasm32::*;
use std::ops::{Add, Div, Mul, Sub};

#[cfg(target_arch = "aarch64")]
type Raw = float32x4_t;
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
type Raw = v128;
#[cfg(not(any(target_arch = "aarch64", all(target_arch = "wasm32", target_feature = "simd128"))))]
type Raw = [f32; 4];

#[derive(Clone, Copy)]
#[repr(C, align(16))]
pub struct F4(Raw);

/// The operation by the processor's vectors (`$arm`, `$wasm`) or one after another (`$one`)
macro_rules! op {
    ($name:ident, $arm:ident, $wasm:ident, $one:expr) => {
        #[inline(always)]
        #[allow(clippy::should_implement_trait)]
        pub fn $name(self, o: F4) -> F4 {
            #[cfg(target_arch = "aarch64")]
            return F4(unsafe { $arm(self.0, o.0) });
            #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
            return F4($wasm(self.0, o.0));
            #[cfg(not(any(target_arch = "aarch64", all(target_arch = "wasm32", target_feature = "simd128"))))]
            {
                let f: fn(f32, f32) -> f32 = $one;
                F4(std::array::from_fn(|i| f(self.0[i], o.0[i])))
            }
        }
    };
}

impl F4 {
    op!(plus, vaddq_f32, f32x4_add, |a, b| a + b);
    op!(minus, vsubq_f32, f32x4_sub, |a, b| a - b);
    op!(times, vmulq_f32, f32x4_mul, |a, b| a * b);
    op!(over, vdivq_f32, f32x4_div, |a, b| a / b);
    op!(min, vminq_f32, f32x4_pmin, |a, b| if a < b { a } else { b });
    op!(max, vmaxq_f32, f32x4_pmax, |a, b| if a > b { a } else { b });

    #[inline(always)]
    pub fn new(v: [f32; 4]) -> F4 {
        // both are 16 bytes
        F4(unsafe { std::mem::transmute::<[f32; 4], Raw>(v) })
    }

    /// The first four of `v`
    #[inline(always)]
    pub fn of(v: &[f32]) -> F4 {
        let v: &[f32; 4] = v[..4].try_into().unwrap();
        F4::new(*v)
    }

    /// The last one first
    #[inline(always)]
    pub fn back(self) -> F4 {
        #[cfg(target_arch = "aarch64")]
        unsafe {
            let v = vrev64q_f32(self.0);
            F4(vextq_f32::<2>(v, v))
        }
        #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
        return F4(i32x4_shuffle::<3, 2, 1, 0>(self.0, self.0));
        #[cfg(not(any(target_arch = "aarch64", all(target_arch = "wasm32", target_feature = "simd128"))))]
        F4([self.0[3], self.0[2], self.0[1], self.0[0]])
    }

    #[inline(always)]
    pub fn all(v: f32) -> F4 {
        F4::new([v; 4])
    }

    #[inline(always)]
    pub fn get(self) -> [f32; 4] {
        unsafe { std::mem::transmute::<Raw, [f32; 4]>(self.0) }
    }

    #[inline(always)]
    pub fn sqrt(self) -> F4 {
        #[cfg(target_arch = "aarch64")]
        return F4(unsafe { vsqrtq_f32(self.0) });
        #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
        return F4(f32x4_sqrt(self.0));
        #[cfg(not(any(target_arch = "aarch64", all(target_arch = "wasm32", target_feature = "simd128"))))]
        F4(self.0.map(f32::sqrt))
    }

    pub fn sum(self) -> f32 {
        self.get().iter().sum()
    }
    pub fn least(self) -> f32 {
        self.get().into_iter().fold(f32::MAX, f32::min)
    }
    pub fn most(self) -> f32 {
        self.get().into_iter().fold(f32::MIN, f32::max)
    }

    /// Rows for columns
    #[inline(always)]
    pub fn turned([a, b, c, d]: [F4; 4]) -> [F4; 4] {
        #[cfg(target_arch = "aarch64")]
        unsafe {
            let (p, q, r, s) = (vzip1q_f32(a.0, c.0), vzip2q_f32(a.0, c.0), vzip1q_f32(b.0, d.0), vzip2q_f32(b.0, d.0));
            [F4(vzip1q_f32(p, r)), F4(vzip2q_f32(p, r)), F4(vzip1q_f32(q, s)), F4(vzip2q_f32(q, s))]
        }
        #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
        {
            let (p, q) = (i32x4_shuffle::<0, 4, 1, 5>(a.0, c.0), i32x4_shuffle::<2, 6, 3, 7>(a.0, c.0));
            let (r, s) = (i32x4_shuffle::<0, 4, 1, 5>(b.0, d.0), i32x4_shuffle::<2, 6, 3, 7>(b.0, d.0));
            [
                F4(i32x4_shuffle::<0, 4, 1, 5>(p, r)),
                F4(i32x4_shuffle::<2, 6, 3, 7>(p, r)),
                F4(i32x4_shuffle::<0, 4, 1, 5>(q, s)),
                F4(i32x4_shuffle::<2, 6, 3, 7>(q, s)),
            ]
        }
        #[cfg(not(any(target_arch = "aarch64", all(target_arch = "wasm32", target_feature = "simd128"))))]
        {
            let m = [a.0, b.0, c.0, d.0];
            std::array::from_fn(|i| F4(std::array::from_fn(|j| m[j][i])))
        }
    }
}

impl Add for F4 {
    type Output = F4;
    #[inline(always)]
    fn add(self, o: F4) -> F4 {
        self.plus(o)
    }
}
impl Sub for F4 {
    type Output = F4;
    #[inline(always)]
    fn sub(self, o: F4) -> F4 {
        self.minus(o)
    }
}
impl Mul for F4 {
    type Output = F4;
    #[inline(always)]
    fn mul(self, o: F4) -> F4 {
        self.times(o)
    }
}
impl Div for F4 {
    type Output = F4;
    #[inline(always)]
    fn div(self, o: F4) -> F4 {
        self.over(o)
    }
}
