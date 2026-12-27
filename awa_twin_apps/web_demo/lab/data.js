// The stored runs with all six values of each macroparticle (`runs.py`, the packed format), and the beam at any place.
// A beam is {z1, z2, screens: {name: {id, x, y, xp, yp, dt, dk}}, stats: {name: {rms_x_mm, ...}}, live}: from a stored
// run of RF-Track, or from ../live/ for a setting that was not run. Lost macroparticles are left out; a column that was
// kept for the first ones only holds NaN for the others.

const SHORT = { x_mm: "x", y_mm: "y", xp_mrad: "xp", yp_mrad: "yp", t_ps: "dt", k_kev: "dk" };
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

async function unpack(buffer) {
  if (new DataView(buffer).getUint16(0) !== 0x1f8b) return new Uint8Array(buffer); // the server has already done it
  return new Uint8Array(await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}

export class Data {
  constructor(root) { this.root = root; this.files = new Map(); }
  async open() {
    const r = await fetch(`${this.root}index.json`); if (!r.ok) throw new Error(`the stored results did not load (${r.status})`);
    this.index = await r.json();
    // runs stored before export.py's middles(): a corrector's and a quadrupole's place was where it begins
    if (this.index.z_is !== "middle") { for (const e of this.index.elements) if (e.kind === "corrector" || e.kind === "quadrupole") e.z_m += e.width_m / 2; this.index.z_is = "middle"; }
    this.axes = { ...this.index.zone1, ...this.index.zone2 };
    this.where = Object.fromEntries(this.index.elements.map((e) => [e.name, e.z_m])); this.stops = [...this.index.screens.z1, ...this.index.screens.z2]; this.end = this.where[this.stops[this.stops.length - 1]]; return this;
  }
  start() { return Object.fromEntries(Object.entries(this.axes).map(([k, xs]) => [k, xs.reduce((a, x) => Math.abs(x - this.index.base[k]) < Math.abs(a - this.index.base[k]) ? x : a)])); }
  // Which stored run has `values` {knob: value}; null where none has
  find(values) {
    const same = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a)); for (const [k, v] of Object.entries(values)) if (!this.axes[k] && !same(v, this.index.base[k])) return null;
    const v = { ...this.start(), ...values }, place = (grid) => Object.entries(grid).reduce((n, [k, xs]) => { const i = xs.findIndex((x) => same(x, v[k])); return n === null || i < 0 ? null : n * xs.length + i; }, 0), i = place(this.index.zone1), j = place(this.index.zone2);
    return i === null || j === null ? null : [i, j];
  }
  async beam([i, j]) {
    const last = Object.values(this.index.zone2).pop().length, [a, b] = await Promise.all([this._file(`z1_${i}`, "z1", 1), this._file(`z2_${i}_${Math.floor(j / last)}`, "z2", last)]), one = a[0], two = b[j % last];
    const s = this.index, name = (row) => Object.fromEntries(s.stats.map((k, n) => [k, row[n]])), stats = {}; s.screens.z1.forEach((n, k) => { stats[n] = name(s.stats1[i][k]); }); s.screens.z2.forEach((n, k) => { stats[n] = name(s.stats2[i][j][k]); });
    return { z1: one.envelope, z2: two.envelope, screens: { ...one.screens, ...two.screens }, stats };
  }
  _file(name, zone, runs) {
    if (!this.files.has(name)) {
      const p = fetch(`${this.root}${name}.bin`).then(async (r) => { if (!r.ok) throw new Error(`a stored run did not load (${r.status})`); return this._decode(await unpack(await r.arrayBuffer()), zone, runs); });
      p.catch(() => this.files.delete(name)); this.files.set(name, p); if (this.files.size > 60) this.files.delete(this.files.keys().next().value);
    }
    return this.files.get(name);
  }
  _decode(b, zone, runs) {
    const d = this.index, half = b.length / 2, q = new Uint16Array(half), n = half / runs, m = runs >> 1, points = d.points[zone], [lo, hi] = d.range_m[zone]; for (let i = 0; i < half; i++) q[i] = b[i] | (b[half + i] << 8);
    for (let r = 0; r < runs; r++) if (r !== m) for (let i = 0; i < n; i++) q[r * n + i] += q[m * n + i];
    const v = new Int16Array(q.buffer);
    return Array.from({ length: runs }, (_, r) => {
      let o = r * n; const envelope = { z: Float32Array.from({ length: points }, (_, i) => lo + (hi - lo) * i / (points - 1)) }, screens = {};
      for (const [k, u] of Object.entries(d.envelope)) { envelope[k] = Float32Array.from(v.subarray(o, o + points), (x) => x * u); o += points; }
      for (const s of d.screens[zone]) {
        const c = {}; for (const k of Object.keys(d.particle)) { c[k] = v.subarray(o, o + d.counts[k]); o += d.counts[k]; }
        const id = []; for (let i = 0; i < c.x_mm.length; i++) if (c.x_mm[i] !== d.lost) id.push(i);
        screens[s] = { id: Float32Array.from(id) }; for (const [k, u] of Object.entries(d.particle)) screens[s][SHORT[k]] = Float32Array.from(id, (i) => i < c[k].length ? c[k][i] * u : NaN);
      }
      return { envelope, screens };
    });
  }
}

