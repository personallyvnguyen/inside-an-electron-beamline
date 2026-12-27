// Changes the few values of the machine that nobody knows exactly until the simulated sizes fit the measured ones, says how
// well each is then known, which cannot be told apart, and which next measurement would tell most.
//
// The method: least squares on the logarithm of the sizes, each miss in units of its error (the measured one and the
// simulation's own together), with every value held near its nominal one as loosely as its `may` says. The errors come from
// the slopes at the answer, so they hold near it; a second start far away looks for another answer.

import { beams, sizeOf, FEW } from "./sim.js";

const by = (...ks) => (s, u, get) => { for (const k of ks) s[k] = get(k) * (1 + u / 100); };
// {id, name, unit, may: how far it may be off (one rms), put(state, value, start value of a knob)}
export const VALUES = [
  { id: "charge", name: "Charge", unit: "%", may: 25, put: by("charge_pC"), why: "the charge meter's scale" },
  { id: "spot", name: "Laser spot size", unit: "%", may: 10, put: by("laser_sigma_mm"), why: "the spot on the cathode" },
  { id: "pulse", name: "Laser pulse length", unit: "%", may: 15, put: by("laser_length_ps"), why: "how long the flash lasts" },
  { id: "field", name: "Gun field", unit: "%", may: 3, put: (s, u, get) => { s.Gun_P_actual = get("Gun_P_actual") * (1 + u / 100) ** 2; }, why: "the strength of the gun's radio wave" },
  { id: "phase", name: "Gun phase", unit: "\u00b0", may: 5, put: (s, u, get) => { s.Gun_phid = get("Gun_phid") + u; }, why: "when the flash meets the wave" },
  { id: "coils", name: "Gun solenoids", unit: "%", may: 2, put: by("SolM_current", "SolBF_current"), why: "the field per ampere of SolM and SolBF" },
];
export const byId = (id) => VALUES.find((v) => v.id === id);

/** `state` with the values `u` {id: change} put on it. */
export function changed(state, u) {
  const s = { ...state }, get = (k) => state[k] ?? Setting.start(k);
  for (const [id, x] of Object.entries(u)) if (x) byId(id).put(s, x, get);
  return s;
}

// --- a little algebra on lists of rows

const inverse = (M) => { const n = M.length, A = M.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; [A[i], A[p]] = [A[p], A[i]]; const d = A[i][i]; for (let k = 0; k < 2 * n; k++) A[i][k] /= d; for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i]; if (f) for (let k = 0; k < 2 * n; k++) A[j][k] -= f * A[i][k]; } } return A.map((r) => r.slice(n)); };
// J'J, and one on its diagonal for what was known before
const known = (J, n) => Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => J.reduce((s, r) => s + r[a] * r[b], a === b ? 1 : 0)));
const sum = (a) => a.reduce((x, y) => x + y, 0);

// --- the misses

// One entry a measured number: {of: the group, screen, k: "x" | "y" | "energy", v, e: its relative error}
export function targets(groups, own) {
  const t = [];
  groups.forEach((g, i) => { for (const [screen, o] of Object.entries(g.obs)) {
    for (const k of ["x", "y"]) if (o[k] > 0) t.push({ of: i, screen, k, v: o[k], e: Math.max(0.002, Math.hypot(o["e" + k] / o[k], own)), how: o.how });
    if (o.energy > 0) t.push({ of: i, screen, k: "energy", v: o.energy, e: 0.01, how: o.how });
  } });
  return t;
}
const value = (sims, t) => { const s = sims[t.of]?.screens[t.screen]; if (!s || s.n < 10) return NaN; return t.k === "energy" ? s.energy : sizeOf(s, t.how)[t.k]; };
// Where no beam arrives, far off, so that the search turns back
const misses = (sims, ts) => ts.map((t) => { const v = value(sims, t); return v > 0 ? Math.log(v / t.v) / t.e : 30; });

const STEP = 0.5;
// The simulated numbers' slopes, a row for each target, a column for each value, in units of `may`
async function slopes(states, ts, q, use, opts, both) {
  const at = (x) => Object.fromEntries(use.map((v, i) => [v.id, x[i] * v.may])), shift = (i, d) => q.map((x, j) => (i === j ? x + d : x)), many = use.flatMap((_, i) => (both ? [shift(i, STEP), shift(i, -STEP)] : [shift(i, STEP)])), all = [q, ...many].flatMap((x) => states.map((s) => changed(s, at(x))));
  const sims = await beams(all, opts), n = states.length, r = Array.from({ length: many.length + 1 }, (_, i) => misses(sims.slice(i * n, (i + 1) * n), ts));
  return { r: r[0], sims: sims.slice(0, n), J: ts.map((_, t) => use.map((_, i) => (both ? (r[1 + 2 * i][t] - r[2 + 2 * i][t]) / (2 * STEP) : (r[1 + i][t] - r[0][t]) / STEP))) };
}

