// The door "Settings": all of them in one list in the order of the machine, each with its slider and a number to type; on
// top what is changed now, and whole settings to begin with. A search finds any of them.
import { shown } from "../gauge.js";
import { gunNotes } from "./gun.js";
import { LARGE_SPOT, placeIn, rangeOf, valueAt } from "../bench/words.js";
import { warnings } from "../warn.js";

const steer = (n) => [`${n}_strength_x`, `${n}_strength_y`];
const GROUPS = [
  ["Electron gun", ["charge_pC", "Gun_P_actual", "Gun_phid", "work_function_eV", "gun_pitch_mrad", "gun_yaw_mrad"]],
  ["Laser", ["laser_sigma_mm", "laser_shape", "laser_scale_x", "laser_scale_y", "laser_x_mm", "laser_y_mm", "laser_thin", "laser_thin_deg", "laser_length_ps", "laser_rise_ps"]],
  ["Focusing coils", ["SolBF_current", "SolM_current", "SolL1_current", "SolL2_current", "SolL4_current"]],
  ["Accelerating cavities", ["L1_P_actual", "L1_phid", "L2_P_actual", "L2_phid", "L3_P_actual", "L4_P_actual", "L5_P_actual", "L6_P_actual"]],
  ["Steering magnets", ["DT1", "DT2", "DT3", "DT4", "DT5", "DT6", "DT7", "DT8", "DT9", "DT10", "DT12", "ET2"].flatMap(steer)],
  ["Four-pole magnets", ["DQ1", "DQ2", "DQ3", "DQ4", "DQ5", "DQ6", "DQ7", "DQ8", "DQ9", "DQ10"].map((n) => `${n}_K1`)],
  ["Pipe, radius assumed", ["pipe_front_mm", "pipe_back_mm"]],
];
const PRESETS = [
  ["As it ran on 19 November", {}],
  ["Small and round", { SolM_current: 460 }],
  ["Flat and wide", { SolM_current: 430, DQ4_K1: -1 }],
  ["Few electrons", { charge_pC: 100 }],
  ["Very many electrons", { charge_pC: 3000 }],
  ["Too strong a coil", { SolM_current: 490 }],
];
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
const partOf = (k) => (/^(charge|laser|work|gun_|Gun)/.test(k) ? "Gun" : k.split("_")[0]);

export class SettingsDoor {
  // `on.look(part)`: go there; `on.bench()`: opens the workbench, which then has the full list instead of this door
  constructor(box, machine, on) {
    Object.assign(this, { box, machine, on, rows: new Map() });
    this.find = make("input", { type: "search", placeholder: "Find a setting", className: "door-find" });
    this.find.setAttribute("aria-label", "Find a setting");
    this.find.addEventListener("input", () => this._search());
    this.changed = make("div", { className: "door-changed" });
    const presets = make("div", { className: "door-presets" }), begin = () => presets.replaceChildren(...(machine.gun.id === "today" ? PRESETS : [["The start setting of this gun", {}], ...machine.gun.cases.map((c) => [c.name, c.state])]).map(([name, values]) => {
      const b = make("button", { type: "button", className: "btn", textContent: name });
      b.addEventListener("click", () => machine.many(values));
      return b;
    }));
    begin();
    machine.on("gun", () => { begin(); for (const [k, r] of this.rows) if (k !== "charge_pC") [r.slide.min, r.slide.max] = rangeOf(k); this.show(); });
    this.presets = make("section", {}, make("h3", { textContent: "Begin with" }), presets);
    this.groups = GROUPS.map(([name, knobs]) => make("section", {}, make("h3", { textContent: name }), ...knobs.map((k) => this._row(k))));
    this.rows.get("charge_pC").row.after(this.warn = make("div", { className: "door-warn", role: "status", hidden: true }));
    this.gun = make("section", {}, make("h3", { textContent: "Which electron gun" }), gunNotes(machine));
    this.empty = make("p", { textContent: "No setting has this name.", hidden: true });
    const share = make("button", { type: "button", className: "btn", textContent: "Copy a link to this setting" });
    Setting.share(share);
    const open = make("button", { type: "button", className: "btn main", textContent: "All settings, on the workbench" });
    open.addEventListener("click", () => on.bench());
    box.append(...(on.bench ? [open] : []), this.find, this.gun, this.changed, this.presets, ...this.groups, this.empty, make("nav", { className: "door-more" }, share));
    machine.on("setting", () => this.show()).on("beam", () => this.show());
  }

