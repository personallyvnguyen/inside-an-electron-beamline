"use strict";

// The setting of the machine, for every page: the value of each knob, typed or moved in fine steps, and its beam, stored
// (runs.js) or computed live in this browser (`live/live.js`). Any knob at any value; a steering magnet's kick has two
// parts as in the twin viewer, the setpoint's (`DT1_strength_x`) and the steering's (`DT1_strength_x.steering`), and the
// twin runs with their sum. Load after runs.js:
//
//   await Runs.open();
//   Setting.open({
//     changed() {},          // a value changed (or was refused): write the numbers again
//     beam(b, quick) {},     // the beam at the setting, as Runs.beam() gives it, with b.at for Runs.stats(b.at, screen);
//                            // quick: a rough one while something is dragged, the next comes at once
//     working() {},          // how far a live run has got: Setting.live.part, 0 to 1, or a run has ended
//     about(k) {},          // a knob is taken in hand: tell what it is, with Setting.about(k)
//     many: 10000,            // after the live beam a fuller one with so many macroparticles, computed beside it in a
//                            // second worker: beam() comes once more, and working() tells its progress, live.more
//     say(title, text) {},   // something to tell: a value that cannot be, a run that failed
//   });
//   Setting.read(new URLSearchParams(location.search)); Setting.go();
//   Setting.set("SolM_current", 412.5);                    // the same with a third argument true while dragging
//   someElement.append(Setting.field("SolM_current"));      // a field: typed, arrows for fine steps, Shift for ten
//
// Another electron gun: Setting.machine({id, start}) of live/machines/machines.json, before read(); null is the gun of today.
// Its start values are then the start, its runs are always live, and an address has `gun`. A page that can do it says so,
// Setting.open({guns: true}); on any other page read() puts a line under the head that the gun of today computes there.
//
// `Setting.live.where(b)` says in words where a beam comes from; show it beside every beam.

