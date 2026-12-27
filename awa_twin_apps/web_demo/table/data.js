"use strict";

// The page of the data: every knob of the twin in one table (`setting.js` holds the values and gets the beam, stored or
// live), and beside it that beam on all screens and along the line. The rows are those of the twin viewer's settings
// table, in its order.

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const digits = (v, n = 2) => (v === null || v === undefined || Number.isNaN(v) ? "none" : (Math.abs(v) < 10 ** -n / 2 ? 0 : v).toFixed(n).replace("-", "\u2212"));
// Rows of the original's table that need the laboratory's own data
const MEASURED = [
  ["trim kick per ampere", "trim_T_mm_per_A", "T·mm/A", "Turns a steering magnet's logged current into its kick. Without the laboratory's data there is no logged current: type the kick itself."],
  ["pixel size", "pixel_mm", "mm", "Scales the camera's picture of the real beam. It does not touch the simulation."],
];
const GROUPS = { charge_pC: "Laser and cathode", SolBF_current: "Gun and its solenoids", L1_P_actual: "Cavities, their solenoids and steering", DT8_strength_x: "After YAG4: quadrupoles and steering", EEX_D1_P_MeV: "Not used here" };

const page = { beam: null, start: null, screen: "YAG7" };
let d;

const screens = () => [...d.screens.z1, ...d.screens.z2];
const colorOf = (part) => { const e = part && d.elements.find((x) => x.name === part); return `var(${e ? `--${e.kind}` : "--edge"})`; };
const cell = (cls, ...x) => { const c = el("span", { className: cls }, ...x); c.setAttribute("role", "cell"); return c; };

// --- the table of all knobs

function row(k) {
  const a = Setting.about(k), r = el("div", { className: "knob" }), kick = Setting.isKick(k);
  r.dataset.key = k; r.dataset.words = `${a.name} ${k} ${a.plain} ${a.note} ${kindOf(a.part)}`.toLowerCase(); r.setAttribute("role", "row"); r.style.setProperty("--c", colorOf(a.part));
  const what = cell("what", el("b", { textContent: a.name }), el("code", { textContent: k }));
  if (a.unused) { r.append(what, cell("none", a.unused)); return r; }
  const track = el("span", { className: "slide" }, el("s"), el("i"));
  Setting.movable(track, k);
  track.addEventListener("pointerdown", () => tell(k));
  r.append(what, cell("now", Setting.stepper(k, -1), Setting.field(k, { ariaLabel: `${a.name}${kick ? ", setpoint part" : ""}${a.unit ? ` in ${a.unit}` : ""}` }), Setting.stepper(k, 1), el("small", { textContent: a.unit })), cell("move", track),
    cell("was", el("button", { type: "button", textContent: Setting.typed(Setting.start(k)), title: `Put ${k} back to its start`, onclick: () => { delete Setting.values[Setting.steeringOf(k)]; Setting.set(k, Setting.start(k)); tell(k); } })));
  if (kick) r.append(cell("parts", el("label", {}, "+ steering part ", Setting.field(Setting.steeringOf(k), { ariaLabel: `${a.name}, steering part in ${a.unit}` })), el("output")));
  return r;
}

const kindOf = (part) => (part ? { cavity: "RF cavity", solenoid: "solenoid, lens", quadrupole: "quadrupole, four-pole magnet", corrector: "corrector, steering magnet" }[(d.elements.find((e) => e.name === part) || {}).kind] || "" : "");

function build() {
  $("rows").replaceChildren(...Object.keys(d.knobs).flatMap((k) => [...(GROUPS[k] ? [el("h2", { textContent: GROUPS[k] })] : []), row(k)]),
    ...MEASURED.map(([name, key, , why]) => { const r = el("div", { className: "knob" }, el("span", { className: "what" }, el("b", { textContent: name }), el("code", { textContent: key })), el("span", { className: "none", textContent: why })); r.dataset.key = key; r.dataset.words = `${name} ${key}`.toLowerCase(); return r; }));
  // Enter goes on to the next field, with Shift to the one before
  $("rows").addEventListener("keydown", (ev) => { if (ev.key !== "Enter" || ev.defaultPrevented || !ev.target.matches(".exact")) return; const f = [...$("rows").querySelectorAll(".exact")].filter((x) => x.offsetParent), n = f[f.indexOf(ev.target) + (ev.shiftKey ? -1 : 1)]; if (n) n.focus(); });
  $("seek").addEventListener("input", filter); $("changed").addEventListener("change", filter);
  $("reset").addEventListener("click", () => { Setting.reset(); numbers(); Setting.go(); });
  $("views").replaceChildren(...screens().map((s) => { const b = el("button", { type: "button", id: `view-${s}`, onclick: () => { page.screen = s; draw(); carry(); } }, el("canvas", { width: 160, height: 160 }), s); return b; }));
  new ResizeObserver(() => page.beam && graph()).observe($("graph"));
  document.addEventListener("mode", () => page.beam && graph());
}

