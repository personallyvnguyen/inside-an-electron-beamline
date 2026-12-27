// The stored runs with all six values of each macroparticle (`runs.py`, the packed format), and the beam at any place.
// A beam is {z1, z2, screens: {name: {id, x, y, xp, yp, dt, dk}}, stats: {name: {rms_x_mm, ...}}, live}: from a stored
// run of RF-Track, or from ../live/ for a setting that was not run. Lost macroparticles are left out; a column that was
// kept for the first ones only holds NaN for the others.

import { Flight, START_M } from "./carry.js";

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
        screens[s] = { id: Float32Array.from(id) }; for (const [k, u] of Object.entries(d.particle)) { const from = c[k], to = screens[s][SHORT[k]] = new Float32Array(id.length); for (let i = 0; i < id.length; i++) to[i] = id[i] < from.length ? from[id[i]] * u : NaN; }
      }
      return { envelope, screens };
    });
  }
}

// What ../live/ gives, in the same form
export function fromLive(r) {
  const screens = {}; for (const [n, s] of Object.entries(r.screens)) { const m = (a) => { let q = 0; for (const v of a) q += v / a.length; return a.map((v) => v - q); }; if (s.x_mm.length) screens[n] = { id: s.id, x: s.x_mm, y: s.y_mm, xp: s.xp_mrad, yp: s.yp_mrad, dt: m(s.t_ps), dk: m(s.k_kev) }; }
  return { z1: r.z1, z2: r.z2, screens, stats: r.stats, planes: r.planes, live: true, seconds: r.seconds };
}

// The beam at any place: `numbers(z)`, and the macroparticles there
export class Way {
  constructor(beam, where) {
    this.beam = beam; const zones = [beam.z1, beam.z2].filter(Boolean), names = Object.keys(beam.screens).filter((n) => beam.screens[n].x.length > 9).sort((a, b) => where[a] - where[b]);
    this.keys = Object.keys(zones[0]).filter((k) => k !== "z" && zones[0][k]?.length); this.line = Object.fromEntries(["z", ...this.keys].map((k) => [k, Float32Array.from(zones.flatMap((z) => Array.from(z[k])))]));
    this.names = names; this.where = where;
  }
  // {name, z, full: all that is there, x, y, ...: only those that are at every screen}: made when first asked for
  get stops() {
    if (this._stops) return this._stops; const { beam, where, names } = this;
    // only macroparticles that are at every screen can be followed from one to the next
    // (a table for each screen: where the macroparticle of a number is; numbers are whole and from 0)
    const first = beam.screens[names[0]]?.id || []; let most = 0; for (const n of names) for (const i of beam.screens[n].id) if (i > most) most = i;
    const tables = names.map((n) => { const t = new Int32Array(most + 1).fill(-1), id = beam.screens[n].id; for (let i = 0; i < id.length; i++) t[id[i]] = i; return t; }), all = []; for (const i of first) if (tables.every((t) => t[i] >= 0)) all.push(i);
    return this._stops = names.map((name, j) => { const s = beam.screens[name], t = tables[j], out = { name, z: where[name], full: s }; for (const k of ["x", "y", "xp", "yp", "dt", "dk"]) { const o = out[k] = new Float32Array(all.length), v = s[k]; for (let i = 0; i < o.length; i++) o[i] = v[t[all[i]]]; } return out; });
  }
  set stops(v) { this._stops = v; }
  numbers(z) {
    const w = this.line, n = w.z.length; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (w.z[m] <= z) a = m; else b = m; }
    const t = clamp((z - w.z[a]) / (w.z[b] - w.z[a] || 1), 0, 1); return Object.fromEntries(this.keys.map((k) => [k, mix(w[k][a], w[k][b], t)]));
  }
  near(z) { return this.stops.reduce((a, s) => Math.abs(s.z - z) < Math.abs(a.z - z) ? s : a, this.stops[0]); }
  // Every macroparticle at `z`: {x, y, raw: {x, y, xp, yp, dt, dk}, exact: the screen's name where it is one, how}. `how`:
  // "screen"; "planes": between two of the 96 places where the tracker kept them; "carried": from YAG4 by the magnets'
  // formulas (carry.js); "straight": in straight flight from the nearest screen, until the tracker has run
  at(z) {
    const S = this.stops, here = S.find((s) => Math.abs(s.z - z) < 0.012), done = (raw, how, from) => ({ x: raw.x, y: raw.y, raw, exact: how === "screen" ? here.name : null, how, from: from || here });
    if (here) return done(here.full, "screen"); const last = S.find((s) => s.name === "YAG4");
    if (z > START_M && last) { this.flight ||= new Flight(last.full, this.beam.stats.YAG4.energy_mev, this.beam.values || {}); return done(this.flight.to(z).now(), "carried", last); }
    const p = this.beam.planes; if (p) return done(between(p, z), "planes", S.filter((s) => s.z < z).pop() || S[0]);
    const s = S.filter((q) => q.z < z).pop() || S[0], d = z - s.z, f = s.full, q = this.numbers(z), k = (v, m, r) => { let a = 0, c = 0, n = 0; for (const x of v) if (x === x) { a += x; c += x * x; n++; } a /= n; const w = Math.sqrt(c / n - a * a) || 1; return v.map((x) => m + (x - a) / w * r); };
    // held at the size and place the run's envelope has here
    return done({ ...f, x: k(f.x.map((v, i) => f.xp[i] === f.xp[i] ? v + f.xp[i] * d : NaN), q.x_mm, q.rms_x_mm), y: k(f.y.map((v, i) => f.yp[i] === f.yp[i] ? v + f.yp[i] * d : NaN), q.y_mm, q.rms_y_mm) }, "straight", s);
  }
}

