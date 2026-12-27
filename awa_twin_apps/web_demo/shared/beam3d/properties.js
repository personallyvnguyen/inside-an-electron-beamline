// What a macroparticle has beside its place: the values, their names, units and colours, and what an accelerator physicist
// makes of them. No drawing here. A screen is {x_mm, y_mm, xp_mrad, yp_mrad, t_ps, k_kev}, as runs.py and live.js give it.

const MC2_KEV = 510.99895, C_MM_PS = 0.299792458;
const mean = (a) => { let m = 0; for (const v of a) m += v; return m / a.length; };
const less = (a) => { const m = mean(a); return Float32Array.from(a, (v) => v - m); };

// {key: [term, sign, plain words, unit, its values at a screen, 1: from below to above zero, 0: from little to much]}
export const PROPERTIES = {
  energy: ["energy", "ΔE", "How much more or less energy an electron has than the mean of the bunch.", "keV", (s) => less(s.k_kev), 1],
  time: ["arrival time", "t", "How much later or earlier it comes than the mean. Minus is early, at the front.", "ps", (s) => less(s.t_ps), 1],
  xp: ["angle", "x'", "Which way it is heading, left (minus) or right (plus).", "mrad", (s) => s.xp_mrad, 1],
  yp: ["angle", "y'", "Which way it is heading, down (minus) or up (plus).", "mrad", (s) => s.yp_mrad, 1],
  density: ["density", "ρ", "How crowded it is there: the charge in each cubic millimetre of the real bunch.", "pC/mm³", (s, charge) => density(s, charge), 0],
};
export const AXES = {
  x: ["x", "mm", (s) => s.x_mm], y: ["y", "mm", (s) => s.y_mm], z: ["along the bunch", "mm", (s) => less(s.t_ps).map((v) => -v * C_MM_PS)],
  xp: ["x'", "mrad", (s) => s.xp_mrad], yp: ["y'", "mrad", (s) => s.yp_mrad], t: ["t", "ps", (s) => less(s.t_ps)], e: ["ΔE", "keV", (s) => less(s.k_kev)],
};

// The charge [pC] in a cubic millimetre round each macroparticle, in the bunch as it is: a Gaussian window of a third of the
// rms sizes over all the others
export function density(s, charge) {
  const n = s.x_mm.length, h = 0.35, cols = [s.x_mm, s.y_mm, Float32Array.from(s.t_ps, (v) => v * C_MM_PS)], rms = cols.map(spread), u = cols.map((c, i) => Float32Array.from(c, (v) => v / (rms[i] || 1) / h)), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { out[i] += 1; for (let j = i + 1; j < n; j++) { const a = u[0][i] - u[0][j], b = u[1][i] - u[1][j], c = u[2][i] - u[2][j], r = a * a + b * b + c * c; if (r < 18) { const k = Math.exp(-r / 2); out[i] += k; out[j] += k; } } }
  const k = charge / n / ((2 * Math.PI) ** 1.5 * h ** 3 * rms[0] * rms[1] * rms[2]); return out.map((v) => v * k);
}
export function spread(a) { const m = mean(a); let q = 0; for (const v of a) q += (v - m) ** 2; return Math.sqrt(q / a.length); }

// The rms ellipse of the plane "x" or "y": all macroparticles, from their mean. The ellipse and its Twiss parameters are those
// of place and slope (x, x'); the normalized emittance is that of place and momentum (x, px/mc), as in the tracker and
// RF-Track: with an energy that changes along the bunch it is not quite the ellipse's times the mean beta gamma.
// {emit_um (normalized), emit (geometric) [mm mrad], beta [m], alpha, gamma [1/m], middle: [mm, mrad]}
export function twiss(s, plane, energy_mev) {
  const u = s[`${plane}_mm`], v = s[`${plane}p_mrad`], k = mean(s.k_kev), p = Float64Array.from(v, (a, i) => { const g = 1 + (energy_mev * 1000 + s.k_kev[i] - k) / MC2_KEV; return a * Math.sqrt((g * g - 1) / (1 + (s.xp_mrad[i] ** 2 + s.yp_mrad[i] ** 2) / 1e6)); });
  const m = (a, b) => { const c = mean(a), d = mean(b); let q = 0; for (let i = 0; i < a.length; i++) q += (a[i] - c) * (b[i] - d); return q / a.length; }, area = (b) => Math.sqrt(Math.max(0, m(u, u) * m(b, b) - m(u, b) ** 2)), emit = area(v);
  return { emit, emit_um: area(p), beta: m(u, u) / emit, alpha: -m(u, v) / emit, gamma: m(v, v) / emit, middle: [mean(u), mean(v)] };
}
export function ellipse(t, n = 72) { return Array.from({ length: n + 1 }, (_, i) => { const f = i / n * 2 * Math.PI, r = Math.sqrt(t.beta * t.emit); return [t.middle[0] + r * Math.cos(f), t.middle[1] - Math.sqrt(t.emit / t.beta) * (t.alpha * Math.cos(f) + Math.sin(f))]; }); }

// The range that holds nearly all (the outermost of a hundred on each side may lie outside), and round numbers in it
export function range(a, signed) {
  const s = Float32Array.from(a).sort(), lo = s[Math.floor(s.length * 0.01)], hi = s[Math.ceil(s.length * 0.99) - 1]; if (!signed) return [lo, hi === lo ? lo + 1 : hi]; const m = Math.max(Math.abs(lo), Math.abs(hi)) || 1; return [-m, m];
}
export function ticks([lo, hi], about = 4) {
  const raw = (hi - lo) / about, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find((k) => k * p >= raw) * p, out = [], digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9) + (step / p === 2.5 ? 1 : 0));
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-6; v += step) out.push([v, (Math.abs(v) < step / 1e6 ? 0 : v).toFixed(digits).replace("-", "\u2212")]); return out;
}

const SCALES = [["#5b62e0", "#b14bb0", "#ec6a5c", "#f3c64d"], ["#4b91ff", "#a9b4bd", "#ff8a35"]].map((s) => s.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)));
// The colour of `t` (0 to 1) as red, green, blue on the screen, 0 to 1
export function color(t, signed) { const s = SCALES[signed ? 1 : 0], u = Math.min(1, Math.max(0, t)) * (s.length - 1), i = Math.min(s.length - 2, Math.floor(u)); return s[i].map((v, k) => v + (s[i + 1][k] - v) * (u - i)); }
export const gradient = (signed) => `linear-gradient(90deg, ${SCALES[signed ? 1 : 0].map((c) => `rgb(${c.map((v) => Math.round(v * 255))})`)})`;
