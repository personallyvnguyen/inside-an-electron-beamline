// The names of the settings in the table, their groups, and how a number is written.
//
// A name is [what it is, the expert's short name]. In a group of equal parts the short name stands first.

const steer = (n) => [`${n}_strength_x`, `${n}_strength_y`];
const STEERERS = ["DT1", "DT2", "DT3", "DT4", "DT5", "DT6", "DT7", "DT8", "DT9", "DT10", "DT12", "ET2"];
const QUADS = Array.from({ length: 10 }, (_, i) => `DQ${i + 1}`);

// The pipe's radius up to YAG4 and behind it: to begin with, and a narrower choice. Both are assumed, the machine's true widths are
// not known to us. 60 mm stays the start: with 25 and 15 mm the start setting keeps its numbers, but 50 nC loses three quarters and
// several stored settings lose too
export const PIPES = [["60 and 60 mm", { pipe_front_mm: 60, pipe_back_mm: 60 }], ["25 and 15 mm", { pipe_front_mm: 25, pipe_back_mm: 15 }]];

// What matters most: we assume that an operator turns the focusing coil behind the gun first, then the steering magnets, then the
// four-pole magnets, and that SolBF stays at 550 A, so that it is not among them. After them the
// charge and the laser spot, which decide how hard the electrons push each other
export const FIRST = ["SolM_current", "SolL1_current", "DT1_strength_x", "DT1_strength_y", "DT8_strength_x", "DT8_strength_y", "DQ4_K1", "DQ5_K1", "DQ6_K1", "DQ7_K1", "charge_pC", "laser_sigma_mm", "laser_shape"];

export const GROUPS = [
  ["Focusing coils", ["SolBF_current", "SolM_current", "SolL1_current", "SolL2_current", "SolL4_current"]],
  ["Steering magnets", STEERERS.flatMap(steer)],
  ["Four-pole magnets", QUADS.map((n) => `${n}_K1`)],
  ["Laser and charge", ["charge_pC", "laser_sigma_mm", "laser_shape", "laser_length_ps", "laser_rise_ps", "laser_x_mm", "laser_y_mm", "laser_scale_x", "laser_scale_y", "laser_thin", "laser_thin_deg", "work_function_eV"]],
  ["Electron gun", ["Gun_P_actual", "Gun_phid", "gun_pitch_mrad", "gun_yaw_mrad"]],
  ["Accelerating cavities", ["L1_P_actual", "L1_phid", "L2_P_actual", "L2_phid", "L3_P_actual", "L4_P_actual", "L5_P_actual", "L6_P_actual"]],
  ["Pipe", ["pipe_front_mm", "pipe_back_mm"]],
];

export const NAMES = {
  pipe_front_mm: ["Pipe to YAG4", ""], pipe_back_mm: ["Pipe behind YAG4", ""],
  charge_pC: ["Bunch charge", ""], laser_sigma_mm: ["Laser spot size", "rms"], laser_shape: ["Laser spot shape", ""], laser_length_ps: ["Laser pulse length", ""], laser_rise_ps: ["Laser pulse rise", ""],
  laser_x_mm: ["Laser off centre", "x"], laser_y_mm: ["Laser off centre", "y"], laser_scale_x: ["Laser spot stretch", "x"], laser_scale_y: ["Laser spot stretch", "y"],
  laser_thin: ["Laser spot thinned", ""], laser_thin_deg: ["Thinned towards", ""], work_function_eV: ["Cathode work function", ""],
  Gun_P_actual: ["Gun power", ""], Gun_phid: ["Gun phase", ""], gun_pitch_mrad: ["Gun tilt", "pitch"], gun_yaw_mrad: ["Gun tilt", "yaw"],
  SolBF_current: ["Focusing coil", "SolBF"], SolM_current: ["Focusing coil", "SolM"], SolL1_current: ["Focusing coil", "SolL1"], SolL2_current: ["Focusing coil", "SolL2"], SolL4_current: ["Focusing coil", "SolL4"],
  ...Object.fromEntries(["L1", "L2", "L3", "L4", "L5", "L6"].map((n) => [`${n}_P_actual`, ["Cavity power", n]])), L1_phid: ["Cavity phase", "L1"], L2_phid: ["Cavity phase", "L2"],
  ...Object.fromEntries(QUADS.map((n) => [`${n}_K1`, ["Four-pole magnet", n]])),
  ...Object.fromEntries(STEERERS.flatMap((n) => [[`${n}_strength_x`, ["Steering", `${n} x`]], [`${n}_strength_y`, ["Steering", `${n} y`]]])),
};
export const nameOf = (k) => { const [what, short] = NAMES[k.replace(".steering", "")] || [k, ""]; return (short ? `${what} ${short}` : what) + (k.endsWith(".steering") ? ", steering part" : ""); };

