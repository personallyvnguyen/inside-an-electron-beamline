// The beam at YAG4 rebuilt from pictures behind it: first its second moments by least squares, then its whole shape by a
// small network that is trained through the line's matrices (the published idea of generative phase space reconstruction,
// arXiv 2209.04505 and 2404.10853; written new, no code taken). No own field of the bunch behind YAG4, as in the twin.
// Lengths in mm, directions in mrad. Runs in a browser and in node.

const MC2 = 0.51099895, DESIGN = 60 / MC2;
// Behind YAG4 [mm]: start, length, name (shared/live/rust/src/line.rs, TWO)
const QUADS = [[831.85, 101.6, "DQ1"], [1076.452, 101.6, "DQ2"], [1460.5, 101.6, "DQ3"], [2135.251, 168.402, "DQ4"], [2398.649, 168.402, "DQ5"], [2652.649, 168.402, "DQ6"], [2925.699, 168.402, "DQ7"], [5295.9, 76.2, "DQ8"], [5645.15, 76.2, "DQ9"], [5953.252, 76.2, "DQ10"]];
export const PLACE = { YAG4: 0, YAG5: 5111.75, YAG7: 6419.85 };

const times = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
// [x from x, x from x', x' from x, x' from x'] and the same for y, from YAG4 to `screen` with the strengths `k` [1/m2 at 60 MeV]
export function optics(k, screen, energy_mev) {
  const end = PLACE[screen], g = 1 + energy_mev / MC2, u = Math.sqrt(g * g - 1); let z = 0, X = [1, 0, 0, 1], Y = X;
  const drift = (l) => { X = times([1, l, 0, 1], X); Y = times([1, l, 0, 1], Y); };
  for (const [at, l, name] of QUADS) {
    if (at >= end) break; drift(at - z); z = at + l; const q = (k[name] || 0) * 1e-6 * DESIGN / u;
    if (!q) { drift(l); continue; }
    const w = Math.sqrt(Math.abs(q)), c = Math.cos(w * l), s = Math.sin(w * l), C = Math.cosh(w * l), S = Math.sinh(w * l), F = [c, s / w, -w * s, c], D = [C, S / w, w * S, C];
    X = times(q > 0 ? F : D, X); Y = times(q > 0 ? D : F, Y);
  }
  drift(end - z); return [X[0], X[1] / 1000, Y[0], Y[1] / 1000]; // for x' in mrad
}

export function random(seed) { let a = seed >>> 0; const u = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { u, n: () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()) }; }

// What a camera sees of the points x, y: PIX x PIX, a window of its own, blurred, with noise; the sum is 1
export const PIX = 48;
export function picture(x, y, noise = 0, rnd = null, window = null) {
  let w = window; const n = x.length;
  if (!w) { let a = 0, b = 0, c = 0, d = 0; for (let i = 0; i < n; i++) { a += x[i]; b += y[i]; c += x[i] * x[i]; d += y[i] * y[i]; } a /= n; b /= n; w = { x: a, y: b, w: 3.6 * Math.sqrt(c / n - a * a), h: 3.6 * Math.sqrt(d / n - b * b) }; }
  const p = new Float64Array(PIX * PIX); splat(x, y, w, p); if (noise) { let top = 0; for (const v of p) top = Math.max(top, v); for (let i = 0; i < p.length; i++) p[i] = Math.max(0, p[i] + noise * top * rnd.n() ); }
  let s = 0; for (const v of p) s += v; for (let i = 0; i < p.length; i++) p[i] /= s; return { p, w };
}
const R = 3, SPOT = 1.0; // the blur of one electron [pixels], cut at R
const bump = (d) => Math.exp(-0.5 * d * d / (SPOT * SPOT));
function splat(x, y, w, p) { const sx = PIX / 2 / w.w, sy = PIX / 2 / w.h, m = 1 / (2 * Math.PI * SPOT * SPOT * x.length); for (let i = 0; i < x.length; i++) { const a = (x[i] - w.x + w.w) * sx - 0.5, b = (y[i] - w.y + w.h) * sy - 0.5, ia = Math.round(a), ib = Math.round(b); if (!(ia > -R && ib > -R && ia < PIX + R && ib < PIX + R)) continue; for (let v = Math.max(0, ib - R); v <= Math.min(PIX - 1, ib + R); v++) { const f = m * bump(v - b); for (let u = Math.max(0, ia - R); u <= Math.min(PIX - 1, ia + R); u++) p[v * PIX + u] += f * bump(u - a); } } }

