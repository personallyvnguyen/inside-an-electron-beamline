// The beam while a slider moves: at once, from stored sweeps of Pocketbeam (sweeps/, made by sweeps/make/), with no run.
//
// A sweep is one setting over its whole range with everything else at the start. Its 2,000 electrons at 96 places up to YAG4
// are kept as a sum of a few shapes of the bunch, each with a strength over the places and over the setting (smooth between
// the 33 values that were run). So a value costs a few small products, and a place one more. Behind YAG4 nothing is stored:
// there the magnets' formulas are what the tracker itself uses (../lab/carry.js), exact while the electrons do not push each
// other there (the tracker's default, as in the twin).
//
// More than one setting changed: the electrons of the nearest beam that was computed, moved by what the sweeps say. That is
// an estimate, and it says so: `beam.how` is "stored" (one sweep; its measured error in `beam.error`) or "estimate".
import { Beam } from "../beams.js";
import { Way, between, fromLive } from "../lab/data.js";
import { Flight, START_M, behind } from "../lab/carry.js";
import { calmed } from "../scale.js";

const LOG = ["rms_x_mm", "rms_y_mm", "emit_x_um", "emit_y_um", "length_ps", "spread_kev", "energy_mev"];
const LINE = ["rms_x_mm", "rms_y_mm", "x_mm", "y_mm", "energy_mev", "emit_x_um", "emit_y_um", "length_ps", "spread_kev", "charge_pc"];
const SCREENS = ["YAG1", "YAG2", "YAG3", "YAG4"], COLUMNS = ["x", "y", "xp", "yp", "dt", "dk"], END = 17.7927, POINTS = 90;
const same = (a, b) => Math.abs(a - b) < 1e-7 * Math.max(1, Math.abs(a));

const wide = (map, v) => (map === "sqrt" ? Math.sqrt(Math.max(0, v)) : v);
const inside = (at, map, v) => { const x = wide(map, v), e = 1e-6 * (at.at(-1) - at[0]); return x >= at[0] - e && x <= at.at(-1) + e; };
// A row of a table over a setting, at `v`: a cubic through the values that were run, with the slopes stored beside them
function row(at, map, table, slopes, n, v, offset = 0) {
  const last = at.length - 1, d = at[1] - at[0], x = wide(map, v), i = Math.min(last - 1, Math.max(0, Math.floor((x - at[0]) / d))), t = (x - at[i]) / d, u = t * t, w = u * t, o = new Float32Array(n), a = offset + i * n;
  const h0 = 2 * w - 3 * u + 1, h1 = (w - 2 * u + t) * d, h2 = 3 * u - 2 * w, h3 = (w - u) * d;
  for (let k = 0; k < n; k++) o[k] = h0 * table[a + k] + h1 * slopes[a + k] + h2 * table[a + n + k] + h3 * slopes[a + n + k];
  return o;
}

