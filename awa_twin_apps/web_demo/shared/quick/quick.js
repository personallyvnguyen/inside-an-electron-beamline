// The quick copy: a small trained model that answers for all settings at once, in about a millisecond. It learned from thousands of runs
// of our own tracker (shared/live/), not from the real machine. Up to screen YAG4 it is learned; behind YAG4, where the twin leaves out the
// electrons' push, it is the exact optics of lenses. docs/model.md says how it was made and how wrong it is.
//
//   import { load } from "./quick.js";
//   const quick = await load(new URL("./", import.meta.url));
//   const b = quick({ SolM_current: 412 });      // the other settings as today
//   b.screens.YAG4.size_x_mm, b.unsure           // null, or a sentence
const M = 0.51099895069, P0 = 60, KICK = 299.792458 / M, LK = 0.085852, Y5 = 5.11175, END = 6.41985;
const QUADS = [[.83185, .1016], [1.076452, .1016], [1.4605, .1016], [2.135251, .168402], [2.398649, .168402], [2.652649, .168402], [2.925699, .168402], [5.2959, .0762], [5.64515, .0762], [5.953252, .0762]];
const KICKS = [["DT8", .598424], ["DT9", 1.696974], ["DT10", 1.925574], ["DT12", 4.732274], ["ET2", 5.792724]];
const GH = [[-2.0201828704560856, .019953242059045913], [-.9585724646138185, .3936193231522412], [0, .9453087204829419], [.9585724646138185, .3936193231522412], [2.0201828704560856, .019953242059045913]].map(([t, w]) => [t * Math.SQRT2, w / Math.sqrt(Math.PI)]);
const EVENTS = [...QUADS.map(([s, l], i) => [s, "quad", i, l]), ...KICKS.map(([, s], i) => [s + LK / 2, "kick", i]), [Y5, "screen", 0], [END, "screen", 1]].sort((a, b) => a[0] - b[0]);
export const SCREENS = ["YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"];

function net(layers, x) {
  layers.forEach(([w, b, last], n) => {
    const a = x.length, y = new Float64Array(b.length);
    for (let i = 0; i < y.length; i++) { let s = b[i]; for (let j = 0; j < a; j++) s += w[i * a + j] * x[j]; y[i] = last ? s : s / (1 + Math.exp(-s)); }
    if (n && !last) for (let i = 0; i < y.length; i++) y[i] += x[i];
    x = y;
  });
  return x;
}
const mul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
const turn = (A) => A[0].map((_, j) => A.map((r) => r[j]));
function lens(l, k) {
  const a = Math.sqrt(Math.abs(k)) + 1e-9, q = a * l, f = [[Math.cos(q), Math.sin(q) / a], [-Math.sin(q) * a, Math.cos(q)]], d = [[Math.cosh(q), Math.sinh(q) / a], [Math.sinh(q) * a, Math.cosh(q)]];
  const [x, y] = k > 0 ? [f, d] : [d, f];
  return [[x[0][0], 0, x[0][1], 0], [0, y[0][0], 0, y[0][1]], [x[1][0], 0, x[1][1], 0], [0, y[1][0], 0, y[1][1]]];
}
function after(m, C, K, dK, v) {
  const sum = [0, 1].map(() => [Array(4).fill(0), Array.from({ length: 4 }, () => Array(4).fill(0))]);
  for (const [t, w] of GH) {
    const p = Math.sqrt(((K + t * dK) / M + 1) ** 2 - 1);
    let T = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => +(i === j))), c = m.map((x) => [x]), z = 0;
    const go = (l, k) => { const R = lens(l, k); T = mul(R, T); c = mul(R, c); };
    for (const [s, what, i, l] of EVENTS) {
      if (s > z) { go(s - z, 0); z = s; }
      if (what === "quad") { go(l, (v[`DQ${i + 1}_K1`] * P0) / M / p); z = s + l; }
      else if (what === "kick") { const n = KICKS[i][0]; c[2][0] -= (KICK * v[`${n}_strength_x`]) / p; c[3][0] += (KICK * v[`${n}_strength_y`]) / p; }
      else { const D = mul(mul(T, C), turn(T)); for (let a = 0; a < 4; a++) { sum[i][0][a] += w * c[a][0]; for (let b = 0; b < 4; b++) sum[i][1][a][b] += w * (D[a][b] + c[a][0] * c[b][0]); } }
    }
  }
  return sum.map(([c, D]) => [c, D.map((r, a) => r.map((x, b) => x - c[a] * c[b]))]);
}
function unpack(y) {
  const K = y[10], bg = Math.sqrt((K / M + 1) ** 2 - 1), C = Array.from({ length: 4 }, () => Array(4).fill(0));
  for (const [i, z] of [[0, 1], [1, -1]]) {
    const e = Math.exp(y[0] + z * y[1]) / bg, b = Math.exp(2 * (y[2] + z * y[3])), a = Math.sinh(y[4] + z * y[5]);
    C[i][i] = b; C[i][i + 2] = C[i + 2][i] = -a * e; C[i + 2][i + 2] = (e * e * (1 + a * a)) / b;
  }
  [[0, 1], [0, 3], [2, 1], [2, 3]].forEach(([i, j], n) => { C[i][j] = C[j][i] = y[6 + n] * Math.sqrt(C[i][i] * C[j][j]); });
  return { C, K, dK: Math.exp(y[11]), L: Math.exp(y[12]) };
}
function numbers(c, { C, K, dK, L }) {
  const bg = Math.sqrt((K / M + 1) ** 2 - 1), e = [0, 1].map((i) => Math.sqrt(Math.max(C[i][i] * C[i + 2][i + 2] - C[i][i + 2] ** 2, 0)));
  return { x_mm: c[0], y_mm: c[1], size_x_mm: Math.sqrt(C[0][0]), size_y_mm: Math.sqrt(C[1][1]), emittance_x: e[0] * bg, emittance_y: e[1] * bg, alpha_x: -C[0][2] / e[0], alpha_y: -C[1][3] / e[1],
    beta_x_m: C[0][0] / e[0], beta_y_m: C[1][1] / e[1], length_ps: L, energy_mev: K, spread_kev: dK * 1e3, mean: c, covariance: C };
}
/** The charge on its spot over the most the gun's field can pull off at once: above `about.limit` the copy has not learned anything */
export const crowding = (v) => v.charge_pC / (4 * Math.PI * v.laser_sigma_mm ** 2 * v.laser_scale_x * v.laser_scale_y) / Math.max(8.854 * 80 * Math.sqrt(Math.max(v.Gun_P_actual, 0)) * Math.sin(((48.5 + v.Gun_phid) * Math.PI) / 180), 1e-9);