// Middle and second moments of a picture, its noise floor taken off: [x, y, xx, xy, yy], the camera's blur taken out
export function moments({ p, w }) {
  let edge = [], top = 0; for (let i = 0; i < PIX; i++) edge.push(p[i], p[PIX * PIX - 1 - i], p[i * PIX], p[i * PIX + PIX - 1]); for (const v of p) top = Math.max(top, v); edge.sort((a, b) => a - b);
  const cut = Math.max(edge[(edge.length * 0.98) | 0], 0), s = [0, 0, 0, 0, 0, 0], px = 2 * w.w / PIX, py = 2 * w.h / PIX;
  for (let v = 0; v < PIX; v++) for (let u = 0; u < PIX; u++) { const q = p[v * PIX + u]; if (q <= cut) continue; const a = w.x - w.w + (u + 0.5) * px, b = w.y - w.h + (v + 0.5) * py; s[0] += q; s[1] += q * a; s[2] += q * b; s[3] += q * a * a; s[4] += q * a * b; s[5] += q * b * b; }
  const x = s[1] / s[0], y = s[2] / s[0]; return [x, y, s[3] / s[0] - x * x - (SPOT * px) ** 2, s[4] / s[0] - x * y, s[5] / s[0] - y * y - (SPOT * py) ** 2];
}

function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let q = i; for (let j = i; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[q][i])) q = j; [M[i], M[q]] = [M[q], M[i]]; for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; } } return M.map((r, i) => r[n] / r[i]); }
function least(rows, rhs) { const n = rows[0].length, A = Array.from({ length: n }, () => new Array(n).fill(0)), b = new Array(n).fill(0); rows.forEach((r, k) => { for (let i = 0; i < n; i++) { b[i] += r[i] * rhs[k]; for (let j = 0; j < n; j++) A[i][j] += r[i] * r[j]; } }); return solve(A, b); }

// From pictures [{p, w, m: optics()}]: {mean: [x, x', y, y'], S: 4 x 4} at YAG4. No start value, no iteration: the moments at a
// screen are sums of the ten at YAG4
export function fromSizes(shots) {
  const seen = shots.map((s) => moments(s)), x = least(shots.map((s) => [s.m[0], s.m[1]]), seen.map((s) => s[0])), y = least(shots.map((s) => [s.m[2], s.m[3]]), seen.map((s) => s[1])), sq = (a, b) => [a * a, 2 * a * b, b * b];
  // sizes in units of the size itself, so that small pictures count as much as large ones
  const fit = (f, v, by) => least(shots.map((s, i) => f(s.m).map((q) => q / by(seen[i]))), seen.map((s) => v(s) / by(s)));
  const xx = fit((m) => sq(m[0], m[1]), (s) => s[2], (s) => s[2]), yy = fit((m) => sq(m[2], m[3]), (s) => s[4], (s) => s[4]), xy = fit((m) => [m[0] * m[2], m[0] * m[3], m[1] * m[2], m[1] * m[3]], (s) => s[3], (s) => Math.sqrt(s[2] * s[4]));
  return { mean: [x[0], x[1], y[0], y[1]], S: [[xx[0], xx[1], xy[0], xy[1]], [xx[1], xx[2], xy[2], xy[3]], [xy[0], xy[2], yy[0], yy[1]], [xy[1], xy[3], yy[1], yy[2]]] };
}
export function root(S) { const L = S.map((r) => r.map(() => 0)); for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) { let s = S[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-6 * S[i][i])) : s / L[j][j]; } return L; }

