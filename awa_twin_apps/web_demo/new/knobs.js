"use strict";

// Every knob of the twin, typed or moved in fine steps, and the live run of what was not stored. The rows are those of the
// twin viewer's settings table, in its order: a steering magnet's kick has its two parts there, the setpoint's and the
// steering's, and the twin runs with their sum. Uses app.js's `page` and `show()`.

// Each knob's usual range for its slider, and between what values it was varied when the tracker was compared with RF-Track
// (24 settings off the grid, up to 46 knobs at once); none: this one was not
const RANGE = {
  charge_pC: [50, 3000, 127, 2980],
  laser_sigma_mm: [1, 2.5, 1.57, 2.16],
  laser_scale_x: [0.8, 1.2, 0.855, 1.14],
  laser_scale_y: [0.8, 1.2, 0.851, 1.09],
  laser_thin: [0, 0.2, 0.0915, 0.153],
  laser_thin_deg: [0, 360, 130, 296],
  laser_x_mm: [-1, 1, -0.446, 0.496],
  laser_y_mm: [-1, 1, -0.448, 0.437],
  laser_length_ps: [2, 10, 3.22, 8.47],
  laser_rise_ps: [0.1, 1.5, 0.317, 0.884],
  work_function_eV: [3, 4.6, 3.2, 4.17],
  SolBF_current: [450, 650, 510, 596],
  Gun_P_actual: [0.8, 1.3, 0.869, 1.15],
  Gun_phid: [-30, 30, -17.8, 16.4],
  gun_pitch_mrad: [-1, 1, -0.41, 0.568],
  gun_yaw_mrad: [-1, 1, -0.526, 0.58],
  SolM_current: [280, 500, 340, 480],
  L1_P_actual: [0, 1.2],
  L1_phid: [-30, 30, -24.4, 22.9],
  DT1_strength_x: [-0.3, 0.3, -0.0649, 0.0597],
  DT1_strength_y: [-0.3, 0.3, -0.0798, 0.0774],
  SolL1_current: [0, 150, 0.395, 113],
  DT2_strength_x: [-0.3, 0.3, -0.0784, 0.0798],
  DT2_strength_y: [-0.3, 0.3, -0.0787, 0.0352],
  L2_P_actual: [0, 1.2],
  L2_phid: [-30, 30, -24.5, 18.4],
  SolL2_current: [0, 150, 14.4, 119],
  DT3_strength_x: [-0.3, 0.3],
  DT3_strength_y: [-0.3, 0.3],
  L3_P_actual: [0, 1.2, 0.72, 1.09],
  SolL4_current: [0, 150, 12.5, 105],
  DT4_strength_x: [-0.3, 0.3, -0.0738, 0.0509],
  DT4_strength_y: [-0.3, 0.3, -0.0786, 0.078],
  L4_P_actual: [0, 1.2, 0, 0.978],
  DT5_strength_x: [-0.3, 0.3],
  DT5_strength_y: [-0.3, 0.3],
  L5_P_actual: [0, 1.2],
  DT6_strength_x: [-0.3, 0.3, -0.0657, 0.0754],
  DT6_strength_y: [-0.3, 0.3, -0.0777, 0.0356],
  L6_P_actual: [0, 1.2],
  DT7_strength_x: [-0.3, 0.3],
  DT7_strength_y: [-0.3, 0.3],
  DT8_strength_x: [-0.3, 0.3, -0.0779, 0.0495],
  DT8_strength_y: [-0.3, 0.3, -0.0666, 0.0769],
  DQ1_K1: [-3, 3, -0.936, 0.998],
  DQ2_K1: [-3, 3],
  DQ3_K1: [-3, 3, -0.879, 0.949],
  DT9_strength_x: [-0.3, 0.3],
  DT9_strength_y: [-0.3, 0.3],
  DT10_strength_x: [-0.3, 0.3, -0.0724, 0.0746],
  DT10_strength_y: [-0.3, 0.3, -0.079, 0.0779],
  DQ4_K1: [-3, 3, -0.976, 0.997],
  DQ5_K1: [-3, 3],
  DQ6_K1: [-3, 3, -0.896, 0.888],
  DQ7_K1: [-3, 3],
  DT12_strength_x: [-0.3, 0.3, -0.0793, 0.0717],
  DT12_strength_y: [-0.3, 0.3, -0.0647, 0.0793],
  DQ8_K1: [-3, 3, -2, 1.68],
  DQ9_K1: [-3, 3],
  ET2_strength_x: [-0.3, 0.3, -0.0648, 0.0794],
  ET2_strength_y: [-0.3, 0.3, -0.08, 0.0748],
  DQ10_K1: [-3, 3, -1.58, 1.92],
  EEX_D1_P_MeV: [60, 60],
};
// Rows of the original's table that need the laboratory's own data
const MEASURED = [
  ["trim kick per ampere", "trim_T_mm_per_A", "T·mm/A", "Turns a steering magnet's logged current into its kick. Without the laboratory's data there is no logged current: type the kick itself."],
  ["pixel size", "pixel_mm", "mm", "Scales the camera's picture of the real beam. It does not touch the simulation."],
];
const DEAD = { EEX_D1_P_MeV: "Bends the beam into the side branch to screen EYG1, which this page does not have." };
const GROUPS = { charge_pC: "Laser and cathode", SolBF_current: "Gun and its solenoids", L1_P_actual: "Cavities, their solenoids and steering", DT8_strength_x: "After YAG4: quadrupoles and steering", EEX_D1_P_MeV: "Not used here" };
const PLAINLY = {
  laser_sigma_mm: "Size of the laser spot on the metal plate", laser_scale_x: "Stretches the laser spot sideways", laser_scale_y: "Stretches the laser spot up and down", laser_thin: "Takes light away from one side of the spot", laser_thin_deg: "Which side is thinned",
  laser_x_mm: "Moves the laser spot sideways", laser_y_mm: "Moves the laser spot up and down", laser_length_ps: "How long the flash lasts", laser_rise_ps: "How fast the flash comes up", work_function_eV: "Energy needed to free an electron from the metal",
  Gun_P_actual: "Radio power in the gun", Gun_phid: "Moment of the flash on the radio wave", gun_pitch_mrad: "Gun tilted up or down", gun_yaw_mrad: "Gun turned sideways", charge_pC: "Electrons in the bunch",
};
const isKick = (k) => /_strength_[xy]$/.test(k);
const steeringOf = (k) => `${k}.steering`;