// One stored sweep, unpacked
class Sweep {
  constructor(buffer) {
    const d = new DataView(buffer), size = d.getUint32(0, true), h = this.h = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
    const b = new Uint8Array(buffer, 4 + size), ends = h.at ? [h.at[0], h.at.at(-1)].map((x) => (h.map === "sqrt" ? x * x : x)) : [0, 1];
    h.wide = ends[1] - ends[0];
    let o = 0;
    for (const { name, shape, steps, of } of h.parts) {
      const n = shape.reduce((a, x) => a * x, 1), v = new Float32Array(n), q = new Int16Array(1);
      // a number's step: `steps` repeated along the axes where `of` is 1
      const stride = [];
      for (let i = of.length - 1, s = 1; i >= 0; i--) { stride[i] = of[i] === 1 ? 0 : s; s *= of[i]; }
      const at = shape.map(() => 0);
      for (let i = 0; i < n; i++) {
        q[0] = b[o + i] | (b[o + n + i] << 8);
        let s = 0;
        for (let k = 0; k < at.length; k++) s += at[k] * stride[k];
        v[i] = q[0] * steps[s];
        for (let k = at.length - 1; k >= 0 && ++at[k] === shape[k]; k--) at[k] = 0;
      }
      o += 2 * n;
      this[name] = v;
    }
    const [n, R] = h.parts.find((p) => p.name === "U").shape, RV = h.parts.find((p) => p.name === "G").shape[3 - 1], RZ = h.parts.find((p) => p.name === "UZ").shape[2], Z = h.z.length;
    Object.assign(this, { n, R, RV, RZ, Z });
    // the strengths over the places, spread out once: [column, place, shape, form over the setting]
    const K = this.K = new Float32Array(6 * Z * R * RV);
    for (let c = 0; c < 6; c++) for (let z = 0; z < Z; z++) for (let k = 0; k < RZ; k++) {
      const u = this.UZ[(c * Z + z) * RZ + k] / h.weight[z * 6 + c];
      if (u) for (let r = 0, to = (c * Z + z) * R * RV; r < R; r++) for (let a = 0, from = ((c * R + r) * RV) * RZ + k; a < RV; a++, from += RZ) K[to++] += u * this.G[from];
    }
  }
  // the values that were run are even in the setting itself, or in its root (the charge: a small beam changes fast)
  has(v) { return inside(this.h.at, this.h.map, v); }
  // The few numbers all else is made with: of the electrons, and of the line's columns
  forms(v) { return row(this.h.at, this.h.map, this.UV, this.UVd, this.RV, v); }
  lines(v) {
    const r = this.h.lines, out = new Float32Array(LINE.length * r);
    LINE.forEach((_, c) => out.set(row(this.h.at, this.h.map, this.EU, this.EUd, r, v, c * this.h.at.length * r), c * r));
    return out;
  }
  // The strengths at `v`, as if each shape were an electron: {z, all, n: shapes}, what between() and calmed() work on
  shapes(v) {
    const f = this.forms(v), { K, Z, R, RV } = this, all = new Float32Array(Z * R * 6);
    for (let c = 0, from = 0; c < 6; c++) for (let z = 0; z < Z; z++) for (let r = 0; r < R; r++) { let s = 0; for (let a = 0; a < RV; a++) s += K[from++] * f[a]; all[(z * R + r) * 6 + c] = s; }
    return { z: Float32Array.from(this.h.z), all, n: R };
  }
  // The line's numbers at `v`, up to YAG4, with logarithms in place of those of LOG
  line(v) {
    const r = this.h.lines, m = this.h.points, out = {}, f = this.lines(v);
    LINE.forEach((name, c) => {
      const o = out[name] = new Float32Array(m);
      for (let k = 0; k < r; k++) for (let i = 0, from = (c * r + k) * m; i < m; i++) o[i] += f[c * r + k] * this.EV[from + i];
    });
    return out;
  }
}

// Three settings against each other, with everything else at the start: the same, only that its few numbers come from a small
// product of three rows, one of each setting. A value is [v, v, v]
class Grid extends Sweep {
  has(v) { return v.every((x, i) => inside(this.h.axes[i], this.h.maps[i], x)); }
  _product(v, core, rows) {
    const shape = this.h.parts.find((p) => p.name === core).shape, [A, B, C, n] = shape, [a, b, c] = v.map((x, i) => row(this.h.axes[i], this.h.maps[i], this[rows + i], this[`${rows}${i}d`], shape[i], x)), t = this[core], o = new Float32Array(n);
    for (let i = 0, k = 0; i < A; i++) for (let j = 0; j < B; j++) for (let l = 0; l < C; l++) { const w = a[i] * b[j] * c[l]; for (let f = 0; f < n; f++) o[f] += w * t[k++]; }
    return o;
  }
  forms(v) { return this._product(v, "VC", "B"); }
  lines(v) { return this._product(v, "EC", "F"); }
}

