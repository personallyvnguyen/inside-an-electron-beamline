// The flight as a row of phases: each part that acts on the beam, each screen, and the long empty stretches. What a phase is
// called, which settings it has, what it does (a sign), and how strong its setting is.
const NAMES = {
  Gun: ["Electron gun", "A laser flash frees the electrons, a radio wave pulls them away."],
  solenoid: ["Focusing coil", "It squeezes the beam from all sides."],
  cavity: ["Accelerating cavity", "A radio wave pushes the electrons on."],
  quadrupole: ["Four-pole magnet", "It squeezes one way and stretches the other."],
  corrector: ["Steering magnet", "It pushes the whole beam aside."],
  screen: ["Screen", "It only shows the beam. It changes nothing."],
  free: ["Free flight", "Nothing acts on the beam here."],
};
const KNOBS = {
  Gun: ["charge_pC", "Gun_P_actual", "Gun_phid"], solenoid: ["current"], cavity: ["P_actual", "phid"],
  quadrupole: ["K1"], corrector: ["strength_x", "strength_y"], screen: [], free: [],
};
const CALLED = { charge_pC: "Charge", Gun_P_actual: "Power", Gun_phid: "Timing", P_actual: "Power", phid: "Timing", strength_x: "Sideways", strength_y: "Up and down", current: "Current", K1: "Strength" };
const EMPTY_M = 1.3; // a stretch longer than this is a phase of its own
const LEAD_M = 0.12;

export const kindOf = (e) => (e.name === "Gun" ? "Gun" : e.kind);
export const called = (knob) => CALLED[knob] || CALLED[knob.slice(knob.indexOf("_") + 1)];

export function phaseOf(e, machine) {
  const kind = kindOf(e), [title, does] = NAMES[kind];
  const knobs = kind === "Gun" ? KNOBS.Gun : KNOBS[kind].map((k) => `${e.name}_${k}`).filter((k) => k in machine.strengths);
  const half = e.width_m / 2;
  return { name: e.name, kind, title, does, knobs, from: Math.max(0, e.z_m - half), to: Math.min(machine.end, e.z_m + half), z: e.z_m };
}
const main = { solenoid: "current", cavity: "P_actual", quadrupole: "K1", corrector: "strength_x" };
export const isOff = (p, machine) => {
  if (p.kind === "corrector") return !machine.get(`${p.name}_strength_x`) && !machine.get(`${p.name}_strength_y`);
  return main[p.kind] ? Math.abs(machine.get(`${p.name}_${main[p.kind]}`)) < 1e-6 : false;
};

// All phases in the order of the flight for the machine's present setting
export function phases(machine) {
  const parts = machine.elements.filter((e) => e.name !== "SolBF" && e.z_m <= machine.end + 0.01).map((e) => phaseOf(e, machine));
  const live = parts.filter((p) => !isOff(p, machine)).sort((a, b) => a.z - b.z), row = [];
  for (const p of live) {
    const last = row.at(-1);
    if (last && p.from - last.to > EMPTY_M) row.push({ name: "", kind: "free", title: NAMES.free[0], does: NAMES.free[1], knobs: [], from: last.to + 0.35, to: p.from - LEAD_M, z: (last.to + p.from) / 2 });
    // the gun reaches into the first coil: there the gun has the word until its end
    if (last && p.from < last.to) p.from = last.to;
    row.push(p);
  }
  row.forEach((p, i) => { p.begins = i ? Math.max(row[i - 1].to + 0.02, p.from - LEAD_M) : 0; });
  return row;
}
export const phaseAt = (row, z) => row.findLast((p) => p.begins <= z) || row[0];

// --- how strong a setting is

// The stretch of values that gives the smallest spot at the end: within 15 percent of the smallest. `rows` [[value, mm], ...]
export function best(rows) {
  if (!rows || rows.length < 4) return null;
  const fine = [];
  for (let i = 1; i < rows.length; i++) for (let t = 0; t < 1; t += 0.05) fine.push([rows[i - 1][0] + (rows[i][0] - rows[i - 1][0]) * t, curve(rows, i, t)]);
  fine.push(rows.at(-1));
  const least = fine.reduce((a, b) => (b[1] < a[1] ? b : a)), limit = least[1] * 1.15, at = fine.indexOf(least);
  let a = at, b = at;
  while (a > 0 && fine[a - 1][1] <= limit) a--;
  while (b < fine.length - 1 && fine[b + 1][1] <= limit) b++;
  return { from: fine[a][0], to: fine[b][0], value: least[0], mm: least[1] };
}
// Between the computed values a smooth curve through the four nearest
function curve(rows, i, t) {
  const y = (j) => rows[Math.min(rows.length - 1, Math.max(0, j))][1], [a, b, c, d] = [y(i - 2), y(i - 1), y(i), y(i + 1)];
  return Math.max(0.05, b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))));
}

