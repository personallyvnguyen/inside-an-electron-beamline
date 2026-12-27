"use strict";

// The missions: what is set at the start, what can be turned, on which screen it is seen and when a goal is reached.
// Every goal is judged by the numbers of a stored run. `tests/web_demo_missions.mjs` solves each of them.

// What is measured of a spot `s` {pC, x, y, sx, sy}: [name, unit, value, decimals]
const MEASURES = {
  size: ["size of the spot", "mm", (s) => Math.max(s.sx, s.sy), 2],
  wide: ["width", "mm", (s) => s.sx, 2],
  high: ["height", "mm", (s) => s.sy, 2],
  x: ["distance from the middle", "mm", (s) => s.x, 1],
  pC: ["electrons that arrive", "billion", (s) => s.pC * 0.0062415, 1],
};
// A goal: {say, want: [[measure, from, to]...]}
const START = { charge_pC: 2000, SolM_current: 399.20458984375, DT8_strength_x: 0, DQ4_K1: 0 };
const MISSIONS = [
  { id: "fire", part: "Gun", lesson: "gun", fire: true, set: {}, turn: [], screen: "YAG1", mm: 14,
    goals: [{ say: "Get electrons onto the first screen.", want: [["pC", 12, 99]] }] },
  { id: "push-apart", part: "Gun", lesson: "charge", set: { SolM_current: 280, charge_pC: 3000 }, turn: ["charge_pC"], screen: "YAG1", mm: 21,
    goals: [{ say: "Get the spot inside the ring, under 5 mm.", want: [["size", 0, 5]] }] },
  { id: "squeeze", part: "SolM", lesson: "solenoid", set: { SolM_current: 320 }, turn: ["SolM_current"], screen: "YAG7", mm: 17,
    goals: [{ say: "Squeeze the spot into the ring, under 1 mm. Keep every electron.", want: [["size", 0, 1], ["pC", 12, 99]] },
      { say: "Now turn it up as far as it goes. What do you expect?", want: [["size", 2.5, 99]], at: { SolM_current: 490 }, free: true }] },
  { id: "aim", part: "DT8", lesson: "steering", set: { SolM_current: 460, DT8_strength_x: -0.3 }, turn: ["DT8_strength_x"], screen: "YAG7", mm: 14,
    goals: [{ say: "Somebody left this magnet turned up. Bring the beam back to the cross.", want: [["x", -0.1, 0.1]] },
      { say: "Now hit the mark on the left.", want: [["x", -6.3, -5.2]] }] },
  { id: "flatten", part: "DQ4", lesson: "quadrupole", set: {}, turn: ["DQ4_K1"], screen: "YAG7", mm: 15,
    goals: [{ say: "Make the spot narrower than half a millimetre.", want: [["wide", 0, 0.5]] },
      { say: "Now lay the line down: flat instead of narrow.", want: [["high", 0, 0.5]] }] },
  { id: "trade", part: "Gun", lesson: "charge", set: { SolM_current: 490, charge_pC: 100 }, turn: ["charge_pC"], then: ["charge_pC", "SolM_current"], screen: "YAG7", mm: 18,
    goals: [{ say: "The focusing coil is stuck far too strong. Get the spot under 2 mm with the number of electrons alone.", want: [["size", 0, 2]] },
      { say: "The coil is free again. At least 12 billion electrons, and under 1 mm.", want: [["size", 0, 1], ["pC", 12, 99]] }] },
  { id: "shift", part: "DT8", lesson: "numbers", set: { SolM_current: 320, DT8_strength_x: 0.15, DQ4_K1: -0.5 }, turn: ["SolM_current", "DT8_strength_x", "DQ4_K1"], screen: "YAG7", mm: 17,
    goals: [{ say: "The beam is off, too large and lopsided. Repair all three.", want: [["x", -0.1, 0.1], ["wide", 0, 1], ["high", 0, 1]] }] },
];

const spotOf = (r) => ({ pC: r[1], x: r[2], y: r[3], sx: r[4], sy: r[5] });
const reached = (goal, s, values = {}) => goal.want.every(([m, lo, hi]) => { const v = MEASURES[m][2](s); return v >= lo && v <= hi; }) && Object.entries(goal.at || {}).every(([k, v]) => values[k] === v);