function filter() {
  const words = $("seek").value.trim().toLowerCase().split(/\s+/), only = $("changed").checked, rows = [...document.querySelectorAll("#rows .knob")];
  for (const r of rows) r.hidden = !words.every((w) => r.dataset.words.includes(w)) || (only && !r.classList.contains("edited"));
  for (const h of document.querySelectorAll("#rows h2")) { let e = h.nextElementSibling; while (e && e.matches(".knob") && e.hidden) e = e.nextElementSibling; h.hidden = !e || !e.matches(".knob"); }
  const n = rows.filter((r) => !r.hidden).length;
  $("count").textContent = n === rows.length ? `${n} settings` : `${n} of ${rows.length}`;
}

// The fields and marks as the setting is
function numbers() {
  for (const f of document.querySelectorAll(".exact")) f.value = Setting.typed(Setting.get(f.dataset.key));
  for (const r of document.querySelectorAll("#rows .knob")) {
    const k = r.dataset.key, slide = r.querySelector(".slide");
    if (!slide) continue;
    const [lo, hi] = Setting.range(k), at = (v) => `${Math.max(0, Math.min(100, 100 * (v - lo) / (hi - lo)))}%`, s = Setting.steeringOf(k), kick = Setting.isKick(k);
    slide.children[0].style.left = at(Setting.start(k)); slide.children[1].style.left = at(Setting.get(k));
    r.classList.toggle("edited", Setting.edited(k) || (kick && Setting.edited(s)));
    if (kick) r.querySelector("output").textContent = `= ${Setting.typed(Setting.clean(Setting.get(k) + Setting.get(s)))} T\u00b7mm`;
  }
  const n = Setting.changes().length;
  $("reset").disabled = !n; $("reset").textContent = n ? `Put ${n === 1 ? "the change" : `all ${n} changes`} back` : "Nothing changed";
}

function tell(k) {
  const a = Setting.about(k), t = a.unit ? ` ${a.unit}` : "", s = Setting.typed;
  $("hint").replaceChildren(el("b", { textContent: `${a.name}${k === a.key ? "" : ", steering part"}. ` }), a.plain ? `${a.plain}. ` : kindOf(a.part) ? `${kindOf(a.part)}${Setting.isKick(a.key) ? (a.key.endsWith("x") ? ", sideways" : ", up and down") : ""}. ` : "", a.note ? `${a.note[0].toUpperCase()}${a.note.slice(1)}. ` : "",
    `Usual: ${s(a.lo)} to ${s(a.hi)}${t}. Live values ${a.from === undefined ? "not compared with RF-Track for this one by itself" : `compared with RF-Track from ${s(a.from)} to ${s(a.to)}`}. One arrow step: ${s(Setting.step(k))}. `, ...(a.part ? [el("a", { href: Setting.source(a.part), textContent: `${a.part} in the lattice` })] : []));
}

// --- the beam

function where() {
  const [id, a, b] = Setting.live.where(page.beam);
  $("where").replaceChildren(...(Setting.live.running ? [`Computing in your browser, ${Math.round(100 * Setting.live.part)} %`] : [Terms.mark(id, a), b && `: ${b}`, page.beam.at.seconds && !page.beam.at.rough ? `, ${page.beam.at.seconds.toFixed(1)} s` : ""]));
}

function draw() {
  const b = page.beam, all = screens().map((s) => [s, Runs.stats(b.at, s), Runs.stats(page.start, s)]);
  // one scale for all pictures, in which the widest beam has room
  let mm = 9.5; for (const s of screens()) for (const v of [b.screens[s].x, b.screens[s].y]) for (const x of v) mm = Math.max(mm, 1.04 * Math.abs(x));
  for (const [s, v] of all) { const e = $(`view-${s}`); drawGlow(e.firstChild, b.screens[s], mm, [v[4] || 1, v[5] || 1]); e.setAttribute("aria-pressed", String(s === page.screen)); }
  $("wide").textContent = `Each picture is ${digits(2 * mm, 0)} mm wide.`;
  const zone = (s) => (d.screens.z1.includes(s) ? b.z1 : b.z2), energy = (s) => { const e = zone(s), z = d.positions[s], n = e.z.length, i = Math.max(0, Math.min(n - 1, Math.round((z - e.z[0]) / (e.z[n - 1] - e.z[0]) * (n - 1)))); return e.energy_mev[i]; };
  const rows = [["rms", "rms x", "mm", (v) => v[4], 3], ["rms", "rms y", "mm", (v) => v[5], 3], ["centroid", "centroid x", "mm", (v) => v[2], 3], ["centroid", "centroid y", "mm", (v) => v[3], 3], ["energy", "mean energy", "MeV", null, 3], ["charge", "charge", "pC", (v) => v[1], 1], ["macroparticle", "macroparticles", "", (v) => v[0], 0]];
  $("stats").replaceChildren(el("thead", {}, el("tr", {}, el("th", { textContent: "At screen" }), ...all.map(([s]) => el("th", { scope: "col", className: s === page.screen ? "on" : "", textContent: s })))),
    el("tbody", {}, ...rows.map(([t, name, u, f, n]) => el("tr", {}, el("th", { scope: "row" }, Terms.mark(t, name), u && ` ${u}`), ...all.map(([s, v]) => el("td", { className: s === page.screen ? "on" : "", textContent: v[0] ? digits(f ? f(v) : energy(s), n) : "none" }))))));
  where(); graph();
}