const Setting = (() => {
const REPOSITORY = "https://github.com/radiasoft/awa-twin-apps", COMMIT = "093de36";
// Each part's line in the lattice, lattices/rftrack/twin/sources/zone<zone>_source.py at `COMMIT`: [zone, line]
const LINES = { Gun: [1, 17], SolBF: [1, 37], SolM: [1, 55], DT1: [1, 73], L1: [1, 90], DT2: [1, 110], SolL1: [1, 127], YAG1: [1, 145], L2: [1, 161], DT3: [1, 181], SolL2: [1, 198], L3: [1, 216], YAG2: [1, 236], SolL4: [1, 252], DT4: [1, 270], DT5: [1, 287], L4: [1, 304], L5: [1, 324], YAG3: [1, 344], DT6: [1, 360], L6: [1, 377], DT7: [1, 397], YAG4: [1, 414], D_YAG4_DT8: [2, 18], DT8: [2, 39], D_DT8_DQ1: [2, 62], DQ1: [2, 83], D_DQ1_DQ2: [2, 105], DQ2: [2, 126], D_DQ2_DQ3: [2, 148], DQ3: [2, 169], D_DQ3_DT9: [2, 191], DT9: [2, 212], D_DT9_DT10: [2, 235], DT10: [2, 256], D_DT10_DQ4: [2, 279], DQ4: [2, 300], D_DQ4_DQ5: [2, 322], DQ5: [2, 343], D_DQ5_DQ6: [2, 365], DQ6: [2, 386], D_DQ6_DQ7: [2, 408], DQ7: [2, 429], D_DQ7_DT12: [2, 451], DT12: [2, 472], D_DT12_YAG5: [2, 495], YAG5: [2, 516], D_YAG5_DQ8: [2, 538], DQ8: [2, 559], D_DQ8_DQ9: [2, 581], DQ9: [2, 602], D_DQ9_ET2: [2, 624], ET2: [2, 645], D_ET2_DQ10: [2, 668], DQ10: [2, 689], D_DQ10_YAG7: [2, 711], YAG7: [2, 732] };
const source = (n) => `${REPOSITORY}/blob/${COMMIT}/lattices/rftrack/twin/sources/zone${LINES[n][0]}_source.py#L${LINES[n][1]}`;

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
  pipe_front_mm: [10, 60],
  pipe_back_mm: [10, 60],
  laser_shape: [0, 5],
};
const DEAD = { EEX_D1_P_MeV: "Bends the beam into the side branch to screen EYG1, which this page does not have." };
const PLAINLY = {
  pipe_front_mm: "Radius of the beam pipe up to YAG4, assumed", pipe_back_mm: "Radius of the beam pipe behind YAG4, assumed", laser_shape: "How the laser spot is filled with light",
  laser_sigma_mm: "Size of the laser spot on the metal plate", laser_scale_x: "Stretches the laser spot sideways", laser_scale_y: "Stretches the laser spot up and down", laser_thin: "Takes light away from one side of the spot", laser_thin_deg: "Which side is thinned",
  laser_x_mm: "Moves the laser spot sideways", laser_y_mm: "Moves the laser spot up and down", laser_length_ps: "How long the flash lasts", laser_rise_ps: "How fast the flash comes up", work_function_eV: "Energy needed to free an electron from the metal",
  Gun_P_actual: "Radio power in the gun", Gun_phid: "Moment of the flash on the radio wave", gun_pitch_mrad: "Gun tilted up or down", gun_yaw_mrad: "Gun turned sideways", charge_pC: "Electrons in the bunch",
};

let gun = null, other = "", on = { many: 0, changed() {}, beam() {}, working() {}, say() {} }, wish = 0;
const values = {}, d = () => Runs.index;

// Knobs the tracker does not have right, a pattern of their names: shown, but not to be changed. None now
const WAITING = null;
// The tracker's build, in a link that was made with a live result
const TRACKER = "2026-12-27.1";
const waits = (k) => Boolean(WAITING && WAITING.test(k.replace(".steering", "")));

const isKick = (k) => /_strength_[xy]$/.test(k);
const steeringOf = (k) => `${k}.steering`;
const known = (k) => !waits(k) && ((k in RANGE && !(k in DEAD)) || (k.endsWith(".steering") && isKick(k.slice(0, -9))));
const start = (k) => (k.endsWith(".steering") ? 0 : gun && k in gun.start ? gun.start[k] : k in Runs.axes() ? Runs.start()[k] : d().base[k]);
const get = (k) => values[k] ?? start(k);
const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const edited = (k) => !same(get(k), start(k));
// `values` has the knobs of the stored grid always, any other only when it was changed
const changes = () => Object.keys(values).filter(edited);
function reset() { for (const k of Object.keys(values)) delete values[k]; Object.assign(values, Runs.start(), gun?.start); }
function machine(g) { gun = g && g.id !== "today" ? { id: g.id, start: g.start || {} } : null; reset(); }

// What the twin runs with, {knob: value} of the grid's knobs and the changed ones, a kick's two parts added
function state(of = values) {
  const s = {};
  for (const k of new Set([...Object.keys(gun?.start || {}), ...Object.keys(of)].map((x) => x.replace(".steering", "")))) s[k] = (of[k] ?? start(k)) + (of[steeringOf(k)] ?? 0);
  return s;
}

// The place in the stored grid of the values `of`, or null: then the beam is computed live
function stored(of = values) {
  if (live.push || gun) return null;
  const s = state(of), axes = Runs.axes();
  return Object.entries(s).every(([k, v]) => k in axes || same(v, d().base[k])) ? Runs.find(Object.fromEntries(Object.keys(axes).filter((k) => k in s).map((k) => [k, s[k]]))) : null;
}

// The stored setting nearest to this one
function nearest() {
  const s = state();
  return Object.fromEntries(Object.entries(Runs.axes()).map(([k, xs]) => [k, xs.reduce((a, x) => (Math.abs(x - s[k]) < Math.abs(a - s[k]) ? x : a))]));
}

const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), q = v / p; return (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p; };
const range = (k) => {
  const [lo, hi] = RANGE[k.replace(".steering", "")], s = gun?.start[k];
  // wide enough for the start value of another gun, with room on both sides
  return s > 0 ? [lo > 0 ? Math.min(lo, s / 2) : lo, Math.max(hi, s * 1.5)] : [lo, hi];
};
// A knob's fine step
const step = (k) => { const [lo, hi] = range(k); return k === "laser_shape" ? 1 : hi > lo ? nice((hi - lo) / 200) : 1; };
// A sum of steps without the computer's rounding dust, and a value as it is typed
const clean = (v) => Number(v.toPrecision(10));
const typed = (v) => String(Number(Number(v).toPrecision(7)));