// --- the values: `page.values` has the four main controls always and any other only when it was changed

const startValue = (k) => (k.endsWith(".steering") ? 0 : k in Runs.axes() ? Runs.start()[k] : d.base[k]);
const valueOf = (k) => page.values[k] ?? startValue(k);
const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const edited = (k) => !same(valueOf(k), startValue(k));
const editedKeys = () => Object.keys(page.values).filter(edited);

// What the twin runs with: a kick's two parts added
function stateOf(values = page.values) {
  const s = {};
  for (const [k, v] of Object.entries(values)) { const n = k.replace(".steering", ""); s[n] = (s[n] ?? (n === k ? 0 : values[n] === undefined ? startValue(n) : 0)) + v; }
  return s;
}

// The run's place in the stored grid, or null: then it is computed live
function stored(values = page.values) {
  const s = stateOf(values), axes = Runs.axes();
  return Object.entries(s).every(([k, v]) => k in axes || same(v, d.base[k])) ? Runs.find(Object.fromEntries(Object.keys(axes).map((k) => [k, s[k]]))) : null;
}

// The stored setting nearest to this one, for the curves
function nearestStored() {
  const s = stateOf();
  return Object.fromEntries(Object.entries(Runs.axes()).map(([k, xs]) => [k, xs.reduce((a, x) => (Math.abs(x - s[k]) < Math.abs(a - s[k]) ? x : a))]));
}

