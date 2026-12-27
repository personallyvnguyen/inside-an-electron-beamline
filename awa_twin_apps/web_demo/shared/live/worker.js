"use strict";

// The Web Worker of live.js: loads the tracker's WebAssembly and runs one setting after another, in short pieces, so that
// a cancel is heard between them. Our own tracker, not RF-Track.

let wasm = null;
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

async function load() {
  const name = WebAssembly.validate(VECTORS) ? "fast_twin.wasm" : "fast_twin_plain.wasm";
  const r = await fetch(new URL(name, self.location.href));
  if (!r.ok) throw new Error(`the tracker did not load (${r.status})`);
  return (await WebAssembly.instantiate(await r.arrayBuffer(), {})).instance.exports;
}

const numbers = (p, n) => new Float64Array(wasm.memory.buffer, p, n);

function names() {
  return Array.from({ length: wasm.ft_knobs() }, (_, i) => {
    let s = "";
    for (let j = 0, c; (c = wasm.ft_name(i, j)); j++) s += String.fromCharCode(c);
    return s;
  });
}

async function track(job, n, rough, from, to) {
  const all = names(), k = wasm.ft_alloc(all.length);
  numbers(k, all.length).set(all.map((x, i) => job.state[x] ?? wasm.ft_start(i)));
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
      res.envelope[zone] = Float32Array.from(numbers(p, 10 * m));
    }
    for (let i = 0; i < 6; i++) {
      wasm.ft_particles(r, i, p);
      res.particles.push(Float32Array.from(numbers(p, 6 * n)));
    }
    // the side line behind the bending magnet: its screen EYG1
    const q = wasm.ft_alloc(11);
    wasm.ft_side(r, q, p);
    res.side = { stats: Array.from(numbers(q, 11), (v) => (Number.isFinite(v) ? v : null)), particles: Float32Array.from(numbers(p, 6 * n)) };
    wasm.ft_release(q, 11);
    if (job.planes) {
      const m = 96, at = new Float32Array(m), all = new Float32Array(m * 6 * n);
      for (let i = 0; i < m; i++) { at[i] = wasm.ft_plane_at(i) / 1000; wasm.ft_plane(r, i, p); all.set(numbers(p, 6 * n), i * 6 * n); }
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
      wasm = wasm || await load();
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
