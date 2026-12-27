// The beam while a slider moves: at once, from stored sweeps of Pocketbeam (sweeps/, made by sweeps/make/), with no run.
//
// A sweep is one setting over its whole range with everything else at the start. Its 2,000 electrons at 96 places up to YAG4
// are kept as a sum of a few shapes of the bunch, each with a strength over the places and over the setting (smooth between
// the 33 values that were run). So a value costs a few small products, and a place one more. Behind YAG4 nothing is stored:
// there the magnets' formulas are what the tracker itself uses (../lab/carry.js), exact while the electrons do not push each
// other there (the tracker's default, as in the twin).
//
// Shown only where it is known to be right: one setting before YAG4 away from the start, and its measured error under LIMIT
// there (sweeps.json `checked`, against the runs of this tracker). Anywhere else the tracker itself runs, one run after another
// while the slider moves, and the last picture stays until the next run is there.
import { Beam } from "../beams.js";
import { Way, between } from "../lab/data.js";
import { Flight, START_M, behind } from "../lab/carry.js";
import { calmed } from "../scale.js";

const LOG = ["rms_x_mm", "rms_y_mm", "emit_x_um", "emit_y_um", "length_ps", "spread_kev", "energy_mev"];
const LINE = ["rms_x_mm", "rms_y_mm", "x_mm", "y_mm", "energy_mev", "emit_x_um", "emit_y_um", "length_ps", "spread_kev", "charge_pc"];
const SCREENS = ["YAG1", "YAG2", "YAG3", "YAG4"], COLUMNS = ["x", "y", "xp", "yp", "dt", "dk"], END = 17.7927, POINTS = 90;
const LIMIT = 5; // percent: a worse estimate is not shown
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
    const b = new Uint8Array(buffer, 4 + size);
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