// Behind YAG4: every electron to the two screens, and the line's numbers from every fourth one, put right at YAG4 and at both
// screens by what all of them give there. Adds the two screens and their stats; returns the line
function behindYag4(screens, stats, back, where) {
  const four = screens.YAG4, at = stats.YAG4, n = four.x.length, all = new Flight(four, at.energy_mev, back), some = new Flight(Object.fromEntries(Object.entries(four).map(([k, v]) => [k, v.filter((_, i) => i % 4 === 0)])), at.energy_mev, back);
  const stops = [START_M, where.YAG5, where.YAG7], whole = stops.map((z) => all.to(z).numbers(at.charge_pc)), RMS = LINE.filter((k) => /rms|emit|length|spread/.test(k)), first = Object.fromEntries(LINE.map((k) => [k, at[k] / (whole[0]?.[k] || 1)]));
  // the numbers of these electrons begin as the line's do at YAG4
  for (const w of whole) if (w) for (const k of RMS) if (first[k] > 0.8 && first[k] < 1.25) w[k] *= first[k];
  ["YAG5", "YAG7"].forEach((name, i) => {
    const q = all.to(stops[i + 1]).now(), here = [];
    q.x.forEach((v, j) => v === v && here.push(j));
    screens[name] = here.length === n ? q : Object.fromEntries(Object.entries(q).map(([k, v]) => [k, Float32Array.from(here, (j) => v[j])]));
    stats[name] = { macroparticles: here.length, ...(whole[i + 1] || Object.fromEntries(LINE.map((k) => [k, 0]))) };
  });
  const few = stops.map((z) => some.to(z).numbers(at.charge_pc)), z = Float32Array.from({ length: POINTS }, (_, i) => START_M + (END - START_M) * i / (POINTS - 1)), out = { z };
  for (const k of LINE) out[k] = new Float32Array(POINTS);
  some.to(START_M);
  for (let i = 0; i < POINTS; i = i < POINTS - 1 ? Math.min(i + 2, POINTS - 1) : POINTS) {
    const q = some.to(z[i]).numbers(at.charge_pc), j = z[i] < stops[1] ? 0 : 1, t = Math.min(1, (z[i] - stops[j]) / (stops[j + 1] - stops[j]));
    if (!q) continue;
    for (const k of LINE) {
      const put = (w, f) => (!w || !f ? (RMS.includes(k) ? 1 : 0) : RMS.includes(k) ? w[k] / (f[k] || 1) : w[k] - f[k]), a = put(whole[j], few[j]), b = put(whole[j + 1], few[j + 1]), r = a + (b - a) * t;
      out[k][i] = RMS.includes(k) ? q[k] * r : q[k] + r;
    }
  }
  for (let i = 1; i < POINTS - 1; i += 2) for (const k of LINE) out[k][i] = (out[k][i - 1] + out[k][i + 1]) / 2;
  return out;
}

// Its electrons are a sum: of what a computed beam has (`ground`, planes), and of sweeps, each {sweep, planes, by: 1 or -1}
class SlideWay extends Way {
  constructor(beam, where, sum, n) { super(beam, where); this.sum = sum; this.n = n; }
  at(z) {
    if (z > START_M + 1e-9) return super.at(z);
    const raw = this.raw(z);
    return { x: raw.x, y: raw.y, raw, exact: null, how: "planes", from: null };
  }
  raw(z) {
    const { n } = this, out = Object.fromEntries(COLUMNS.map((c) => [c, new Float32Array(n)]));
    for (const { sweep, planes, by } of this.sum) {
      const s = between(planes, z), R = planes.n;
      for (const c of COLUMNS) {
        const o = out[c], f = s[c];
        if (!sweep) { for (let i = 0; i < n; i++) o[i] += by * f[i]; continue; }
        const U = sweep.U;
        for (let i = 0, k = 0; i < n; i++) { let q = 0; for (let r = 0; r < R; r++) q += U[k++] * f[r]; o[i] += by * q; }
      }
    }
    return out;
  }
}

class SlideBeam extends Beam {
  constructor(all, way, n, more) { super(all, [way], 0, [], {}, true); Object.assign(this, { n, instant: true }, more); }
  _dots() { return this.ways; }
}

