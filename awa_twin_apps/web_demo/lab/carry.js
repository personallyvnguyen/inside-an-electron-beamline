// Macroparticles carried from the screen YAG4 to any place behind it: straight flight, steering and four-pole magnets by
// their formulas, as in ../live/rust (track.rs, two()) and in the twin, which has no own field of the bunch there. So a
// changed magnet behind YAG4 is seen at once, and phase space is right between the screens.

const MC2 = 0.51099895, C = 0.299792458, FROM = 11372.85, DESIGN = 60 / MC2, KICK = C / MC2;
// Zone 2's magnets: [start from YAG4, length [mm], knob]; a corrector's knob goes on with _x and _y (line.rs, TWO)
const TWO = [[598.424, 85.852, "DT8"], [831.85, 101.6, "DQ1"], [1076.452, 101.6, "DQ2"], [1460.5, 101.6, "DQ3"], [1696.974, 85.852, "DT9"], [1925.574, 85.852, "DT10"], [2135.251, 168.402, "DQ4"], [2398.649, 168.402, "DQ5"], [2652.649, 168.402, "DQ6"], [2925.699, 168.402, "DQ7"], [4732.274, 85.852, "DT12"], [5295.9, 76.2, "DQ8"], [5645.15, 76.2, "DQ9"], [5792.724, 85.852, "ET2"], [5953.252, 76.2, "DQ10"]];
// the pipe's radius behind YAG4 [mm] where the setting says no other (the knob pipe_back_mm)
const APERTURE = 60;
export const START_M = FROM / 1000;
export { DESIGN, TWO as MAGNETS };
// Whether a knob acts only behind YAG4
export const behind = (k) => TWO.some(([, , n]) => k.startsWith(`${n}_`));

// A bunch under way: from a screen's {id, x, y, xp, yp, dt, dk} and the mean energy [MeV] there. Only macroparticles with all six values
export class Flight {
  constructor(s, energy_mev, values) {
    const i = []; for (let k = 0; k < s.x.length; k++) if (s.dk[k] === s.dk[k] && s.x[k] === s.x[k]) i.push(k);
    const n = this.n = i.length, pick = (f) => Float64Array.from(i, f); this.id = Float32Array.from(i, (k) => s.id ? s.id[k] : k); this.mean = energy_mev; this.values = values; this.z = 0;
    this.x = pick((k) => s.x[k]); this.y = pick((k) => s.y[k]); this.a = pick((k) => s.xp[k] / 1000); this.b = pick((k) => s.yp[k] / 1000); this.t = pick((k) => s.dt[k] * C); this.dk = Float32Array.from(i, (k) => s.dk[k]);
    this.u = pick((k) => { const g = 1 + (energy_mev + s.dk[k] / 1000) / MC2; return Math.sqrt(g * g - 1); }); this.there = new Uint8Array(n).fill(1); this.first = { x: this.x.slice(), y: this.y.slice(), a: this.a.slice(), b: this.b.slice(), t: this.t.slice() };
  }
  // To `z` [m] from the cathode, on from where it is, or from YAG4 again
  to(z) {
    const end = Math.max(0, z * 1000 - FROM); if (end < this.z - 1e-9) { for (const k of "xyabt") this[k].set(this.first[k]); this.there.fill(1); this.z = 0; }
    for (const [at, l, name] of TWO) { if (at + l <= this.z + 1e-9) continue; if (at >= end) break; if (at > this.z) this._go(at - this.z); this._go(Math.min(end, at + l) - this.z, name, l); } if (end > this.z) this._go(end - this.z); return this;
  }
  _go(l, name, whole) {
    const wall = this.values.pipe_back_mm || APERTURE;
    const { n, x, y, a, b, t, u } = this, v = this.values, quad = name?.startsWith("DQ") && (v[`${name}_K1`] || 0), kx = name && !quad ? -KICK * (v[`${name}_strength_x`] || 0) / whole : 0, ky = name && !quad ? KICK * (v[`${name}_strength_y`] || 0) / whole : 0;
    for (let i = 0; i < n; i++) {
      const g = u[i] / Math.sqrt(1 + u[i] * u[i]); t[i] += l * Math.sqrt(1 + a[i] * a[i] + b[i] * b[i]) / g;
      if (quad) {
        const q = quad * 1e-6 * DESIGN / u[i], w = Math.sqrt(Math.abs(q)), c = Math.cos(w * l), s = Math.sin(w * l), ch = Math.cosh(w * l), sh = Math.sinh(w * l), X = x[i], Y = y[i], A = a[i], B = b[i];
        if (q > 0) { x[i] = c * X + s / w * A; a[i] = c * A - w * s * X; y[i] = ch * Y + sh / w * B; b[i] = ch * B + w * sh * Y; } else { x[i] = ch * X + sh / w * A; a[i] = ch * A + w * sh * X; y[i] = c * Y + s / w * B; b[i] = c * B - w * s * Y; }
      } else { const da = kx * l / u[i], db = ky * l / u[i]; x[i] += l * (a[i] + da / 2); y[i] += l * (b[i] + db / 2); a[i] += da; b[i] += db; }
      if (x[i] * x[i] + y[i] * y[i] > wall * wall) this.there[i] = 0;
    }
    this.z += l;
  }
  // As a screen has it; NaN for one that hit the wall
  now() {
    const { n, there } = this, col = (f) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = there[i] ? f(i) : NaN; return o; }; let m = 0, c = 0; for (let i = 0; i < n; i++) if (there[i]) { m += this.t[i]; c++; } m /= c || 1;
    return { id: this.id, x: col((i) => this.x[i]), y: col((i) => this.y[i]), xp: col((i) => this.a[i] * 1000), yp: col((i) => this.b[i] * 1000), dt: col((i) => (this.t[i] - m) / C), dk: col((i) => this.dk[i]) };
  }
  // The bunch's numbers here, under the names of the envelope's columns; xp_mm, yp_mm: <x p>, <y p> for ../twiss.js
  numbers(charge) {
    const { n, there, x, y, a, b, u, t, dk } = this, s = new Float64Array(15); let c = 0;
    for (let i = 0; i < n; i++) if (there[i]) { const uz = u[i] / Math.sqrt(1 + a[i] * a[i] + b[i] * b[i]), px = a[i] * uz, py = b[i] * uz; c++; s[0] += x[i]; s[1] += y[i]; s[2] += px; s[3] += py; s[4] += x[i] * x[i]; s[5] += y[i] * y[i]; s[6] += px * px; s[7] += py * py; s[8] += x[i] * px; s[9] += y[i] * py; s[10] += t[i]; s[11] += (t[i] - t[0]) ** 2; s[12] += dk[i]; s[13] += dk[i] * dk[i]; }
    if (!c) return null; const m = (k) => s[k] / c, xx = m(4) - m(0) ** 2, yy = m(5) - m(1) ** 2, pp = m(6) - m(2) ** 2, qq = m(7) - m(3) ** 2, xp = m(8) - m(0) * m(2), yp = m(9) - m(1) * m(3), root = (v) => Math.sqrt(Math.max(0, v));
    return { rms_x_mm: root(xx), rms_y_mm: root(yy), x_mm: m(0), y_mm: m(1), energy_mev: this.mean + m(12) / 1000, emit_x_um: 1000 * root(xx * pp - xp * xp), emit_y_um: 1000 * root(yy * qq - yp * yp), length_ps: root(m(11) - (m(10) - t[0]) ** 2) / C, spread_kev: root(m(13) - m(12) ** 2), charge_pc: charge * c / n, xp_mm: xp, yp_mm: yp };
  }
}

