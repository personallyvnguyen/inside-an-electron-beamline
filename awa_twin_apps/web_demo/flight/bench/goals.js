// What "Find it for me" can look for, and how good a setting is for it.
import { Flight, START_M } from "../../lab/carry.js";
import { BACK, few } from "./beam.js";

const TUBE = START_M + 4.6, HALF = 0.15; // the tube of ../../results/: 30 cm long, 4.6 m behind YAG4; our assumption
const LOST = 0.03; // a setting that loses more of the electrons than this does not count

// [name, unit, screens it can be asked at]
export const GOALS = {
  spot: ["Smallest spot", "mm", ["YAG7", "YAG5", "YAG4"]],
  tube: ["Narrowest tube for 95 % of the electrons", "mm radius", null],
  emittance: ["Lowest emittance", "mm\u00b7mrad", ["YAG7", "YAG4"]],
};

// The value of `goal` {what, screen} for a front's particles on YAG4 and the magnets behind it in `values`; smaller is better
export function measure(goal, particles, stats, values) {
  if (!(stats.arriving > 1 - LOST)) return Infinity;
  const flight = new Flight(particles, stats.energy_mev, values), at = BACK.includes(goal.screen) ? Runs.index.positions[goal.screen] : START_M;
  if (goal.what === "tube") {
    const far = new Float64Array(flight.n);
    for (const z of [TUBE - HALF, TUBE, TUBE + HALF]) { flight.to(z); for (let i = 0; i < far.length; i++) far[i] = Math.max(far[i], flight.there[i] ? Math.hypot(flight.x[i], flight.y[i]) : 1e3); }
    return far.sort()[Math.floor(0.95 * (far.length - 1))];
  }
  if (at === START_M) return goal.what === "spot" ? Math.sqrt(stats.rms_x_mm * stats.rms_y_mm) : Math.sqrt(stats.emit_x_um * stats.emit_y_um);
  const n = flight.to(at).numbers(1);
  if (!n || n.charge_pc < 1 - LOST) return Infinity;
  if (goal.what === "spot") return Math.sqrt(n.rms_x_mm * n.rms_y_mm);
  // a sample's emittance begins as the whole beam's on YAG4
  const first = new Flight(particles, stats.energy_mev, values).numbers(1);
  return Math.sqrt(n.emit_x_um * n.emit_y_um * stats.emit_x_um * stats.emit_y_um / (first.emit_x_um * first.emit_y_um));
}
export const measured = (goal, front, values, most = 6000) => measure(goal, few(front.screens.YAG4, most), front.stats.YAG4, values);