/** `about`: model.json; `bytes`: model.bin's ArrayBuffer. A function {setting: value} -> {screens, unsure, spread} */
export function make(about, bytes) {
  let at = 0;
  const q = new Int16Array(bytes), take = ({ n, scale }) => { const r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = q[at + i] * scale; at += n; return r; };
  const members = about.members.map((m) => Object.fromEntries(["round", "side"].map((k) => [k, m[k].map((l) => [take(l.w), take(l.b), l.last])])));
  return (state) => {
    const v = { ...about.start, ...state }, th = (v.laser_thin_deg * Math.PI) / 180, raw = about.round.map((k, i) => (i < 2 ? Math.log(v[k]) : v[k]));
    const r = raw.map((x, i) => (2 * (x - about.lo[i])) / (about.hi[i] - about.lo[i]) - 1);
    const side = [[v.laser_x_mm, v.laser_y_mm], [v.gun_pitch_mrad, v.gun_yaw_mrad], [v.laser_thin * v.laser_sigma_mm * Math.cos(th), v.laser_thin * v.laser_sigma_mm * Math.sin(th)], ...[1, 2, 3, 4, 5, 6, 7].map((i) => [-10 * v[`DT${i}_strength_x`], 10 * v[`DT${i}_strength_y`]])];
    const off = Math.log1p(side.slice(3).reduce((s, a) => s + Math.hypot(...a), 0) + Math.hypot(...side[0]));
    const x = [...r, 5 * (v.laser_scale_x - 1), 5 * (v.laser_scale_y - 1), 5 * v.laser_thin * Math.cos(th), 5 * v.laser_thin * Math.sin(th), off];
    const all = members.map((m) => {
      const y = net(m.round, x), g = net(m.side, r), Y = [0, 1, 2, 3].map((j) => Array.from({ length: 13 }, (_, i) => y[13 * j + i] * about.ys[j][i] + about.ym[j][i]));
      const Z = [0, 1, 2, 3].map((j) => { const c = [0, 0, 0, 0]; for (const p of [0, 1]) for (let s = 0; s < 10; s++) { const n = 2 * (10 * (2 * j + p) + s), [a, b] = side[s]; c[2 * p] += g[n] * a - g[n + 1] * b; c[2 * p + 1] += g[n] * b + g[n + 1] * a; } return c; });
      return { Y, Z };
    });
    const mean = (f) => all.reduce((s, a) => s + f(a), 0) / all.length, parts = [0, 1, 2, 3].map((j) => unpack(Array.from({ length: 13 }, (_, i) => mean((a) => a.Y[j][i])))), c = [0, 1, 2, 3].map((j) => [0, 1, 2, 3].map((i) => mean((a) => a.Z[j][i])));
    const last = after(c[3], parts[3].C, parts[3].K, parts[3].dK, v), out = [...parts.map((p, j) => numbers(c[j], p)), ...last.map(([m, C]) => numbers(m, { ...parts[3], C }))];
    const s4 = all.map((a) => a.Y[3][2]), spread = Math.sqrt(mean((a) => (a.Y[3][2] - s4.reduce((x, y) => x + y) / s4.length) ** 2)), why = [];
    about.round.forEach((k, i) => { if (Math.abs(r[i]) > 1.001) why.push(`${k} is outside the values it learned`); });
    if (v.laser_shape) why.push("the shape of the laser spot is outside the values it learned");
    if (crowding(v) > about.limit) why.push("there is so much charge on so small a laser spot that electrons are lost at the cathode, which it has not learned");
    if (spread > about.spread_warn) why.push("its own copies disagree here");
    return { screens: Object.fromEntries(SCREENS.map((s, i) => [s, out[i]])), spread, unsure: why.length ? `Unsure: ${why.join("; ")}.` : null };
  };
}
export async function load(base) {
  const [a, b] = await Promise.all([fetch(new URL("model.json", base)).then((r) => r.json()), fetch(new URL("model.bin", base)).then((r) => r.arrayBuffer())]);
  return make(a, b);
}
