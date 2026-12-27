"use strict";

// The Web Worker of live.js: loads the tracker's WebAssembly and runs one setting after another, in short pieces, so that
// a cancel is heard between them. Our own tracker, not RF-Track.

// The tracker of the run under way, and one for each beamline: a machine file is for all runs of its tracker
let wasm = null;
const trackers = new Map();
let module = null, notes = null;
const queue = [];
const cancelled = new Set();
let busy = false;

// A module of one instruction on a 128-bit vector: true where the browser has them
const VECTORS = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]);

const pause = (() => {
  const c = new MessageChannel(), waiting = [];
  c.port1.onmessage = () => waiting.shift()();
  return () => new Promise((r) => { waiting.push(r); c.port2.postMessage(0); });
})();

// Something of machines/, fetched when its machine is first asked for
async function got(name) {
  const r = await fetch(new URL(`machines/${name}`, self.location.href));
  if (!r.ok) throw new Error(`${name} of the machine did not load (${r.status})`);
  return r;
}

async function load(machine) {
  if (!trackers.has(machine)) trackers.set(machine, { wasm: await fresh(), start: {} });
  const t = trackers.get(machine);
  if (machine && !t.ready) {
    try {
      notes ||= await (await got("machines.json")).json();
      const m = notes.machines.find((x) => x.id === machine);
      if (!m) throw new Error(`there is no machine ${machine}`);
      if (m.file) {
        const text = new Uint8Array(await (await got(m.file)).arrayBuffer()), n = Math.ceil(text.length / 8), p = t.wasm.ft_alloc(n);
        new Uint8Array(t.wasm.memory.buffer, p, text.length).set(text);
        const no = t.wasm.ft_machine(p, text.length);
        t.wasm.ft_release(p, n);
        if (no) throw new Error(`the machine file ${m.file} cannot be read`);
      }
      Object.assign(t, { start: m.start || {}, ready: true });
    } catch (e) { trackers.delete(machine); throw e; }
  }
  return t;
}

async function fresh() {
  module ||= compiled().catch((e) => { module = null; throw e; });
  return (await WebAssembly.instantiate(await module, {})).exports;
}

async function compiled() {
  const name = WebAssembly.validate(VECTORS) ? "fast_twin.wasm" : "fast_twin_plain.wasm";
  const r = await fetch(new URL(name, self.location.href));
  if (!r.ok) throw new Error(`the tracker did not load (${r.status})`);
  return WebAssembly.compile(await r.arrayBuffer());
}

const numbers = (p, n) => new Float64Array(wasm.memory.buffer, p, n);

// The knobs' names, the same in every tracker
let known = null;

function names() {
  return known ||= Array.from({ length: wasm.ft_knobs() }, (_, i) => {
    let s = "";
    for (let j = 0, c; (c = wasm.ft_name(i, j)); j++) s += String.fromCharCode(c);
    return s;
  });
}

async function track(job, n, rough, from, to) {
  const all = names(), k = wasm.ft_alloc(all.length);
  numbers(k, all.length).set(all.map((x, i) => job.state[x] ?? job.start[x] ?? wasm.ft_start(i)));
  const r = wasm.ft_new(k, n, rough ? 1 : 0);
  wasm.ft_release(k, all.length);
  try {
    wasm.ft_own_field(r, rough ? 1 : job.grid, job.after ? 1 : 0);
    if (job.planes) wasm.ft_keep_planes(r);
    for (const [e, v] of job.moved) wasm.ft_misalign(r, e, ...v);
    for (let f = 0, told = 0, steps = 20; f < 1;) {
      const t = performance.now();
      f = wasm.ft_step(r, steps);
      const d = performance.now() - t;
      steps = Math.max(1, Math.min(2000, Math.round(steps * Math.min(4, 25 / Math.max(d, 0.1)))));
      if (t + d - told > 60) {
        told = t + d;
        postMessage({ id: job.id, progress: from + (to - from) * f });
      }
      await pause();
      if (cancelled.has(job.id)) return null;
    }
    return take(r, job, n);
  } finally {
    wasm.ft_free(r);
  }
}

function take(r, job, n) {
  const size = Math.max(6 * n, 10 * 160, 66), p = wasm.ft_alloc(size);
  try {
    wasm.ft_stats(r, p);
    const s = numbers(p, 66).slice(), res = { stats: [], envelope: {}, particles: [] };
    for (let i = 0; i < 6; i++) res.stats.push(Array.from(s.subarray(11 * i, 11 * i + 11), (v) => (Number.isFinite(v) ? v : null)));
    for (const [zone, two] of [["z1", 0], ["z2", 1]]) {
      const m = job.points[zone];
      wasm.ft_envelope(r, two, m, p);
      res.envelope[zone] = new Float32Array(numbers(p, 10 * m));
    }
    for (let i = 0; i < 6; i++) {
      wasm.ft_particles(r, i, p);
      res.particles.push(new Float32Array(numbers(p, 6 * n)));
    }
    // the side line behind the bending magnet: its screen EYG1
    const q = wasm.ft_alloc(11);
    wasm.ft_side(r, q, p);
    res.side = { stats: Array.from(numbers(q, 11), (v) => (Number.isFinite(v) ? v : null)), particles: new Float32Array(numbers(p, 6 * n)) };
    wasm.ft_release(q, 11);
    if (job.planes) {
      const m = 96, at = Float32Array.from({ length: m }, (_, i) => wasm.ft_plane_at(i) / 1000), k = 3 * m * n, q = wasm.ft_alloc(k);
      wasm.ft_planes(r, q);
      const all = new Float32Array(wasm.memory.buffer, q, 2 * k).slice();
      wasm.ft_release(q, k);
      res.planes = { z: at, all, n };
    }
    return res;
  } finally {
    wasm.ft_release(p, size);
  }
}

async function next() {
  if (busy) return;
  busy = true;
  for (let job; (job = queue.shift());) {
    try {
      if (cancelled.has(job.id)) throw null;
      const tracker = await load(job.machine);
      wasm = tracker.wasm;
      job.start = tracker.start;
      const t = performance.now(), first = job.preview ? 0.15 : 0;
      if (job.preview) {
        const r = await track(job, Math.min(500, job.particles), true, 0, first);
        if (!r) throw null;
        postMessage({ id: job.id, progress: first, preview: r, seconds: (performance.now() - t) / 1000 }, r.planes ? [r.planes.all.buffer] : []);
      }
      const r = await track(job, job.particles, job.rough, first, 1);
      if (!r) throw null;
      postMessage({ id: job.id, result: r, seconds: (performance.now() - t) / 1000 }, r.planes ? [r.planes.all.buffer] : []);
    } catch (e) {
      postMessage(e === null ? { id: job.id, cancelled: true } : { id: job.id, error: String(e.message || e) });
    }
    cancelled.delete(job.id);
  }
  busy = false;
}

onmessage = (e) => {
  if (e.data.cancel !== undefined) cancelled.add(e.data.cancel);
  else {
    queue.push(e.data);
    next();
  }
};
