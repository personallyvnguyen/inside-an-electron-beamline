// A machine whose parts are not quite in their places, as nobody knows them: drawn by lot, the same for the same number. Its beam is
// computed by Pocketbeam (../live/), with 1 nC and the electrons' push on to the end.
//
//   const m = await new Crooked(live, 7).begin();   // draws until the beam misses the last screen but is seen on the first ones
//   const b = await m.run({ DT1_strength_x: 0.02, DQ4_K1: 1 });      // {YAG1: {x, y: what the screen shows [mm], ...}, ...}
//   m.away                                     // what was hidden
import { onScreen } from "../screen.js";

export const SCREENS = ["YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"];
export const CHARGE = 1000;
// How far things are off: the rms of a bell curve in each direction, cut at twice that. Our assumption, of the size one hears of
// for such machines, not a measurement of this one
const OFF = { part: 0.7, turn: 0.3, laser: 0.8, tilt: 0.3, screen: 0.3, stray: 0.05 }; // mm, mrad, mm, mrad, mm, T mm
const COILS = ["SolM", "SolL1", "SolL2", "SolL4"], CAVITIES = ["L1", "L2", "L3", "L4", "L5", "L6"], QUADS = ["DQ4", "DQ5", "DQ6", "DQ7"];
// Fields that nobody ordered (the earth's own bends such a beam by 0.05 T mm in every metre) are added at these steering magnets
const STRAY = ["DT1", "DT2", "DT3", "DT5"];

function lots(seed) {
  let s = Math.imul(seed, 0x9e3779b1) | 0;
  const flat = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return (rms) => { for (;;) { const v = Math.sqrt(-2 * Math.log(1 - flat())) * Math.cos(2 * Math.PI * flat()); if (Math.abs(v) < 2) return Number((v * rms).toFixed(3)); } };
}

export class Crooked {
  constructor(live, number, particles = 1000) { Object.assign(this, { live, number, particles }); }

  _draw(n) {
    const lot = lots(1000 * this.number + n), pair = (rms) => [lot(rms), lot(rms)];
    const parts = Object.fromEntries([...COILS, ...CAVITIES, ...QUADS].map((k) => { const [dx_mm, dy_mm] = pair(OFF.part), [pitch_mrad, yaw_mrad] = QUADS.includes(k) ? [0, 0] : pair(OFF.turn); return [k, { dx_mm, dy_mm, pitch_mrad, yaw_mrad }]; }));
    this.away = { parts, laser: pair(OFF.laser), tilt: pair(OFF.tilt), screens: Object.fromEntries(SCREENS.map((s) => [s, pair(OFF.screen)])), stray: Object.fromEntries(STRAY.map((k) => [k, pair(OFF.stray)])) };
  }
  async begin() {
    for (let n = 0; n < 60; n++) {
      this._draw(n);
      const b = await this.run({}, { rough: true, particles: 200 });
      if (["YAG1", "YAG2"].every((s) => onScreen(b[s]) > 0.9) && onScreen(b.YAG7) < 0.02) return this;
    }
    return this;
  }

  // `straight`: the same settings on a machine without any fault
  async run(set, { straight = false, worker = 0, ...how } = {}) {
    const { away } = this, state = { charge_pC: CHARGE, ...set };
    if (!straight) {
      Object.assign(state, { laser_x_mm: away.laser[0], laser_y_mm: away.laser[1], gun_pitch_mrad: away.tilt[0], gun_yaw_mrad: away.tilt[1] });
      for (const [k, v] of Object.entries(away.stray)) ["x", "y"].forEach((u, i) => { state[`${k}_strength_${u}`] = (state[`${k}_strength_${u}`] || 0) + v[i]; });
    }
    const r = await this.live.run(state, { particles: this.particles, spaceChargeAfterYAG4: true, misalignments: straight ? {} : away.parts, worker, ...how });
    const seen = Object.fromEntries(SCREENS.map((s) => { const p = r.screens[s], [a, b] = straight ? [0, 0] : away.screens[s]; return [s, spot(p.x_mm.map((v) => v - a), p.y_mm.map((v) => v - b), r.stats[s].macroparticles)]; }));
    // the beam's middle along the line, as only the computer knows it
    seen.line = { z: [...r.z1.z, ...r.z2.z], x: [...r.z1.x_mm, ...r.z2.x_mm], y: [...r.z1.y_mm, ...r.z2.y_mm] };
    return seen;
  }
  // How far the beam `b` passes from the middle of the part `name` [mm, mm]
  past(b, name) { const at = Runs.index.positions[name], i = b.line.z.findIndex((z) => z >= at), p = this.away.parts[name]; return [b.line.x[i] - p.dx_mm, b.line.y[i] - p.dy_mm]; }
}

function spot(x, y, n) {
  let a = 0, b = 0, aa = 0, bb = 0;
  for (let i = 0; i < x.length; i++) { a += x[i]; b += y[i]; aa += x[i] * x[i]; bb += y[i] * y[i]; }
  const m = x.length || 1; a /= m; b /= m;
  return { x, y, n, mx: a, my: b, sx: Math.sqrt(Math.max(0, aa / m - a * a)), sy: Math.sqrt(Math.max(0, bb / m - b * b)), on: onScreen({ x, y }) * (x.length ? 1 : 0) };
}
