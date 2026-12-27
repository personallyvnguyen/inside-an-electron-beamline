"use strict";

// The stored runs of the twin (`runs.py`'s docstring has the files' format), for both pages: `Runs.open()` reads the
// index; `find()` a setting's place in the grid; `beam()` a setting's or a shipped state's envelope and macroparticles.

const Runs = {
  index: null,
  // Where `data/` is, from the page
  root: "",
  _files: new Map(),

  async open() {
    const r = await fetch(`${this.root}data/index.json`);
    if (!r.ok) throw new Error(`the stored results did not load (${r.status})`);
    this.index = await r.json();
    // the pipe's radius, not a knob of the stored runs: they were computed with 60 mm
    for (const [k, name] of [["pipe_front_mm", "Pipe radius to YAG4"], ["pipe_back_mm", "Pipe radius behind YAG4"]]) { this.index.knobs[k] = [name, "mm", "assumed"]; this.index.base[k] = 60; }
    // nor how the laser spot is filled: evenly in all of them
    this.index.knobs.laser_shape = ["Laser spot, how it is filled", "", "0 even"]; this.index.base.laser_shape = 0;
    return this.index;
  },

  // Every knob the grid varies, with its values.
  axes() { return { ...this.index.zone1, ...this.index.zone2 }; },

  // The grid's own starting value of each of its knobs: the state's, as the grid has it.
  start() {
    const near = (xs, v) => xs.reduce((a, x) => (Math.abs(x - v) < Math.abs(a - v) ? x : a));
    return Object.fromEntries(Object.entries(this.axes()).map(([k, xs]) => [k, near(xs, this.index.base[k])]));
  },

  // The place [i, j] in the grid of `values` {knob: value} (any left out at its start); null if a value was not run.
  find(values) {
    const v = { ...this.start(), ...values };
    const place = (grid) => Object.entries(grid).reduce((n, [k, xs]) => {
      const i = xs.findIndex((x) => Math.abs(x - v[k]) < 1e-6 * Math.max(1, Math.abs(x)));
      return n === null || i < 0 ? null : n * xs.length + i;
    }, 0);
    const i = place(this.index.zone1), j = place(this.index.zone2);
    return i === null || j === null ? null : [i, j];
  },

  // [the macroparticles, the charge [pC], x, y, rms x, rms y [mm]] at `screen` of the run `at` ([i, j] or a state).
  stats(at, screen) {
    // a beam computed on the page has its own
    if (at.stats) return at.stats[screen];
    const s = this.index.screens, one = s.z1.indexOf(screen), two = s.z2.indexOf(screen);
    if (typeof at === "string") return one >= 0 ? this.index.states[at].stats1[one] : this.index.states[at].stats2[0][two];
    return one >= 0 ? this.index.stats1[at[0]][one] : this.index.stats2[at[0]][at[1]][two];
  },

  // {z1, z2, screens: {name: {x, y} [mm]}} of the run `at`; z1 and z2 {z, and each of the index's `envelope`}.
  async beam(at) {
    const n = typeof at === "string" ? [`state_${at}_z1`, `state_${at}_z2`] : [`z1_${at[0]}`, `z2_${at[0]}_${at[1]}`];
    const [a, b] = await Promise.all(n.map((x) => this._file(x)));
    return { z1: a.envelope, z2: b.envelope, screens: { ...a.screens, ...b.screens } };
  },

  // Fetches the runs one step of the knob `k` away from `values`, which are likely to be asked for next
  near(k, values) {
    if (navigator.connection?.saveData) return;
    const xs = this.axes()[k], i = xs.indexOf(values[k]);
    for (const v of [xs[i + 1], xs[i - 1]]) { const at = v !== undefined && this.find({ ...values, [k]: v }); if (at) this.beam(at).catch(() => {}); }
  },

  _file(name) {
    if (!this._files.has(name)) {
      const zone = name.startsWith("z2") || name.endsWith("_z2") ? "z2" : "z1", small = this.index.packed && "DecompressionStream" in globalThis;
      const p = fetch(`${this.root}${small ? `${this.index.packed}${name}.pack` : `data/${name}.bin`}`).then(async (r) => {
        if (!r.ok) throw new Error(`a stored run did not load (${r.status})`);
        return this._decode(small ? await this._unpack(r, zone) : await r.arrayBuffer(), zone);
      });
      p.catch(() => this._files.delete(name));
      this._files.set(name, p);
    }
    return this._files.get(name);
  },

  // The file as `runs.py` wrote it, from its smaller form (`export.py`'s `_packed()`): the first bytes of all the
  // envelope's numbers, then the second ones..., the same of the macroparticles', and all that compressed
  async _unpack(r, zone) {
    const a = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()), o = new Uint8Array(a.length);
    const m = this.index.points[zone] * this.index.envelope.length, n = (a.length - 4 * m) / 2;
    for (let k = 0; k < 4; k++) for (let i = 0; i < m; i++) o[4 * i + k] = a[k * m + i];
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) o[4 * m + 2 * i + k] = a[4 * m + k * n + i];
    return o.buffer;
  },

  _decode(buffer, zone) {
    const d = this.index, n = d.points[zone], [lo, hi] = d.range_m[zone];
    const f = new Float32Array(buffer, 0, n * d.envelope.length);
    const envelope = { z: Float32Array.from({ length: n }, (_, i) => lo + (hi - lo) * i / (n - 1)) };
    d.envelope.forEach((k, i) => { envelope[k] = f.subarray(i * n, (i + 1) * n); });
    const q = new Int16Array(buffer, f.byteLength), screens = {};
    d.screens[zone].forEach((s, i) => {
      const at = (o) => q.subarray((2 * i + o) * d.particles, (2 * i + o + 1) * d.particles);
      const x = at(0), y = at(1), keep = [];
      for (let k = 0; k < x.length; k++) if (x[k] !== d.lost) keep.push(k);
      screens[s] = { x: Float32Array.from(keep, (k) => x[k] * d.unit_mm), y: Float32Array.from(keep, (k) => y[k] * d.unit_mm) };
    });
    return { envelope, screens };
  },
};
