// Runs the beamline at any setting in the visitor's browser: a small tracker of our own (rust/), not RF-Track. USE.md has an
// example; COMPARISON.md how near it is to RF-Track.

// What every page that shows a live result says beside it
export const SAYS = "computed in your browser by a small tracker of our own, not RF-Track";
// The macroparticles: on a computer, and on a phone
export const PARTICLES = 2000;
export const PARTICLES_PHONE = 800;
const SCREENS = ["YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"];
// The pipe's radius [mm] where nothing else is said (rust/src/line.rs, APERTURE); the knobs pipe_front_mm, up to YAG4, and
// pipe_back_mm, behind it, set another. The machine's true widths are not known to us
export const PIPE_MM = 60;
// How the laser spot on the cathode is filled: the knob laser_shape, by its place here. start.js makes all but the first
export const SHAPES = ["even", "Gaussian", "cut Gaussian", "ring", "one-sided", "patches"];
// The columns of runs.py: STATS, ENVELOPE, PARTICLE
const STATS = ["macroparticles", "charge_pc", "x_mm", "y_mm", "rms_x_mm", "rms_y_mm", "emit_x_um", "emit_y_um", "length_ps", "energy_mev", "spread_kev"];
const ENVELOPE = ["rms_x_mm", "rms_y_mm", "x_mm", "y_mm", "energy_mev", "emit_x_um", "emit_y_um", "length_ps", "spread_kev", "charge_pc"];
const PARTICLE = ["x_mm", "y_mm", "xp_mrad", "yp_mrad", "t_ps", "k_kev"];
// Each zone's range [m]
const RANGE = { z1: [0, 11.37285], z2: [11.37285, 17.7927] };
// The elements that can be moved: the numbers of rust/src/capi.rs
const MOVED = {
  L1: 1, L2: 2, L3: 3, L4: 4, L5: 5, L6: 6, SolBF: 7, SolM: 8, SolL1: 9, SolL2: 10, SolL4: 11,
  ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`DQ${i + 1}`, 101 + i])),
  // the steering magnets: only their roll and their place along the line matter
  ...Object.fromEntries(["DT1", "DT2", "DT3", "DT4", "DT5", "DT6", "DT7", "DT8", "DT9", "DT10", "DT12", "ET2"].map((n, i) => [n, 201 + i])),
};
const MISALIGNMENT = ["dx_mm", "dy_mm", "dz_mm", "roll_mrad", "pitch_mrad", "yaw_mrad"];
// What a knob cannot be, beyond being a number: [test, what it must be]
const RULES = [
  [/^pipe_(front|back)_mm$/, (v) => v > 0, "more than 0"],
  [/^laser_shape$/, (v) => Number.isInteger(v) && v >= 0 && v < SHAPES.length, "a whole number from 0 to 5"],
  [/^charge_pC$|_P_actual$|^laser_(rise_ps|thin)$/, (v) => v >= 0, "0 or more"],
  [/^laser_(sigma_mm|length_ps|scale_[xy])$/, (v) => v > 0, "more than 0"],
  [/^work_function_eV$/, (v) => v < 4.73, "less than the photons' 4.73 eV"],
];

// By its number: runs in one worker follow one another, runs in two go on side by side
const workers = new Map();
let count = 0;
const jobs = new Map();

/** The beam at `state` {knob: value}, the twin's knobs (twin.py's KNOBS); any left out is at the web demo's start state.
 *
 * `options`: particles; rough (coarser steps); preview (a rough answer first, to onProgress); points {z1, z2}, the envelope's;
 * grid (1: 16 x 16 x 32 nodes for the space charge, 2: twice as fine); spaceChargeAfterYAG4 (the twin leaves it out);
 * planes: every macroparticle at 96 places of zone 1 as well, as the result's `planes` {z [m], all: 6 columns of PARTICLE for each
 * of n macroparticles at each place, NaN where it did not come, n};
 * machine: "gun-2016", another beamline of machines/machines.json, whose start state then fills what `state` leaves out;
 * misalignments {element: {dx_mm, ...}}; worker, a number: runs in different workers go on side by side; signal, an AbortSignal. `onProgress({progress, preview})`: 0 to 1, and once the rough
 * answer. Returns a promise of the result with a `cancel()`; cancelled, it rejects with an AbortError. */