// The charge goes from 100 pC to 60 nC here, the laser spot up to 10 mm in radius: wider than the sliders of the other pages. Over so
// wide a range the charge's slider counts in factors, and its step grows with it
const WIDE = { charge_pC: [100, 60000], laser_sigma_mm: [1, 5] };
export const rangeOf = (k) => WIDE[k] && !(k === "laser_sigma_mm" && Setting.range(k)[1] > 5) ? WIDE[k] : Setting.range(k);
const byFactors = (k) => k === "charge_pC";
export const placeIn = (k, v) => { const [lo, hi] = rangeOf(k); return Math.min(1, Math.max(0, byFactors(k) ? Math.log(Math.max(v, 1) / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo))); };
export const valueAt = (k, part) => { const [lo, hi] = rangeOf(k), q = k === "laser_shape" ? 1 : Setting.step(k) / 5; return byFactors(k) ? Number((lo * (hi / lo) ** part).toPrecision(2)) : Setting.clean(Math.round((lo + part * (hi - lo)) / q) * q); };
export const stepOf = (k) => { const v = Setting.get(k); return byFactors(k) && v > 3000 ? 10 ** Math.floor(Math.log10(v / 30)) : Setting.step(k); };

// Two charges to begin with, a small and a large one: we assume that the machine runs with both. So many electrons as 50 nC cannot leave the metal within today's spot of 1.875 mm
// rms: it comes with one of 9 mm in radius, which Neveu and others (Phys. Rev. Accel. Beams 22, 054602, 2019) used for 40 nC
export const CHARGES = [["1 nC", { charge_pC: 1000 }], ["50 nC", { charge_pC: 50000, laser_sigma_mm: 4.5 }]];
export const LARGE_SPOT = 4.5;
// The tracker was compared with RF-Track up to this charge [pC]
export const CHECKED = 3000;

export const minus = (s) => String(s).replace("-", "\u2212");
// A setting's value in the table: four or five digits; the field has all of them once it is opened
export const brief = (v) => minus(Number(Number(v).toPrecision(Math.abs(v) >= 1000 ? 5 : 4)));
// A result: three digits
export const three = (v) => { if (!Number.isFinite(v)) return ""; const a = Math.abs(v); return minus(a >= 999.5 ? Math.round(v).toString() : a >= 99.95 ? v.toFixed(0) : a >= 9.995 ? v.toFixed(1) : a >= 0.0995 || a < 5e-4 ? v.toFixed(2) : v.toFixed(3)); };
export const unitOf = (k) => Settings.list[k.replace(".steering", "")].unit;
// A setting that is a choice has names for its values
export const namesOf = (k) => Settings.list[k.replace(".steering", "")].names;
export const written = (k, v) => namesOf(k)?.[v] ?? brief(v);
export const withUnit = (k, v) => { if (namesOf(k)) return written(k, v); const u = unitOf(k); return brief(v) + (u === "\u00b0" ? u : u && ` ${u}`); };

// The numbers at a screen: [the key in a beam's stats, name, unit, of terms.json, "part" of the old value or a "step" in its unit]
export const NUMBERS = [
  ["emit_x_um", "Emittance x", "mm\u00b7mrad", "part"], ["emit_y_um", "Emittance y", "mm\u00b7mrad", "part"], ["energy_mev", "Energy", "MeV", "step"],
  ["alpha_x", "Twiss alpha x", "", "step"], ["alpha_y", "Twiss alpha y", "", "step"], ["beta_x", "Twiss beta x", "m", "part"], ["beta_y", "Twiss beta y", "m", "part"], ["gamma_x", "Twiss gamma x", "1/m", "part"], ["gamma_y", "Twiss gamma y", "1/m", "part"],
  ["lost", "Lost", "%", "step"],
  ["rms_x_mm", "Width, rms x", "mm", "part"], ["rms_y_mm", "Height, rms y", "mm", "part"], ["x_mm", "Off centre x", "mm", "step"], ["y_mm", "Off centre y", "mm", "step"],
  ["spread_kev", "Energy spread, rms", "keV", "part"], ["length_ps", "Bunch length, rms", "ps", "part"],
];
// The rows of the table of numbers: [name, its columns: x and y, or one]
export const ROWS = [["Emittance", "emit_x_um", "emit_y_um"], ["Energy", "energy_mev"], ["Twiss alpha", "alpha_x", "alpha_y"], ["Twiss beta", "beta_x", "beta_y"], ["Twiss gamma", "gamma_x", "gamma_y"], ["Lost", "lost"], ["Size, rms", "rms_x_mm", "rms_y_mm"], ["Off centre", "x_mm", "y_mm"], ["Energy spread, rms", "spread_kev"], ["Bunch length, rms", "length_ps"]];
// How `v` differs from `was`, in words short enough for a cell; "same" below what the runs can tell
export function change([key, , , how], v, was) {
  if (was === undefined || !Number.isFinite(v)) return "";
  if (key === "lost") { v *= 100; was *= 100; }
  if (how === "step") { const d = v - was; return Math.abs(d) < 0.005 ? "same" : `${d > 0 ? "+" : "\u2212"}${three(Math.abs(d))}`; }
  if (!was) return "";
  const p = 100 * (v / was - 1);
  return Math.abs(p) < 0.05 ? "same" : p > 900 ? `\u00d7 ${three(v / was)}` : `${p > 0 ? "+" : "\u2212"}${Math.abs(p) < 9.95 ? Math.abs(p).toFixed(1) : Math.abs(p).toFixed(0)} %`;
}
export const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
export const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