// What ../live/ gives, in the same form
export function fromLive(r) {
  const screens = {}; for (const [n, s] of Object.entries(r.screens)) { const m = (a) => { let q = 0; for (const v of a) q += v / a.length; return a.map((v) => v - q); }; if (s.x_mm.length) screens[n] = { id: s.id, x: s.x_mm, y: s.y_mm, xp: s.xp_mrad, yp: s.yp_mrad, dt: m(s.t_ps), dk: m(s.k_kev) }; }
  return { z1: r.z1, z2: r.z2, screens, stats: r.stats, live: true, seconds: r.seconds };
}

// The beam at any place: `numbers(z)`, and the macroparticles there
export class Way {
  constructor(beam, where) {
    this.beam = beam; const zones = [beam.z1, beam.z2].filter(Boolean), names = Object.keys(beam.screens).filter((n) => beam.screens[n].x.length > 9).sort((a, b) => where[a] - where[b]);
    this.keys = Object.keys(zones[0]).filter((k) => k !== "z" && zones[0][k]?.length); this.line = Object.fromEntries(["z", ...this.keys].map((k) => [k, Float32Array.from(zones.flatMap((z) => Array.from(z[k])))]));
    // only macroparticles that are at every screen can be followed from one to the next
    const sets = names.map((n) => new Set(beam.screens[n].id)), all = Array.from(beam.screens[names[0]]?.id || []).filter((i) => sets.every((s) => s.has(i)));
    this.stops = names.map((name) => { const s = beam.screens[name], at = new Map(Array.from(s.id, (k, i) => [k, i])), pick = all.map((k) => at.get(k)), out = { name, z: where[name], full: s }; for (const k of ["x", "y", "xp", "yp", "dt", "dk"]) out[k] = Float32Array.from(pick, (i) => s[k][i]); for (const k of ["x", "y"]) out[`u${k}`] = unit(out[k]); return out; });
    this.angle = this.stops.slice(1).map((b, i) => ["ux", "uy"].map((k) => { let c = 0; const a = this.stops[i][k]; for (let j = 0; j < a.length; j++) c += a[j] * b[k][j] / a.length; return Math.min(Math.acos(clamp(c, -1, 1)), 0.94 * Math.PI); }));
  }
  numbers(z) {
    const w = this.line, n = w.z.length; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (w.z[m] <= z) a = m; else b = m; }
    const t = clamp((z - w.z[a]) / (w.z[b] - w.z[a] || 1), 0, 1); return Object.fromEntries(this.keys.map((k) => [k, mix(w[k][a], w[k][b], t)]));
  }
  near(z) { return this.stops.reduce((a, s) => Math.abs(s.z - z) < Math.abs(a.z - z) ? s : a, this.stops[0]); }
  // {x, y [mm], exact: the screen's name where it is one, dt, dk, xp, yp of the screen it is or that comes before}
  at(z) {
    const S = this.stops, here = S.find((s) => Math.abs(s.z - z) < 0.012); if (here) return { x: here.full.x, y: here.full.y, raw: here.full, exact: here.name, from: here };
    let i = 0; while (i < S.length - 2 && z > S[i + 1].z) i++; const a = S[i], b = S[i + 1], q = this.numbers(z), t = clamp((z - a.z) / (b.z - a.z), 0, 1), from = z < a.z ? a : z > b.z ? b : a;
    const one = (k, o, size, mid) => { const [u, v] = o < 0.02 ? [1 - t, t] : [Math.sin((1 - t) * o) / Math.sin(o), Math.sin(t * o) / Math.sin(o)], p = a[k], r = b[k], out = new Float32Array(p.length); for (let j = 0; j < p.length; j++) out[j] = mid + (u * p[j] + v * r[j]) * size; return out; };
    return { x: one("ux", this.angle[i][0], q.rms_x_mm, q.x_mm), y: one("uy", this.angle[i][1], q.rms_y_mm, q.y_mm), raw: from, exact: null, from };
  }
}
function unit(a) { let m = 0, q = 0; for (const v of a) m += v / a.length; for (const v of a) q += (v - m) ** 2 / a.length; q = Math.sqrt(q) || 1; return a.map((v) => (v - m) / q); }