// Its electrons before YAG4 come from a sweep: `planes`, the strengths of its shapes at each place
class SlideWay extends Way {
  constructor(beam, where, sweep, planes) { super(beam, where); Object.assign(this, { sweep, planes }); }
  at(z) {
    if (z > START_M + 1e-9) return super.at(z);
    const raw = this.raw(z);
    return { x: raw.x, y: raw.y, raw, exact: null, how: "planes", from: null };
  }
  raw(z) {
    const { n, R, U } = this.sweep, s = between(this.planes, z), out = {};
    for (const c of COLUMNS) {
      const o = out[c] = new Float32Array(n), f = s[c];
      for (let i = 0, k = 0; i < n; i++) { let q = 0; for (let r = 0; r < R; r++) q += U[k++] * f[r]; o[i] = q; }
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
  constructor(beams) { this.beams = beams; this.sweeps = new Map(); this.root = new URL("sweeps/", import.meta.url); }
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
        const s = new Sweep(packed ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b);
        this.sweeps.set(knob, s);
        return s;
      });
      p.catch(() => this.sweeps.delete(knob));
      this.sweeps.set(knob, p);
    }
    return Promise.resolve(this.sweeps.get(knob));
  }
  _start(k) { return this.list.start[k] ?? this.beams.data.index.base[k]; }

  // The one setting before YAG4 that is off the start, with its measured error at that value [percent]; null where there is none
  // or several, or where the estimate is not good enough
  // `swept`: the setting under the hand, whose sweep goes on through its start value
  _one(values, swept) {
    const changed = Object.keys(values).filter((k) => !behind(k) && !same(values[k], this._start(k)));
    if (!changed.length && swept) changed.push(swept);
    if (changed.length !== 1 || !this.has(changed[0])) return null;
    const [k] = changed, v = values[k] ?? this._start(k), rows = this.list.sweeps[k].checked, i = rows.findIndex((r) => r[0] >= v);
    if (i < 0 || (i === 0 && !same(rows[0][0], v))) return null;
    const error = Math.max(rows[i][1], rows[Math.max(0, i - 1)][1]);
    return error < LIMIT && rows.length > 1 ? { k, v, error } : null;
  }
  // Loads what now() lacks for `values`; false when there is nothing to load
  need(values) { const one = this.list && this._one(values); return one && !(this.sweeps.get(one.k) instanceof Sweep) ? this.take(one.k) : false; }

  // The beam at `values` now, or null: see _one(), or its sweep is not there yet
  now(values, swept) {
    const one = this.list && this._one(values, swept), s = one && this.sweeps.get(one.k);
    if (!(s instanceof Sweep) || !s.has(one.v)) return null;
    const back = Object.fromEntries(Object.entries(values).filter(([k]) => behind(k))), m = s.h.points, z1 = { z: Float32Array.from({ length: m }, (_, i) => START_M * i / (m - 1)) }, line = s.line(one.v);
    for (const k of LINE) z1[k] = LOG.includes(k) ? line[k].map(Math.exp) : line[k];
    const { n } = s, planes = calmed(s.shapes(one.v), this.beams.cavities), where = this.beams.data.where, way = new SlideWay({ z1, screens: {}, stats: {}, values: back }, where, s, planes), id = Uint32Array.from({ length: n }, (_, i) => i), screens = {}, stats = {};
    const seen = (name) => this._screen(way.raw(Math.min(where[name], START_M)), stats[name], id);
    for (const name of SCREENS) stats[name] = { macroparticles: n, ...way.numbers(where[name]) };
    screens.YAG4 = seen("YAG4");
    const z2 = behindYag4(screens, stats, back, where), whole = new SlideWay({ z1, z2, screens, stats, values: back }, where, s, planes);
    // the screens before are made when somebody looks
    for (const name of SCREENS.slice(0, 3)) { let q = null; Object.defineProperty(screens, name, { enumerable: true, get: () => q ||= seen(name) }); }
    return new SlideBeam(this.beams, whole, n, { knob: one.k, error: one.error, values });
  }
  // A screen's electrons with the size and middle of the line's numbers there
  _screen(at, q, id) {
    const out = { id }, middle = (v) => { let s = 0, w = 0; for (const x of v) { s += x; w += x * x; } s /= v.length; return [s, Math.sqrt(Math.max(1e-12, w / v.length - s * s))]; };
    for (const [c, mid, rms, turn] of [["x", q.x_mm, q.rms_x_mm, "xp"], ["y", q.y_mm, q.rms_y_mm, "yp"]]) { const [m, w] = middle(at[c]); out[c] = at[c].map((x) => mid + (x - m) * rms / w); out[turn] = at[turn]; }
    for (const c of ["dt", "dk"]) { const [m] = middle(at[c]); out[c] = at[c].map((x) => x - m); }
    return out;
  }
}

