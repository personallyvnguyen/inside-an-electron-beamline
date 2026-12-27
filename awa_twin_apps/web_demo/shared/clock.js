// The time of the bunch: how long it has been under way at a place of the line, and where it is at a time.
//
//   import { Clock } from "../clock.js";
//   const c = new Clock(z1, z2);     // a beam's envelopes, each {z [m], energy_mev: the mean kinetic energy there}
//   c.at(10.23)                      // 34.4: ns after the electrons left the metal plate, when the laser flash hits it
//   c.place(34.4)                    // 10.23 m
//   c.behind(10.23)                  // how many ns light would be ahead, had it started with them
//   c.speed(10.23)                   // the bunch's speed there, as a part of the speed of light
//
// The time is the sum of dz / v along the line, v from the run's own mean energy: not the distance divided by the speed of
// light. Between two places of the envelope the energy goes up evenly, so that dt = (p2 - p1) / (g2 - g1) dz / c, with g the
// energy and p the momentum in units of the electron's mass; this is right from standstill on. The stored runs keep the
// arrival of a macroparticle against the bunch's middle only; ../../../tests/web_demo_clock_test.py has RF-Track's own
// arrival times at the screens and how near this comes to them.
const MC2 = 0.51099895, C_M_NS = 0.299792458;

export class Clock {
  constructor(...zones) {
    const z = [], g = []; for (const e of zones.filter(Boolean)) for (let i = 0; i < e.z.length; i++) { if (z.length && e.z[i] <= z[z.length - 1]) continue; const k = e.energy_mev[i]; if (!Number.isFinite(k) || (k <= 0 && z.length)) continue; z.push(e.z[i]); g.push(1 + Math.max(0, k) / MC2); }
    if (z[0] > 0) { z.unshift(0); g.unshift(1); }
    Object.assign(this, { z, g, t: [0] }); for (let i = 1; i < z.length; i++) this.t.push(this.t[i - 1] + step(g[i - 1], g[i], z[i] - z[i - 1]));
  }
  at(z) { const { z: Z, g, t } = this, i = find(Z, z), f = (z - Z[i]) / (Z[i + 1] - Z[i]), e = Math.max(1, g[i] + (g[i + 1] - g[i]) * f); return z <= 0 ? 0 : t[i] + step(g[i], e, z - Z[i]); }
  place(ns) {
    const T = this.t, end = this.z.length - 1; if (ns <= 0) return 0; if (ns >= T[end]) return this.z[end] + (ns - T[end]) * C_M_NS * this.speed(this.z[end]);
    let a = this.z[find(T, ns)], b = this.z[find(T, ns) + 1]; for (let n = 0; n < 40; n++) { const m = (a + b) / 2; if (this.at(m) < ns) a = m; else b = m; } return (a + b) / 2;
  }
  speed(z) { const i = find(this.z, z), f = Math.min(1, Math.max(0, (z - this.z[i]) / (this.z[i + 1] - this.z[i]))), g = this.g[i] + (this.g[i + 1] - this.g[i]) * f; return Math.sqrt(1 - 1 / (g * g)); }
  behind(z) { return this.at(z) - z / C_M_NS; }
}
function step(a, b, dz) { const p = (g) => Math.sqrt(Math.max(0, g * g - 1)); return (Math.abs(b - a) < 1e-9 ? a / (p(a) || 1e-9) : (p(b) - p(a)) / (b - a)) * dz / C_M_NS; }
function find(v, x) { let a = 0, b = v.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (v[m] <= x) a = m; else b = m; } return a; }