export function run(state, options = {}, onProgress = () => {}) {
  const id = ++count, at = options.worker || 0;
  let settle;
  const p = new Promise((resolve, reject) => { settle = { resolve, reject }; });
  p.cancel = () => {
    if (!jobs.delete(id)) return;
    if (workers.has(at)) workers.get(at).postMessage({ cancel: id });
    settle.reject(new DOMException("the run was cancelled", "AbortError"));
  };
  try {
    // the pipe is not a knob of the tracker's: the worker takes it as two lines of a machine file; nor is the way the laser
    // spot is filled: the worker makes those electrons itself
    const { pipe_front_mm: front = PIPE_MM, pipe_back_mm: back = PIPE_MM, laser_shape: shape = 0, ...knobs } = checked(state);
    const job = {
      id,
      state: knobs,
      shape,
      pipe: front === PIPE_MM && back === PIPE_MM ? null : [front, back],
      particles: Math.min(20000, Math.max(50, Math.round(options.particles || usual()))),
      rough: !!options.rough,
      preview: !!options.preview,
      planes: !!options.planes,
      machine: options.machine === "today" ? "" : options.machine || "",
      grid: options.grid || 1,
      after: !!options.spaceChargeAfterYAG4,
      points: { z1: 160, z2: 90, ...options.points },
      moved: Object.entries(options.misalignments || {}).map(([n, v]) => {
        if (!(n in MOVED)) throw new RangeError(`not an element that can be moved: ${n}`);
        return [MOVED[n], MISALIGNMENT.map((k) => v[k] || 0)];
      }),
    };
    jobs.set(id, { ...settle, job, onProgress, at });
    started(at).postMessage(job);
    if (options.signal) {
      if (options.signal.aborted) p.cancel();
      else options.signal.addEventListener("abort", p.cancel, { once: true });
    }
  } catch (e) {
    jobs.delete(id);
    settle.reject(e);
  }
  return p;
}

/** The beamlines that can be chosen, machines/machines.json: for each its `id` (the option `machine`), what it is in words,
 * and `start`, its own start state */
export async function machines() {
  const r = await fetch(new URL("machines/machines.json", import.meta.url));
  if (!r.ok) throw new Error(`the list of machines did not load (${r.status})`);
  return (await r.json()).machines;
}

/** The beam that follows a slider: an estimate at once from stored sweeps, and the run as soon as the slider rests.
 * `beams`: the page's Beams (../beams.js). USE.md has an example */
export async function follow(beams, answer, more) {
  const { Follow } = await import("./slide.js");
  return new Follow(run, beams, answer, more);
}

/** Ends the workers; the next run starts another. Runs under way are cancelled. */
export function stop() {
  for (const w of workers.values()) w.terminate();
  workers.clear();
  for (const j of jobs.values()) j.reject(new DOMException("the run was cancelled", "AbortError"));
  jobs.clear();
}

function usual() {
  return matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 4) < 4 ? PARTICLES_PHONE : PARTICLES;
}

function checked(state) {
  const res = {};
  for (const [k, x] of Object.entries(state)) {
    const v = typeof x === "string" && !x.trim() ? NaN : Number(x);
    if (!Number.isFinite(v)) throw new RangeError(`${k} is not a number: ${x}`);
    for (const [name, ok, must] of RULES) if (name.test(k) && !ok(v)) throw new RangeError(`${k} must be ${must}`);
    if (!KNOBS.has(k)) throw new RangeError(`not a knob: ${k}`);
    res[k] = v;
  }
  return res;
}