const PAUSE = 80, GLIDE = 150, GLIDE_RUNS = 100, LONG = 250; // ms: a slider that rests so long is computed; one beam goes over into the next; a run is spoken of after that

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
    Object.assign(this, { run, answer, working, failed, turn: 0, shown: null, next: null, slide: new Slide(beams) });
    this.on(beams);
    this.ready = this.slide.open().catch((e) => { console.warn("no instant answers:", e.message); });
  }
  // The beams of another gun (Beams.of()): the sweeps are of the gun of today, so there every answer is a run
  on(beams, machine = "today") { this.turn++; clearTimeout(this.late); this.next = null; this.job?.cancel(); Object.assign(this, { beams, machine }); }
  // A slider is touched: what it needs is fetched before it has moved far
  take(knob) { return this.ready.then(() => this.slide.take(knob)).catch(() => null); }
  get busy() { return Boolean(this.job); }

  // The slider moved to `values` {knob: value}
  move(values) { this._ask(values, true); }
  // Let go, or typed: settles when the run is through
  rest(values) { return this._ask(values, false); }

  async _ask(values, moving) {
    const turn = ++this.turn, began = performance.now(), wish = { values, turn, began };
    clearTimeout(this.late);
    this.next = null;
    // stored or computed before; what is set only behind YAG4 is exact on any beam that is known. While the slider moves over a
    // stored value of the swept setting, the sweep goes on
    const front = this.beams.key(values), still = front === this.front && !this.swept, beam = this.machine === "today" && !(moving && still && this.beams.known(values)) ? this.slide.now(values, moving && this.swept) : null;
    this.front = front;
    this.swept = moving && beam ? beam.knob : null;
    if (this.beams.known(values) && !(moving && beam)) {
      const b = await this.beams.at(values, moving);
      if (turn === this.turn) { if (b) this._give(b, { how: "computed", values, began }); this.working(null); }
      return;
    }
    if (beam) this._give(beam, { how: "estimate", error: beam.error, values, began });
    else if (this.machine === "today") this._later(wish);
    if (beam && moving) this.late = setTimeout(() => { if (turn === this.turn) this._run(wish); }, PAUSE);
    else await this._run(wish);
  }
  // The sweep is still on its way: the answer comes with it, unless the run is there first
  _later({ values, turn, began }) {
    Promise.resolve(this.slide.list ? this.slide.need(values) : this.ready.then(() => this.slide.need(values))).then((s) => {
      const b = s && turn === this.turn && this.shown?.about.values !== values && this.slide.now(values);
      if (b) this._give(b, { how: "estimate", error: b.error, values, began });
    }).catch((e) => console.warn(e.message));
  }

  // One run after another, always the newest wish. Without an estimate each is shown as it comes, so the picture follows
  _run(wish) { this.next = wish; return this.loop ||= this._loop().finally(() => { this.loop = null; }); }
  async _loop() {
    while (this.next) {
      const { values, turn, began } = this.next, { beams, machine } = this, start = performance.now();
      this.next = null;
      beams.hush();
      const job = this.job = this.run(values, { particles: 2000, planes: true, machine }, ({ progress }) => { if (turn === this.turn && performance.now() - start > LONG) this.working(progress); });
      try {
        beams.keep(values, await job);
        if (this.job === job) this.job = null;
        if (beams !== this.beams) continue;
        const beam = await beams.at(values, false), last = turn === this.turn;
        if (beam && (last || (this.shown?.about.how !== "estimate" && turn > (this.shown?.about.turn || 0)))) this._give(beam, { how: "computed", values, began, turn });
        if (last) { this.working(null); if (!beam) this.failed(new Error("Almost no electron gets through at this setting.")); }
      } catch (e) {
        if (this.job === job) this.job = null;
        if (e.name !== "AbortError" && turn === this.turn) { this.working(null); this.failed(e); }
      }
    }
  }

  // Shown now; where the kind of answer changes, it goes over within GLIDE instead of jumping
  _give(beam, about) {
    const kind = beam.instant ? "estimate" : `${about.how}${beam.live}`, was = this.shown;
    if (was && (was.kind !== kind || about.turn) && was.beam.arrives && beam.arrives && !matchMedia("(prefers-reduced-motion: reduce)").matches) this.glide = { from: this.glide && !this.glide.from.over ? this.last : was.beam, began: performance.now(), long: about.turn && was.kind === kind ? GLIDE_RUNS : GLIDE };
    this.shown = { beam, kind, about };
    about.ms = performance.now() - about.began;
    this._tell();
  }
  _tell() {
    const { beam, about } = this.shown, g = this.glide, k = g ? (performance.now() - g.began) / g.long : 1;
    if (k >= 1) { this.glide = null; this.last = beam; this.answer(beam, about); return; }
    this.last = over(g.from, beam, k * k * (3 - 2 * k));
    this.answer(this.last, about);
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => { if (this.glide) this._tell(); });
  }
  // A beam shown by the page itself (the first one): the next answer goes over from it
  from(beam) { this.shown = { beam, kind: "", about: {} }; }
}