export class Slide {
  // `beams`: the page's Beams (../beams.js), whose stored runs and computed beams are the ground of an estimate
  constructor(beams) { this.beams = beams; this.sweeps = new Map(); this.rough = []; this.root = new URL("sweeps/", import.meta.url); }
  async open() {
    const r = await fetch(new URL("sweeps.json", this.root));
    if (!r.ok) throw new Error(`the stored sweeps did not load (${r.status})`);
    this.list = await r.json();
    return this;
  }
  has(name) { return Boolean(this.list?.sweeps[name]); }
  // Loads the sweep of `knob`; the others that a setting needs are loaded when it is asked for
  take(knob) {
    if (!this.has(knob)) return Promise.resolve(null);
    if (!this.sweeps.has(knob)) {
      const p = fetch(new URL(`${knob}.pack?v=${this.list.sweeps[knob].v}`, this.root)).then(async (r) => {
        if (!r.ok) throw new Error(`the sweep of ${knob} did not load (${r.status})`);
        const b = await r.arrayBuffer(), packed = new DataView(b).getUint16(0) === 0x1f8b;
        const s = new (this.list.sweeps[knob].knobs ? Grid : Sweep)(packed ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b);
        this.sweeps.set(knob, s);
        return s;
      });
      p.catch(() => this.sweeps.delete(knob));
      this.sweeps.set(knob, p);
    }
    return Promise.resolve(this.sweeps.get(knob));
  }
  _start(k) { return this.list.start[k] ?? this.beams.data.index.base[k]; }

  // The grid that holds at least two of the settings `changed`: [its name, the knobs of its three axes], or null
  _grid(changed) { for (const [name, { knobs }] of Object.entries(this.list.sweeps)) if (knobs && knobs.filter((k) => changed.includes(k)).length > 1) return [name, knobs]; return null; }
  // Loads what now() lacks for `values`; false when there is nothing to load
  need(values) {
    const changed = Object.keys(values).filter((k) => !behind(k) && !same(values[k], this._start(k))), grid = this._grid(changed);
    const lack = [...changed.filter((k) => !grid?.[1].includes(k)), ...(grid ? [grid[0]] : [])].filter((k) => this.has(k) && !(this.sweeps.get(k) instanceof Sweep));
    return lack.length ? Promise.all(lack.map((k) => this.take(k))) : false;
  }
  // What the stored runs say of a front: a sum of [sweep or grid, value, how often]; null where they say nothing
  _terms(front) {
    const at = (k) => front[k] ?? this._start(k), changed = Object.keys(front).filter((k) => !same(front[k], this._start(k))), out = [], grid = this._grid(changed);
    let rest = changed;
    const take = (name, v, by) => {
      if (!this.has(name)) return false;
      const s = this.sweeps.get(name);
      if (!(s instanceof Sweep)) { this.take(name); return false; }
      if (!s.has(v)) return false;
      out.push([s, v, by]);
      return true;
    };
    if (grid && take(grid[0], grid[1].map(at), 1)) rest = changed.filter((k) => !grid[1].includes(k));
    else { const first = changed[0] || "SolM_current"; if (!take(first, at(first), 1)) return null; rest = changed.slice(1); }
    for (const k of rest) if (!take(k, at(k), 1) || !take(k, this._start(k), -1)) return null;
    return out;
  }