const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), q = v / p; return (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p; };
const range = (k) => { const [lo, hi] = RANGE[k.replace(".steering", "")]; return [lo, hi]; };
const step = (k) => { const [lo, hi] = range(k); return hi > lo ? nice((hi - lo) / 200) : 1; };
// A sum of steps without the computer's rounding dust
const clean = (v) => Number(v.toPrecision(10));
const typed = (v) => String(Number(Number(v).toPrecision(7)));
// What a value cannot be, as shared/live/live.js has it
function refuse(k, v) {
  if (!Number.isFinite(v)) return "That is not a number.";
  if (/^charge_pC$|_P_actual$|^laser_(rise_ps|thin)$/.test(k) && v < 0) return "It must be 0 or more.";
  if (/^laser_(sigma_mm|length_ps|scale_[xy])$/.test(k) && v <= 0) return "It must be more than 0.";
  if (k === "laser_thin" && v > 1) return "It is a part of the light: at most 1.";
  if (k === "work_function_eV" && v >= 4.73) return "It must be less than the photons' 4.73 eV.";
  return "";
}

// `k` set to `v`. `moving`: still being dragged or stepped, so a rough run is enough; the full one comes at the end
function setValue(k, v, moving) {
  const no = refuse(k, v);
  if (no) { tell(el("b", { textContent: `${k}: ${no} ` }), `The value stays ${typed(valueOf(k))}.`); syncKnobs(); return false; }
  if (page.follow === "opening") choose(page.screen);
  if (same(v, startValue(k)) && !(k in Runs.axes())) delete page.values[k]; else page.values[k] = same(v, startValue(k)) ? startValue(k) : v;
  clearTimeout(setValue.late);
  if (moving === "steps") setValue.late = setTimeout(() => go(), 450);
  sync(); go(Boolean(moving));
  return true;
}

// --- a value moved by the pointer. Near the track it goes to the stops (`stops`) or in fine steps; pulled away from the
// track, or with Shift, it moves ten times slower and stops anywhere

const AWAY_PX = 34;
function movable(e, k, stops) {
  let from = null;
  const cap = () => (stops ? (narrow() ? 12 : 10) : 0);
  const at = (ev) => { const r = e.getBoundingClientRect(), f = Math.max(0, Math.min(1, (ev.clientX - r.left - cap()) / (r.width - 2 * cap()))), xs = stops && stops(); if (xs) return xs[Math.round(f * (xs.length - 1))]; const [lo, hi] = range(k), q = step(k); return clean(Math.round((lo + f * (hi - lo)) / q) * q); };
  const wide = () => { const r = e.getBoundingClientRect(), [lo, hi] = range(k), xs = stops && stops(); return (xs ? xs[xs.length - 1] - xs[0] : hi - lo) / (r.width - 2 * cap()); };
  e.addEventListener("mousedown", (ev) => ev.preventDefault());
  e.addEventListener("pointerdown", (ev) => {
    if (ev.button) return;
    e.setPointerCapture(ev.pointerId); if (e.matches("input")) e.focus({ preventScroll: true });
    from = { x: ev.clientX, y: ev.clientY, v: valueOf(k), slow: ev.shiftKey, moved: false };
    if (!from.slow) { from.moved = true; const v = at(ev); if (!same(v, valueOf(k))) setValue(k, v, true); }
  });
  e.addEventListener("pointermove", (ev) => {
    if (!from) return;
    const r = e.getBoundingClientRect(), slow = ev.shiftKey || ev.clientY < r.top - AWAY_PX || ev.clientY > r.bottom + AWAY_PX;
    if (slow && !from.slow) Object.assign(from, { x: ev.clientX, v: valueOf(k), slow: true });
    from.moved ||= Math.abs(ev.clientX - from.x) > 1;
    const q = step(k) / 10, v = from.slow ? clean(Math.round((from.v + (ev.clientX - from.x) * wide() / 10) / q) * q) : at(ev);
    if (!same(v, valueOf(k)) && !refuse(k, v)) setValue(k, v, true);
  });
  const end_ = () => { if (from) { const m = from.moved; from = null; if (m) go(); } };
  e.addEventListener("pointerup", end_); e.addEventListener("pointercancel", end_);
}