// From `from` downhill. The slopes are worked out once, then corrected by what every step shows (Broyden's way), and again
// only when they no longer lead down
async function search(states, ts, use, from, opts, tell) {
  const cost = (r, x) => sum(r.map((v) => v * v)) + sum(x.map((v) => v * v)), at = (x) => states.map((s) => changed(s, Object.fromEntries(use.map((v, i) => [v.id, x[i] * v.may]))));
  let q = from.slice(), { r, J } = await slopes(states, ts, q, use, opts, false), miss = cost(r, q), fresh = true, held = 0.01;
  for (let n = 0; n < 12; n++) {
    tell(1 - 0.75 ** (n + 1));
    const M = known(J, use.length), g = use.map((_, a) => sum(J.map((l, t) => l[a] * r[t])) + q[a]);
    M.forEach((l, i) => { l[i] *= 1 + held; });
    const d = inverse(M).map((l) => -sum(l.map((v, i) => v * g[i]))), big = Math.max(1, ...d.map((v) => Math.abs(v) / 2)), x = q.map((v, i) => Math.max(-5, Math.min(5, v + d[i] / big))), s = x.map((v, i) => v - q[i]), ss = sum(s.map((v) => v * v));
    if (ss < 1e-4) break;
    const y = misses(await beams(at(x), opts), ts), c = cost(y, x), gain = miss - c;
    J = J.map((l, t) => { const e = (y[t] - r[t] - sum(l.map((v, i) => v * s[i]))) / ss; return l.map((v, i) => v + e * s[i]); });
    if (gain > 0) { q = x; r = y; miss = c; held = Math.max(1e-4, held / 5); fresh = false; if (gain < 0.03) break; }
    else if (!fresh) { ({ r, J } = await slopes(states, ts, q, use, opts, false)); fresh = true; }
    else if ((held = Math.max(0.05, held * 8)) > 500) break;
  }
  return { q, miss };
}

// So many settings at most are used, evenly spread: each costs as much again
export const MOST = 6;

/** Fits the values `use` (entries of VALUES, `may` as the visitor has it) to the `groups`. `tell(part, words)`: progress. */
export async function adjust(groups, use, { own = 0.03, tell = () => {}, signal } = {}) {
  const with_ = groups.filter((g) => targets([g], own).length), few = with_.length > MOST ? Array.from({ length: MOST }, (_, i) => with_[Math.round(i * (with_.length - 1) / (MOST - 1))]) : with_;
  const states = few.map((g) => g.state), ts = targets(few, own), rough = { signal, particles: FEW, rough: true }, zero = use.map(() => 0), at = (q) => Object.fromEntries(use.map((v, i) => [v.id, q[i] * v.may]));
  if (!ts.length) throw new Error("There is no measured size or energy to adjust to.");
  const a = await search(states, ts, use, zero, rough, (p) => tell(0.4 * p, "Adjusting"));
  // once more from far away along the values most likely to have a second answer
  const i = use.findIndex((v) => v.id === "phase"), j = use.findIndex((v) => v.id === "field"), away = zero.map((_, k) => (k === i ? (a.q[i] > 0 ? -2.5 : 2.5) : k === j ? (a.q[j] > 0 ? -1.5 : 1.5) : 0));
  const b = i >= 0 || j >= 0 ? await search(states, ts, use, away, rough, (p) => tell(0.4 + 0.35 * p, "Looking for a second answer")) : a;
  const [best, second] = a.miss <= b.miss ? [a, b] : [b, a];
  tell(0.8, "Working out how sure it is");
  // the slopes at the answer, and one last step with all the macroparticles
  const { J } = await slopes(states, ts, best.q, use, rough, true), C = inverse(known(J, use.length)), n = use.length;
  const full = async (q) => { const sims = await beams(groups.map((g) => changed(g.state, at(q))), { signal }); return { q, sims, r: misses(few.map((g) => sims[groups.indexOf(g)]), ts) }; };
  const cost = (e) => sum(e.r.map((v) => v * v)) + sum(e.q.map((v) => v * v));
  let end = await full(best.q);
  const g = use.map((_, k) => sum(J.map((l, t) => l[k] * end.r[t])) + end.q[k]), last = await full(end.q.map((v, k) => Math.max(-5, Math.min(5, v - sum(C[k].map((c, m) => c * g[m]))))));
  if (cost(last) < cost(end)) end = last;
  const sigma = C.map((r, k) => Math.sqrt(r[k])), like = C.map((r, x) => r.map((v, y) => v / sigma[x] / sigma[y])), chi = sum(end.r.map((v) => v * v));
  const off = second.miss - best.miss < 4 && Math.max(...best.q.map((v, k) => Math.abs(v - second.q[k]) / sigma[k])) > 2;
  return {
    use, own, q: end.q, sigma, like, C, sims: end.sims, miss: Math.sqrt(chi / ts.length), numbers: ts.length, settings: few.length, of: with_.length, u: at(end.q), e: at(sigma),
    // how many independent things the measurement itself says more about than was known before
    told: ranks(J, n), other: off ? at(second.q) : null,
  };
}