const N1 = 40;
export class Rebuild {
  // shots: pictures with their `m`; `n` macroparticles
  constructor(shots, { n = 2000, seed = 1, rate = 0.01 } = {}) {
    Object.assign(this, { shots, n, rate, step: 0, rnd: random(seed) }); this.first = fromSizes(shots); { const S = this.first.S; if (!(S[0][0] * S[1][1] > S[0][1] ** 2 && S[2][2] * S[3][3] > S[2][3] ** 2)) throw new Error("No beam fits all these pictures. The magnets may not be as strong as given, or the pictures are too much alike."); } this.L = root(this.first.S);
    const sizes = [4 * N1, N1, N1 * N1, N1, N1 * 4, 4], at = [0]; for (const s of sizes) at.push(at.at(-1) + s); this.at = at; const w = this.w = new Float64Array(at.at(-1));
    const fill = (i, f) => { for (let k = at[i]; k < at[i + 1]; k++) w[k] = f * this.rnd.n(); }; fill(0, 0.6); fill(1, 0.5); fill(2, 1 / Math.sqrt(N1)); fill(3, 0.1); fill(4, 0.01);
    this.g = new Float64Array(w.length); this.a = new Float64Array(w.length); this.b = new Float64Array(w.length); this.z = new Float64Array(4 * n); this.again();
  }
  again() { for (let i = 0; i < this.z.length; i++) this.z[i] = this.rnd.n(); }
  // The network: the plain Gaussian with the measured moments, bent by two layers
  beam(z = this.z, keep = false) {
    const { w, at, L } = this, n = z.length / 4, out = [0, 1, 2, 3].map(() => new Float64Array(n)), h1 = new Float64Array(N1 * n), h2 = new Float64Array(N1 * n), q = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < N1; j++) { let s = w[at[1] + j]; for (let k = 0; k < 4; k++) s += w[j * 4 + k] * z[i * 4 + k]; h1[i * N1 + j] = Math.tanh(s); }
      for (let j = 0; j < N1; j++) { let s = w[at[3] + j]; const o = at[2] + j * N1; for (let k = 0; k < N1; k++) s += w[o + k] * h1[i * N1 + k]; h2[i * N1 + j] = Math.tanh(s); }
      for (let j = 0; j < 4; j++) { let s = w[at[5] + j] + z[i * 4 + j]; const o = at[4] + j * N1; for (let k = 0; k < N1; k++) s += w[o + k] * h2[i * N1 + k]; q[j] = s; }
      for (let j = 0; j < 4; j++) { let s = this.first.mean[j]; for (let k = 0; k <= j; k++) s += L[j][k] * q[k]; out[j][i] = s; }
    }
    if (keep) { this.h1 = h1; this.h2 = h2; } return out;
  }
  // One step; returns how far the pictures are from the measured ones (0 the same, 1 nothing in common)
  train() {
    const { n, w, g, at, L, shots, z } = this; this.again(); const b = this.beam(z, true), d = [0, 1, 2, 3].map(() => new Float64Array(n)); let loss = 0; const x = new Float64Array(n), y = new Float64Array(n), p = new Float64Array(PIX * PIX);
    for (const s of shots) {
      const [a, c, e, f] = s.m; for (let i = 0; i < n; i++) { x[i] = a * b[0][i] + c * b[1][i]; y[i] = e * b[2][i] + f * b[3][i]; } p.fill(0); splat(x, y, s.w, p);
      // the difference, smoothed absolute value; its slope on every pixel
      const soft = 0.1 / (PIX * PIX), t = s.p; for (let i = 0; i < p.length; i++) { const q = p[i] - t[i], r = Math.sqrt(q * q + soft * soft); loss += (r - soft) / 2; p[i] = q / r / 2; }
      const sx = PIX / 2 / s.w.w, sy = PIX / 2 / s.w.h, m = 1 / (2 * Math.PI * SPOT * SPOT * n * shots.length);
      for (let i = 0; i < n; i++) { const u = (x[i] - s.w.x + s.w.w) * sx - 0.5, v = (y[i] - s.w.y + s.w.h) * sy - 0.5, iu = Math.round(u), iv = Math.round(v); if (!(iu > -R && iv > -R && iu < PIX + R && iv < PIX + R)) continue; let gx = 0, gy = 0; for (let k = Math.max(0, iv - R); k <= Math.min(PIX - 1, iv + R); k++) { const fy = bump(k - v); let s0 = 0, s1 = 0; for (let j = Math.max(0, iu - R); j <= Math.min(PIX - 1, iu + R); j++) { const q = p[k * PIX + j] * bump(j - u); s0 += q; s1 += q * (j - u); } gx += fy * s1; gy += fy * (k - v) * s0; }
        gx *= m * sx / (SPOT * SPOT); gy *= m * sy / (SPOT * SPOT); d[0][i] += gx * a; d[1][i] += gx * c; d[2][i] += gy * e; d[3][i] += gy * f; }
    }
    g.fill(0); const e1 = new Float64Array(N1), e2 = new Float64Array(N1), q = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) { q[k] = 0; for (let j = k; j < 4; j++) q[k] += L[j][k] * d[j][i]; } e2.fill(0); e1.fill(0);
      for (let j = 0; j < 4; j++) { g[at[5] + j] += q[j]; const o = at[4] + j * N1; for (let k = 0; k < N1; k++) { g[o + k] += q[j] * this.h2[i * N1 + k]; e2[k] += q[j] * w[o + k]; } }
      for (let j = 0; j < N1; j++) { const h = this.h2[i * N1 + j], r = e2[j] * (1 - h * h), o = at[2] + j * N1; g[at[3] + j] += r; for (let k = 0; k < N1; k++) { g[o + k] += r * this.h1[i * N1 + k]; e1[k] += r * w[o + k]; } }
      for (let j = 0; j < N1; j++) { const h = this.h1[i * N1 + j], r = e1[j] * (1 - h * h); g[at[1] + j] += r; for (let k = 0; k < 4; k++) g[j * 4 + k] += r * z[i * 4 + k]; }
    }
    this.step++; const t = this.step, slow = this.rate * Math.min(1, t / 20) * (t > 300 ? Math.max(0.1, 300 / t) : 1); for (let i = 0; i < w.length; i++) { this.a[i] = 0.9 * this.a[i] + 0.1 * g[i]; this.b[i] = 0.999 * this.b[i] + 0.001 * g[i] * g[i]; w[i] -= slow * (this.a[i] / (1 - 0.9 ** t)) / (Math.sqrt(this.b[i] / (1 - 0.999 ** t)) + 1e-9); }
    return loss / shots.length;
  }
}
// The loss's slope against small steps of the weights, for the test
export function slopeCheck(r) { const z = r.z.slice(), again = r.again; r.again = () => r.z.set(z); const w = r.w.slice(); r.train(); const g = r.g.slice(), res = []; for (const i of [3, r.at[1] + 5, r.at[2] + 77, r.at[3] + 2, r.at[4] + 9, r.at[5] + 1]) { const f = (e) => { r.w.set(w); r.w[i] += e; return r.train(); }; res.push([g[i], (f(1e-4) - f(-1e-4)) / 2e-4]); } r.w.set(w); r.again = again; r.a.fill(0); r.b.fill(0); r.step = 0; return res; }

