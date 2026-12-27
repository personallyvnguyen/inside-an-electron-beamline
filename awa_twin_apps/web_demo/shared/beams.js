// The beam that the page shows, for every view the same: its numbers from the stored run of RF-Track (or from the tracker
// in this browser where a setting was not run), its macroparticles from that tracker, which keeps all 2,000 at 96 places
// up to YAG4; behind it they are carried by the magnets' formulas (lab/carry.js). They are fitted to the numbers, so
// that a picture and its numbers agree. A control between two stored values is a mix of both, macroparticle by
// macroparticle: that is at once, and near to what a run then gives.
//
// The stored runs are of the gun of today. `of(id)` gives the Beams of another gun: it knows only what was computed here for
// that gun, and the gun stands in the name of each run it keeps.
import { Data, Way, fromLive } from "./lab/data.js";
import { behind, redo } from "./lab/carry.js";
import { Clock } from "./clock.js";
import { calmed } from "./scale.js";

const COLUMNS = ["x", "y", "xp", "yp", "dt", "dk"], same = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a)), mix = (a, b, t) => a + (b - a) * t;
const split = (v) => { const front = {}, back = {}; for (const [k, x] of Object.entries(v)) (behind(k) ? back : front)[k] = x; return [front, back]; };

export class Beams {
  constructor(root, machine = "") { this.machine = machine; this.data = new Data(root); this.live = new Map(); this.tracks = new Map(); this.wish = []; this.most = matchMedia("(pointer: coarse)").matches ? 9 : 16; }
  async open() {
    await this.data.open();
    // from before to behind the field of each accelerating cavity [m]
    this.cavities = this.data.index.elements.filter((e) => e.kind === "cavity" && e.name !== "Gun").map((e) => [e.z_m - e.width_m / 2 - 0.11, e.z_m + e.width_m / 2 + 0.11]);
    return this;
  }
  of(machine) { const b = new Beams("", machine); b.data = this.data; b.cavities = this.cavities; return b; }
  // The name of all that is set before YAG4, and of the gun
  key(values) { const d = this.data, [f] = split(values); return this.machine + JSON.stringify(Object.entries(f).filter(([k, x]) => !same(x, d.start()[k] ?? d.index.base[k])).map(([k, x]) => [k, Number(x.toPrecision(9))]).sort()); }
  // The one or two known fronts that `values` lies on or between: [[front, ...], how far from the first to the second]; or null
  _between(values) {
    const d = this.data, [f] = split(values); if (this.live.has(this.key(values))) return [[f], 0]; if (this.machine) return null; let off = null; for (const [k, x] of Object.entries(f)) { const xs = d.axes[k]; if (!xs) { if (!same(x, d.index.base[k])) return null; } else if (!xs.some((a) => same(a, x))) { if (off || x < xs[0] || x > xs.at(-1)) return null; off = k; } }
    if (!off) return [[f], 0]; const xs = d.axes[off], i = xs.findIndex((a) => a > f[off]) - 1; return [[{ ...f, [off]: xs[i] }, { ...f, [off]: xs[i + 1] }], (f[off] - xs[i]) / (xs[i + 1] - xs[i])];
  }
  // Whether the setting itself is known, without a mix
  known(values) { const b = this._between(values); return Boolean(b) && b[0].length === 1 && !this.live.get(this.key(values))?.rough; }
  // The beam at `values` {knob: value}, or null where it has to be computed first
  async at(values, quick) {
    const between = this._between(values); if (!between) return null; const [fronts, t] = between, [, back] = split(values);
    const ways = await Promise.all(fronts.map(async (f) => {
      const live = this.live.get(this.key(f)), all = { ...f, ...back }, exact = !live && this.data.find(all); if (exact) return new Way({ ...await this.data.beam(exact), values: all }, this.data.where);
      const zero = this.data.find(f), base = live || await this.data.beam(zero); if (live && JSON.stringify(live.back) === JSON.stringify(back)) return new Way(live, this.data.where); return new Way({ ...redo(base, { ...back, pipe_back_mm: f.pipe_back_mm }, this.data.where, quick), values: all }, this.data.where);
    }));
    return new Beam(this, ways, t, fronts.map((f) => this.key(f)), back, this.live.has(this.key(values)));
  }
  // What the tracker gave for a setting that was not run
  keep(values, r, rough = false) { const [, back] = split(values), b = { ...fromLive(r), back, rough }; if (b.screens.YAG4?.x.length > 9) { const k = this.key(values); this.live.set(k, b); this.tracks.set(k, b); this._drop(); } }
  _drop() { while (this.tracks.size > this.most) this.tracks.delete(this.tracks.keys().next().value); while (this.live.size > this.most) this.live.delete(this.live.keys().next().value); }
  // The settings whose macroparticles are wanted next, the first at first
  want(list) { this.wish = list.map((v) => { const [f] = split(v); return [this.key(f), f]; }).filter(([k], i, a) => a.findIndex((x) => x[0] === k) === i).slice(0, this.most); this._work(); }
  hush() { for (const h of this.hands || []) if (h.job) { h.job.cancel(); h.job = null; } }
  // Up to three trackers at the same time, each in a worker of its own: a module asked for by another address is another one
  _work() {
    const cores = navigator.hardwareConcurrency || 4; this.hands ||= Array.from({ length: cores >= 8 ? 3 : cores >= 6 ? 2 : 1 }, (_, i) => ({ i })); for (const h of this.hands) if (!h.busy) this._run(h);
  }
  async _run(h) {
    h.busy = true;
    try { for (;;) {
      const next = this.wish.find(([k]) => !this.tracks.has(k) && !this.hands.some((o) => o.key === k)); if (!next || this.wait?.()) break;
      h.key = next[0]; h.mod ||= await import(`./live/${"live.js"}?${h.i}`); h.job = h.mod.run(next[1], { particles: 2000, planes: true, machine: this.machine }); const r = await h.job; h.job = h.key = null; this.tracks.set(next[0], fromLive(r)); this.took = r.seconds;
      // the wanted ones are the last to be forgotten
      for (const [k] of [...this.wish].reverse()) if (this.tracks.has(k)) { const v = this.tracks.get(k); this.tracks.delete(k); this.tracks.set(k, v); } this._drop(); this.come?.(next[0]);
    } } catch (e) { if (e.name !== "AbortError") { console.error(e); this.wish = []; } } h.job = h.key = null; h.busy = false;
  }
}