// `base` with other magnets behind YAG4: {z1, z2, screens, stats} as data.js has a beam
// `rough`, while something is dragged: the numbers along the line at every third place, straight lines between them
export function redo(base, values, where, rough) {
  const s = base.screens.YAG4, f = new Flight(s, base.stats.YAG4.energy_mev, values), z = base.z2.z, z2 = { z }, screens = { ...base.screens }, stats = { ...base.stats }, stops = ["YAG5", "YAG7"], charge = base.stats.YAG4.charge_pc; let k = 0;
  for (let i = 0; i <= z.length; i++) { while (k < 2 && (i === z.length || where[stops[k]] <= z[i])) { f.to(where[stops[k]]); const q = f.now(), keep = []; q.x.forEach((v, j) => v === v && keep.push(j)); screens[stops[k]] = Object.fromEntries(Object.entries(q).map(([n, a]) => [n, Float32Array.from(keep, (j) => a[j])])); stats[stops[k]] = { macroparticles: keep.length, ...f.numbers(charge) }; k++; } if (i === z.length) break; if (rough && i % 3 && i < z.length - 1) continue; const q = f.to(z[i]).numbers(charge) || {}; for (const n of Object.keys(base.z2)) if (n !== "z") (z2[n] ||= new Float32Array(z.length))[i] = q[n] ?? 0; }
  if (rough) for (const n of Object.keys(z2)) if (n !== "z") for (let i = 0; i < z.length - 1; i++) if (i % 3) { const a = i - i % 3, b = Math.min(a + 3, z.length - 1); z2[n][i] = z2[n][a] + (z2[n][b] - z2[n][a]) * (i - a) / (b - a); }
  // the numbers of this smaller sample start as the whole bunch's at YAG4 and change as the sample does
  for (const n of ["rms_x_mm", "rms_y_mm", "emit_x_um", "emit_y_um", "length_ps", "spread_kev"]) { const r = base.stats.YAG4[n] / z2[n]?.[0]; if (r > 0.8 && r < 1.25) { for (let i = 0; i < z.length; i++) z2[n][i] *= r; for (const q of stops) stats[q][n] *= r; } }
  return { ...base, z2, screens, stats, carried: true };
}
