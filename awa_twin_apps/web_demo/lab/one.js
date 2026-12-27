// One beam along the whole line, for every view: the macroparticles are those of our own tracker, the same ones from the
// gun to YAG7 (at 96 kept places up to YAG4, behind it carried by the magnets' formulas), moved and widened to the
// middle and the rms sizes that the run has at that place. A screen only looks at them, so nothing jumps there. What
// RF-Track itself has at a screen is `stored(name)`, a picture of its own.
// Until the tracker has run: the stored run's macroparticles on a smooth way from screen to screen, fitted the same way.
import { Flight, START_M } from "./carry.js";
import { Way, between } from "./data.js";
import { Clock } from "../clock.js";

const COLUMNS = ["x", "y", "xp", "yp", "dt", "dk"], early = (s) => Object.fromEntries(Object.entries(s).filter(([n]) => n !== "YAG5" && n !== "YAG7"));
export const moments = (v) => { let s = 0, q = 0, n = 0; for (const x of v) if (x === x) { s += x; q += x * x; n++; } s /= n || 1; return [s, Math.sqrt(Math.max(0, q / (n || 1) - s * s))]; };

// The flight behind YAG4 and the screens before it, kept from one beam to the next: a magnet behind YAG4 changes neither
const flights = new WeakMap(), fronts = new WeakMap();

export class One extends Way {
  get clock() { return this._clock ||= new Clock(this.line); }
  // For happens.js: whether the same macroparticles are known everywhere
  get ready() { return Boolean(this.beam.track?.planes); }
  get arrives() { return this.names.length > 1; }
  screenAt(z) { return this.names.find((n) => Math.abs(this.where[n] - z) < 0.012) || null; }
  // The run's own macroparticles at a screen
  stored(name) { const s = this.beam.screens[name]; return s && { x: s.x, y: s.y, raw: s, exact: name, how: "stored" }; }
  // Where the macroparticles come from: {planes, last: those at YAG4, n}
  _from() {
    const t = this.beam.track; if (this.source && this.source.track === (t || null)) return this.source;
    if (t?.planes) return this.source = { track: t, planes: t.planes, last: t.screens.YAG4, n: t.planes.n };
    // only those with all six values at every screen up to YAG4
    const w = new Way({ ...this.beam, screens: early(this.beam.screens) }, Object.fromEntries(this.stops.map((s) => [s.name, s.z]))), S = w.stops, keep = []; S[0].x.forEach((_, i) => S.every((s) => COLUMNS.every((c) => s[c][i] === s[c][i])) && keep.push(i)); const n = keep.length, Z = S.map((s) => s.z), all = new Float32Array(S.length * n * 6);
    S.forEach((s, k) => keep.forEach((i, j) => COLUMNS.forEach((c, m) => { all[(k * n + j) * 6 + m] = s[c][i]; }))); const l = S.at(-1), last = { id: Float32Array.from(keep, (_, j) => j) }; for (const c of COLUMNS) last[c] = Float32Array.from(keep, (i) => l[c][i]);
    return this.source = { track: null, planes: { z: Z, all, n }, last: l.name === "YAG4" ? last : null, n };
  }
  // As they are, before they are fitted
  bare(z) {
    const { planes, last, n } = this._from(), first = planes.z[0]; if (z <= START_M || !last) { const r = between(planes, Math.max(z, first)); if (z < first) for (let i = 0; i < n; i++) { r.x[i] += r.xp[i] * (z - first); r.y[i] += r.yp[i] * (z - first); } return r; }
    const s = this.beam.track?.planes ? this.beam.track.stats?.YAG4 || this.beam.stats.YAG4 : this.beam.stats.YAG4; let f = flights.get(last); if (!f) flights.set(last, f = new Flight(last, s.energy_mev, {})); if (f.of !== this) { f.to(START_M); f.of = this; f.values = this.beam.values || {}; } const q = f.to(z).now(), out = {}; for (const c of COLUMNS) { const o = out[c] = new Float32Array(n).fill(NaN), v = q[c]; for (let i = 0; i < v.length; i++) o[q.id[i]] = v[i]; } return out;
  }
  at(z) {
    const r = this.bare(z), n = this.numbers(z); for (const [c, mid, rms] of [["x", n.x_mm, n.rms_x_mm], ["y", n.y_mm, n.rms_y_mm]]) { const [m, s] = moments(r[c]), k = s > 1e-6 ? rms / s : 1, v = r[c]; for (let i = 0; i < v.length; i++) v[i] = mid + (v[i] - m) * k; }
    for (const c of ["dt", "dk"]) { const [m] = moments(r[c]), v = r[c]; for (let i = 0; i < v.length; i++) v[i] -= m; } return { x: r.x, y: r.y, raw: r, exact: this.screenAt(z), how: this.beam.track?.planes ? z > START_M ? "carried" : "tracked" : "waiting" };
  }
  // What the 3D scene draws: the same macroparticles at every screen
  screens(stops, where) {
    const key = this.beam.z1, t = this.beam.track || null; let old = fronts.get(key); if (old?.t !== t) fronts.set(key, old = { t, s: {} });
    // the first thousand are enough there: they come from a quasi-random sequence
    const one = (name) => { const q = this.at(where[name]), id = []; for (let i = 0; i < q.x.length && i < 1000; i++) if (q.x[i] === q.x[i]) id.push(i); return { id: Float32Array.from(id), x: Float32Array.from(id, (i) => q.x[i]), y: Float32Array.from(id, (i) => q.y[i]) }; };
    return Object.fromEntries(stops.map((n) => [n, where[n] < START_M ? old.s[n] ||= one(n) : one(n)]).filter(([, s]) => s.x.length > 9));
  }
}
