// The controls: a card for any part of the machine (`Cards`), and all settings at the same time as on a mixing desk
// (`Mixer`). Names and meanings come from ../settings.json, values and rules from ../setting.js; sim.js wires both.
import { behind } from "../lab/carry.js";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), minus = (t) => String(t).replace("-", "\u2212"), few = (v) => minus(Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)), short = (v) => minus(Number(Number(v).toPrecision(4)));
const el = (tag, more = {}, ...inside) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(more)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...inside); return e; }, press = (b, on) => b.setAttribute("aria-pressed", String(on)), text = (e, t) => { if (e.textContent !== t) e.textContent = t; };

// The groups of the mixing desk in the order of the machine: [name, unit, the knobs]
const steer = (n) => [`${n}_strength_x`, `${n}_strength_y`];
export const GROUPS = [
  ["Laser", "", ["laser_sigma_mm", "laser_scale_x", "laser_scale_y", "laser_x_mm", "laser_y_mm", "laser_thin", "laser_thin_deg", "laser_length_ps", "laser_rise_ps"]],
  ["Electron gun", "", ["charge_pC", "Gun_P_actual", "Gun_phid", "work_function_eV", "gun_pitch_mrad", "gun_yaw_mrad"]],
  ["Focusing solenoids", "coil current, A", ["SolBF_current", "SolM_current", "SolL1_current", "SolL2_current", "SolL4_current"]],
  ["Accelerating cavities", "power, 1 is full; phase in \u00b0", ["L1_P_actual", "L1_phid", "L2_P_actual", "L2_phid", "L3_P_actual", "L4_P_actual", "L5_P_actual", "L6_P_actual"]],
  ["Steering magnets", "kick to the left (x) and up (y), T\u00b7mm", ["DT1", "DT2", "DT3", "DT4", "DT5", "DT6", "DT7", "DT8", "DT9", "DT10", "DT12", "ET2"].flatMap(steer)],
  ["Quadrupoles", "K1, 1/m\u00b2", ["DQ1", "DQ2", "DQ3", "DQ4", "DQ5", "DQ6", "DQ7", "DQ8", "DQ9", "DQ10"].map((n) => `${n}_K1`)],
];
export const ALL = GROUPS.flatMap(([, , k]) => k), partOf = (k) => (/^(charge|laser|work|gun_|Gun)/.test(k) ? "Gun" : k.split("_")[0]);
const cssOf = (k) => { const p = partOf(k); return p.startsWith("Sol") ? "solenoid" : p.startsWith("DQ") ? "quadrupole" : /^(DT|ET)/.test(p) ? "corrector" : "copper"; };
// A knob's short name: under a fader, and in the list of a kept setting
const BRIEF = { charge_pC: "charge", laser_sigma_mm: "spot size", laser_scale_x: "wider", laser_scale_y: "taller", laser_x_mm: "right", laser_y_mm: "up", laser_thin: "thin side", laser_thin_deg: "its angle", laser_length_ps: "flash", laser_rise_ps: "rise", Gun_P_actual: "power", Gun_phid: "phase", work_function_eV: "work fn", gun_pitch_mrad: "tilt up", gun_yaw_mrad: "tilt side" };
export const brief = (k) => BRIEF[k] || (k.endsWith("_phid") ? `${partOf(k)} phase` : /_strength_[xy]$/.test(k) ? `${partOf(k)} ${k.at(-1)}` : partOf(k));
export const longer = (k) => (partOf(k) === "Gun" ? { Gun_P_actual: "gun power", Gun_phid: "gun phase", charge_pC: "charge" }[k] || Settings.list[k].label.toLowerCase() : brief(k));
// What a slider's two ends do, where a word says it; else the ends' values stand there
const ENDS = { charge_pC: ["few", "many"], solenoid: ["weak", "strong"], quadrupole: ["wide and flat", "narrow and tall"], x: ["right", "left"], y: ["down", "up"] };
const ends = (k, lo, hi) => ENDS[k] || (k !== "SolBF_current" && ENDS[cssOf(k)]) || (/_strength_[xy]$/.test(k) && ENDS[k.at(-1)]) || [short(lo), short(hi)];
// The knobs a part's card can show, the first at first
const TABS = { Gun: ["charge_pC", "Gun_P_actual", "Gun_phid"] };
const knobsOf = (part) => TABS[part] || ALL.filter((k) => partOf(k) === part);
const tabName = (k) => ({ Gun_P_actual: "power", Gun_phid: "phase" }[k] || (k.endsWith("_x") ? "sideways" : k.endsWith("_y") ? "up, down" : k.endsWith("_phid") ? "phase" : k.endsWith("_P_actual") ? "power" : brief(k)));
// The first sentences of what more of it does, as many as fit two or three lines
const does = (k) => { let t = ""; for (const s of Settings.list[k].more.split(/(?<=\.) /)) { if (t && t.length + s.length > 100) break; t += `${t ? " " : ""}${s}`; } return /^(The|They|One|It) /.test(t) ? `More: ${t[0].toLowerCase()}${t.slice(1)}` : t; };
// The name on a card, and the expert's name below it
const title = (k) => Settings.list[k].called.replace(/^(Steering magnet), .*/, "$1"), expert = (k) => (cssOf(k) === "quadrupole" ? `${partOf(k)}, quadrupole strength K1` : Settings.list[k].label);
export const range = (k, axes) => { const xs = axes[k]; return xs && !behind(k) ? [xs[0], xs.at(-1)] : Setting.range(k); };

