// The simulated beams of many settings at once, by Pocketbeam (../live/live.js) in several workers of this browser. What it
// has computed it keeps, so that the same setting is not computed twice.
//
//   const [a, b] = await beams([state, state], { each(done, all) {}, signal })
//   a.screens.YAG1 -> { x, y [mm], n, energy, charge }; a.line -> { z, rms_x_mm, rms_y_mm }
//   sizeOf(a.screens.YAG1, "all" | "window" | "gauss") -> { x, y, cx, cy } [mm]

import { run } from "../live/live.js";
import { windowed } from "./read.js";

const phone = matchMedia("(pointer: coarse)").matches, cores = navigator.hardwareConcurrency || 4;
export const LANES = phone ? 2 : Math.max(1, Math.min(6, cores - 2));
export const PARTICLES = phone ? 1000 : 2000;
// For slopes, where the same few macroparticles stand on both sides of a difference
export const FEW = phone ? 600 : 1000;
const kept = new Map(), KEEP = 300;
export const options = { push: true };

const keyOf = (state, n) => `${n}|${options.push}|${Object.keys(state).sort().map((k) => `${k}=${Number(state[k].toPrecision(10))}`).join(";")}`;

function small(r) {
  const line = {};
  for (const k of ["z", "rms_x_mm", "rms_y_mm"]) line[k] = [...r.z1[k], ...r.z2[k]];
  return { seconds: r.seconds, line, screens: Object.fromEntries(Object.entries(r.screens).map(([s, p]) => [s, { x: p.x_mm, y: p.y_mm, n: p.x_mm.length, energy: r.stats[s].energy_mev, charge: r.stats[s].charge_pc }])) };
}

export async function beams(states, { each = () => {}, signal, particles = PARTICLES, rough = false } = {}) {
  const out = new Array(states.length), keys = states.map((s) => keyOf(s, rough ? -particles : particles)), wait = new Map();
  let done = 0;
  keys.forEach((k, i) => { if (kept.has(k)) { out[i] = kept.get(k); done++; } else if (wait.has(k)) wait.get(k).push(i); else wait.set(k, [i]); });
  const todo = [...wait];
  each(done, states.length);
  await Promise.all(Array.from({ length: Math.min(LANES, todo.length) }, async (_, lane) => {
    while (todo.length) {
      const [k, places] = todo.shift(), r = small(await run(states[places[0]], { particles, rough, spaceChargeAfterYAG4: options.push, worker: lane, signal }));
      kept.set(k, r); if (kept.size > KEEP) kept.delete(kept.keys().next().value);
      for (const i of places) { out[i] = r; done++; }
      each(done, states.length);
    }
  }));
  return out;
}

// Loads the program into every worker, so that nothing has to be fetched later
export const warm = () => Promise.all(Array.from({ length: LANES }, (_, lane) => run({}, { particles: 50, rough: true, worker: lane })));

/** The size of the beam `s` as the measurement took it: of every electron, of those within 3 rms, or of a fitted bell curve. */
export function sizeOf(s, how) {
  if (!s || s.n < 10) return null;
  const f = how === "gauss" ? bell : (a) => windowed(a, how === "window" ? undefined : Infinity), [x, cx] = f(s.x), [y, cy] = f(s.y);
  return { x, y, cx, cy };
}

// [rms, middle] of the bell curve on a flat ground that fits the numbers' histogram best
function bell(a) {
  let [s, m] = windowed(a);
  const [s0, m0] = [s, m], n = 48, lo = m0 - 4 * s0, w = 8 * s0 / n, h = new Float64Array(n);
  for (const v of a) { const i = Math.floor((v - lo) / w); if (i >= 0 && i < n) h[i]++; }
  let A = Math.max(...h), g = 0;
  for (let k = 0; k < 40; k++) {
    const J = Array.from({ length: 4 }, () => new Float64Array(5));
    h.forEach((v, i) => { const u = (lo + (i + 0.5) * w - m) / s, e = Math.exp(-u * u / 2), d = [e, A * e * u / s, A * e * u * u / s, 1], r = v - A * e - g; for (let p = 0; p < 4; p++) { for (let q = 0; q < 4; q++) J[p][q] += d[p] * d[q]; J[p][4] += d[p] * r; } });
    for (let p = 0; p < 4; p++) J[p][p] *= 1.001;
    const t = solve(J); if (!t) break;
    A += t[0]; m += t[1]; s = Math.min(1.5 * s, Math.max(s / 1.5, s + t[2])); g += t[3];
    if (Math.abs(t[2]) < 1e-6 * s) break;
  }
  return s > 0.2 * s0 && s < 3 * s0 && Math.abs(m - m0) < 2 * s0 ? [s, m] : [s0, m0];
}

/** The solution of the rows [a..., b], or null. */
export function solve(M) {
  const n = M.length; M = M.map((r) => Array.from(r));
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j;
    if (!(Math.abs(M[p][i]) > 1e-300)) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k <= n; k++) M[j][k] -= f * M[i][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