  _row(k) {
    // the charge and the laser spot as wide as on the workbench; the charge's slider counts in factors
    const s = Settings.list[k], factors = k === "charge_pC", [lo, hi] = factors ? [0, 1] : rangeOf(k), m = this.machine, at = () => (factors ? valueAt(k, Number(slide.value)) : Number(Number(slide.value).toPrecision(4)));
    const name = make("button", { type: "button", className: "row-name", title: `Look at ${partOf(k)}` }, make("b", { textContent: s.label }), make("span", { textContent: s.called }));
    name.addEventListener("click", () => { if (!k.startsWith("pipe_")) this.on.look(partOf(k), k); });
    const value = make("input", { type: "text", inputMode: "decimal", className: "row-value" }), slide = make("input", { type: "range", className: "slider", step: "any", min: lo, max: hi });
    if (s.names) {
      const choice = make("select", { className: "row-value row-choice" }, ...s.names.map((n, i) => make("option", { value: i, textContent: n }))), row = make("div", { className: "row" }, name, choice);
      choice.setAttribute("aria-label", s.label); choice.addEventListener("change", () => m.turn(k, Number(choice.value)));
      this.rows.set(k, { row, value: choice, slide: make("input"), words: `${s.label} ${s.called} ${k} ${s.plain}`.toLowerCase() });
      return row;
    }
    value.setAttribute("aria-label", `${s.label}, value`);
    slide.setAttribute("aria-label", s.label);
    slide.addEventListener("input", () => m.turn(k, at(), true));
    slide.addEventListener("change", () => m.turn(k, at()));
    const typed = () => { const v = Number(value.value.replace(",", ".").replace("\u2212", "-")); if (value.value.trim() && Number.isFinite(v)) m.turn(k, v); this.show(); };
    value.addEventListener("change", typed);
    value.addEventListener("focus", () => value.select());
    const row = make("div", { className: "row" }, name, slide, value, make("span", { className: "row-unit", textContent: s.unit }));
    this.rows.set(k, { row, value, slide, words: `${s.label} ${s.called} ${k} ${s.plain}`.toLowerCase() });
    return row;
  }

  show() {
    if (this.box.hidden) return;
    const { machine } = this, changed = machine.changed.filter((k) => this.rows.has(k));
    for (const [k, r] of this.rows) {
      const v = machine.get(k);
      if (document.activeElement !== r.value) r.value.value = shown(v);
      if (document.activeElement !== r.slide || !r.slide.matches(":active")) r.slide.value = k === "charge_pC" ? placeIn(k, v) : v;
      r.row.classList.toggle("changed", changed.includes(k));
    }
    this._warn();
    const key = [machine.gun.id, ...changed].join();
    if (key === this.key) return;
    this.key = key;
    const back = (label, f) => { const b = make("button", { type: "button", className: "btn", textContent: label }); b.addEventListener("click", f); return b; };
    this.changed.replaceChildren(...(changed.length ? [
      make("h3", { textContent: changed.length === 1 ? "One setting is changed" : `${changed.length} settings are changed` }),
      ...changed.slice(0, 8).map((k) => back(`Put ${Settings.list[k].label} back`, () => machine.turn(k, machine.start(k)))),
      ...(changed.length > 1 ? [back("Put all back", () => machine.many({}))] : []),
    ] : []));
  }

  _warn() {
    if (!this.machine.beam) return;
    const w = warnings(this.machine), lines = [w.left, ...w.screens, w.left && w.lost.includes("at the cathode") ? "" : w.lost, w.checked].filter(Boolean), key = lines.join(" ");
    this.warn.hidden = !lines.length;
    if (key === this.warned) return;
    this.warned = key;
    const larger = make("button", { type: "button", className: "btn", textContent: "Take a larger laser spot" });
    larger.addEventListener("click", () => this.machine.turn("laser_sigma_mm", LARGE_SPOT));
    this.warn.replaceChildren(...lines.map((t) => make("p", { textContent: t })), ...(w.left && this.machine.get("laser_sigma_mm") < LARGE_SPOT ? [larger] : []));
  }

  _search() {
    const words = this.find.value.toLowerCase().split(/\s+/).filter(Boolean);
    for (const r of this.rows.values()) r.row.hidden = !words.every((w) => r.words.includes(w));
    for (const g of this.groups) g.hidden = !g.querySelector(".row:not([hidden])");
    this.presets.hidden = this.gun.hidden = words.length > 0;
    this.empty.hidden = this.groups.some((g) => !g.hidden);
  }
}