// What a value cannot be, as shared/live/live.js has it
function refused(k, v) {
  if (!Number.isFinite(v)) return "That is not a number.";
  if (/^charge_pC$|_P_actual$|^laser_(rise_ps|thin)$/.test(k) && v < 0) return "It must be 0 or more.";
  if (/^pipe_/.test(k) && v <= 0) return "It must be more than 0.";
  if (k === "laser_shape" && !(Number.isInteger(v) && v >= 0 && v <= 5)) return "It is a whole number from 0 to 5.";
  if (/^laser_(sigma_mm|length_ps|scale_[xy])$/.test(k) && v <= 0) return "It must be more than 0.";
  if (k === "laser_thin" && v > 1) return "It is a part of the light: at most 1.";
  if (k === "work_function_eV" && v >= 4.73) return "It must be less than the photons' 4.73 eV.";
  return "";
}

// `k` set to `v`, if it can be. `moving`: true while it is dragged, so that a rough run is enough and go() comes at the
// end; "steps" while it is stepped, then the full run comes by itself
function set(k, v, moving) {
  const no = known(k) ? refused(k, v) : "There is no such setting.";
  if (no) { on.say(`${k}: ${no}`, known(k) ? `The value stays ${typed(get(k))}.` : ""); on.changed(); return false; }
  if (same(v, start(k)) && !(k in Runs.axes())) delete values[k]; else values[k] = same(v, start(k)) ? start(k) : v;
  clearTimeout(set.late);
  if (moving === "steps") set.late = setTimeout(() => go(), 450);
  on.changed(); go(Boolean(moving));
  return true;
}

// The beam of the setting, to `on.beam`
async function go(moving) {
  const id = ++wish, at = stored();
  if (!at) { live.ask(state(), Boolean(moving)); return; }
  live.stop();
  try {
    const b = await Runs.beam(at);
    if (id !== wish) return;
    b.at = at; on.beam(b, false);
  } catch (e) { if (id === wish) on.say("The result for this setting did not load.", e.message); }
}

// The setting in an address: only what is changed
function write(q) { for (const k of changes()) q.set(k, clean(values[k])); if (live.push) q.set("push", "all"); if (!stored()) q.set("tracker", TRACKER); if (gun || other) q.set("gun", gun?.id || other); return q; }
function read(q) { reset(); live.push = q.get("push") === "all"; for (const [k, x] of q) if (known(k) && x.trim() !== "" && !refused(k, Number(x))) values[k] = Number(x); read.older = q.has("tracker") && q.get("tracker") !== TRACKER; const g = q.get("gun") || ""; other = !on.guns && g !== "today" && /^[\w-]{1,40}$/.test(g) ? g : ""; if (other) today(); }
// The line of a page that has only the gun of today, when somebody comes with another
function today() {
  if (document.getElementById("gun-of-today")) return;
  const q = write(new URLSearchParams()), p = make("p", { id: "gun-of-today" }, "This page computes with the gun of today. ", make("a", { href: new URL(`simulator/?${q}`, HERE).href, textContent: "Go back to the gun you chose, in Watch" }));
  p.style.cssText = "flex: none; position: relative; z-index: 6; margin: 0; max-width: none; padding: 10px var(--side, 20px); background: var(--raised, #333); color: var(--ink); font-size: 16px; line-height: 1.35;";
  // on a phone the switch between the views lies over the top of the page
  const ways = document.getElementById("ways");
  if (ways && getComputedStyle(ways).position === "absolute") p.style.paddingTop = "60px";
  (ways || document.querySelector("header.head") || document.body.firstElementChild).after(p);
}

