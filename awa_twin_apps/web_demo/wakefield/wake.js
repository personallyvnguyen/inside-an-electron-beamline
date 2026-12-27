// The waves a bunch leaves in a narrow tube: the standard formulas.
//
// A round tube with its bunches on the axis, all as fast as light, and only the waves that travel with them. In the hole
// the push along the tube is then the same at every distance from the axis. Each wave has a frequency `f` [Hz], a push
// `w` [V/m for each C] that a point charge leaves behind it (two times the loss factor), and a speed `v` of its energy
// [c]. A point charge itself is braked by half of that. Left out: sideways waves, losses in the wall, both ends of the
// tube, the energy that falls behind. Compared with published tubes in published.js, which the page shows.

export const C = 299792458, E0 = 8.8541878128e-12, Z0 = 376.730313668;

// --- Bessel functions: J by its integral (the trapezoid rule is exact to rounding), Y by its series and, for large x, by
// the asymptotic form
const wave = (n, x) => { const N = Math.ceil(14 + 0.8 * x); let s = 0; for (let i = 0; i < N; i++) { const t = Math.PI * (i + 0.5) / N; s += Math.cos(n * t - x * Math.sin(t)); } return s / N; };
export const J0 = (x) => wave(0, x), J1 = (x) => wave(1, x);
function hankel(n, x) {
  let p = 1, q = 0, t = 1; const m = 4 * n * n;
  for (let k = 1; k < 24; k++) { const u = t * (m - (2 * k - 1) ** 2) / (k * 8 * x); if (Math.abs(u) > Math.abs(t)) break; t = u; if (k % 2) q += k % 4 === 1 ? t : -t; else p += k % 4 === 2 ? -t : t; }
  const c = x - (n / 2 + 0.25) * Math.PI;
  return Math.sqrt(2 / Math.PI / x) * (p * Math.sin(c) + q * Math.cos(c));
}
export function Y0(x) {
  if (x > 14) return hankel(0, x);
  let s = 0, t = 1, h = 0; const q = x * x / 4;
  for (let k = 1; k < 60; k++) { t *= -q / k / k; h += 1 / k; s -= t * h; }
  return 2 / Math.PI * ((Math.log(x / 2) + 0.5772156649015329) * J0(x) + s);
}
export function Y1(x) {
  if (x > 14) return hankel(1, x);
  // from J1 Y0 - J0 Y1 = 2 / (pi x) where J0 is not small, else by the slope of Y0
  const j = J0(x);
  if (Math.abs(j) > 0.05) return (J1(x) * Y0(x) - 2 / Math.PI / x) / j;
  const d = 1e-3; return -(8 * (Y0(x + d) - Y0(x - d)) - (Y0(x + 2 * d) - Y0(x - 2 * d))) / 12 / d;
}
// I1(x) / (x I0(x)) as a function of `u`, x^2; for u < 0 it goes on as J1(y) / (y J0(y))
function ratio(u) {
  if (u > 2500) { const x = Math.sqrt(u); return (1 - 1 / 2 / x - 1 / 8 / x / x) / x; }
  let a = 1, b = 0.5, s = 1, t = 0.5; const q = u / 4;
  for (let k = 1; k < 200; k++) { a *= q / k / k; b *= q / k / (k + 1); s += a; t += b; if (Math.abs(a) < 1e-16 * Math.abs(s)) break; }
  return t / s;
}

function roots(f, lo, hi, n, most) {
  const out = []; let x = lo, y = f(x);
  for (let i = 1; i <= n && out.length < most; i++) {
    const u = lo + (hi - lo) * i / n, v = f(u);
    if (y * v < 0) {
      let a = x, b = u, fa = y;
      for (let k = 0; k < 50; k++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) b = m; else { a = m; fa = fm; } }
      // a change of sign through infinity is no root
      const m = (a + b) / 2; if (Math.abs(f(m)) < Math.abs(y) + Math.abs(v)) out.push(m);
    }
    x = u; y = v;
  }
  return out;
}

