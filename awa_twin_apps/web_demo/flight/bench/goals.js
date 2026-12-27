// What "Find it for me" can look for, and how good a setting is for it.
import { Flight, START_M } from "../../lab/carry.js";
import { EDGE_MM, reachOn } from "../../screen.js";
import { BACK, FRONT, few } from "./beam.js";

const TUBE = START_M + 4.6, HALF = 0.15; // the tube of ../../results/: 30 cm long, 4.6 m behind YAG4; our assumption
const LOST = 0.03; // for the spot and the tube, a setting that loses more of the electrons than this does not count
// The other goals ask for no loss. A setting that loses electrons is worth less, step by step, so that a search which begins with
// a loss finds its way out; one electron in 500 is not counted. Beyond one in ten the worth falls faster and without end: in a narrow pipe the few electrons that
// still arrive have a tiny emittance, and a setting that loses nearly all of them must never win
const none = (lost) => (1 + 20 * Math.max(0, lost - 0.002)) * Math.max(1, 0.9 / Math.max(1e-6, 1 - lost)) ** 4;

const SECTIONS = ["YAG1", "YAG4", "YAG7"]; // from the cathode, from YAG1, from YAG4: one works from screen to screen
const COILS = { YAG1: ["SolM_current", "SolL1_current"], YAG4: ["SolL2_current", "SolL4_current"], YAG7: ["DQ4_K1", "DQ5_K1", "DQ6_K1", "DQ7_K1"] };
const POWER = { YAG1: ["Gun_P_actual", "Gun_phid", "L1_P_actual", "L1_phid"], YAG4: ["L2_P_actual", "L2_phid", "L3_P_actual", "L4_P_actual", "L5_P_actual", "L6_P_actual"] };
POWER.YAG7 = [...POWER.YAG1, ...POWER.YAG4];

// {name, unit, sections: the screens it can be asked at, keys: what moves at first in each}
export const GOALS = {
  emittance: { name: "Smallest emittance without loss", unit: "mm\u00b7mrad", sections: SECTIONS, keys: COILS },
  energy: { name: "Highest energy", unit: "MeV", sections: SECTIONS, keys: POWER },
  fits: { name: "Beam fits on the screen", unit: "mm to its edge", sections: SECTIONS, keys: COILS, enough: 0.8 },
  spot: { name: "Smallest spot", unit: "mm", sections: SECTIONS, keys: COILS },
  tube: { name: "Narrowest tube for 95 % of the electrons", unit: "mm radius", sections: null, keys: { YAG7: COILS.YAG7 } },
};

// The front's screens whose numbers a goal needs, and whether it needs the particles on YAG4
export const needs = ({ what, screen }) => ({ stats: what === "tube" || BACK.includes(screen) ? FRONT : FRONT.slice(0, FRONT.indexOf(screen) + 1), particles: what === "tube" || BACK.includes(screen) });

// How good `goal` {what, screen} is met by a front {screens: {YAG4: particles}, stats} with the magnets behind YAG4 in `values`:
// {f: smaller is better, value: in the goal's unit, lost: 0 to 1}
export function measure({ what, screen }, { screens, stats }, values) {
  const no = { f: Infinity, value: NaN, lost: 1 }, at4 = stats.YAG4;
  if (what === "tube") {
    if (!(at4.arriving > 1 - LOST)) return no;
    const flight = new Flight(screens.YAG4, at4.energy_mev, values), far = new Float64Array(flight.n);
    for (const z of [TUBE - HALF, TUBE, TUBE + HALF]) { flight.to(z); for (let i = 0; i < far.length; i++) far[i] = Math.max(far[i], flight.there[i] ? Math.hypot(flight.x[i], flight.y[i]) : 1e3); }
    const value = far.sort()[Math.floor(0.95 * (far.length - 1))];
    return { f: value, value, lost: 1 - at4.arriving };
  }
  let n = stats[screen], reach = 0;
  if (BACK.includes(screen)) {
    if (!(at4.arriving > 0) || screens.YAG4.x.length < 3) return no;
    const flight = new Flight(screens.YAG4, at4.energy_mev, values), first = flight.numbers(1), to = (s) => flight.to(Runs.index.positions[s]).numbers(1);
    for (const s of BACK) if (s === screen || what === "fits") { n = to(s); if (!n) return no; reach = Math.max(reach, reachOn(n)); }
    // a sample's emittance begins as the whole beam's on YAG4
    n = { ...n, arriving: at4.arriving * n.charge_pc, emit_x_um: n.emit_x_um * at4.emit_x_um / first.emit_x_um, emit_y_um: n.emit_y_um * at4.emit_y_um / first.emit_y_um };
  }
  if (!n || !(n.arriving > 0)) return no;
  const lost = Math.max(0, 1 - n.arriving);
  if (what === "spot") { const value = Math.sqrt(n.rms_x_mm * n.rms_y_mm); return { f: lost < LOST ? value : Infinity, value, lost }; }
  if (what === "energy") return { f: 100 / n.energy_mev * none(lost), value: n.energy_mev, lost };
  if (what === "fits") { for (const s of FRONT) if (BACK.includes(screen) || FRONT.indexOf(s) <= FRONT.indexOf(screen)) reach = Math.max(reach, reachOn(stats[s])); return { f: reach * none(lost), value: EDGE_MM * reach, lost }; }
  const value = Math.sqrt(n.emit_x_um * n.emit_y_um);
  return { f: value * none(lost), value, lost };
}
export const thin = (front, most) => ({ ...front, screens: { ...front.screens, YAG4: few(front.screens.YAG4, most) } });
export const measured = (goal, front, values, most = 6000) => measure(goal, thin(front, most), values);
