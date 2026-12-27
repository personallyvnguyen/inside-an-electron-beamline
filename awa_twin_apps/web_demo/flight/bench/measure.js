// A four-pole scan as it is done at the machine: one magnet is turned step by step, the spot's size on a screen behind it is read,
// and the beam in front of the magnet is worked out from that: emittance and Twiss parameters.
//
// The usual formula (S. Y. Lee, Accelerator Physics, 4th ed., eq. 2.61): size^2 = M11^2 S11 + 2 M11 M12 S12 + M12^2 S22, with M the way
// from the magnet's front to the screen. It leaves out that the electrons push each other.
//
// How far that leads astray, on this line from DQ4 to YAG7 and without any reading error (tracker, 2,000 particles): without the push
// the fit finds emittance, beta and alpha within 1 percent; with it, at 1 nC, the emittance is 4 percent too small and alpha 0.2 too
// low; with SolM at 430 A 6 percent too large. The push of an evenly filled bunch in the envelope equation (Lee, eq. 2.80) did not mend
// that: at 2 nC it gave an emittance 60 percent too large, because the slices of the bunch are pushed unlike each other.
import { DESIGN, MAGNETS } from "../../lab/carry.js";
import { momentum } from "../../twiss.js";

const START = 11.37285;
export const magnet = (name) => { const [at, l] = MAGNETS.find((m) => m[2] === name); return { from: START + at / 1000, long: l / 1000 }; };

// The pieces of the way from the magnet's front to `to` [m]: [[length [m], k [1/m2], or null for the scanned magnet's], ...]
export function way(name, to, values, u) {
  const first = magnet(name), out = [];
  let z = first.from;
  for (const [at, l, n] of MAGNETS) {
    const a = START + at / 1000, b = Math.min(to, a + l / 1000);
    if (a < first.from - 1e-9 || a >= to || !n.startsWith("DQ")) continue;
    if (a > z) out.push([a - z, 0]);
    out.push([b - a, n === name ? null : (values[`${n}_K1`] || 0) * DESIGN / u]);
    z = b;
  }
  if (to > z) out.push([to - z, 0]);
  return out;
}

// M11, M12 of the way in one plane; `k` the scanned magnet's, `sign` 1 across and -1 up
function matrix(pieces, k, sign) {
  let [a, b, c, d] = [1, 0, 0, 1];
  for (const [l, q] of pieces) {
    const g = sign * (q === null ? k : q), w = Math.sqrt(Math.abs(g));
    const [p, r, s] = g > 1e-12 ? [Math.cos(w * l), Math.sin(w * l) / w, -w * Math.sin(w * l)] : g < -1e-12 ? [Math.cosh(w * l), Math.sinh(w * l) / w, w * Math.sinh(w * l)] : [1, l, 0];
    [a, b, c, d] = [p * a + r * c, p * b + r * d, s * a + p * c, s * b + p * d];
  }
  return [a, b];
}

function solve(A, y) {
  const n = y.length, M = A.map((r, i) => [...r, y[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
    [M[i], M[p]] = [M[p], M[i]];
    if (!M[i][i]) return null;
    for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let q = i; q <= n; q++) M[j][q] -= f * M[i][q]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
const inverse = (A) => { const cols = A.map((_, i) => solve(A, A.map((_, j) => +(i === j)))); return cols.some((c) => !c) ? null : A.map((_, i) => cols.map((c) => c[i])); };

// {emit [mm mrad, normalized], beta [m], alpha} from S11 [m2], S12 [m], S22; NaN where there is no such beam
const beam = ([s11, s12, s22], u) => { const e = Math.sqrt(s11 * s22 - s12 * s12); return { emit: 1e6 * e * u, beta: s11 / e, alpha: -s12 / e }; };

// The usual fit in one plane. `points`: [{k [1/m2], s2 [m2], error}]; {emit, beta, alpha, each with its error in `errors`, curve(k): size^2 [m2]}
export function plain(points, pieces, sign, u) {
  const rows = points.map((p) => { const [a, b] = matrix(pieces, p.k, sign); return { r: [a * a, 2 * a * b, b * b], p }; }), A = [0, 1, 2].map((i) => [0, 1, 2].map((j) => rows.reduce((s, { r, p }) => s + r[i] * r[j] / p.error ** 2, 0))), y = [0, 1, 2].map((i) => rows.reduce((s, { r, p }) => s + r[i] * p.s2 / p.error ** 2, 0));
  // S11, S12 and S22 are of very different sizes: each is counted in its own
  const size = A.map((r, i) => Math.sqrt(r[i]) || 1), An = A.map((r, i) => r.map((v, j) => v / size[i] / size[j])), cov = inverse(An), x = solve(An, y.map((v, i) => v / size[i]))?.map((v, i) => v / size[i]);
  if (!x || !cov) return null;
  const at = beam(x, u), errors = {};
  for (const k of ["emit", "beta", "alpha"]) { const g = x.map((v, i) => { const h = 1e-3 / size[i]; return (beam(x.map((w, j) => w + (j === i ? h : 0)), u)[k] - beam(x.map((w, j) => w - (j === i ? h : 0)), u)[k]) / (2 * h) / size[i]; }); errors[k] = Math.sqrt(Math.max(0, g.reduce((s, a, i) => s + g.reduce((q, b, j) => q + a * b * cov[i][j], 0), 0))); }
  return { ...at, errors, curve: (k) => { const [a, b] = matrix(pieces, k, sign); return a * a * x[0] + 2 * a * b * x[1] + b * b * x[2]; } };
}

export { momentum };