// `button` copies a link that opens this page as it is; on a phone it opens the phone's own sheet
function share(button) {
  const name = button.textContent;
  button.addEventListener("click", async () => {
    const u = new URL(location.href);
    for (const k of ["mode", "task", "hold"]) u.searchParams.delete(k);
    let told = "Link copied";
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: document.title, url: u.href }); return; }
      await navigator.clipboard.writeText(u.href);
    } catch (e) {
      if (e.name === "AbortError") return;
      // the older way, where a browser refuses the new one
      const t = make("textarea", { value: u.href, readOnly: true }); t.style.cssText = "position:fixed;opacity:0"; document.body.append(t); t.select();
      let done = false; try { done = document.execCommand("copy"); } catch { /* neither way */ }
      t.remove(); button.focus(); if (!done) told = "Copy it from the address bar";
    }
    button.textContent = told; clearTimeout(share.late); share.late = setTimeout(() => { button.textContent = name; }, 2200);
  });
}

// What is known of a knob: {key, name, unit, note, plain, lo, hi: its usual range, from, to: compared with RF-Track there
// (undefined: not), part: the name of its element or null}
function about(k) {
  const n = k.replace(".steering", ""), [name, unit, note] = d().knobs[n], [lo, hi, from, to] = RANGE[n], part = n.split("_")[0];
  return { key: n, name, unit: unit.replace("^2", "\u00b2").replace("*", "\u00b7").replace("deg", "\u00b0"), note: note === "zone 2" ? "" : note, plain: PLAINLY[n] || "", lo, hi, from, to, part: part in LINES ? part : null, unused: DEAD[n] || (waits(n) ? "Being repaired in the live tracker. It opens when it agrees with RF-Track." : "") };
}

// --- a value moved by the pointer. Near the track it goes to the stops (`stops`) or in fine steps; pulled away from the
// track, or with Shift, it moves ten times slower and stops anywhere

const AWAY_PX = 34;
function movable(e, k, stops, edge = () => 10) {
  let from = null;
  const cap = () => (stops ? edge() : 0);
  const at = (ev) => { const r = e.getBoundingClientRect(), f = Math.max(0, Math.min(1, (ev.clientX - r.left - cap()) / (r.width - 2 * cap()))), xs = stops && stops(); if (xs) return xs[Math.round(f * (xs.length - 1))]; const [lo, hi] = range(k), q = step(k); return clean(Math.round((lo + f * (hi - lo)) / q) * q); };
  const wide = () => { const r = e.getBoundingClientRect(), [lo, hi] = range(k), xs = stops && stops(); return (xs ? xs[xs.length - 1] - xs[0] : hi - lo) / (r.width - 2 * cap()); };
  e.addEventListener("mousedown", (ev) => ev.preventDefault());
  e.addEventListener("pointerdown", (ev) => {
    if (ev.button) return;
    e.setPointerCapture(ev.pointerId); if (e.matches("input")) e.focus({ preventScroll: true });
    from = { x: ev.clientX, y: ev.clientY, v: get(k), slow: ev.shiftKey, moved: false };
    if (!from.slow) { from.moved = true; const v = at(ev); if (!same(v, get(k))) set(k, v, true); }
  });
  e.addEventListener("pointermove", (ev) => {
    if (!from) return;
    const r = e.getBoundingClientRect(), slow = ev.shiftKey || ev.clientY < r.top - AWAY_PX || ev.clientY > r.bottom + AWAY_PX;
    if (slow && !from.slow) Object.assign(from, { x: ev.clientX, v: get(k), slow: true });
    from.moved ||= Math.abs(ev.clientX - from.x) > 1;
    const q = step(k) / 10, v = from.slow ? clean(Math.round((from.v + (ev.clientX - from.x) * wide() / 10) / q) * q) : at(ev);
    if (!same(v, get(k)) && !refused(k, v)) set(k, v, true);
  });
  const end_ = () => { if (from) { const m = from.moved; from = null; if (m) go(); } };
  e.addEventListener("pointerup", end_); e.addEventListener("pointercancel", end_);
}