  // The beam at `values` now, or null: what it needs is not there yet, or not stored
  now(values) {
    if (!this.list) return null;
    const front = {}, back = {};
    for (const [k, v] of Object.entries(values)) (behind(k) ? back : front)[k] = v;
    let terms = this._terms(front), ground = null;
    if (!terms) return null;
    if (terms.length > 1) {
      ground = this._ground(front);
      const was = ground && this._terms(ground.front);
      if (!was) ground = null;
      else {
        const all = new Map();
        for (const [list, sign] of [[terms, 1], [was, -1]]) for (const [s, v, by] of list) { const key = `${s.h.knob || "grid"}${v}`, t = all.get(key) || [s, v, 0]; t[2] += sign * by; all.set(key, t); }
        terms = [...all.values()].filter((t) => t[2]);
      }
    }
    return this._made(terms, ground, back, values);
  }
  _differ(a, b) { return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !same(a[k] ?? this._start(k), b[k] ?? this._start(k))); }
  // The computed beam that is nearest: each setting's way as a part of its sweep's range, only over settings with a sweep
  _ground(front) {
    let best = null;
    const near = (f, beam) => {
      let far = 0;
      for (const k of this._differ(front, f)) { if (!this.has(k)) return; const h = this.sweeps.get(k).h; far += h ? Math.abs((front[k] ?? this._start(k)) - (f[k] ?? this._start(k))) / Math.abs(h.wide) : 1; }
      if (!best || far < best.far) best = { front: f, beam, far };
    };
    for (const [key, b] of this.beams.live) if (b.planes) near({ ...this.beams.data.start(), ...Object.fromEntries(JSON.parse(key)) }, b);
    for (const { front: f, beam } of this.rough) near(f, beam);
    return best;
  }
  // A coarse run made while the slider moves: ground for the next estimates, never an answer
  lay(values, r) { this.rough.push({ front: Object.fromEntries(Object.entries(values).filter(([k]) => !behind(k))), beam: fromLive(r) }); if (this.rough.length > 6) this.rough.shift(); }

  _made(terms, ground, back, values) {
    const cavities = this.beams.cavities, sum = terms.map(([sweep, v, by]) => ({ sweep, planes: calmed(sweep.shapes(v), cavities), by })), m = 160, z1 = { z: Float32Array.from({ length: m }, (_, i) => START_M * i / (m - 1)) }, base = ground?.beam, n = base ? base.planes.n : terms[0][0].n;
    if (terms.some(([s]) => s.n !== n)) return null;
    if (base) { base.calm ||= calmed(base.planes, cavities); sum.push({ planes: base.calm, by: 1 }); }
    // sizes and the charge go by ratios, places by differences
    const lines = terms.map(([s, v]) => s.line(v)), charge = (v) => Math.log(Math.max(1e-6, v));
    for (const k of LINE) {
      const o = z1[k] = new Float32Array(m), log = LOG.includes(k), q = k === "charge_pc";
      terms.forEach(([, , by], j) => { const l = lines[j][k]; for (let i = 0; i < m; i++) o[i] += by * (q ? charge(l[i]) : l[i]); });
      for (let i = 0; i < m; i++) o[i] = log || q ? Math.exp(o[i]) * (base ? base.z1[k][i] : 1) : o[i] + (base ? base.z1[k][i] : 0);
    }
    const where = this.beams.data.where, way = new SlideWay({ z1, screens: {}, stats: {}, values: back }, where, sum, n), id = Uint32Array.from({ length: n }, (_, i) => i), screens = {}, stats = {};
    const lost = ground && ground.beam.screens.YAG4.x.length < n, seen = (name) => this._screen(way.raw(Math.min(where[name], START_M)), stats[name], id, lost);
    for (const name of SCREENS) stats[name] = { macroparticles: n, ...way.numbers(where[name]) };
    screens.YAG4 = seen("YAG4");
    const z2 = behindYag4(screens, stats, back, where), whole = new SlideWay({ z1, z2, screens, stats, values: back }, where, sum, n);
    // the screens before are made when somebody looks
    for (const name of SCREENS.slice(0, 3)) { let s = null; Object.defineProperty(screens, name, { enumerable: true, get: () => s ||= seen(name) }); }
    const one = !ground && terms.length === 1;
    return new SlideBeam(this.beams, whole, n, { how: one ? "stored" : "estimate", error: one ? terms[0][0].h.error : null, tracker: this.list.tracker, values });
  }
  // A screen's electrons with the size and middle of the line's numbers there
  _screen(at, q, id, lost) {
    const out = { id: lost ? id.filter((i) => at.x[i] === at.x[i]) : id };
    for (const [c, mid, rms, turn] of [["x", q.x_mm, q.rms_x_mm, "xp"], ["y", q.y_mm, q.rms_y_mm, "yp"]]) {
      const v = lost ? at[c].filter((x) => x === x) : at[c];
      let s = 0, w = 0;
      for (const x of v) { s += x; w += x * x; }
      s /= v.length; w = Math.sqrt(Math.max(1e-12, w / v.length - s * s));
      const k = rms / w;
      out[c] = v.map((x) => mid + (x - s) * k);
      out[turn] = lost ? at[turn].filter((x) => x === x) : at[turn];
    }
    for (const c of ["dt", "dk"]) { const v = lost ? at[c].filter((x) => x === x) : at[c]; let s = 0; for (const x of v) s += x; s /= v.length; out[c] = v.map((x) => x - s); }
    return out;
  }
}