// The cards beside the beam. A pressed part's card takes the place of the one of its kind; a kept one stays
export class Cards {
  // `on`: {data, take(knob): one is taken in hand, held(yes): a slider is dragged, all(): open the mixing desk, photo(part): the picture's place 0 to 1, stat(values): the numbers at YAG7 of a setting or null}
  constructor(box, on) { this.box = box; this.on = on; this.list = []; this.most = 8; this.boxes = new Map(); }
  open(list) { this.list = list; this._show(); }
  get names() { return this.list.map((c) => `${c.k}${c.kept ? "*" : ""}`).join(","); }
  // The card of `part`, shown; false if the part has no setting
  part(part) { const at = this.list.find((c) => partOf(c.k) === part); if (at) return at.k; const k = knobsOf(part)[0]; return k ? this.knob(k) : null; }
  knob(k) {
    const same = this.list.find((c) => partOf(c.k) === partOf(k)); if (same) { if (same.k !== k) { same.k = k; this._show(); } return k; }
    const free = this.list.findIndex((c) => !c.kept && cssOf(c.k) === cssOf(k)); if (free >= 0) this.list[free] = { k }; else { if (this.list.length >= this.most) { const i = this.list.findIndex((c) => !c.kept); this.list.splice(i < 0 ? 0 : i, 1); } this.list.push({ k }); } this._show(); return k;
  }
  _show() { this.box.replaceChildren(...this.list.map((c) => this._card(c))); this.show(); this.mark(this.mine); }
  mark(part) { this.mine = part; for (const b of this.box.children) b.classList.toggle("mine", partOf(b.dataset.knob) === part); }
  show() { for (const b of this.box.children) b.show(); }
  _card(c) {
    const k = c.k, { on } = this, t = Settings.list[k], a = Setting.about(k), xs = on.data.axes[k] || [], [lo, hi] = range(k, on.data.axes), start = Setting.start(k), part = partOf(k), tabs = knobsOf(part), name = title(k);
    const slide = el("input", { type: "range", min: lo, max: hi, step: "any", "aria-label": `${name}, ${t.label}` }), marks = el("i", { className: "marks" }), field = Setting.field(k, { ariaLabel: `${name}, exact value` }), back = el("button", { type: "button", className: "back", textContent: "Put back" }), now = el("p", { className: "now", "data-words": "" }), keep = el("button", { type: "button", className: "kept", textContent: c.kept ? "Kept" : "Keep this card" });
    for (const x of new Set([...xs, start])) if (x >= lo && x <= hi) marks.append(el("i", { style: `--p:${(x - lo) / (hi - lo)}`, className: x === start ? "start" : "" }));
    const near = (v) => { for (const x of [...xs, start]) if (Math.abs(x - v) < (hi - lo) * 0.012) return x; const q = Setting.step(k); return clamp(Setting.clean(Math.round(v / q) * q), lo, hi); };
    slide.addEventListener("input", () => { on.held(true); Setting.set(k, near(Number(slide.value)), true); }); slide.addEventListener("change", () => { on.held(false); Setting.go(); });
    slide.addEventListener("keydown", (ev) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[ev.key]; if (d) { ev.preventDefault(); Setting.set(k, Setting.clean(Setting.get(k) + d * Setting.step(k) * (ev.shiftKey ? 10 : 1)), "steps"); } });
    back.addEventListener("click", () => Setting.set(k, start)); press(keep, Boolean(c.kept)); keep.addEventListener("click", () => { c.kept = !c.kept; press(keep, c.kept); keep.textContent = c.kept ? "Kept" : "Keep this card"; on.take(k); });
    const row = el("p", { className: "tabs" }); if (tabs.length > 1) for (const x of tabs) { const b = el("button", { type: "button", textContent: tabName(x) }); press(b, x === k); b.addEventListener("click", () => { c.k = x; this._show(); on.take(x); this.box.querySelector(`[data-knob="${x}"] .tabs [aria-pressed="true"]`)?.focus(); }); row.append(b); }
    if (part === "Gun") { const b = el("button", { type: "button", textContent: `${GROUPS[0][2].length + GROUPS[1][2].length - tabs.length} more` }); b.addEventListener("click", () => on.all()); row.append(b); }
    const [low, high] = ends(k, lo, hi), box = el("section", { className: "knob", "data-knob": k, style: `--c:var(--${cssOf(k)})`, "aria-label": name }, el("i", { className: "photo", style: `--at:${on.photo(part)}` }), el("h2", {}, el("span", { "data-term": `part:${part}`, textContent: name }), el("small", { "data-term": `knob:${k}`, textContent: expert(k) })), el("p", { className: "value" }, field, el("span", { "data-words": "", textContent: a.unit.replace("W", "") }), Setting.stepper(k, -1), Setting.stepper(k, 1)), row, el("div", { className: "slide" }, slide, marks, el("small", { textContent: low }), el("small", { textContent: high })), el("p", { className: "does", "data-words": "", textContent: does(k) }), now, el("p", { className: "acts" }, keep, back));
    for (const w of ["pointerenter", "focusin", "pointerdown"]) box.addEventListener(w, () => { if (this.mine !== part) on.take(k); });
    box.show = () => { const v = Setting.get(k); slide.value = v; slide.style.setProperty("--p", clamp((v - lo) / (hi - lo), 0, 1)); slide.setAttribute("aria-valuetext", `${short(v)} ${a.unit}`); fill(field, v); back.classList.toggle("off", !Setting.edited(k)); };
    box.effect = () => this._effect(k, now, a.unit.replace("W", "")); return box;
  }
  // What each card's control does to the beam at the last screen: against its start value, the rest as it is
  effects(values) { this.values = values; for (const b of this.box.children) b.effect(); }
  async _effect(k, now, unit) {
    const v = Setting.get(k), start = Setting.start(k), base = this.values, turn = now.turn = (now.turn || 0) + 1; if (!base) return; const same = Math.abs(v - start) < 1e-9 * Math.max(1, Math.abs(v)), tried = Settings.list[k].tried, xs = this.on.data.axes[k] || tried.map((r) => r[0]), other = same ? xs.find((x) => x > start * (start > 0 ? 1.0001 : 1) + 1e-9) ?? xs[0] : start;
    let mine = await this.on.stat(base), that = await this.on.stat({ ...base, [k]: other }); if (turn !== now.turn) return;
    // the runs of ../settings.json: only this one turned from the start setting
    if (!that && same && !Setting.changes().length) { const r = tried.find((x) => Math.abs(x[0] - other) < 1e-6); if (r) that = { rms_x_mm: r[1], rms_y_mm: r[2], x_mm: r[3], y_mm: r[4], energy_mev: r[5] }; }
    if (!mine || !that) { now.textContent = `${same ? "At its start value." : `Its start value is ${short(start)} ${unit}.`} What it alone does here is not computed.`; return; }
    // [the number, what stands behind it]
    const css = cssOf(k), side = (q, a, b) => [few(Math.abs(q)), Math.abs(q) < 0.005 ? "mm" : q < 0 ? `mm ${a}` : `mm ${b}`], says = css === "corrector" ? (s) => k.endsWith("x") ? side(s.x_mm, "left", "right") : side(s.y_mm, "down", "up") : /_P_actual$|_phid$/.test(k) && k !== "Gun_phid" ? (s) => [few(s.energy_mev), "MeV"] : /^(laser_[xy]_|gun_)/.test(k) ? (s) => [few(Math.hypot(s.x_mm, s.y_mm)), "mm off centre"] : css === "quadrupole" || k.startsWith("laser_scale") ? (s) => [`${few(s.rms_x_mm)} \u00d7 ${few(s.rms_y_mm)}`, "mm"] : (s) => [few(s.rms_x_mm), "mm wide"], [a, b] = (same ? [mine, that] : [that, mine]).map(says);
    now.replaceChildren(same ? `At ${short(other)} ${unit}: ` : `From ${short(start)} to ${short(v)} ${unit}: `, el("b", { textContent: `${a[0]}${a[1] === b[1] || Number(a[0]) === 0 ? "" : ` ${a[1]}`} \u2192 ${b.join(" ")}` }), " at YAG7");
  }
}
function fill(field, v) { if (document.activeElement !== field || !field.matches(":focus-visible") || Math.abs(Number(field.value) - v) > Math.abs(v) * 1e-4) field.value = Setting.typed(Number(v.toPrecision(4))); }