// Two pictures of one window: the shared part of their light, 1 the same. In fields of 3 x 3 pixels, so that it is the shape
// that counts and not the grain of a few thousand macroparticles
export function same(a, b) { const m = PIX / 3, p = new Float64Array(m * m), q = new Float64Array(m * m); for (let i = 0; i < a.length; i++) { const k = (((i / PIX) | 0) / 3 | 0) * m + (((i % PIX) / 3) | 0); p[k] += a[i]; q[k] += b[i]; } let s = 0; for (let i = 0; i < p.length; i++) s += Math.min(p[i], q[i]); return s; }
export function numbers(x, xp, y, yp, energy_mev) { const g = 1 + energy_mev / MC2, u = Math.sqrt(g * g - 1), f = (a, b) => { const n = a.length; let A = 0, B = 0, C = 0, D = 0, E = 0; for (let i = 0; i < n; i++) { A += a[i]; B += b[i]; C += a[i] * a[i]; D += a[i] * b[i]; E += b[i] * b[i]; } A /= n; B /= n; const s = C / n - A * A, t = D / n - A * B, v = E / n - B * B, e = Math.sqrt(s * v - t * t); return { size: Math.sqrt(s), emittance: e * u, beta: s / e, alpha: -t / e }; }; return { x: f(x, xp), y: f(y, yp) }; }