// How many directions of J'J have a value over 1 (Jacobi's rotations)
function ranks(J, n) {
  const A = known(J, n).map((r, i) => r.map((v, k) => (i === k ? v - 1 : v)));
  for (let s = 0; s < 60; s++) for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
    if (Math.abs(A[p][q]) < 1e-12) continue;
    const t = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), c = Math.cos(t), z = Math.sin(t);
    for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - z * b; A[k][q] = z * a + c * b; }
    for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - z * b; A[q][k] = z * a + c * b; }
  }
  return A.filter((r, i) => r[i] > 1).length;
}

// --- the next measurement

const ALL = ["YAG1", "YAG2", "YAG3", "YAG4", "YAG5"];
/** What each of some possible next measurements would leave of the errors: [{ name, how, settings, sigma: [...], gain }], best
 * first. It takes 5 percent for every size on YAG1 to YAG5. */
export async function next(groups, f, { tell = () => {}, signal } = {}) {
  const base = groups[Math.floor(groups.length / 2)].state, get = (k) => base[k] ?? Setting.start(k), done = groups.map((g) => g.state.SolM_current ?? Setting.start("SolM_current")), err = Math.hypot(0.05, f.own), c = [];
  const sizes = (state) => ({ state, ts: ALL.flatMap((screen) => ["x", "y"].map((k) => ({ of: 0, screen, k, v: 1, e: err, how: "all" }))) }), typed = Setting.typed;
  const amps = [0.85, 0.92, 1.08, 1.15].map((x) => Math.round(get("SolM_current") * x)).filter((x) => done.every((d) => Math.abs(d / x - 1) > 0.03));
  const scan = amps.map((x) => sizes({ ...base, SolM_current: x }));
  amps.forEach((x, i) => c.push({ name: `The sizes with SolM at ${x} A`, how: `Set SolM to ${x} A, leave everything else, and measure the sizes on YAG1 to YAG5.`, parts: [scan[i]] }));
  if (scan.length > 2) c.push({ name: `A scan of SolM: ${amps.slice(0, -1).join(", ")} and ${amps.at(-1)} A`, how: "Measure the sizes on YAG1 to YAG5 at each of these currents.", parts: scan });
  for (const x of [0.25, 0.5]) { const q = Math.round(get("charge_pC") * x); if (!groups.some((g) => Math.abs((g.state.charge_pC ?? get("charge_pC")) / q - 1) < 0.1)) c.push({ name: `The sizes at ${x === 0.25 ? "a quarter" : "half"} of the charge, ${typed(q)} pC`, how: "Lower the laser's energy only: spot, pulse and all magnets stay. Measure the sizes on YAG1 to YAG5.", parts: [sizes({ ...base, charge_pC: q })] }); }
  for (const x of [-10, 10]) c.push({ name: `The sizes with the gun's phase ${Math.abs(x)}\u00b0 ${x < 0 ? "earlier" : "later"}`, how: "Move only the gun's phase, by its own reading, and measure the sizes on YAG1 to YAG5.", parts: [sizes({ ...base, Gun_phid: get("Gun_phid") + x })] });
  const off = Object.fromEntries(["L1", "L2", "L3", "L4", "L5", "L6"].map((l) => [`${l}_P_actual`, 0]));
  c.push({ name: "The energy right after the gun", how: "All cavities after the gun off, and the beam's energy measured to 0.5 percent.", parts: [{ state: { ...base, ...off }, ts: [{ of: 0, screen: "YAG1", k: "energy", v: 1, e: 0.005, how: "all" }] }] });
  // measured directly, without the beam's simulation
  for (const [id, part, name, how] of [["charge", 3, "The charge with a second instrument, to 3 percent", "For instance a Faraday cup, which stops the beam and counts it."], ["spot", 3, "The laser spot on a camera, to 3 percent", "A picture of the spot at the same distance as the cathode."], ["pulse", 5, "The laser pulse's length, to 5 percent", "For instance with a streak camera."]]) { const i = f.use.findIndex((v) => v.id === id); if (i >= 0) c.push({ name, how, J: [f.use.map((v, k) => (k === i ? v.may / part : 0))] }); }
  const all = [...new Set(c.flatMap((x) => x.parts || []))];
  let n = 0;
  for (const p of all) { p.J = (await slopes([p.state], p.ts, f.q, f.use, { signal, particles: FEW, rough: true }, false)).J.filter((r) => r.every(Number.isFinite)); tell(++n / all.length); }
  const before = f.sigma, info = inverse(f.C);
  for (const x of c) {
    const J = x.J || x.parts.flatMap((p) => p.J), M = info.map((r, a) => r.map((v, b) => v + sum(J.map((l) => l[a] * l[b]))));
    x.sigma = inverse(M).map((r, k) => Math.sqrt(r[k])); x.settings = x.parts?.length || 0;
    // the worth: how much narrower all values become together
    x.gain = sum(x.sigma.map((v, k) => Math.log(before[k] / v)));
  }
  return c.sort((a, b) => b.gain / Math.sqrt(Math.max(1, b.settings)) - a.gain / Math.sqrt(Math.max(1, a.settings)));
}