// A field for the exact value: typed, by the arrows in fine steps (with Shift ten), and by the wheel while one is in it
function field(k, props) {
  const e = make("input", { type: "text", inputMode: "decimal", autocomplete: "off", spellcheck: false, className: "exact", ...props });
  e.dataset.key = k; e.value = typed(get(k));
  const by = (n) => set(k, clean(get(k) + n * step(k)), "steps");
  const take = () => { if (e.value === typed(get(k))) return true; const v = e.value.trim() === "" ? start(k) : Number(e.value.trim().replace("\u2212", "-").replace(/^(-?\d+),(\d+)$/, "$1.$2")); if (same(v, get(k))) { e.value = typed(get(k)); return true; } return set(k, v); };
  e.addEventListener("keydown", (ev) => {
    const s = { ArrowUp: 1, ArrowDown: -1 }[ev.key];
    if (s) { ev.preventDefault(); by(s * (ev.shiftKey ? 10 : 1)); }
    if (ev.key === "Enter") { if (!take()) ev.preventDefault(); e.select(); }
    if (ev.key === "Escape") { e.value = typed(get(k)); ev.stopPropagation(); }
  });
  e.addEventListener("wheel", (ev) => { if (document.activeElement !== e) return; ev.preventDefault(); by(-Math.sign(ev.deltaY) * (ev.shiftKey ? 10 : 1)); }, { passive: false });
  e.addEventListener("change", take);
  e.addEventListener("focus", () => { e.select(); if (on.about) on.about(k); });
  return e;
}