// A field for the exact value: typed, by the arrows in fine steps (with Shift ten), and by the wheel while one is in it
function field(k, props) {
  const e = el("input", { type: "text", inputMode: "decimal", autocomplete: "off", spellcheck: false, className: "exact", ...props });
  e.dataset.key = k; e.value = typed(valueOf(k));
  const by = (n) => setValue(k, clean(valueOf(k) + n * step(k)), "steps");
  const take = () => { if (e.value === typed(valueOf(k))) return; const v = e.value.trim() === "" ? startValue(k) : Number(e.value.trim().replace("\u2212", "-").replace(/^(-?\d+),(\d+)$/, "$1.$2")); if (same(v, valueOf(k))) e.value = typed(valueOf(k)); else setValue(k, v); };
  e.addEventListener("keydown", (ev) => {
    const s = { ArrowUp: 1, ArrowDown: -1 }[ev.key];
    if (s) { ev.preventDefault(); by(s * (ev.shiftKey ? 10 : 1)); }
    if (ev.key === "Enter") { take(); e.select(); }
    if (ev.key === "Escape") { e.value = typed(valueOf(k)); ev.stopPropagation(); }
  });
  e.addEventListener("wheel", (ev) => { if (document.activeElement !== e) return; ev.preventDefault(); by(-Math.sign(ev.deltaY) * (ev.shiftKey ? 10 : 1)); }, { passive: false });
  e.addEventListener("change", take);
  e.addEventListener("focus", () => { e.select(); tellSetting(k); });
  return e;
}

