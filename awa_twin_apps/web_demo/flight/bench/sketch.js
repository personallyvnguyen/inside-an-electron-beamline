// The estimate at once: a computed beam changed as the trained copy (../../quick/quick.js) says that a change of settings
// changes it. Only the copy's difference between the two settings is taken, so an estimate near a computed beam is nearly that beam.
import { FRONT, LINE } from "./beam.js";

export class Sketch {
  constructor() { this.last = new Map(); import("../../quick/quick.js").then((m) => m.load(new URL("../../quick/", import.meta.url))).then((q) => { this.quick = q; }).catch((e) => console.warn("no estimates:", e.message)); }

  ask(values) {
    const k = JSON.stringify(values);
    if (!this.last.has(k)) { if (this.last.size > 40) this.last.clear(); this.last.set(k, this.quick(values)); }
    return this.last.get(k);
  }

  // Only what a search needs ({stats: the screens, particles: those on YAG4 too}): {screens, stats}
  part(from, values, { stats: names, particles }) {
    if (!this.quick) return null;
    const a = this.ask(from.values), b = this.quick(values);
    if (/outside|lost at the cathode/.test(b.unsure || "")) return null;
    const stats = {}, screens = {};
    for (const s of names) { const one = change(a.screens[s], b.screens[s]), n = from.stats[s]; stats[s] = one.numbers(n); if (particles && s === "YAG4") screens[s] = one.particles(from.screens[s], n); }
    return { screens, stats };
  }

  // `from`, a front, as it would be with `values`; null when the copy is not loaded or has not learned such values
  move(from, values) {
    if (!this.quick) return null;
    const a = this.ask(from.values), b = this.ask(values);
    if (/outside|lost at the cathode/.test(b.unsure || "")) return null;
    const screens = {}, stats = {}, ratios = {};
    for (const s of FRONT) {
      const p = from.screens[s], n = from.stats[s], one = change(a.screens[s], b.screens[s]);
      screens[s] = one.particles(p, n);
      stats[s] = { ...one.numbers(n), charge_pc: n.charge_pc * charge(values, from.values) };
      ratios[s] = one.ratio;
    }
    return { values, push: from.push, gun: from.gun, level: 1, count: from.count, screens, stats, line: along(from, ratios, stats, values), unsure: b.unsure };
  }
}

// From the copy's beam `a` at a screen to its beam `b`: in each plane a stretch and a shear about the middle, and a shift
function change(a, b) {
  const plane = (i) => {
    const [xx, xp, pp] = [a.covariance[i][i], a.covariance[i][i + 2], a.covariance[i + 2][i + 2]], [XX, XP, PP] = [b.covariance[i][i], b.covariance[i][i + 2], b.covariance[i + 2][i + 2]];
    const size = Math.sqrt(XX / xx), own = Math.sqrt(Math.max(1e-12, PP - XP * XP / XX) / Math.max(1e-12, pp - xp * xp / xx));
    // x' = shear x + own x'
    return { size, own, shear: XP / XX * size - own * xp / xx, dx: b.mean[i] - a.mean[i], dp: b.mean[i + 2] - a.mean[i + 2], emit: (i ? b.emittance_y / a.emittance_y : b.emittance_x / a.emittance_x) };
  };
  const X = plane(0), Y = plane(1), length = b.length_ps / a.length_ps, spread = b.spread_kev / a.spread_kev, energy = b.energy_mev - a.energy_mev;
  const both = (v, p, m, q) => { let mp = 0; for (const u of p) mp += u; mp /= p.length || 1; const o = new Float32Array(v.length), op = new Float32Array(v.length); for (let i = 0; i < v.length; i++) { const u = v[i] - m, w = p[i] - mp; o[i] = m + q.dx + q.size * u; op[i] = mp + q.dp + q.shear * u + q.own * w; } return [o, op]; };
  return {
    ratio: { X, Y, length, spread, energy },
    particles(p, n) { const [x, xp] = both(p.x, p.xp, n.x_mm, X), [y, yp] = both(p.y, p.yp, n.y_mm, Y); return { id: p.id, x, y, xp, yp, dt: p.dt.map((v) => v * length), dk: p.dk.map((v) => v * spread) }; },
    numbers: (n) => ({ ...n, x_mm: n.x_mm + X.dx, y_mm: n.y_mm + Y.dx, rms_x_mm: n.rms_x_mm * X.size, rms_y_mm: n.rms_y_mm * Y.size, emit_x_um: n.emit_x_um * X.emit, emit_y_um: n.emit_y_um * Y.emit, length_ps: n.length_ps * length, spread_kev: n.spread_kev * spread, energy_mev: n.energy_mev + energy }),
  };
}

// A setting that is not named stands at its base value
const of = (values, k) => values[k] ?? Runs.index.base[k];
const charge = (a, b) => of(a, "charge_pC") / of(b, "charge_pC");

// Between the screens the change goes over from one to the next; at the cathode it is that of the laser spot
function along(from, ratios, stats, values) {
  const z = from.line.z, at = FRONT.map((s) => Runs.index.positions[s]), line = { z }, log = Math.log;
  const more = (...keys) => log(keys.reduce((p, k) => p * of(values, k) / of(from.values, k), 1)), shift = (k) => of(values, k) - of(from.values, k);
  const spot = more("laser_sigma_mm", "laser_scale_x"), tall = more("laser_sigma_mm", "laser_scale_y");
  const by = { rms_x_mm: [spot, (r) => log(r.X.size)], rms_y_mm: [tall, (r) => log(r.Y.size)], emit_x_um: [spot, (r) => log(r.X.emit)], emit_y_um: [tall, (r) => log(r.Y.emit)], length_ps: [more("laser_length_ps"), (r) => log(r.length)], charge_pc: [log(charge(values, from.values)), () => log(charge(values, from.values))], spread_kev: [0, (r) => log(r.spread)] };
  const plus = { x_mm: [shift("laser_x_mm"), (r) => r.X.dx], y_mm: [shift("laser_y_mm"), (r) => r.Y.dx], energy_mev: [0, (r) => r.energy] };
  for (const k of LINE) {
    const v = from.line[k], o = line[k] = new Float32Array(v.length), rule = by[k] || plus[k];
    if (!rule) { o.set(v); continue; }
    const steps = [rule[0], ...FRONT.map((s) => rule[1](ratios[s]))], places = [0, ...at];
    for (let i = 0, j = 0; i < v.length; i++) {
      while (j < places.length - 2 && z[i] > places[j + 1]) j++;
      const t = Math.min(1, Math.max(0, (z[i] - places[j]) / (places[j + 1] - places[j]))), d = steps[j] + (steps[j + 1] - steps[j]) * t;
      o[i] = by[k] ? v[i] * Math.exp(d) : v[i] + d;
    }
  }
  return line;
}
