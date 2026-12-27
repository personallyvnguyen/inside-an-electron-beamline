"use strict";

// The electrons at the cathode for a laser spot that is not evenly filled (the knob `laser_shape`), for ft_new_from(): everything
// else of the bunch as rust/src/bunch.rs makes it, from the same quasi-random sequence. Loaded by worker.js.
//
//   startBunch(shape, k, n)   shape: 1 to 5 of SHAPES in live.js; k(name): a knob's value; -> Float64Array, 7 for each of n
//
// The Gaussian, the cut Gaussian and the ring are as wide as the even spot (rms); one side brighter and the patches have its edge.

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const TURN = 2 * Math.PI, PHOTON_EV = 4.73, MASS_EV = 510998.95069, C_MM_PS = 0.299792458;

// Numbers by lot that are the same each time: the same setting is the same spot
function lot(seed) { let a = seed; const one = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { one, normal: () => Math.sqrt(-2 * Math.log(1 - one())) * Math.cos(TURN * one()) }; }

// Patches: 60 waves by lot, 20 percent rms, about a quarter of the spot's radius in size
const waves = (() => { const g = lot(1); return Array.from({ length: 60 }, () => [4 * g.normal(), 4 * g.normal(), TURN * g.one()]); })();
const BRIGHT = {
  4: (x) => (1 + 0.5 * x) / 1.5,
  5: (x, y) => { let s = 0; for (const [a, b, c] of waves) s += Math.cos(a * x + b * y + c); return Math.min(1, Math.max(0, 1 + 0.2 * Math.sqrt(2 / 60) * s) / 1.6); },
};
// The radius for an even share u of the electrons, in rms widths of the spot
const CUT = 1 - Math.exp(-0.5), RADIUS = {
  1: (u) => Math.sqrt(-2 * Math.log(1 - u * (1 - Math.exp(-8)))) / Math.sqrt(1 - 4 * Math.exp(-8) / (1 - Math.exp(-8))),
  2: (u) => Math.sqrt(-2 * Math.log(1 - u * CUT)) / Math.sqrt(1 - 0.5 * Math.exp(-0.5) / CUT),
  3: (u) => 2 * Math.sqrt((0.36 + 0.64 * u) / 1.36),
};

// The time for a share u of the electrons: a plateau with soft edges, as plateau() of bunch.rs
function plateau(length, rise) {
  rise = Math.max(rise, 1e-4);
  const e = length / 2 + 3 * rise, N = 4000, c = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) c[i + 1] = c[i] + 1 / (1 + Math.exp((2 / rise) * (2 * Math.abs(-e + (2 * e * (i + 0.5)) / N) - length)));
  return (u) => {
    u *= c[N];
    let a = 0, b = N;
    while (b - a > 1) { const m = (a + b) >> 1; if (c[m] <= u) a = m; else b = m; }
    return (2 * e * (a + (u - c[a]) / Math.max(c[b] - c[a], 1e-30))) / N - e;
  };
}

function startBunch(shape, k, n) {
  const rows = new Float64Array(7 * n), sigma = k("laser_sigma_mm"), time = plateau(k("laser_length_ps"), k("laser_rise_ps")), excess = Math.max(0, PHOTON_EV - k("work_function_eV")) / MASS_EV, x = new Float64Array(n), y = new Float64Array(n);
  for (let j = 0, i = 20; j < n; i++) {
    const u = halton(i, 2), a = TURN * halton(i, 3), bright = BRIGHT[shape], r = bright ? Math.sqrt(u) : RADIUS[shape](u), px = r * Math.cos(a), py = r * Math.sin(a);
    // an electron stays as often as it is bright there
    if (bright && halton(i, 17) >= bright(px, py)) continue;
    const w = bright ? 2 * sigma : sigma;
    x[j] = w * px * k("laser_scale_x"); y[j++] = w * py * k("laser_scale_y");
  }
  thinned(x, y, k("laser_thin"), k("laser_thin_deg"));
  for (let j = 0; j < n; j++) {
    const i = j + 20, s = Math.sqrt(halton(i, 7)), f = halton(i, 11), e = excess * s * f, l = excess * s * (1 - f), p = Math.sqrt(e * (e + 2)), q = TURN * halton(i, 13);
    rows.set([x[j] + k("laser_x_mm"), p * Math.cos(q), y[j] + k("laser_y_mm"), p * Math.sin(q), 0, Math.sqrt(l * (l + 2)), time(halton(i, 5)) * C_MM_PS], 7 * j);
  }
  return rows;
}

// Light taken away from one side, as Bunch::shape() of bunch.rs does it
function thinned(x, y, thin, deg) {
  if (!(thin > 0)) return;
  const n = x.length, r = x.reduce((m, v, i) => Math.max(m, Math.hypot(v, y[i])), 1e-9), a = (deg * Math.PI) / 180, f = (2 * thin) / (4 / (3 * Math.PI)), kept = [], gone = [], w = r / Math.sqrt(n);
  for (let i = 0; i < n; i++) (halton(i + 20, 17) < Math.min(1, (f * Math.max(0, x[i] * Math.cos(a) + y[i] * Math.sin(a))) / r) ? gone : kept).push(i);
  for (const i of gone) { const q = i + 20, j = kept[Math.min(kept.length - 1, Math.floor(halton(q, 19) * kept.length))], g = w * Math.sqrt(-2 * Math.log(Math.max(halton(q, 23), 1e-9))), b = TURN * halton(q, 29); x[i] = x[j] + g * Math.cos(b); y[i] = y[j] + g * Math.sin(b); }
}