function started(at) {
  if (workers.has(at)) return workers.get(at);
  const worker = new Worker(new URL("worker.js", import.meta.url));
  workers.set(at, worker);
  worker.onmessage = ({ data }) => {
    const j = jobs.get(data.id);
    if (!j) return;
    if (data.error || data.result || data.cancelled) jobs.delete(data.id);
    if (data.error) j.reject(new Error(data.error));
    else if (data.result) j.resolve(shaped(data.result, j.job, data.seconds));
    else if (data.progress !== undefined) {
      j.onProgress({ progress: data.progress, preview: data.preview ? shaped(data.preview, j.job, data.seconds) : null });
    }
  };
  worker.onerror = (e) => {
    const all = [...jobs].filter(([, j]) => j.at === at);
    workers.delete(at);
    all.forEach(([id]) => jobs.delete(id));
    all.forEach(([, j]) => j.reject(new Error(`the tracker stopped: ${e.message || "it did not load"}`)));
  };
  return worker;
}

// The worker's numbers under the stored runs' names
function shaped(r, job, seconds) {
  const res = { says: SAYS, seconds, stats: {}, stats1: r.stats.slice(0, 4), stats2: r.stats.slice(4), screens: {} };
  for (const zone of ["z1", "z2"]) {
    const n = job.points[zone], [a, b] = RANGE[zone];
    res[zone] = { z: Float32Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1)) };
    ENVELOPE.forEach((k, i) => { res[zone][k] = r.envelope[zone].subarray(i * n, (i + 1) * n); });
  }
  // EYG1 is not on the straight line: it is at the end of the side line behind the bending magnet EEX_D1
  [...SCREENS, "EYG1"].forEach((s, i) => {
    const [stats, p] = i < 6 ? [r.stats[i], r.particles[i]] : [r.side.stats, r.side.particles], id = [];
    res.stats[s] = Object.fromEntries(STATS.map((k, j) => [k, stats[j]]));
    for (let j = 0; j < p.length / 6; j++) if (Number.isFinite(p[6 * j])) id.push(j);
    const c = { id: Uint32Array.from(id) }, n = id.length;
    PARTICLE.forEach((k, a) => {
      const v = c[k] = new Float32Array(n);
      for (let j = 0; j < n; j++) v[j] = p[6 * id[j] + a];
    });
    res.screens[s] = { ...c, x: c.x_mm, y: c.y_mm };
  });
  if (r.planes) res.planes = r.planes;
  return res;
}

/** The knobs a state may have, the twin's; EEX_D1_P_MeV is the momentum the bending magnet sends to the middle of EYG1 */
export const KNOBS = new Set([
  "charge_pC", "laser_sigma_mm", "laser_scale_x", "laser_scale_y", "laser_thin", "laser_thin_deg", "laser_x_mm",
  "laser_y_mm", "laser_length_ps", "laser_rise_ps", "work_function_eV", "SolBF_current", "Gun_P_actual", "Gun_phid",
  "gun_pitch_mrad", "gun_yaw_mrad", "SolM_current", "L1_P_actual", "L1_phid", "DT1_strength_x", "DT1_strength_y",
  "SolL1_current", "DT2_strength_x", "DT2_strength_y", "L2_P_actual", "L2_phid", "SolL2_current", "DT3_strength_x",
  "DT3_strength_y", "L3_P_actual", "SolL4_current", "DT4_strength_x", "DT4_strength_y", "L4_P_actual",
  "DT5_strength_x", "DT5_strength_y", "L5_P_actual", "DT6_strength_x", "DT6_strength_y", "L6_P_actual",
  "DT7_strength_x", "DT7_strength_y", "DT8_strength_x", "DT8_strength_y", "DQ1_K1", "DQ2_K1", "DQ3_K1",
  "DT9_strength_x", "DT9_strength_y", "DT10_strength_x", "DT10_strength_y", "DQ4_K1", "DQ5_K1", "DQ6_K1", "DQ7_K1",
  "DT12_strength_x", "DT12_strength_y", "DQ8_K1", "DQ9_K1", "ET2_strength_x", "ET2_strength_y", "DQ10_K1", "EEX_D1_P_MeV", "pipe_front_mm", "pipe_back_mm",
  "laser_shape",
]);