// A button for one fine step, on and on while it is held
function stepper(k, s) {
  const b = el("button", { type: "button", className: "step", textContent: s > 0 ? "+" : "\u2212", tabIndex: -1 }), once = (ev) => setValue(k, clean(valueOf(k) + s * step(k) * (ev.shiftKey ? 10 : 1)), "steps");
  let held;
  b.setAttribute("aria-label", `${s > 0 ? "More" : "Less"}: ${k}, by ${typed(step(k))}`);
  b.addEventListener("pointerdown", (ev) => { if (ev.button) return; ev.preventDefault(); tellSetting(k); once(ev); held = setTimeout(function on() { once(ev); held = setTimeout(on, 90); }, 420); });
  for (const t of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(t, () => clearTimeout(held));
  b.addEventListener("click", (ev) => { if (ev.detail === 0) once(ev); });
  return b;
}

// --- live: what was not stored, by the tracker in this browser

const Live = {
  mod: null, job: null, moving: false, next: null, turn: 0, part: 0,

  stop() { this.turn++; this.next = null; if (this.job) this.job.cancel(); this.job = null; },

  async ask(state, moving) {
    // while something is dragged, each rough run is let finish and the newest wish comes after it
    if (this.job && moving && this.moving) { this.next = state; return; }
    this.stop();
    const turn = this.turn;
    this.moving = moving; this.part = 0; drawMarks();
    let r;
    try {
      this.mod ||= await import(new URL("../live/live.js", location.href));
      if (turn !== this.turn) return;
      this.job = this.mod.run(state, moving ? { particles: 500, rough: true } : { preview: true }, ({ progress, preview }) => {
        if (turn !== this.turn) return;
        this.part = progress; sourceLine();
        if (preview) show(this.beam(preview, true), true);
      });
      r = await this.job;
    } catch (e) {
      if (turn !== this.turn || e.name === "AbortError") return;
      this.job = null; sourceLine(); fail(`This setting could not be computed here. ${e.message}`);
      return;
    }
    if (turn !== this.turn) return;
    this.job = null;
    show(this.beam(r, moving), moving);
    if (this.next) { const n = this.next; this.next = null; this.ask(n, true); }
  },

  // The tracker's result as the page has a stored run; where no electron arrives, zeros
  beam(r, rough) {
    const b = { z1: r.z1, z2: r.z2, screens: r.screens, at: { rough, seconds: r.seconds, stats: Object.fromEntries(Object.entries(r.stats).map(([s, v]) => [s, Object.values(v).map((x) => x ?? 0)])) } };
    for (const z of [b.z1, b.z2]) for (const k of Object.keys(z)) if (k !== "z") z[k] = z[k].map((v) => (Number.isFinite(v) ? v : 0));
    return b;
  },
};

// Whether a changed knob is outside what the tracker was compared at
const beyond = () => Object.entries(stateOf()).some(([k, v]) => { const [, , a, b] = RANGE[k]; return !same(v, d.base[k]) && !(k in Runs.axes() && v >= Runs.axes()[k][0] && v <= Runs.axes()[k].at(-1)) && (a === undefined || v < a || v > b); });

// Where the shown beam comes from, always in the picture
function sourceLine() {
  const t = $("spot"), at = page.now.at, live = Boolean(at.stats);
  if (page.mouse) return;
  if (Live.job && !Live.moving) t.replaceChildren(`Computing in your browser, ${Math.round(100 * Live.part)} %`);
  else if (live) t.replaceChildren(Terms.mark("live", at.rough ? "Live, rough" : "Live"), el("span", { className: "long", textContent: at.rough ? ": 500 macroparticles" : beyond() ? ": outside the settings compared with RF-Track" : ": sizes within 7 % of RF-Track in 95 of 100 checks" }));
  else t.replaceChildren(Terms.mark("stored", "RF-Track, stored"));
}

// --- the table of all knobs

function tellSetting(k) {
  if (page.task) return;
  const n = k.replace(".steering", ""), [name, u, note] = d.knobs[n], [lo, hi, a, b] = RANGE[n], e = element(knobElement(n)), un = unit(u);
  tell(el("b", { textContent: `${name}${k === n ? "" : ", steering part"}. ` }), PLAINLY[n] ? `${PLAINLY[n]}. ` : e ? `${kind(e)[1]}${isKick(n) ? (n.endsWith("x") ? ", sideways" : ", up and down") : ""}. ` : "", note && note !== "zone 2" ? `${note[0].toUpperCase()}${note.slice(1)}. ` : "",
    `Usual ${typed(lo)} to ${typed(hi)}${un ? ` ${un}` : ""}, ${a === undefined ? "live value not compared with RF-Track by itself" : `compared with RF-Track from ${typed(a)} to ${typed(b)}`}. `, ...(e ? [link(source(e.name), `${e.name} in the lattice`)] : []));
}

function buildKnobs() {
  const body = $("knob-rows"), row = (k) => {
    const [name, u] = d.knobs[k], un = unit(u), dead = DEAD[k], tr = el("div", { className: "knob" }), e = element(knobElement(k));
    tr.dataset.key = k; tr.setAttribute("role", "row");
    tr.dataset.words = `${name} ${k} ${e ? kind(e).slice(0, 2).join(" ") : ""} ${PLAINLY[k] || ""} ${d.knobs[k][2]}`.toLowerCase();
    if (e) tr.style.setProperty("--c", `var(--${e.kind})`);
    const cell_ = (cls, ...x) => { const c = el("span", { className: cls }, ...x); c.setAttribute("role", "cell"); return c; };
    if (dead) { tr.append(cell_("what", el("b", { textContent: name }), el("code", { textContent: k })), cell_("none", dead)); return tr; }
    const track = el("span", { className: "slide" }, el("s"), el("i"));
    movable(track, k);
    const back = el("button", { type: "button", className: "back", textContent: `${typed(startValue(k))}`, title: `Put ${k} back to its start`, onclick: () => { delete page.values[steeringOf(k)]; setValue(k, startValue(k)); tellSetting(k); } });
    tr.append(cell_("what", el("b", { textContent: name }), el("code", { textContent: k })),
      cell_("now", stepper(k, -1), field(k, { ariaLabel: `${name}${isKick(k) ? ", setpoint" : ""}${un ? ` in ${un}` : ""}` }), stepper(k, 1), el("small", { textContent: un })),
      cell_("move", track), cell_("was", back));
    if (isKick(k)) { const s = steeringOf(k); tr.append(cell_("parts", el("label", {}, "+ steering ", field(s, { ariaLabel: `${name}, steering part in ${un}` })), el("output"))); }
    return tr;
  };
  body.replaceChildren(...Object.keys(d.knobs).flatMap((k) => [...(GROUPS[k] ? [el("h3", { textContent: GROUPS[k] })] : []), row(k)]),
    ...MEASURED.map(([name, key, u, why]) => { const r = el("div", { className: "knob" }, el("span", { className: "what" }, el("b", { textContent: name }), el("code", { textContent: key })), el("span", { className: "none", textContent: why })); r.dataset.words = `${name} ${key}`.toLowerCase(); r.dataset.key = key; return r; }));
  $("knob-find").addEventListener("input", filterKnobs); $("knob-changed").addEventListener("change", filterKnobs);
  $("all").addEventListener("click", () => allKnobs(!page.all)); $("knob-close").addEventListener("click", () => { allKnobs(false); $("all").focus(); });
  // Enter goes on to the next field, as in a sheet of numbers
  body.addEventListener("keydown", (ev) => { if (ev.key !== "Enter" || !ev.target.matches(".exact")) return; const f = [...body.querySelectorAll(".exact")].filter((x) => x.offsetParent), n = f[f.indexOf(ev.target) + (ev.shiftKey ? -1 : 1)]; if (n) n.focus(); });
}

function filterKnobs() {
  const words = $("knob-find").value.trim().toLowerCase().split(/\s+/), only = $("knob-changed").checked, rows = [...document.querySelectorAll("#knob-rows .knob")];
  for (const r of rows) r.hidden = !words.every((w) => r.dataset.words.includes(w)) || (only && !r.classList.contains("edited"));
  // a heading without rows goes
  for (const h of document.querySelectorAll("#knob-rows h3")) { let e = h.nextElementSibling; while (e && e.hidden) e = e.nextElementSibling; h.hidden = !e || e.matches("h3"); }
  const n = rows.filter((r) => !r.hidden).length;
  $("knob-count").textContent = n === rows.length ? `${n} settings` : `${n} of ${rows.length} settings`;
}

function allKnobs(on) {
  page.all = on; $("rig").classList.toggle("all", on); $("all").setAttribute("aria-expanded", String(on)); $("all").textContent = on ? "Main controls" : "All settings";
  if (on) { syncKnobs(); filterKnobs(); }
  writeUrl(); resize();
}

// The table's numbers as the page has them; a field one is typing in is left alone
function syncKnobs() {
  for (const f of document.querySelectorAll(".exact")) { const v = typed(valueOf(f.dataset.key)); if (f.value !== v && !(document.activeElement === f && f.dataset.typing)) f.value = v; }
  for (const r of document.querySelectorAll("#knob-rows .knob")) {
    const k = r.dataset.key, slide = r.querySelector(".slide");
    if (!slide) continue;
    const [lo, hi] = range(k), at = (v) => `${Math.max(0, Math.min(100, 100 * (v - lo) / (hi - lo)))}%`;
    slide.children[0].style.left = at(startValue(k)); slide.children[1].style.left = at(valueOf(k));
    r.classList.toggle("edited", edited(k) || (isKick(k) && edited(steeringOf(k))));
    const o = r.querySelector("output"); if (o) o.textContent = `= ${typed(clean(valueOf(k) + valueOf(steeringOf(k))))} T\u00b7mm`;
  }
  const n = editedKeys().length;
  $("knob-state").textContent = n ? `${n} changed` : "as at the start";
}