// Between two kept places: a curve with the right place and angle at both ends
export function between({ z: Z, all, n }, z) {
  let i = 0; while (i < Z.length - 2 && Z[i + 1] <= z) i++; const a = i * 6 * n, b = a + 6 * n, d = Z[i + 1] - Z[i], t = clamp((z - Z[i]) / d, 0, 1), u = t * t, w = u * t, h = [2 * w - 3 * u + 1, (w - 2 * u + t) * d, 3 * u - 2 * w, (w - u) * d], out = Object.fromEntries(["x", "y", "xp", "yp", "dt", "dk"].map((k) => [k, new Float32Array(n)]));
  for (let j = 0; j < n; j++) { const p = a + 6 * j, q = b + 6 * j; for (const [k, c] of [["x", 0], ["y", 1]]) out[k][j] = h[0] * all[p + c] + h[1] * all[p + c + 2] + h[2] * all[q + c] + h[3] * all[q + c + 2]; out.xp[j] = mix(all[p + 2], all[q + 2], t); out.yp[j] = mix(all[p + 3], all[q + 3], t); out.dt[j] = mix(all[p + 4], all[q + 4], t); out.dk[j] = mix(all[p + 5], all[q + 5], t); }
  return out;
}

// On the way from one computed beam to the next, `k` from 0 to 1: every macroparticle between its places in both
export class Mix {
  constructor(a, b, k) { this.a = a instanceof Mix && a.a instanceof Mix ? a.b : a; this.b = b; this.k = k; }
  numbers(z) { const p = this.a.numbers(z), q = this.b.numbers(z); return Object.fromEntries(Object.keys(q).map((n) => [n, mix(p[n] ?? q[n], q[n], this.k)])); }
  at(z) { const p = this.a.at(z), q = this.b.at(z); if (p.x.length !== q.x.length) return q; const raw = {}; for (const c of ["x", "y", "xp", "yp", "dt", "dk"]) raw[c] = q.raw[c].map((v, i) => mix(p.raw[c][i], v, this.k)); return { ...q, x: raw.x, y: raw.y, raw }; }
}