// Width, height and energy along the line, with the start's width dashed
function graph() {
  const cv = $("graph"), r = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, c = cv.getContext("2d"), b = page.beam, L = 40, R = 40, T = 24, F = h - 24, end = d.range_m.z2[1];
  cv.width = Math.round(w * r); cv.height = Math.round(h * r); c.setTransform(r, 0, 0, r, 0, 0);
  const X = (z) => L + z / end * (w - L - R), most = Math.max(0.5, ...[b.z1, b.z2].flatMap((z) => [...z.rms_x_mm, ...z.rms_y_mm])), q = nice(most / 4), top = q * Math.ceil(most / q), Y = (v) => F - v / top * (F - T), E = (v) => F - v / 80 * (F - T);
  c.font = "16px Barlow, sans-serif"; c.fillStyle = css("--ink-2"); c.strokeStyle = css("--edge"); c.lineWidth = 1;
  c.textAlign = "right"; for (let v = 0; v <= top + 1e-9; v += q) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(w - R, Y(v)); c.stroke(); c.fillText(String(Number(v.toPrecision(3))), L - 6, Y(v) + 5); }
  c.textAlign = "left"; for (const v of [0, 20, 40, 60, 80]) c.fillText(String(v), w - R + 6, E(v) + 5);
  c.textAlign = "center"; let last = -99; for (const s of screens()) { const x = X(d.positions[s]); c.strokeStyle = css(s === page.screen ? "--ink" : "--edge"); c.beginPath(); c.moveTo(x, T); c.lineTo(x, F); c.stroke(); if (x - last > 44) { c.fillText(s, Math.min(x, w - 22), 15); last = x; } }
  for (let z = 0; z <= 16; z += w < 500 ? 4 : 2) c.fillText(z ? String(z) : "0 m", X(z), h - 5);
  const line = (k, f, color, wide, dash, from = b) => { c.strokeStyle = css(color); c.lineWidth = wide; c.setLineDash(dash); c.beginPath(); for (const z of [from.z1, from.z2]) for (let i = 0; i < z.z.length; i++) c.lineTo(X(z.z[i]), f(z[k][i])); c.stroke(); c.setLineDash([]); };
  line("energy_mev", E, "--copper-lit", 2, []); line("rms_x_mm", Y, "--glow", 2.5, []); line("rms_y_mm", Y, "--pale", 2, [7, 5]);
}
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), q = v / p; return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * p; };

// The setting goes with the address, and to the simulator
function carry() {
  const q = Setting.write(new URLSearchParams()), was = new URLSearchParams(location.search);
  if (page.screen !== "YAG7") q.set("screen", page.screen);
  if (was.has("mode")) q.set("mode", was.get("mode"));
  const t = String(q) ? `?${q}` : "";
  history.replaceState(null, "", t || location.pathname); $("fly").href = `../simulator/${t}`;
}

async function init() {
  try {
    Runs.root = "../"; d = await Runs.open();
    await Terms.open("../", () => $("hint"));
    Setting.open({ changed: numbers, about: tell, working: () => page.beam && where(), beam(b, quick) { page.beam = b; draw(); if (!quick) carry(); }, say: (a, b) => $("hint").replaceChildren(el("b", { textContent: `${a} ` }), b) });
    page.start = Runs.find({});
    Setting.read(new URLSearchParams(location.search));
    if (screens().includes(new URLSearchParams(location.search).get("screen"))) page.screen = new URLSearchParams(location.search).get("screen");
    build(); numbers(); Setting.share($("share")); filter(); await Setting.go();
    if (Setting.read.older) $("hint").replaceChildren(el("b", { textContent: "This link was made with an older live tracker. " }), "Its numbers may have been a little different.");
  } catch (e) { $("where").textContent = `The page could not load its stored results. ${e.message}`; }
}
init();