const small = (v, hi) => Math.abs(v) < 0.04 * hi;
// In a word: {word, more: the sentence, good}
export function verdict(p, knob, machine) {
  if (!knob) return { word: "", more: "", band: null };
  const v = machine.get(knob), [lo, hi] = Setting.range(knob), most = Math.max(Math.abs(lo), Math.abs(hi));
  const band = p.kind === "solenoid" || p.kind === "quadrupole" ? best(machine.spots(knob)) : null;
  if (p.kind === "solenoid") {
    if (v === 0) return { word: "off", more: "Now it is switched off.", band };
    if (!band) return { word: small(v, most) ? "very weak" : "", more: "", band };
    if (v >= band.from && v <= band.to) return { word: "right", more: "Now it is right: the spot at the end is at its smallest.", band, good: true };
    if (v > band.to) return { word: "too strong", more: "Now it is too strong: the beam crosses over and spreads again.", band };
    return small(v, most) ? { word: "very weak", more: "Now it is so weak that it hardly does anything.", band } : { word: "too weak", more: "Now it is too weak for a small spot at the end.", band };
  }
  if (p.kind === "quadrupole") {
    if (v === 0) return { word: "off", more: "Now it is switched off.", band: null };
    return { word: Math.abs(v) < most / 3 ? "weak" : "strong", more: v > 0 ? "Now: narrower sideways, taller up and down." : "Now: flatter up and down, wider sideways.", band: null };
  }
  if (p.kind === "corrector") {
    const x = machine.get(`${p.name}_strength_x`), y = machine.get(`${p.name}_strength_y`);
    if (!x && !y) return { word: "off", more: "Now it is switched off.", band };
    return { word: Math.max(Math.abs(x), Math.abs(y)) < 0.1 ? "weak" : "strong", more: `Now it pushes ${[x && (x > 0 ? "left" : "right"), y && (y > 0 ? "up" : "down")].filter(Boolean).join(" and ")}.`, band };
  }
  if (p.kind === "cavity") {
    const power = machine.get(`${p.name}_P_actual`);
    return power === 0 ? { word: "off", more: "Now it is switched off.", band } : { word: power < 0.6 ? "weak" : power < 1.05 ? "full" : "above full", more: "", band };
  }
  if (knob === "charge_pC") return { word: v < 700 ? "few electrons" : v < 2300 ? "many electrons" : "very many", more: "More of them push each other apart harder.", band };
  return { word: "", more: "", band };
}

// --- the signs: what a phase does to the beam, in one glance. They move (story.css), the beam is the green dot
const arrow = (turn, more = "") => `<g transform="rotate(${turn} 32 32)"><path class="${more || "in"}" d="M32 4v13m-6-6 6 6 6-6"/></g>`;
const wrap = (inside) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inside}</svg>`;
// what goes along the machine: turned with it (../direction.js)
const along = (inside) => wrap(inside).replace("<svg", "<svg data-along");
const dot = (more = 'r="8"') => `<circle class="beam" cx="32" cy="32" ${more}/>`;
export function sign(p, machine) {
  if (p.kind === "solenoid") return wrap(dot() + [0, 90, 180, 270].map((a) => arrow(a)).join(""));
  if (p.kind === "Gun" || p.kind === "cavity") return along('<circle class="beam" cx="15" cy="32" r="8"/><path class="on" d="M29 32h29m-9-9 9 9-9 9"/><path class="on late" d="M29 19h11M29 45h11"/>');
  if (p.kind === "quadrupole") {
    const wide = machine.get(`${p.name}_K1`) < 0;
    return wrap(`<g transform="rotate(${wide ? 90 : 0} 32 32)"><ellipse class="beam" cx="32" cy="32" rx="6" ry="12"/>${arrow(90)}${arrow(270)}${arrow(0, "out").replace("M32 4v13m-6-6 6 6 6-6", "M32 15V3m-6 6 6-6 6 6")}${arrow(180, "out").replace("M32 4v13m-6-6 6 6 6-6", "M32 15V3m-6 6 6-6 6 6")}</g>`);
  }
  if (p.kind === "corrector") {
    const x = machine.get(`${p.name}_strength_x`), y = machine.get(`${p.name}_strength_y`), a = Math.atan2(-y, -x) * 180 / Math.PI;
    return wrap(`<g transform="rotate(${x || y ? a : 0} 32 32)">${dot()}<path class="on" d="M46 32h14m-7-7 7 7-7 7"/></g>`);
  }
  if (p.kind === "screen") return wrap(`${dot()}<rect x="12" y="8" width="40" height="48" rx="2"/>`);
  return wrap(`${dot()}<path d="M6 14h52M6 50h52"/>`);
}