// A button for one fine step, on and on while it is held
function stepper(k, s) {
  const b = make("button", { type: "button", className: "step", innerHTML: `<svg class="pm" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h12${s > 0 ? "M8 2v12" : ""}"/></svg>`, tabIndex: -1 }), once = (ev) => set(k, clean(get(k) + s * step(k) * (ev.shiftKey ? 10 : 1)), "steps");
  let held;
  b.setAttribute("aria-label", `${s > 0 ? "More" : "Less"}: ${k}, by ${typed(step(k))}`);
  b.addEventListener("pointerdown", (ev) => { if (ev.button) return; ev.preventDefault(); if (on.about) on.about(k); once(ev); held = setTimeout(function on() { once(ev); held = setTimeout(on, 90); }, 420); });
  for (const t of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(t, () => clearTimeout(held));
  b.addEventListener("click", (ev) => { if (ev.detail === 0) once(ev); });
  return b;
}

// --- live: what was not stored, by the tracker in this browser

const live = {
  // `part`: how far the run is; `running`: a full one is under way
  // `push`: the electrons push each other after YAG4 too, which the twin leaves out (`push=all` in an address)
  push: false, part: 0, running: false, mod: null, job: null, moving: false, next: null, turn: 0, side: null, full: null, more: null,

  stop() { this.turn++; this.next = null; for (const j of [this.job, this.side, this.full]) if (j) j.cancel(); this.job = this.side = this.full = this.more = null; this.running = false; },

  // The live beam of the setting whose stored one is shown, for what the stored runs do not have (directions, times and
  // energies of the macroparticles), to `got`; and once more with `many` macroparticles. Not if another setting was
  // wished for meanwhile
  async beside(got) {
    const turn = this.turn, s = state();
    try {
      this.mod ||= await import(new URL("live/live.js", HERE));
      if (turn !== this.turn) return;
      const fuller = this.fuller(s, turn);
      this.side = this.mod.run(s, { particles: this.mod.PARTICLES, spaceChargeAfterYAG4: this.push, machine: gun?.id });
      const r = await this.side;
      if (turn !== this.turn) return;
      this.side = null; got(this.beam(r, s, false)); fuller(got);
    } catch (e) {
      if (turn !== this.turn || e.name === "AbortError") return;
      throw e;
    }
  },

  // Starts the run of `state` with `many` macroparticles in a second worker, on a grid twice as fine, for which they are
  // enough; returns what gives its beam to a function when it is there. Not on a machine of few cores
  fuller(state, turn) {
    if (!on.many || (navigator.hardwareConcurrency || 4) < 4) return () => {};
    this.more = 0;
    const p = this.full = this.mod.run(state, { particles: on.many, grid: 2, worker: 1, spaceChargeAfterYAG4: this.push, machine: gun?.id }, ({ progress }) => { if (turn === this.turn) { this.more = progress; on.working(); } });
    p.catch(() => {});
    return async (got) => {
      let r = null;
      try { r = await p; } catch { /* stopped, or too much for this machine: the first answer stays */ }
      if (turn !== this.turn) return;
      this.full = this.more = null;
      if (r) got(this.beam(r, state, false));
      on.working();
    };
  },

  async ask(state, moving) {
    // while something is dragged, each rough run is let finish and the newest wish comes after it
    if (this.job && moving && this.moving) { this.next = state; return; }
    this.stop();
    const turn = this.turn;
    Object.assign(this, { moving, part: 0, running: !moving }); on.working();
    let r, fuller = null;
    try {
      this.mod ||= await import(new URL("live/live.js", HERE));
      if (turn !== this.turn) return;
      if (!moving) fuller = this.fuller(state, turn);
      this.job = this.mod.run(state, { ...(moving ? { particles: 500, rough: true } : { preview: true, particles: this.mod.PARTICLES }), spaceChargeAfterYAG4: this.push, machine: gun?.id }, ({ progress, preview }) => {
        if (turn !== this.turn) return;
        this.part = progress; on.working();
        if (preview) on.beam(this.beam(preview, state, true), true);
      });
      r = await this.job;
    } catch (e) {
      if (turn !== this.turn || e.name === "AbortError") return;
      this.job = null; this.running = false; on.working(); on.say("This setting could not be computed here.", e.message);
      return;
    }
    if (turn !== this.turn) return;
    this.job = null; this.running = false;
    on.beam(this.beam(r, state, moving), moving); on.working(); if (fuller) fuller((b) => on.beam(b, false));
    if (this.next) { const n = this.next; this.next = null; this.ask(n, true); }
  },

  // The tracker's result as a stored run is; where no electron arrives, zeros. `at.stats` {screen: the columns of
  // live.js's STATS}, the first six as Runs.stats()
  beam(r, state, rough) {
    const b = { z1: r.z1, z2: r.z2, screens: r.screens, at: { rough, seconds: r.seconds, state, many: Boolean(on.many) && Object.values(r.stats).some((s) => s.macroparticles > 0.4 * on.many), stats: Object.fromEntries(Object.entries(r.stats).map(([s, v]) => [s, Object.values(v).map((x) => x ?? 0)])) } };
    for (const z of [b.z1, b.z2]) for (const k of Object.keys(z)) if (k !== "z") z[k] = z[k].map((v) => (Number.isFinite(v) ? v : 0));
    return b;
  },

  // Whether a changed knob is outside what the tracker was compared at
  beyond(state) { return Object.entries(state).some(([k, v]) => { const [, , a, b] = RANGE[k], xs = Runs.axes()[k]; return !same(v, start(k)) && !(xs && v >= xs[0] && v <= xs.at(-1)) && (a === undefined || v < a || v > b); }); },

  // [the term of terms.json, where the beam `b` comes from in two words, and more of it]
  where(b) {
    if (!b.at.stats) return ["stored", "RF-Track, stored", ""];
    return b.at.rough ? ["live", "Live, rough", "500 macroparticles"] : ["live", "Live", this.push ? "the electrons push each other after YAG4 too, which the twin leaves out" : this.beyond(b.at.state) ? "outside the settings compared with RF-Track" : b.at.many ? "10,000 macroparticles, not yet compared with an RF-Track run as fine" : "sizes within 8 % of RF-Track in 95 of 100 checks"];
  },
};
const HERE = document.currentScript.src;

const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

return { get gun() { return gun?.id || "today"; }, machine, REPOSITORY, LINES, source, RANGE, DEAD, values, start, get, set, go, reset, state, stored, nearest, changes, edited, isKick, steeringOf, known, refused, range, step, clean, typed, read, write, share, about, field, stepper, movable, live, open(to) { Object.assign(on, to); reset(); } };
})();