// The waves of a tube of an insulator, hole radius `a`, outer radius `b` [m], permittivity `eps`, in a metal pipe
export function lined(a, b, eps, most = 10) {
  const F = (s, r) => J0(s * r) * Y0(s * b) - Y0(s * r) * J0(s * b), dF = (s, r) => -s * (J1(s * r) * Y0(s * b) - Y1(s * r) * J0(s * b));
  const d = Math.PI / (b - a), f = (s) => a / 2 * F(s, a) + eps / s / s * dF(s, a), res = [];
  for (const s of roots(f, 1e-3 * d, (most + 1) * d, 16 * (most + 1), most)) {
    // the energy in one metre of the wave with a push of 1 V/m, and the power it carries
    const w = s * C / Math.sqrt(eps - 1), k = w / C, mu = 1 / E0 / C / C, A = 1 / F(s, a), n = 80, h = (b - a) / n;
    let u = 0, p = 0;
    for (let i = 0; i <= n; i++) {
      const r = a + i * h, c = (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * h / 3 * r, ez = A * F(s, r), hp = w * E0 * eps / s / s * A * dF(s, r), er = k / w / E0 / eps * hp;
      u += c * (E0 * eps * (ez * ez + er * er) + mu * hp * hp); p += c * er * hp;
    }
    const q = (w * E0 / 2) ** 2 * a ** 4 / 4;
    u += E0 * a * a / 2 + (E0 * (k / w / E0) ** 2 + mu) * q; p += k / w / E0 * q;
    u *= Math.PI / 2; const v = Math.PI * p / u / C;
    res.push({ f: w / 2 / Math.PI, w: 1 / (2 * u * (1 - v)), v });
  }
  return res;
}

// The waves of a metal tube with ridges: hole radius `a`, grooves `d` deep and `g` wide, one each `p` [m]. In a groove
// the push is taken as even across its width; in the hole every part of the wave that repeats with the ridges is summed
export function ridged(a, d, g, p, most = 1) {
  const b = a + d, M = 24;
  const D = (k, beta) => {
    const G = J0(k * a) * Y0(k * b) - Y0(k * a) * J0(k * b), dG = -k * (J1(k * a) * Y0(k * b) - Y1(k * a) * J0(k * b)); let s = 0;
    for (let n = -M; n <= M; n++) { const q = beta + 2 * Math.PI * n / p, x = q * g / 2, S = Math.abs(x) < 1e-9 ? 1 : Math.sin(x) / x; s += S * S * a * ratio((q * q - k * k) * a * a); }
    return k * g / p * s + dG / (k * G);
  };
  return roots((x) => D(x, x), 0.02 / a, Math.PI / p, 160, most).map((k) => {
    const e = 1e-4 * k, dk = (D(k + e, k) - D(k - e, k)) / 2 / e, db = (D(k, k + e) - D(k, k - e)) / 2 / e, x = k * g / 2, S = Math.sin(x) / x;
    return { f: k * C / 2 / Math.PI, w: C * Z0 * S * S * g / p / (Math.PI * a) / Math.abs(dk + db), v: -db / dk };
  });
}

// The most that all waves of any tube with this hole reach together, right behind a point charge [V/m for each C]
export const ceiling = (a) => 1 / (Math.PI * E0 * a * a);

// The push [V/m] on an electron at the places `lo + i * h` [m] behind the first bunch's middle, from bunches {q [C],
// at [m], s: rms length [m], ramp: true if it grows evenly from its front to its tail}: > 0 pushes forwards. Each slice acts on what is behind it, and on itself by half
export function push(waves, bunches, lo, h, n) {
  const res = new Float64Array(n), dens = new Float64Array(n);
  for (const b of bunches) {
    const i0 = Math.max(0, Math.floor((b.at - 5 * b.s - lo) / h)), i1 = Math.min(n - 1, Math.ceil((b.at + 5 * b.s - lo) / h)); let sum = 0;
    const one = []; for (let i = i0; i <= i1; i++) { const x = (lo + i * h - b.at) / b.s; one.push(share(b, x)); sum += one.at(-1); }
    one.forEach((x, i) => { dens[i0 + i] += b.q * x / sum; });
  }
  for (const m of waves) {
    const t = 2 * Math.PI * m.f / C * h, c = Math.cos(t), s = Math.sin(t); let re = 0, im = 0;
    for (let i = 0; i < n; i++) { const x = re * c - im * s; im = re * s + im * c; re = x + dens[i] / 2; res[i] -= m.w * re; re += dens[i] / 2; }
  }
  return res;
}

// How dense a bunch is at `x` rms lengths behind its middle. A ramp is sqrt(18) rms lengths long, two thirds of it before the middle
export const share = (b, x) => (b.ramp ? (x < -Math.sqrt(8) || x > Math.sqrt(2) ? 0 : x + Math.sqrt(8)) : Math.exp(-x * x / 2));

// The mean of `field` over a bunch, and its least and most within two rms lengths (of a ramp: in all of it) [V/m]
export function felt(field, lo, h, b) {
  let s = 0, t = 0, least = Infinity, most = -Infinity;
  for (let i = 0; i < field.length; i++) { const x = (lo + i * h - b.at) / b.s; if (Math.abs(x) < 4) { const w = share(b, x); s += w * field[i]; t += w; if (b.ramp ? w > 0 : Math.abs(x) <= 2) { least = Math.min(least, field[i]); most = Math.max(most, field[i]); } } }
  return { mean: s / t, least, most };
}

// Two tubes, as in Argonne's tests of 2016 and 2017 (IPAC2017, WEPVA022, table 1): a train of bunches of `q` [C] leaves a wave
// in a wide metal tube, a pipe leads it to a narrow one. The power [W] when the wave has built up is computed. The push in the
// narrow tube is NOT: how much is lost on the way and how far the short pulse fills it was not published. It is taken from the
// 2016 test (70 MeV/m and 2.4 MeV won with 25 nC a bunch) and grows with the charge
export const TWO = { f: 11.7e9, bunches: 8, apart: 0.769e-9, s: 1.5e-3, L: 0.3, v: 0.22, rq: 3900, was: { q: 25e-9, push: 70e6, won: 2.4e6 } };
export function two(q) {
  const { f, L, v, rq, s, apart, was } = TWO, om = 2 * Math.PI * f, w = om * rq / 2 / (1 - v), many = L * (1 - v) / v / C / apart;
  return { power: (many * w * q * Math.exp(-((om / C * s) ** 2) / 2)) ** 2 * v * C / (om * rq), push: was.push * q / was.q, won: was.won * q / was.q };
}

// The part of a round bunch with rms radius `s` in each direction that fits through a hole of radius `a`
export const through = (a, s) => 1 - Math.exp(-a * a / 2 / s / s);
