// A beam as the workbench has it, and its numbers.
//
//   beam = { level, count, screens: { YAG1: { id, x, y, xp, yp, dt, dk }, ... }, stats: { YAG1: { ...NUMBERS } }, line: { z, rms_x_mm, ... } }
//
// Up to YAG4 it is called a front: with the same front, every setting that acts only behind YAG4 is a matter of formulas.
import { Flight, START_M, behind } from "../../lab/carry.js";
import { lostAlong, twissAlong, twissOf } from "../../twiss.js";

export const SCREENS = ["YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"], FRONT = SCREENS.slice(0, 4), BACK = SCREENS.slice(4);
export const LINE = ["rms_x_mm", "rms_y_mm", "x_mm", "y_mm", "energy_mev", "emit_x_um", "emit_y_um", "length_ps", "spread_kev", "charge_pc"];
const CROSS = ["xp_mm", "yp_mm"]; // <x p> and <y p>, known behind YAG4 only
const POINTS = 90, END = 17.7927, SOME = 1500; // points along the line behind YAG4, the last [m], particles for them

// The name of a front: its gun, and every changed setting before YAG4 (all of them where the electrons push each other
// behind it too)
export function keyOf({ values, push, gun = "today" }) {
  const base = Runs.index.base;
  return JSON.stringify(Object.entries(values).filter(([k, v]) => (push || !behind(k)) && Math.abs(v - base[k]) > 1e-9 * Math.max(1, Math.abs(v))).map(([k, v]) => [k, Number(v.toPrecision(9))]).concat(push ? [["push", 1]] : [], gun === "today" ? [] : [["gun", gun]]).sort());
}

const about = (v) => { let s = 0; for (const a of v) s += a; const m = s / (v.length || 1); return v.map((a) => a - m); };

// What ../../live/live.js gives; `tracked`: its own numbers to the end of the line, whatever is worked out behind YAG4 later
export function fromRun(r, { values, push, gun = "today", level, count }) {
  const screens = {}, stats = {};
  for (const s of SCREENS) {
    const p = r.screens[s];
    screens[s] = { id: p.id, x: p.x_mm, y: p.y_mm, xp: p.xp_mrad, yp: p.yp_mrad, dt: about(p.t_ps), dk: p.k_kev };
    stats[s] = { ...r.stats[s], arriving: r.stats[s].macroparticles / count };
  }
  const line = { z: r.z1.z }, whole = {};
  for (const k of LINE) line[k] = r.z1[k];
  whole.z = Float32Array.from([...r.z1.z, ...r.z2.z]);
  for (const k of LINE) whole[k] = Float32Array.from([...r.z1[k], ...r.z2[k]]);
  const front = { values, push, gun, level, count, seconds: r.seconds, screens: Object.fromEntries(FRONT.map((s) => [s, screens[s]])), stats: Object.fromEntries(FRONT.map((s) => [s, stats[s]])), line, tracked: { stats, line: whole } };
  if (push) front.whole = { level, count, seconds: r.seconds, screens, stats, line: whole };
  return front;
}

// Some of the particles, the same ones each time and drawn by lot: they were laid out evenly, so every third would be a pattern
export const lot = (i) => { let h = Math.imul(i + 1, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
export const few = (s, most) => { const part = most / s.x.length; return part >= 1 ? s : Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.filter((_, i) => lot(i) < part)])); };