export class Beam {
  constructor(all, ways, t, keys, back, live) { Object.assign(this, { all, ways, t, keys, back, live }); this.stats = ways[1] ? Object.fromEntries(Object.keys(ways[0].beam.stats).map((s) => [s, Object.fromEntries(Object.keys(ways[0].beam.stats[s]).map((k) => [k, mix(ways[0].beam.stats[s][k], ways[1].beam.stats[s][k], t)]))])) : ways[0].beam.stats; }
  get mixed() { return this.t > 0; }
  get arrives() { return this.ways.every((w) => w.stops.length > 1 && w.stops[0].x.length > 9); }
  // The tracker's macroparticles of each front, once they are there
  _dots() {
    if (this.dots) return this.dots; const T = this.keys.map((k) => this.all.tracks.get(k)); if (!T.every((x) => x?.planes)) return null;
    this.n = Math.max(...T.map((x) => x.planes.n)); return this.dots = T.map((b) => { const screens = { ...b.screens }; delete screens.YAG5; delete screens.YAG7; b.calm ||= calmed(b.planes, this.all.cavities); return new Way({ ...b, planes: b.calm, screens, values: this.back }, this.all.data.where); });
  }
  get ready() { return Boolean(this._dots()); }
  line() { return this.ways.length < 2 ? this.ways[0].line : this._line ||= Object.fromEntries(Object.keys(this.ways[0].line).map((k) => [k, this.ways[0].line[k].map((v, i) => mix(v, this.ways[1].line[k][i], this.t))])); }
  get clock() { return this._clock ||= new Clock(this.line()); }
  numbers(z) { const [a, b] = this.ways, p = a.numbers(z); if (!b) return p; const q = b.numbers(z); return Object.fromEntries(Object.keys(p).map((k) => [k, mix(p[k], q[k], this.t)])); }
  // {x, y, xp, yp, dt, dk: of every macroparticle at `z`, NaN where it is lost; numbers: there}
  at(z) {
    if (this.last?.z === z && this.last.ready === this.ready) return this.last.at; const D = this._dots(), res = D ? this._full(D, z) : this._few(z); this.last = { z, at: res, ready: Boolean(D) }; return res;
  }
  // Until then those of the stored run. The screens YAG5 and YAG7 hold other macroparticles than are carried there from
  // YAG4: with them the picture would jump at each
  _few(z) { const w = this.ways[this.t > 0.5 ? 1 : 0], early = this.early ||= Object.assign(Object.create(w), { stops: w.stops.filter((s) => s.name !== "YAG5" && s.name !== "YAG7") }), q = early.at(z), n = this.numbers(z), out = fitted(q.raw, n); out.numbers = n; return out; }
  _full(D, z) {
    const n = this.n, N = this.ways.map((w) => w.numbers(z)), parts = D.map((w) => { const r = w.at(z).raw; if (!r.id || r.x.length === n) return r; const o = {}; for (const c of COLUMNS) { const v = o[c] = new Float32Array(n).fill(NaN), s = r[c], id = r.id; for (let i = 0; i < id.length; i++) v[id[i]] = s[i]; } return o; }), [a, b] = parts.map((p, i) => fitted(p, N[i])); if (!b) { a.numbers = N[0]; return a; }
    const t = this.t, out = {}; for (const c of COLUMNS) { const p = a[c], q = b[c], o = out[c] = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = p[i] + (q[i] - p[i]) * t; }
    const m = this.numbers(z), [x, y] = [moments(out.x), moments(out.y)]; out.numbers = { ...m, x_mm: x[0], y_mm: y[0], rms_x_mm: x[1], rms_y_mm: y[1] }; return out;
  }
}
const moments = (v) => { let s = 0, q = 0, n = 0; for (let i = 0; i < v.length; i++) { const x = v[i]; if (x === x) { s += x; q += x * x; n++; } } s /= n || 1; return [s, Math.sqrt(Math.max(0, q / (n || 1) - s * s))]; };
// The macroparticles moved and widened so that they have the middle and the rms sizes `n`
function fitted(r, n) { const out = { ...r }; for (const [c, mid, rms] of [["x", n.x_mm, n.rms_x_mm], ["y", n.y_mm, n.rms_y_mm]]) { const [m, s] = moments(r[c]), k = s > 1e-6 ? rms / s : 1, v = r[c], o = out[c] = new Float32Array(v.length); for (let i = 0; i < v.length; i++) o[i] = mid + (v[i] - m) * k; } for (const c of ["dt", "dk"]) { const [m] = moments(r[c]); out[c] = r[c].map((v) => v - m); } return out; }