const PAUSE = 80, GLIDE = 150; // ms: a slider that rests so long is computed; one beam goes over into the next

// On the way from the beam that was shown, `a`, to `b`, `k` from 0 to 1: a Beam as every other for who draws it
function over(a, b, k) {
  const mix = (p, q) => p + (q - p) * k, few = new Map(), numbers = (z) => { const p = a.numbers(z), q = b.numbers(z); return Object.fromEntries(Object.keys(q).map((n) => [n, mix(p[n] ?? q[n], q[n])])); };
  const zone = (z) => { const o = { z: z.z }; for (const n of LINE) if (z[n]) o[n] = new Float32Array(z.z.length); z.z.forEach((x, i) => { const q = numbers(x); for (const n of LINE) if (o[n]) o[n][i] = q[n]; }); return o; };
  const from = b.ways[b.t > 0.5 ? 1 : 0].beam, z1 = zone(from.z1), z2 = zone(from.z2), line = Object.fromEntries(["z", ...LINE].map((n) => [n, Float32Array.from([...z1[n], ...z2[n]])]));
  return Object.assign(Object.create(b), {
    ways: [Object.assign(Object.create(b.ways[0]), { beam: { ...from, z1, z2 }, line })], t: 0, over: true, numbers, last: null, _clock: null, line: () => line,
    stats: Object.fromEntries(Object.entries(b.stats).map(([s, q]) => [s, Object.fromEntries(Object.entries(q).map(([n, v]) => [n, mix(a.stats[s]?.[n] ?? v, v)]))])),
    at(z) {
      if (few.has(z)) return few.get(z);
      const p = a.at(z), q = b.at(z), alike = p.x.length === q.x.length, n = numbers(z), o = { numbers: n };
      if (alike) for (const c of COLUMNS) { const u = p[c], w = q[c]; o[c] = w.map((v, i) => mix(u[i], v)); }
      else { Object.assign(o, q); for (const [c, m, s] of [["x", "x_mm", "rms_x_mm"], ["y", "y_mm", "rms_y_mm"]]) { const r = n[s] / (q.numbers[s] || 1), was = q.numbers[m]; o[c] = q[c].map((v) => n[m] + (v - was) * r); } }
      few.clear(); few.set(z, o);
      return o;
    },
  });
}

/** What live.js calls follow(). `answer(beam, {how, error, ms, values})`: how is "estimate" (of this moment) or "computed" */
export class Follow {
  constructor(run, beams, answer, { working = () => {}, failed = () => {} } = {}) {
    Object.assign(this, { run, beams, answer, working, failed, turn: 0, shown: null, job: null, slide: new Slide(beams) });
    this.ready = this.slide.open().catch((e) => { console.warn("no instant answers:", e.message); });
  }
  // A slider is touched: what it needs is fetched before it has moved far
  take(knob) { return this.ready.then(() => this.slide.take(knob)).catch(() => null); }
  get busy() { return Boolean(this.job); }