// The whole beam: `front`, and from its particles on YAG4 the way to the end with the magnets of `values`
export function behindYag4(front, values, quick) {
  const start = front.screens.YAG4, at4 = front.stats.YAG4, res = { count: front.count, seconds: front.seconds, screens: { ...front.screens }, stats: { ...front.stats } };
  const z = Float32Array.from({ length: POINTS }, (_, i) => START_M + (END - START_M) * i / (POINTS - 1)), line = { z: Float32Array.from([...front.line.z, ...z]) }, back = Object.fromEntries([...LINE, ...CROSS].map((k) => [k, new Float32Array(POINTS)]));
  if (start.x.length > 2) {
    const flight = new Flight(quick ? few(start, 4000) : start, at4.energy_mev, values), thin = new Flight(few(start, SOME), at4.energy_mev, values), step = quick ? 2 : 1;
    // the numbers of a sample begin as the whole beam's on YAG4 and change as the sample does
    const like = (n, s, from) => { for (const k of ["rms_x_mm", "rms_y_mm", "emit_x_um", "emit_y_um", "length_ps", "spread_kev"]) { const r = at4[k] / from[k]; if (r > 0.4 && r < 2.5) n[k] *= r; if (k.startsWith("emit")) n[k === "emit_x_um" ? "xp_mm" : "yp_mm"] *= r; } n.x_mm += at4.x_mm - from.x_mm; n.y_mm += at4.y_mm - from.y_mm; n.charge_pc = at4.charge_pc * s; return n; };
    const first = flight.to(START_M).numbers(1), firstThin = thin.to(START_M).numbers(1);
    for (const s of BACK) {
      const p = flight.to(Runs.index.positions[s]).now(), here = [], n = flight.numbers(1);
      p.x.forEach((v, i) => { if (v === v) here.push(i); });
      res.screens[s] = here.length === p.x.length ? p : Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Float32Array.from(here, (i) => v[i])]));
      const part = here.length / (p.x.length || 1);
      res.stats[s] = n ? { ...like(n, part, first), arriving: at4.arriving * part, macroparticles: Math.round(at4.macroparticles * part) } : nothing();
    }
    for (let i = 0; i < POINTS; i++) {
      if (i % step && i < POINTS - 1) continue;
      const n = thin.to(z[i]).numbers(1), m = n && like(n, n.charge_pc, firstThin);
      for (const k in back) back[k][i] = m ? m[k] : 0;
      if (step > 1 && i > 0 && i % 2 === 0) for (const k in back) back[k][i - 1] = (back[k][i - 2] + back[k][i]) / 2;
    }
  } else for (const s of BACK) { res.screens[s] = start; res.stats[s] = nothing(); }
  for (const k of LINE) line[k] = Float32Array.from([...front.line[k], ...back[k]]);
  if (start.x.length > 2) for (const k of CROSS) line[k] = Float32Array.from([...new Float32Array(front.line.z.length).fill(NaN), ...back[k]]);
  res.line = line;
  return res;
}
const nothing = () => ({ macroparticles: 0, arriving: 0, charge_pc: 0, x_mm: 0, y_mm: 0, rms_x_mm: 0, rms_y_mm: 0, emit_x_um: 0, emit_y_um: 0, length_ps: 0, energy_mev: 0, spread_kev: 0 });

// The same beam with its Twiss parameters and what is lost, at every screen and along the line; `charge` [pC] is what is asked of the laser
export function finish(beam, charge) {
  const lost = lostAlong(beam.line, charge);
  beam.stats = Object.fromEntries(Object.entries(beam.stats).map(([s, n]) => [s, { ...n, ...(n.arriving && beam.screens[s] ? twissOf(beam.screens[s], n) : {}), lost: Math.max(0, 1 - n.arriving) }]));
  beam.line = { ...beam.line, ...twissAlong(beam.line), lost };
  return beam;
}

// The rms ellipse of two columns: {x, y: its middle, xx, xy, yy}
export function ellipse(a, b) {
  const n = a.length || 1; let x = 0, y = 0, xx = 0, xy = 0, yy = 0;
  for (let i = 0; i < a.length; i++) { x += a[i]; y += b[i]; }
  x /= n; y /= n;
  for (let i = 0; i < a.length; i++) { const u = a[i] - x, v = b[i] - y; xx += u * u; xy += u * v; yy += v * v; }
  return { x, y, xx: xx / n, xy: xy / n, yy: yy / n };
}

// Between two beams, `t` from 0 to 1, for the numbers along the line: so that a better answer glides in
export const together = (a, b, t) => (!a || a.length !== b.length ? b : b.map((v, i) => a[i] + (v - a[i]) * t));