// All settings, each a fader. Press names to choose several: then one fader moves them all by the same share of their range
export class Mixer {
  // `on`: {axes, held(yes), take(knob), ready: [[button, {knob: value} or a function that gives them, whether the others go back to the start], ...], close()}
  constructor(box, on) { this.box = box; this.on = on; this.chosen = new Set(); this.faders = new Map(); this.past = []; this.snap = "{}"; }
  _build() {
    const button = (t, f, more = {}) => { const b = el("button", { type: "button", textContent: t, ...more }); b.addEventListener("click", f); return b; };
    this.undo = button("Undo", () => this.back()); this.none = button("Choose none", () => this.choose([])); this.tip = el("p", { id: "tip", "data-words": "" });
    this.box.append(el("div", { id: "mixhead" }, el("h2", { textContent: "All settings" }), ...this.on.ready.map(([t, v, alone]) => button(t, () => this.many(typeof v === "function" ? v() : v, false, alone))), this.undo, this.none, button("Back to the cards", () => this.on.close(), { id: "shut" })), this.tip, ...GROUPS.map(([name, unit, ks]) => el("section", { className: "group", style: `--c:var(--${cssOf(ks[0])})` }, el("h3", { "data-words": "" }, name, unit ? el("small", { textContent: ` ${unit}` }) : ""), el("p", {}, button("Choose all", () => this.choose(ks.every((k) => this.chosen.has(k)) ? [...this.chosen].filter((k) => !ks.includes(k)) : [...this.chosen, ...ks]), { ariaLabel: `Choose all: ${name}` }), button("Put back", () => this.many(Object.fromEntries(ks.map((k) => [k, Setting.start(k)]))), { ariaLabel: `Put back: ${name}` })), el("div", { className: "faders" }, ...ks.map((k) => this._fader(k))))));
    this.box.addEventListener("paste", (ev) => this._paste(ev)); this.built = true;
  }
  open() { if (!this.built) this._build(); this.show(); this._told(); }
  _fader(k) {
    const t = Settings.list[k], [lo, hi] = range(k, this.on.axes), start = Setting.start(k), unit = t.unit, name = el("button", { type: "button", className: "name", textContent: brief(k), "data-term": `knob:${k}`, "data-act": "" }), track = el("div", { className: "track", role: "slider", tabIndex: 0, "aria-label": `${t.called}, ${t.label}`, "aria-valuemin": lo, "aria-valuemax": hi, "aria-orientation": "vertical" }, el("i", { className: "zero", style: `--p:${clamp((start - lo) / (hi - lo), 0, 1)}` }), el("i", { className: "grip" })), field = Setting.field(k, { ariaLabel: `${t.called}, ${t.label}, value` }), box = el("div", { className: "fader", "data-fader": k }, name, track, field);
    press(name, false); name.addEventListener("click", () => { this.chosen.has(k) ? this.chosen.delete(k) : this.chosen.add(k); this.show(); this._told(k); });
    // drawn along its longer side: upright on a wide window, lying on a phone
    let from = null; const share = (ev) => { const r = track.getBoundingClientRect(); return r.height > r.width ? (r.bottom - 9 - ev.clientY) / (r.height - 18) : (ev.clientX - r.left - 9) / (r.width - 18); };
    track.addEventListener("pointerdown", (ev) => { if (ev.button || from) return; ev.preventDefault(); track.focus({ preventScroll: true }); track.setPointerCapture(ev.pointerId); from = { at: share(ev), moved: false, all: this._with(k).map((x) => [x, Setting.get(x)]), id: ev.pointerId }; this._told(k); });
    track.addEventListener("pointermove", (ev) => { if (!from || ev.pointerId !== from.id) return; const d = share(ev) - from.at; if (!from.moved && Math.abs(d) < 0.012) return; from.moved = true; this.on.held(true); this._move(from.all, d, true); });
    const end = (ev) => { if (!from || ev.pointerId !== from.id) return; const f = from; from = null; if (f.moved) { this.on.held(false); Setting.go(); this.settle(); } else if (ev.type === "pointerup") { const d = clamp(f.at, 0, 1) - (Setting.get(k) - lo) / (hi - lo); if (Math.abs(d) > 0.08) this._move(f.all, d, false); } }; for (const w of ["pointerup", "pointercancel", "lostpointercapture"]) track.addEventListener(w, end);
    track.addEventListener("dblclick", () => this.many({ [k]: start })); track.addEventListener("focus", () => this._told(k));
    track.addEventListener("keydown", (ev) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[ev.key]; if (d) { ev.preventDefault(); this._move(this._with(k).map((x) => [x, Setting.get(x)]), d * (ev.shiftKey ? 10 : 1) * Setting.step(k) / (hi - lo), "steps"); } if (ev.key === "Home") { ev.preventDefault(); this.many({ [k]: start }); } });
    box.show = () => { const v = Setting.get(k); track.style.setProperty("--p", clamp((v - lo) / (hi - lo), 0, 1)); track.setAttribute("aria-valuenow", v); track.setAttribute("aria-valuetext", `${short(v)} ${unit}`); fill(field, v); box.classList.toggle("edited", Setting.edited(k)); press(name, this.chosen.has(k)); }; this.faders.set(k, box); return box;
  }
  _with(k) { return this.chosen.has(k) ? [...this.chosen] : [k]; }
  _move(all, d, moving) {
    const to = {}; for (const [k, v] of all) { const [lo, hi] = range(k, this.on.axes), q = Setting.step(k), start = Setting.start(k), x = clamp(v + d * (hi - lo), Math.min(lo, v), Math.max(hi, v)); to[k] = moving !== "steps" && Math.abs(x - start) < (hi - lo) * 0.015 ? start : clamp(Setting.clean(Math.round(x / q) * q), Math.min(lo, v), Math.max(hi, v)); } this.many(to, moving);
  }
  // Many values at once, one new beam. `alone`: all others go back to the start
  many(to, moving, alone) {
    if (alone) Setting.reset(); const no = Object.entries(to).filter(([k, v]) => !Setting.known(k) || Setting.refused(k, v)); for (const [k, v] of Object.entries(to)) if (!no.some(([n]) => n === k)) Setting.values[k] = v;
    this.on.changed(); if (moving === "steps") { clearTimeout(this.late); this.late = setTimeout(() => Setting.go(), 350); } else Setting.go(Boolean(moving)); if (no.length) text(this.tip, `${no.map(([k]) => k).join(", ")}: this value cannot be set.`);
  }
  // Every finished change can be undone, wherever on the page it was made
  settle() { const now = JSON.stringify(Object.fromEntries(Setting.changes().map((k) => [k, Setting.get(k)]))); if (now === this.snap) return; this.past.push(this.snap); if (this.past.length > 200) this.past.shift(); this.snap = now; this._undoable(); }
  back() { if (!this.past.length) return; this.snap = this.past.pop(); this._undoable(); this.many(JSON.parse(this.snap), false, true); }
  _undoable() { if (this.undo) this.undo.disabled = !this.past.length; }
  choose(ks) { this.chosen = new Set(ks); this.show(); this._told(); }
  show() { if (!this.built) return; for (const b of this.faders.values()) b.show(); this.none.classList.toggle("off", !this.chosen.size); this._undoable(); }
  _told(k) { const n = this.chosen.size; text(this.tip, n > 1 && (!k || this.chosen.has(k)) ? `${n} are chosen: move one fader and all ${n} move by the same share of their range.` : k ? `${Settings.list[k].called}, ${Settings.list[k].label}. ${does(k)}` : "Pull a fader or type a value. Press names to choose several and move them together. You can also paste values, as a row of numbers or as lines like DQ4 0.5."); if (k) this.on.take(k); }
  // "DQ4 0.5" or "DQ4_K1 = 0.5" in lines, or numbers alone: they go on from the field in hand
  _paste(ev) {
    const t = ev.clipboardData.getData("text").replace(/\u2212/g, "-"), to = {}, first = ev.target.closest?.("[data-fader]")?.dataset.fader; let bad = 0; const lines = t.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean), named = lines.map((l) => l.match(/^([A-Za-z]\w*(?: [xy])?)\s*[=:,\t ]\s*(-?[\d.]+(?:e-?\d+)?)\b/i));
    if (named.some(Boolean)) for (const m of named) { if (!m) { bad++; continue; } const n = m[1].toLowerCase(), k = ALL.find((x) => x.toLowerCase() === n) || ALL.find((x) => brief(x).toLowerCase() === n || longer(x).toLowerCase() === n || (partOf(x) !== "Gun" && partOf(x).toLowerCase() === n)); if (k) to[k] = Number(m[2]); else bad++; }
    else { const v = t.trim().split(/[\s;]+/).map(Number); if (v.length < 2 || v.some((x) => !Number.isFinite(x)) || !first) return; const i = ALL.indexOf(first); v.forEach((x, j) => { if (ALL[i + j]) to[ALL[i + j]] = x; }); }
    ev.preventDefault(); document.activeElement?.blur?.(); this.many(to); text(this.tip, `${Object.keys(to).length} values were pasted: ${Object.keys(to).map(longer).join(", ")}.${bad ? ` Not understood: ${bad} of the lines.` : ""}`);
  }
}