  // The slider moved to `values` {knob: value}: true when an answer was there at once
  move(values) {
    const turn = this._next(), began = performance.now(), front = this.beams.key(values), at = this.beams.key(this.beams.data.start());
    // what is set only behind YAG4 is exact on any beam that is known
    if (front === at || this.beams.live.has(front)) { this.beams.at(values, true).then((b) => { if (b && turn === this.turn) this._give(b, { how: "computed", values, began }); }); this._pause(values, turn); return true; }
    const beam = this.slide.now(values);
    if (beam) {
      this._give(beam, { how: "estimate", error: beam.error, values, began });
      if (beam.how === "estimate") this._chase(values);
    } else if (!this._later(values, turn, began)) this.beams.at(values, true).then((b) => { if (b && turn === this.turn) this._give(b, { how: "estimate", values, began }); });
    this._pause(values, turn);
    return Boolean(beam);
  }
  // More than one setting off the start: coarse runs go along, each finished one is nearer ground for the estimates
  async _chase(values) {
    this.next = values;
    if (this.chasing) return;
    this.chasing = true;
    try {
      while (this.next) {
        const now = this.next;
        this.next = null;
        this.slide.lay(now, await this.run(now, { particles: 2000, rough: true, planes: true, worker: 31 }));
        if (this.shown?.about.how === "estimate" && this.next) { const values = this.shown.about.values, beam = this.slide.now(values); if (beam) this._give(beam, { how: "estimate", error: beam.error, values, began: performance.now() }); }
      }
    } catch (e) { if (e.name !== "AbortError") console.warn(e.message); }
    this.chasing = false;
  }
  _pause(values, turn) { this.late = setTimeout(() => { if (turn === this.turn) this._whole(values, turn); }, PAUSE); }

  // Let go, or typed: the estimate at once, and the run as soon as it is through
  async rest(values) {
    const turn = this._next(), began = performance.now();
    if (!this.beams.known(values)) { const beam = this.slide.now(values); if (beam) this._give(beam, { how: "estimate", error: beam.error, values, began }); else this._later(values, turn, began); }
    return this._whole(values, turn);
  }
  // The sweeps are still on their way: the answer comes with them, unless the run is there first
  _later(values, turn, began) {
    const p = this.slide.list ? this.slide.need(values) : this.ready.then(() => this.slide.need(values));
    if (p) p.then(() => { const b = turn === this.turn && this.shown?.about.values !== values && this.slide.now(values); if (b) this._give(b, { how: "estimate", error: b.error, values, began }); }).catch((e) => console.warn(e.message));
    return Boolean(p);
  }
  _next() { clearTimeout(this.late); this.job?.cancel(); this.job = null; return ++this.turn; }

  async _whole(values, turn) {
    const began = performance.now();
    if (!this.beams.known(values)) {
      this.beams.hush();
      this.working(0);
      const job = this.job = this.run(values, { particles: 2000, planes: true }, ({ progress }) => { if (turn === this.turn) this.working(progress); });
      try { this.beams.keep(values, await job); } catch (e) { if (turn === this.turn) { this.working(null); if (e.name !== "AbortError") this.failed(e); } return; } finally { if (this.job === job) this.job = null; }
      if (turn !== this.turn) return;
    }
    const beam = await this.beams.at(values, false);
    if (turn !== this.turn) return;
    if (beam) this._give(beam, { how: "computed", values, began }); else this.failed(new Error("Almost no electron gets through at this setting."));
    this.working(null);
  }

  // Shown now; where the kind of answer changes, it goes over within GLIDE instead of jumping
  _give(beam, about) {
    const kind = beam.instant ? "estimate" : `${about.how}${beam.live}`, was = this.shown;
    if (was && was.kind !== kind && was.beam.arrives && beam.arrives && !matchMedia("(prefers-reduced-motion: reduce)").matches) this.glide = { from: was.beam, began: performance.now() };
    this.shown = { beam, kind, about };
    about.ms = performance.now() - about.began;
    this._tell();
  }
  _tell() {
    const { beam, about } = this.shown, g = this.glide, k = g ? (performance.now() - g.began) / GLIDE : 1;
    if (k >= 1) { this.glide = null; this.answer(beam, about); return; }
    this.answer(over(g.from, beam, k * k * (3 - 2 * k)), about);
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => { if (this.glide) this._tell(); });
  }
  // A beam shown by the page itself (the first one): the next answer goes over from it
  from(beam) { this.shown = { beam, kind: "", about: {} }; }
}
