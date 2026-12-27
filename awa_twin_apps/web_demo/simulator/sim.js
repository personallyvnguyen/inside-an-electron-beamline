// The simulator: the machine from the side, the beam along it, the four main controls with what each does, the beam at a
// place, and two to seven settings beside each other in 3D. Everything on the page is drawn from the same beam in the same
// frame (`paint()`), also while a control is dragged and while the bunch flies. The state is the address: changed knobs
// (setting.js), `z`, `picture`, `compare`, `keep`; older links' `screen`, `hold` and `task` work.
import { views } from "../views.js";
import { Beams } from "./beam.js";
import { Why } from "./why.js";
import { Happens } from "../happens.js";
import { Bar, QUIET } from "./bar.js";
import { ALL, Cards, Mixer, longer, partOf } from "./controls.js";
import { KINDS, along, small, spot, step } from "./pictures.js";
import { Bunches, LONGER } from "./bunches.js";
import { Words } from "./words.js";
import { Stations } from "./stations.js";
import { Sizes, look } from "./sizes.js";
import { Scales } from "./scale.js";
import { Pan } from "../pan.js";
import { recenter } from "../recenter.js";
import { lay } from "./layout.js";
import { Big } from "./big.js";
import { AHEAD, follow, marks as drawMarks } from "../marks.js";
import { Reader } from "./read.js";

const $ = (id) => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), root = document.documentElement;
const el = (tag, more = {}, ...inside) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(more)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...inside); return e; };
const text = (e, t) => { if (e.textContent !== t) e.textContent = t; }, press = (b, on) => b.setAttribute("aria-pressed", String(on));
const sign = (t) => String(t).replace("-", "\u2212"), few = (v) => sign(Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)), short = (v) => sign(Number(Number(v).toPrecision(4)));

// The four cards that are there at first
const FIRST = ["charge_pC", "SolM_current", "DT8_strength_x", "DQ4_K1"];
const KIND = { cavity: ["accelerating cavity", "copper"], solenoid: ["focusing solenoid", "solenoid"], corrector: ["steering magnet", "corrector"], quadrupole: ["quadrupole", "quadrupole"], screen: ["screen", "steel"] };
// The five numbers under the beam: [plain name, expert name, unit, of Way.numbers(), its word in terms.json]
const NUMBERS = [["Width", "rms x", "mm", "rms_x_mm", "rms"], ["Height", "rms y", "mm", "rms_y_mm", "rms"], ["Off centre", "centroid x", "mm", "x_mm", "centroid"], ["Disorder", "emittance \u03b5x", "mm mrad", "emit_x_um", "emittance"], ["Energy", "mean", "MeV", "energy_mev", "energy"]];
// A unit that explains itself
const unitOf = (u) => el("span", { "data-words": "", textContent: u });
// Ready sets to compare: {name: [its button, [[title, below it, {knob: value}], ...], what is said once of all of them]}
const SETS = (d) => ({
  charge: ["Five charges", d.axes.charge_pC.map((v) => [`${short(v)} pC`, "", { charge_pC: v }]), "Only the charge differs, all else is as at the start."],
  solenoid: ["Seven solenoid currents", d.axes.SolM_current.map((v) => [`${short(v)} A`, "", { SolM_current: v }]), "Only the current of SolM differs, all else is as at the start."],
  best: ["The best two beside the start setting", [["Start setting", "SolM 399.2 A, gun phase 1.5\u00b0", {}], ["Smallest spot", "SolM 460 A, gun phase 1.5\u00b0", { SolM_current: 460 }], ["Least disorder", "SolM 460 A, gun phase \u221215\u00b0", { SolM_current: 460, Gun_phid: -15 }]]],
  mine: ["Settings I kept", []],
});
// What the front page sends people here to do, `task`: [the task, whether the beam `s` at the last screen does it, then]
const TASKS = {
  smallest: ["Make the spot at the last screen as small as you can: turn the focusing solenoid and watch the width.", (s) => Math.hypot(s.rms_x_mm, s.rms_y_mm) < 1.4, "That is a small spot, under 1 mm. Smaller still? Take electrons out."],
  steer: ["Move the beam 5 mm off centre with the steering magnet, then bring it back.", (s) => Math.abs(s.x_mm) > 5, "It is more than 5 mm off centre. Now bring it back to 0."],
  line: ["Draw a line: turn the quadrupole DQ4 up until the beam is a line, then below 0.", (s) => Math.max(s.rms_x_mm / s.rms_y_mm, s.rms_y_mm / s.rms_x_mm) > 5, "That is a line. The other end of the quadrupole turns it round."],
};
const MOST = 7, FROM = -0.45, TO = 18.25;
const page = window.sim = { z: 17.7927, view: "one", kind: "shape", zoom: false, part: "Gun", knob: "charge_pC", set: "charge", speed: 5, from: 0, to: 99, loop: true, back: false, quiet: false, focus: false, marks: true, large: false, big: null, own: false, phase: false, kept: [], tiles: [], lit: 0, turn: { az: 38, el: 20, near: 1 }, flying: false, rest: 0, stale: true, frames: 0 };
let data, beams, sets, beam, first, deep, wall, big, why, story, cards, mixer, bar, words, reader, pan, scales, stations, sizes, drawnAt = 0, recenters = [], half = 10, wide = 10, last = 0, source = "";

// --- the beam: `beam` is what every view draws; `asked` is the newest wish

const reach = (b, m = 2.1) => { const l = b.line(); let r = 0; for (let i = 0; i < l.z.length; i++) r = Math.max(r, Math.abs(l.x_mm[i]) + m * l.rms_x_mm[i], Math.abs(l.y_mm[i]) + m * l.rms_y_mm[i]); return r; };
const FROM_LIVE = "Computed in your browser by Pocketbeam, our own small tracker, not RF-Track (sizes within 6 % in 95 of 100 checks).";
// Setting asks this for each change. A stored setting, or one between two stored ones while it is dragged, is there at once
async function resolve(values, moving) {
  const turn = page.asked = (page.asked || 0) + 1, known = beams.known(values); if (!known && !moving) { const b = await beams.at(values, false); if (turn !== page.asked) return; if (b) put(b, values); return compute(values, turn); }
  const b = await beams.at(values, moving); if (turn !== page.asked) return; if (b) { put(b, values); if (!moving) want(); } else if (!moving) compute(values, turn); else rough(values, turn);
}
let job = null, mod = null; const tracker = async () => mod ||= await import("../live/live.js"), drop = () => { if (job) { job.cancel(); job = null; } };
async function compute(values, turn) {
  drop(); beams.hush(); page.busy = true; text($("source"), "Computing this setting in your browser.");
  try { const m = await tracker(); if (turn !== page.asked) return; job = m.run(values, { particles: 2000, planes: true }, ({ progress }) => { if (turn === page.asked) text($("source"), `Computing this setting in your browser, ${String(Math.round(progress * 100)).padStart(2, "\u2007")} %.`); }); const r = await job; job = null; beams.keep(values, r); if (turn !== page.asked) return; page.busy = false; put(await beams.at(values, false), values); want(); }
  catch (e) { if (e.name !== "AbortError" && turn === page.asked) { page.busy = false; text($("source"), `This setting could not be computed here. ${e.message}`); } } finally { if (turn === page.asked) page.busy = false; }
}
// Off the stored grid in more than one control: rough runs, one after another, while it is dragged
async function rough(values, turn) { if (job) return; beams.hush(); try { const m = await tracker(); job = m.run(values, { particles: 2000, rough: true, planes: true }); const r = await job; job = null; beams.keep(values, r); const b = await beams.at(values, true); if (b) put(b, values); if (turn !== page.asked) resolve(Setting.state(), page.held); } catch (e) { job = null; if (e.name !== "AbortError") console.error(e); } }
function put(b, values) {
  if (!b.arrives) { text($("source"), "Almost no electron gets through at this setting. The picture still shows the last setting where they did."); return; }
  beam = page.beam = b; page.values = values; source = b.live ? FROM_LIVE : `${b.mixed ? "Between two stored runs of RF-Track; let go to compute it." : "Sizes: a stored run of RF-Track."}${b.ready ? " Dots: 2,000 of our own tracker, fitted to it." : ""}`;
  const w = Math.max(reach(b), 5); half = page.held ? Math.max(half, step(w)) : step(w); cards.effects(values); tell(); page.stale = true; explain(); if (!page.held) { marks(); if (page.ready && !b.mixed) sizes.visit(Object.fromEntries(Setting.changes().map((k) => [k, Setting.get(k)]))); }
}
function explain() { why.show(beam, page.values, $("along").clientHeight && ($("along").clientHeight - 24) / (2 * half / 1000) / (page.W / (TO - FROM))); }
// The macroparticles that are likely to be wanted next: of this setting, then of the stored values beside it on the control in hand
function want() {
  const now = Setting.state(), list = page.view === "many" ? page.tiles.map((t) => ({ ...data.start(), ...t.values })) : [now], k = page.knob, near = (k, n) => [...data.axes[k]].sort((a, b) => Math.abs(a - now[k]) - Math.abs(b - now[k])).slice(0, n).map((x) => ({ ...now, [k]: x })), order = data.axes[k] && !["SolM_current", "DQ4_K1", "DT8_strength_x"].includes(k) ? [k, "SolM_current"] : k === "charge_pC" ? [k, "SolM_current"] : ["SolM_current", "charge_pC"];
  if (page.view === "many") list.push(now); if (!beams.known(now)) return beams.want(list); list.push(...near(order[0], 3), ...near(order[1], 3), ...near(order[0], 9), ...near(order[1], 9)); beams.want(list.filter((v) => beams.known(v)));
}
function tell(t) {
  if (!page.busy) text($("source"), source); if (!beam) return; const task = TASKS[page.task], s = beam.stats.YAG7; if (!t && task) { t = s && task[1](s) ? task[2] : task[0]; if (s && task[1](s)) page.done = true; }
  if (t) text($("say"), t); else reader.show(flight(), page.z, page.kind, page.flying || Boolean(page.grab));
}

// --- what happens to the beam at the place shown (../shared/happens.js)

const shownBeam = () => (page.view === "many" && page.tiles[page.lit]?.beam) || beam, flights = new WeakMap();
// The flight of the beam that is shown, made again when its macroparticles have come
function flight() { const b = shownBeam(), had = flights.get(b); if (had && had.ready === b.ready) return had.flight; const v = b === beam ? page.values : page.tiles[page.lit].values, f = story.flight(b, (k) => v[k] ?? data.index.base[k]); flights.set(b, { ready: b.ready, flight: f }); return f; }
// While the bunch flies or is dragged the words change once a second at most, so that they can be read
function happens(now) {
  const moving = page.flying || page.grab || page.glide; if (now - (page.said || 0) < (moving ? page.flying ? 1000 : 250 : 0)) return true; page.said = now;
  const f = flight(), t = f.at(page.z), [title, told] = $("told").children; text(title, t.title); text(told, `${t.text} ${f.shape(page.z)}`); const T = $("happens").querySelector("tbody"); if (!T.children.length) T.append(...t.rows.map(() => el("tr", {}, el("th", { scope: "row" }), el("td"), el("td"), el("td")))); t.rows.forEach((r, i) => r.forEach((x, j) => text(T.children[i].children[j], x))); tell(); return false;
}
// The numbered marks over the machine, at the main changes of the shape; they never cover each other
function marks() {
  if (!page.W || !beam) return; const stops = page.stops = flight().stops, size = innerWidth < 700 ? 25 : 28; let last = -99; const at = stops.map((s) => last = Math.max(X(s.z) - size / 2, last + size + 2, 2)); for (let i = at.length - 1, edge = page.W - 2; i >= 0; i--) { at[i] = Math.min(at[i], edge - size); edge = at[i] - 2; }
  while ($("marks").children.length > stops.length) $("marks").lastChild.remove(); while ($("marks").children.length < stops.length) { const i = $("marks").children.length, b = el("button", { type: "button", textContent: String(i + 1) }); b.addEventListener("click", () => tour(i)); $("marks").append(b); }
  stops.forEach((s, i) => { const b = $("marks").children[i]; b.style.left = `${at[i]}px`; b.style.setProperty("--to", `${X(s.z) - at[i]}px`); b.title = s.title; b.setAttribute("aria-label", `${i + 1}: ${s.title}, at ${s.z.toFixed(1)} m`); }); if (page.tour != null) tour(Math.min(page.tour, stops.length - 1), true); touring(); tallest(); bar.parts(flight().parts);
}
// The words keep the height of the longest ones of this flight, so that nothing under them moves
function tallest() { const f = flight(), box = $("told"), twin = el("div", { id: "told", className: "unseen twin", "aria-hidden": "true" }, el("h2"), el("p")); twin.style.width = `${box.clientWidth}px`; box.parentNode.append(twin); let most = 0; for (const p of f.parts) { const z = (p.from + p.to) / 2, t = f.at(z); twin.firstChild.textContent = t.title; twin.lastChild.textContent = `${t.text} ${f.shape(z)}`; most = Math.max(most, twin.offsetHeight); } twin.remove(); box.style.minHeight = `${most}px`; }
// The way through all marks: `i` the one to go to, null ends it
function tour(i, stay) { page.tour = i; if (i != null && !stay) { fly(false); glide(page.stops[i].z); if (page.stops[i].name) pick(page.stops[i].name, true); } touring(); }
function touring() { const i = page.tour, n = page.stops?.length || 0, on = i != null; $("happens").classList.toggle("touring", on); text($("count"), on ? `${i + 1} of ${n}` : ""); $("before").disabled = !i; $("next").disabled = !on || i >= n - 1; [...$("marks").children].forEach((b, j) => b.classList.toggle("on", j === i)); }
function glide(z) { if (matchMedia("(prefers-reduced-motion: reduce)").matches) { go(z, "step"); return; } page.glide = { from: page.z, to: z, t: 0, whole: clamp(Math.abs(z - page.z) * 0.35, 0.5, 2.2) }; page.stale = true; }

// --- the place

const inside = (z) => data.index.elements.find((e) => Math.abs(e.z_m - z) <= Math.max(e.width_m / 2, 0.03) + 0.001), screenAt = (z) => data.stops.find((n) => Math.abs(data.where[n] - z) < 0.012), X = (z) => (z - FROM) / (TO - FROM) * page.W;
function go(z, by) { z = clamp(z, 0, data.end); if (by === "hand") for (const n of data.stops) if (Math.abs(X(data.where[n]) - X(z)) < 7) z = data.where[n]; page.z = z; page.stale = true; if (by) { page.glide = null; if (by !== "step") { page.tour = null; touring(); } later(); } }
const clock = () => (page.view === "many" && page.tiles[page.lit]?.beam || beam).clock;
// Play goes on from where the bunch is; from the end of its stretch, or outside of it, it starts at the beginning
function fly(yes) {
  page.flying = yes; fold(yes); page.rest = 0; page.glide = null; if (yes) { page.tour = null; touring(); const { from, to } = page; if (page.back ? page.z < from + 0.001 || page.z > to : page.z > to - 0.001 || page.z < from) go(page.back ? to : from); } bar.state(); page.stale = true; if (!yes) later();
}
// The stretch that is played, in metres
function trim(from, to) { page.from = clamp(Math.min(from, to), 0, data.end - 0.2); page.to = clamp(Math.max(from, to), page.from + 0.2, data.end); if (page.from < 0.02) page.from = 0; if (page.to > data.end - 0.02) page.to = data.end; bar.state(); page.stale = true; later(); }
function pace(v) { page.speed = clamp(v, 0.2, 40); bar.state(); later(); }
// Only the simulator: without head, menu and foot, in the browser's own full screen where it allows it
function focus(yes, quietly) {
  if (!yes && page.large) large(false);
  if (page.focus === yes) return; page.focus = yes; root.classList.toggle("focused", yes); bar.state(); page.stale = true; later(); if (yes && !quietly) (root.requestFullscreen?.() || root.webkitRequestFullscreen?.())?.catch?.(() => {}); if (!yes && (document.fullscreenElement || document.webkitFullscreenElement)) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {});
}
// Only the 3D pictures and the player, as large as the window
function large(yes, quietly) {
  if (page.large === yes) return;
  page.large = yes;
  $("sim").classList.toggle("large", yes);
  for (const b of document.querySelectorAll("[data-large]")) text(b, yes ? "Back to the page" : "Fill the screen");
  // the choices of the pictures stand in the row of the player
  if (yes && page.view === "many") $("bar").append($("views3d")); else if (!yes) $("tiles").before($("views3d"));
  if (!yes && page.big !== null) alone(null);
  focus(yes, quietly);
  arrange();
  later();
}
// The pictures of the comparison in the grid that makes them largest; a phone has them under each other
function arrange() {
  const box = $("tiles"), free = innerWidth >= 700 || page.large;
  page.stale = true;
  if (page.view !== "many") return;
  if (!free) { box.removeAttribute("style"); for (const tile of box.children) { tile.classList.remove("corner", "away"); tile.style.gridColumn = ""; } return; }
  if (!page.large) {
    const top = box.getBoundingClientRect().top + scrollY, foot = $("bar").offsetHeight + $("scale").offsetHeight + 22;
    box.style.height = `${Math.max(320, innerHeight - top - foot)}px`;
  } else box.style.height = "";
  lay(box, page.big, page.large);
}
// Only the picture `i`, seen from a side of its own until all are back (null)
let common = null, opened = false;
function alone(i) {
  if (i !== null) { common ||= { ...page.turn }; page.lit = i; } else if (common) { Object.assign(page.turn, common); common = null; }
  page.big = i;
  turnedNow();
  arrange();
  later();
}
// A press on a picture: it fills the screen, and a second press goes back to where one was
function enlarge(i, quietly) {
  if (page.big === null) { opened = !page.large; alone(i); large(true, quietly); return; }
  alone(null);
  if (opened) large(false);
}
const beside = (d) => alone((page.big + d + page.tiles.length) % page.tiles.length);
// One frame on: where the bunch is after `dt` seconds. At the end of its stretch it rests, then starts again
function onto(dt) {
  const C = clock(), way = page.back ? -1 : 1, limit = page.back ? page.from : page.to; if ((page.z - limit) * way >= -1e-6) { page.rest += dt; if (!page.loop) return fly(false); if (page.rest > 1) { page.rest = 0; go(page.back ? page.to : page.from); } return; }
  // the speed glides from the usual one to the faster one of a quiet stretch
  const want = page.quiet && page.much === "hardly" ? QUIET : 1; page.boost = (page.boost || 1) + (want - (page.boost || 1)) * Math.min(1, dt * 4); const z = C.place(C.at(page.z) + way * dt * page.speed * page.boost); go(way > 0 ? Math.min(z, limit) : Math.max(z, limit));
}
// While it plays the settings give way to one row of names and values, so that all that changes is in view; pressing one
// brings the settings back, it flies on
function fold(yes) {
  yes &&= page.view === "one" && innerWidth >= 1000; if ($("sim").classList.contains("fly") === yes) return; $("sim").classList.toggle("fly", yes); page.stale = true; if (!yes) return; const top = $("line").getBoundingClientRect().top; if (top < 0 || top > 90) scrollTo({ top: 0 });
  const ks = [...new Set([...Setting.changes(), ...cards.list.map((c) => c.k)])]; $("fold").replaceChildren(el("span", { textContent: "Settings:" }), ...ks.map((k) => { const b = el("button", { type: "button", "data-term": `knob:${k}`, "data-act": "" }, `${longer(k)} `, el("b", { textContent: `${short(Setting.get(k))} ${Settings.list[k].unit}` })); b.classList.toggle("edited", Setting.edited(k)); b.addEventListener("click", () => { fold(false); pick(partOf(k)); cards.knob(k); cards.effects(page.values); }); return b; }));
}
function onward(d) { fly(false); const e = data.order.filter((x) => d > 0 ? x.z_m > page.z + 0.02 : x.z_m < page.z - 0.02); if (e.length) { const x = d > 0 ? e[0] : e.at(-1); go(x.z_m, "step"); choose(x.name); } }
function whereabouts() { const e = inside(page.z); if (page.flying) return "flying along the line"; if (page.z < 0.01) return "at the metal plate of the gun"; return e ? e.name === "Gun" ? "in the electron gun" : `${e.kind === "screen" ? "at" : "in the"} ${KIND[e.kind][0]} ${e.name}` : "in the pipe between two parts"; }

// --- the machine: the part in hand is framed and named

function choose(name) {
  const e = data.index.elements.find((x) => x.name === name); if (!e) return; page.part = name; const [plain, css] = name === "Gun" ? ["electron gun", "copper"] : KIND[e.kind], x = X(e.z_m), w = Math.max(14, X(e.z_m + e.width_m / 2) - X(e.z_m - e.width_m / 2) + 8);
  $("named").style.bottom = "0"; text($("named"), `${name === "Gun" ? "" : `${name}, `}${plain}`); $("line").style.setProperty("--c", `var(--${css})`); $("frame").style.cssText = `left:${x - w / 2}px;width:${w}px`; const n = $("named").offsetWidth; $("named").style.left = `${clamp(x - n / 2, 8, Math.max(8, page.W - n - 8))}px`;
  cards.mark(name); const m = $("machine"), P = m.clientWidth; if (page.W < 700) { const f = page.W / 4.2 * (TO - FROM); m.style.backgroundSize = `${f}px auto`; m.style.backgroundPositionX = `${clamp(P / 2 - (e.z_m - FROM) / (TO - FROM) * f, P - f, 0)}px`; const fw = Math.max(16, e.width_m / (TO - FROM) * f + 10), fx = parseFloat(m.style.backgroundPositionX) + (e.z_m - FROM) / (TO - FROM) * f; $("frame").style.cssText = `left:${fx - fw / 2}px;width:${fw}px`; $("named").style.left = `${clamp(fx - n / 2, 8, P - n - 8)}px`; } else m.removeAttribute("style");
}

// --- the controls

// A control is taken in hand: its part is framed on the machine
function take(k) { page.knob = k; if (page.part !== partOf(k)) choose(partOf(k)); if (beam && !page.busy) want(); later(); }
// A part is pressed: its card comes; a screen has none
function pick(name, stay) { const k = cards.part(name); choose(name); if (!k) return; page.knob = k; if (beam) cards.effects(page.values); if (beam && !page.busy) want(); if (page.all) mixer.faders.get(k)?.scrollIntoView({ block: "nearest" }); else if (innerWidth < 700 && !stay) $("knobs").querySelector(`[data-knob="${k}"]`).scrollIntoView({ block: "start", behavior: "smooth" }); later(); }
// The numbers at the last screen of a setting that is stored or needs only the magnets' formulas; null otherwise
async function stat(values) { const at = data.find({ ...data.start(), ...values }); if (at) { const r = data.index.stats2[at[0]][at[1]][1]; return Object.fromEntries(data.index.stats.map((n, j) => [n, r[j]])); } if (beam && JSON.stringify(values) === JSON.stringify(page.values)) return beam.stats.YAG7; return beams.known(values) ? (await beams.at(values, true)).stats.YAG7 : null; }
function all(yes) { page.all = yes; $("sim").classList.toggle("all", yes); press($("faders"), yes); if (yes) { mixer.open(); if (innerWidth < 700) $("mixer").scrollIntoView({ block: "start" }); } page.stale = true; later(); }
// Small pictures of all parts that can be set
function strip() { $("parts").replaceChildren(...data.order.filter((e) => ALL.some((k) => partOf(k) === e.name)).map((e) => { const b = el("button", { type: "button", "data-part": e.name, "data-term": `part:${e.name}`, "data-act": "away", "aria-label": e.name === "Gun" ? "Electron gun" : `${e.name}, ${KIND[e.kind][0]}` }, el("i", { className: "photo", style: `--at:${place(e.name)}` }), e.name); b.style.setProperty("--c", `var(--${KIND[e.kind][1]})`); b.addEventListener("click", () => pick(e.name)); return b; })); }
const place = (part) => (data.index.elements.find((x) => x.name === part).z_m - (part === "SolBF" ? 0.12 : 0) - FROM) / (TO - FROM);
function changed() { cards.show(); mixer.show(); for (const b of $("parts").children) b.classList.toggle("edited", Setting.changes().some((k) => partOf(k) === b.dataset.part)); clearTimeout(changed.t); if (!page.held) changed.t = setTimeout(() => mixer.settle(), 300); later(); }

// --- several settings at the same time

async function beamOf(values) {
  const v = { ...data.start(), ...values }, b = await beams.at(v, false); if (b && beams.known(v)) return b; const m = await tracker(); beams.hush(); beams.keep(v, await m.run(v, { particles: 2000, planes: true })); return beams.at(v, false);
}
const named = (values) => { const c = Object.entries(values); return c.length ? c.map(([k, v]) => `${longer(k)} ${short(v)} ${Setting.about(k).unit}`).join(", ") : "as the machine was run on 19 Nov 2026"; };
async function compare(name) {
  page.set = name; if (name === "mine") sets.mine[1] = [...(page.kept.some((v) => !Object.keys(v).length) ? [] : [["Start setting", named({}), {}]]), ...page.kept.map((v, i) => [Object.keys(v).length ? `Kept setting ${i + 1}` : "Start setting", named(v), v])];
  const list = sets[name][1], turn = page.compared = (page.compared || 0) + 1; buttons();
  page.tiles = list.map(([title, sub, values]) => ({ title, sub, values, beam: null })); page.lit = name === "charge" ? 3 : name === "solenoid" ? 3 : 0;
  page.big = null; $("tiles").removeAttribute("style"); $("tiles").replaceChildren(...page.tiles.map((t, i) => {
    const open = el("button", { type: "button", textContent: "Open this one" }), out = el("button", { type: "button", textContent: "Take out" }), b = t.box = el("article", { className: "tile wait" }, el("h2", { "data-words": "" }, el("i", { className: "swatch", style: `background:${look(t.values).color}` }), t.title, el("small", { textContent: t.sub })), el("div", { className: "hole", tabIndex: 0, role: "button", "aria-label": `${t.title} in 3D: make it large` }), el("span", { className: "ring" }), el("dl", {}, ...[NUMBERS[0], NUMBERS[1], NUMBERS[3]].map(([a, x, u, , term]) => el("div", {}, el("dt", {}, `${a} `, el("small", { "data-term": term, tabIndex: 0, textContent: x })), el("dd", {}, el("b"), " ", unitOf(u))))), el("p", { className: "acts" }, open));
    if (name === "mine" && page.kept.includes(t.values)) { b.lastChild.append(out); out.addEventListener("click", () => { page.kept = page.kept.filter((v) => v !== t.values); page.kept.length ? compare("mine") : compare("charge"); }); }
    b.querySelector(".hole").addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); enlarge(i); } });
    open.addEventListener("click", () => openSetting(t.values));
    for (const w of ["pointerenter", "focusin"]) b.addEventListener(w, () => { page.lit = i; page.stale = true; }); return b;
  }));
  big.tiles(page.tiles);
  text($("scale"), "The settings are loading."); arrange(); later();
  // the stored ones together, a computed one after the other
  const got = []; await Promise.all(page.tiles.map(async (t) => { try { t.beam = await beamOf(t.values); if (turn === page.compared) t.box.classList.remove("wait"); } catch (e) { t.failed = e.message; } })); if (turn !== page.compared) return; got.push(...page.tiles.filter((t) => t.beam));
  wide = step(Math.max(...got.map((t) => reach(t.beam)), 2)); wall.set(page.tiles.map((t) => t.box.querySelector(".hole"))); scale(); want(); page.stale = true;
}
// The setting `values` alone, with all its controls
function openSetting(values) { Setting.reset(); Object.assign(Setting.values, values); changed(); Setting.go(); show("one"); }
function scale() {
  const bad = page.tiles.filter((t) => t.failed), reach = reaches();
  const says = page.phase
    ? `Phase space in 3D: red is the place x, to ${few(reach.x)} mm at the edge of the cube; blue is the direction x\u2032, to ${few(reach.xp)} mrad; yellow is the energy against the mean, to ${few(reach.dk)} keV. All pictures have the same cube.`
    : `${page.own ? "Each picture has its own scale, its ring says how wide it is." : `All pictures have the same scale, the ring is ${page.ring} mm across.`} Orange: the size at the start of the line. The curve is the width along the line. Bunches are drawn ${LONGER} times longer than they are.`;
  $("scale").replaceChildren(`${sets[page.set][2] ? `${sets[page.set][2]} ` : ""}${says} Drag to turn all, press one to make it large.`, ...(bad.length ? [` ${bad.map((t) => t.title).join(", ")} could not be computed.`] : []));
}
// The edges of the cube of the phase space, for all pictures alike: they fit the largest beam at the place shown
let cube = { x: 1, xp: 1, dk: 1 };
const reaches = () => cube;
function fitCube(all) {
  const most = { x: 0, xp: 0, dk: 0 };
  for (const at of all) for (const k in most) for (let i = 0; i < at.x.length; i += 7) if (at[k][i] === at[k][i]) most[k] = Math.max(most[k], Math.abs(at[k][i]));
  const old = cube;
  cube = Object.fromEntries(Object.entries(most).map(([k, v]) => [k, v > old[k] || v < old[k] / 3 ? nice(v * 1.15) : old[k]]));
  return cube;
}
const nice = (v) => { const e = 10 ** Math.floor(Math.log10(v || 1)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((q) => q * e >= v) * e; };
function buttons() { $("sets").replaceChildren(...Object.entries(sets).filter(([k]) => k !== "mine" || page.kept.length).map(([k, [name]]) => { const b = el("button", { type: "button", textContent: k === "mine" ? `${name} (${page.kept.length})` : name }); press(b, k === page.set); b.addEventListener("click", () => compare(k)); return b; })); }
function show(view) { page.view = view; fold(false); arrange(); page.owed = true; $("sim").dataset.view = view; for (const b of $("views").children) press(b, b.dataset.view === view); if (view === "many" && !page.tiles.length) compare(page.kept.length ? "mine" : page.set); else if (view === "many") want(); if (view === "sizes") sizes.runs.length ? sizes.draw() : sizes.open(); page.stale = true; later(); }
function keep() { const v = Object.fromEntries(Setting.changes().map((k) => [k, Setting.get(k)])), same = (a) => JSON.stringify(a) === JSON.stringify(v); if (page.kept.some(same)) return said("Already kept"); if (page.kept.length >= MOST - 1) return said("Six are kept, take one out first"); page.kept.push(v); page.tiles = []; page.set = "mine"; said(`Kept, ${page.kept.length} now`); text($("views").children[1], `Compare in 3D (${page.kept.length} kept)`); later(); }
function said(t) { text($("keep"), t); clearTimeout(said.t); said.t = setTimeout(() => text($("keep"), "Keep this setting to compare"), 2200); }

// --- drawing: one frame, one beam

// How far the graph reaches: the whole flight's scale, or fitted to the beam; it glides, frame after frame, never steps
function graphReach(at, q) {
  const now = performance.now(), dt = Math.min(0.1, (now - drawnAt) / 1000), fit = 1.2 * 2.1;
  drawnAt = now;
  const size = page.zoom ? Math.max(0.3, fit * Math.max(q.rms_x_mm, q.rms_y_mm) + Math.hypot(q.x_mm, q.y_mm)) : half;
  page.near = page.near ? page.near * (size / page.near) ** (1 - Math.exp(-dt / 0.3)) : size;
  if (Math.abs(Math.log(size / page.near)) < 0.004) page.near = size;
  let wish = [size, size], reach = [page.near, page.near];
  if (page.kind !== "shape") {
    // while a control is dragged the scale stays
    wish = page.zoom ? scales.fit(at, page.kind) : page.held && scales.shown.kind === page.kind ? scales.shown.reach : scales.flight(beam, page.kind, page.z);
    reach = scales.glide(page.kind, wish, dt);
  }
  if (page.near !== size || reach.some((r, i) => r !== wish[i])) page.stale = true;
  return reach;
}
page.reachAt = (kind, z) => scales.flight(beam, kind, z);
// Ten electrons of `b` that one can follow from graph to graph; chosen again when its macroparticles have come
const followed = new WeakMap();
function ten(b) {
  if (!b.ready) return [];
  if (!followed.has(b)) followed.set(b, follow(b));
  return followed.get(b);
}
// The side from which the bunches are seen in 3D
const TURN = { az: 38, el: 20, near: 1 };
const turned = () => Object.keys(TURN).some((k) => page.turn[k] !== TURN[k]);
function middle() {
  const back = () => { Object.assign(page.turn, TURN); turnedNow(); };
  recenters = [$("deep"), $("views3d")].map((box) => recenter(box, { moved: turned, back }));
}
function turnedNow() { page.stale = true; for (const r of recenters) r.show(); }
// What the marks in the graph mean, with how far their arrows reach here
function marksEntry() {
  const ahead = page.kind === "energy" || !beam ? "" : ` The arrows show where they are after ${AHEAD(page.kind, beam.at(page.z))} m more of free flight.`;
  const halves = /^[xy]$/.test(page.kind) ? " In the orange corners electrons head outwards, in the blue ones back to the middle." : "";
  return { ...Terms.list["look-marks"], text: `Ten coloured electrons, blue at the front of the bunch and grey at its back, are the same ones in every graph and at every place.${ahead}${halves}` };
}
// The part the bunch is in lights up on the machine
function light({ e, on }) {
  const name = e && on ? e.name : "", lit = $("lit");
  if (lit.dataset.part === name && lit.wide === page.W) return;
  lit.dataset.part = name;
  lit.wide = page.W;
  lit.hidden = !name;
  if (!name) return;
  const m = $("machine"), narrow = page.W < 700, full = narrow ? page.W / 4.2 * (TO - FROM) : page.W;
  const left = (z) => (narrow ? parseFloat(m.style.backgroundPositionX) || 0 : 0) + (z - FROM) / (TO - FROM) * full;
  const half = Math.max(e.width_m / 2, 0.06);
  lit.style.left = `${left(e.z_m - half)}px`;
  lit.style.width = `${left(e.z_m + half) - left(e.z_m - half)}px`;
}
// The card of a picture in the player: the whole sentence
function playerEntry(id) {
  const picture = id === "player:now" ? bar.now : bar.next, text = picture.sentence;
  return { term: id === "player:now" ? "Now" : "Next", plain: picture.name.textContent, drawing: "", text: `${text[0].toUpperCase()}${text.slice(1)}` };
}
// The targets over the names under the line, made again only when one has moved
function label(at) {
  const key = at && JSON.stringify(at);
  if (!at || key === label.key) return;
  label.key = key;
  words.line($("names"), at.names, at.ns, at.font);
}
const strength = (e) => { const v = Setting.get(`${e.name}_${e.kind === "solenoid" ? "current" : "K1"}`) || 0; return Math.abs(v) > (e.kind === "solenoid" ? 5 : 1e-3); }, ringOf = (w) => [0.2, 0.5, 1, 2, 5, 10, 20].reduce((a, r) => Math.abs(r - w) < Math.abs(a - w) ? r : a);
function paint() {
  const many = page.view === "many", shown = many ? page.tiles.filter((t) => t.beam) : [{ beam }]; if (!page.W || !beam) return;
  const focus = data.index.elements.filter((e) => e.kind === "solenoid" || e.kind === "quadrupole").map((e) => [e.z_m, e.width_m, e.kind === "solenoid" ? "#4a86ec" : "#e0503f", many ? e.name === "SolM" || e.name === "SolBF" : strength(e)]);
  if (shown.length && !page.large) label(along($("along").firstChild, { lines: shown.map((t) => t.beam.line()), lit: many ? Math.max(0, shown.indexOf(page.tiles[page.lit])) : 0, start: !many && Setting.changes().length ? first.line() : null, X, half: many ? wide : half, focus, screens: data.stops.map((n) => [n, data.where[n]]), end: data.end, clock: clock() }));
  $("here").style.transform = `translateX(${X(page.z)}px)`; $("here").style.setProperty("--in", `${clamp(X(page.z), 14, page.W - 14) - X(page.z)}px`); const C = clock(), ns = C.at(page.z), ps = (many ? page.tiles[page.lit]?.beam || beam : beam).numbers(page.z).length_ps; const [metres, time, after] = $("place").children, [late, long] = after.querySelectorAll("i"); text(metres.firstChild, page.z.toFixed(2)); text(time.firstChild, ns.toFixed(1)); text(late, C.behind(page.z).toFixed(3)); text(long, ps.toFixed(2)); { const b = flight().brief(page.z), n = b.next; page.much = b.much; const here = stations.at(flight(), page.z); bar.tell(b, n ? Math.max(0, C.at(n.z) - ns) : 0, here, stations.next(flight(), n)); light(here); bar.show(ns, n ? clamp((page.z - b.since) / Math.max(0.01, n.z - b.since), 0, 1) : 1); } $("along").setAttribute("aria-valuenow", page.z.toFixed(2)); $("along").setAttribute("aria-valuetext", `${page.z.toFixed(2)} metres, ${ns.toFixed(1)} nanoseconds, ${whereabouts()}`);
  if (page.view === "sizes") { sizes.at(page.z); return; }
  if (many) { const at = page.tiles.map((t) => (t.beam ? t.beam.at(page.z) : null));
    const view = big.view(at, page.turn), phase = page.phase && fitCube(at.filter(Boolean));
    if (view.moving) page.stale = true;
    big.show(page.z);
    if (phase && page.cube !== JSON.stringify(phase)) { page.cube = JSON.stringify(phase); scale(); }
    page.tiles.forEach((t, i) => text(t.box.querySelector(".ring"), page.own && !page.phase ? `ring ${view.ring[i]} mm` : ""));
    if (page.ring !== view.ring[0]) { page.ring = view.ring[0]; scale(); }
    wall.draw(at, { ...view, phase, ...page.turn }); for (const x of page.tiles) if (x.beam) { const q = x.beam.numbers(page.z), b = x.nums ||= x.box.querySelectorAll("dd b"); ["rms_x_mm", "rms_y_mm", "emit_x_um"].forEach((k, i) => text(b[i], few(q[k]))); } const t = page.tiles[page.lit]; if ($("mini").offsetWidth && t?.beam) small($("mini"), t.beam.at(page.z), wide); return; }
  const at = beam.at(page.z), q = at.numbers, was = first.numbers(page.z), reach = graphReach(at, q), near = page.near;
  if (!page.large) spot(document.querySelector("#flat canvas"), at, page.kind, reach, pan, page.marks ? drawMarks(page.kind, at, { halves: true, arrows: true, ten: ten(beam) }) : null); deep.draw([at], { half: near, ring: ringOf(near), ...page.turn });
  if (page.large) text($("deep").querySelector(".says"), `${few(q.rms_x_mm)} \u00d7 ${few(q.rms_y_mm)} mm rms, disorder ${few(q.emit_x_um)} mm mrad. The ring is ${ringOf(near)} mm across; the bunch is drawn ${LONGER} times longer than it is.`); if ($("mini").offsetWidth) small($("mini"), at, half);
  const edited = Setting.changes().length; NUMBERS.forEach(([, , , k], i) => { const d = $("numbers").children[i], dv = q[k] - was[k]; text(d.querySelector("b"), few(q[k])); text(d.querySelector("em"), !edited ? "start setting" : Math.abs(dv) < 0.005 ? "as at the start" : `${dv > 0 ? "+" : "\u2212"}${few(Math.abs(dv))} from start`); });
}
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (page.flying && !page.grab && beam) onto(dt);
  if (page.glide && beam) { const g = page.glide; g.t = Math.min(1, g.t + dt / g.whole); const e = g.t * g.t * (3 - 2 * g.t); go(g.from + (g.to - g.from) * e); if (g.t >= 1) { page.glide = null; later(); } }
  if (page.stale) { page.stale = false; paint(); page.frames++; page.owed = true; } if (page.owed && beam && page.W) page.owed = happens(now);
}
let timer; function later() { clearTimeout(timer); timer = setTimeout(address, 250); }
function address() {
  const q = Setting.write(new URLSearchParams()), mode = new URLSearchParams(location.search).get("mode"); $("every").href = `../data/?${q}`; if (Math.abs(page.z - data.end) > 0.005) q.set("z", page.z.toFixed(2)); if (page.kind !== "shape") q.set("picture", page.kind); if (page.view === "many") q.set("compare", page.set); if (page.view === "sizes") q.set("runs", sizes.link);
  if (page.kept.length) q.set("keep", page.kept.map((v) => Object.entries(v).map(([k, x]) => `${k}:${Setting.clean(x)}`).join(",") || "start").join(";")); if (cards.names !== FIRST.join(",")) q.set("cards", cards.names); if (page.all) q.set("all", "1"); if (page.from > 0) q.set("from", page.from.toFixed(2)); if (page.to < data.end - 0.001) q.set("to", page.to.toFixed(2)); if (Math.abs(page.speed - 5) > 0.01) q.set("speed", page.speed.toPrecision(2)); if (!page.loop) q.set("loop", "0"); if (page.quiet) q.set("quiet", "1"); if (!page.marks) q.set("marks", "0"); if (page.focus && !page.large) q.set("focus", "1"); if (page.zoom) q.set("fit", "1"); if (page.large) q.set("full", "1"); if (page.big !== null && page.view === "many") q.set("big", page.big); if (page.own) q.set("own", "1"); if (page.phase) q.set("space", "1"); if (page.task) q.set("task", page.task); if (mode) q.set("mode", mode); history.replaceState(null, "", `${location.pathname}${[...q].length ? `?${q}` : ""}`);
}

const nearer = (f) => { page.turn.near = clamp(page.turn.near * f, 0.5, 12); turnedNow(); };
// One drag turns every bunch; the wheel with Ctrl (a pinch on a trackpad) or two fingers go nearer
function turnable(e) {
  const held = new Map(); let gap = 0, still = null;
  e.addEventListener("pointerdown", (ev) => { if (!ev.target.closest(".hole")) return; held.set(ev.pointerId, [ev.clientX, ev.clientY]); gap = 0; e.setPointerCapture(ev.pointerId); still = held.size === 1 ? { x: ev.clientX, y: ev.clientY, tile: ev.target.closest(".tile") } : null; });
  e.addEventListener("pointermove", (ev) => { const p = held.get(ev.pointerId); if (!p) return; const dx = ev.clientX - p[0], dy = ev.clientY - p[1]; if (still && Math.hypot(ev.clientX - still.x, ev.clientY - still.y) > 5) still = null; held.set(ev.pointerId, [ev.clientX, ev.clientY]); if (held.size === 1) { page.turn.az -= dx * 0.4; page.turn.el = clamp(page.turn.el + dy * 0.3, -85, 85); } else { const [a, b] = [...held.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) nearer(g / gap); gap = g; } turnedNow(); });
  // a press without a drag makes a picture large
  e.addEventListener("pointerup", () => { if (still?.tile) enlarge([...$("tiles").children].indexOf(still.tile)); still = null; });
  for (const w of ["pointerup", "pointercancel"]) e.addEventListener(w, (ev) => { held.delete(ev.pointerId); gap = 0; });
  e.addEventListener("wheel", (ev) => { if (!ev.target.closest(".hole") || !(ev.ctrlKey || ev.metaKey || page.view === "many" || page.large)) return; ev.preventDefault(); nearer(Math.exp(-clamp(ev.deltaY, -60, 60) * 0.004)); }, { passive: false });
}

// What a word card must not cover: the beam, wherever it is drawn
const beamPictures = () => [...document.querySelectorAll("#along, #flat canvas, #deep .hole, .tile .hole")];

async function begin() {
  const q = new URLSearchParams(location.search); beams = page.beams = await new Beams("../data2/").open(); data = beams.data; page.z = data.end; data.order = [...data.index.elements].sort((a, b) => a.z_m - b.z_m); sets = SETS(data);
  words = new Words({ elements: data.index.elements, end: data.end, value: (k) => Setting.get(k) }); reader = new Reader($("say"), $("read"));
  const explained = Terms.cards("../", { watch: $("sim"), never: beamPictures, entry: (id, e) => (id === "look-marks" ? marksEntry() : id.startsWith("player:") ? playerEntry(id) : words.entry(id, e)) });
  await Settings.open("../"); cards = page.cards = new Cards($("knobs"), { data, take, held: (yes) => { page.held = yes; }, all: () => all(true), photo: place, stat });
  mixer = page.mixer = new Mixer($("mixer"), { axes: data.axes, held: (yes) => { page.held = yes; }, take: (k) => { page.knob = k; if (page.part !== partOf(k)) choose(partOf(k)); }, changed: () => changed(), close: () => { all(false); $("faders").focus(); }, ready: [["Start setting", {}, true], ["Smallest stored spot", { SolM_current: 460 }, true], ["Quadrupoles off", () => Object.fromEntries(ALL.filter((k) => k.endsWith("_K1")).map((k) => [k, 0]))]] });
  // setting.js asks the stored runs through this
  window.Runs = { index: data.index, axes: () => data.axes, start: () => data.start(), find: () => null, beam: async () => null };
  Setting.open({ changed, beam() {}, working() {}, say: (t, x) => tell(`${t} ${x || ""}`), about() {} }); Setting.live.ask = (state, moving) => resolve(state, moving && page.held); Setting.read(q);
  if (q.has("z")) page.z = clamp(Number(q.get("z")) || 0, 0, data.end); if (data.stops.includes(q.get("screen"))) page.z = data.where[q.get("screen")]; if (KINDS[q.get("picture")]) page.kind = q.get("picture"); if (q.get("task") in TASKS) page.task = q.get("task");
  const hold = q.get("hold"), wanted = (q.get("cards") || "").split(",").map((x) => ({ k: x.replace("*", ""), kept: x.endsWith("*") })).filter((c) => ALL.includes(c.k)).slice(0, 8); cards.open(wanted.length ? wanted : FIRST.map((k) => ({ k }))); if (ALL.includes(hold)) { cards.knob(hold); page.part = partOf(hold); page.knob = hold; } strip(); mixer.snap = JSON.stringify(Object.fromEntries(Setting.changes().map((k) => [k, Setting.get(k)])));
  for (const s of (q.get("keep") || "").split(";").filter(Boolean).slice(0, MOST - 1)) page.kept.push(s === "start" ? {} : Object.fromEntries(s.split(",").map((x) => x.split(":")).filter(([k, v]) => Setting.known(k) && v && !Setting.refused(k, Number(v))).map(([k, v]) => [k, Number(v)]))); if (q.get("compare") in sets && (q.get("compare") !== "mine" || page.kept.length)) page.set = q.get("compare");
  $("numbers").append(...NUMBERS.map(([a, b, u, , term]) => el("div", {}, el("dt", {}, a, el("small", {}, el("span", { "data-term": term, tabIndex: 0, textContent: b }))), el("dd", {}, el("b"), " ", unitOf(u)), el("em"))));
  for (const [k, [name]] of Object.entries(KINDS)) { const b = el("button", { type: "button", textContent: name }); b.dataset.term = `graph-${k}`; b.dataset.act = ""; if (k === "x") b.innerHTML = "Phase <span>space </span>x"; if (k === "y") { b.textContent = "and y"; b.setAttribute("aria-label", name); } press(b, k === page.kind); b.addEventListener("click", () => { page.kind = k; pan.reset(); words.axes($("flat"), k); for (const o of $("kinds").children) press(o, o === b); page.owed = true; page.stale = true; tell(); later(); }); $("kinds").append(b); }
  pan = page.pan = new Pan(document.querySelector("#flat canvas"), { changed: () => { page.stale = true; } }); middle();
  scales = new Scales(data.end); press($("zoom"), page.zoom = q.has("fit"));
  press($("marking"), page.marks = q.get("marks") !== "0"); $("marking").addEventListener("click", () => { page.marks = !page.marks; press($("marking"), page.marks); page.stale = true; later(); });
  deep = page.deep = new Bunches(el("canvas", { className: "light", "aria-hidden": "true" })); wall = page.wall = new Bunches(el("canvas", { className: "light", "aria-hidden": "true" })); $("deep").append(deep.canvas); $("many").append(wall.canvas); for (const b of [deep, wall]) b.again = () => { page.stale = true; }; if (!deep.ok) document.body.classList.add("no3d");
  first = await beams.at(data.start(), false); why = new Why($("why"), beams); story = new Happens({ elements: data.index.elements, stops: data.stops, end: data.end }); beams.wait = () => page.busy; deep.set([document.querySelector("#deep .hole")]); beams.come = () => { if (beam?.ready) { for (const t of page.tiles) t.beam && (t.beam.last = null); } if (beam && !beam.live && !beam.mixed && !page.busy && !page.held && beam.ready && !source.includes("Dots")) { source += " Dots: 2,000 of our own tracker, fitted to it."; tell(); marks(); } page.stale = true; }; words.axes($("flat"), page.kind); turnable($("deep")); turnable($("many")); Setting.share($("link")); views($("ways"), { here: "before", place: () => page.z });
  big = page.bigView = new Big(page, data.end); page.to = data.end; stations = new Stations(data.index.elements);
  sizes = page.sizes = new Sizes($("sizes"), {
    beam: beamOf, named, sets: () => sets, now: () => Object.fromEntries(Setting.changes().map((k) => [k, Setting.get(k)])),
    clean: (values) => Object.fromEntries(Object.entries(values).filter(([k, v]) => Setting.known(k) && Number.isFinite(v) && !Setting.refused(k, v) && Math.abs(v - Setting.start(k)) > 1e-6)),
    screens: data.stops.map((n) => [n, data.where[n]]), end: data.end, stored: data.index.particles,
    place: X, back: (x) => FROM + x / page.W * (TO - FROM), go: (z) => go(z, "hand"), changed: () => later(), open: openSetting,
  });
  bar = page.bar = new Bar($("bar"), { page, line: { from: FROM, to: TO }, end: data.end, screens: data.stops.map((n) => [n, data.where[n]]), play: () => fly(!page.flying), go: (z) => go(z, "hand"), part: onward, by: (d) => { fly(false); go(page.z + d, "keys"); }, hold: (yes) => { page.grab = yes ? "bar" : null; page.rest = 0; page.stale = true; }, speed: pace, back: (yes) => { page.back = yes; bar.state(); }, loop: (yes) => { page.loop = yes; bar.state(); later(); }, trim, quiet: (yes) => { page.quiet = yes; bar.state(); later(); }, focus });
  page.loop = q.get("loop") !== "0"; page.quiet = q.has("quiet"); pace(Number(q.get("speed")) || 5); trim(Number(q.get("from")) || 0, Number(q.get("to")) || data.end); if (q.has("focus")) focus(true, true); page.own = q.has("own"); page.phase = q.has("space"); const chosen = () => { press($("same"), !page.own); press($("own"), page.own); press($("phase"), page.phase); scale(); page.stale = true; later(); }; chosen(); $("same").addEventListener("click", () => { page.own = false; chosen(); }); $("own").addEventListener("click", () => { page.own = true; chosen(); }); $("phase").addEventListener("click", () => { page.phase = !page.phase; chosen(); }); for (const b of document.querySelectorAll("[data-large]")) b.addEventListener("click", () => large(!page.large));
  for (const w of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(w, () => { if (!document.fullscreenElement && !document.webkitFullscreenElement) focus(false); });
  $("tour").addEventListener("click", () => { tour(0); if (innerWidth < 700) $("happens").scrollIntoView({ block: "start", behavior: "smooth" }); }); $("before").addEventListener("click", () => tour(page.tour - 1)); $("next").addEventListener("click", () => tour(page.tour + 1)); $("done").addEventListener("click", () => tour(null)); $("faders").addEventListener("click", () => all(!page.all)); $("reset").addEventListener("click", () => { Setting.reset(); changed(); Setting.go(); }); $("keep").addEventListener("click", keep); $("zoom").addEventListener("click", () => { page.zoom = !page.zoom; press($("zoom"), page.zoom); page.stale = true; later(); }); for (const b of $("views").children) b.addEventListener("click", () => show(b.dataset.view));
  const line = $("along"), to = (ev) => go(FROM + (ev.clientX - line.getBoundingClientRect().left) / page.W * (TO - FROM), "hand"); line.addEventListener("contextmenu", (ev) => ev.preventDefault());
  // the bunch is held by one pointer; if it was flying it flies on when that one lets go, however it lets go
  line.addEventListener("pointerdown", (ev) => { if (ev.button || page.grab) return; page.grab = ev.pointerId; page.rest = 0; try { line.setPointerCapture(ev.pointerId); } catch { /* it is gone already */ } to(ev); });
  line.addEventListener("pointermove", (ev) => { if (ev.pointerId !== page.grab) return; if (ev.pointerType === "mouse" && !(ev.buttons & 1)) { page.grab = null; return; } to(ev); });
  const loose = (ev) => { if (ev.pointerId === page.grab) { page.grab = null; page.stale = true; } }; for (const w of ["pointerup", "pointercancel", "lostpointercapture"]) line.addEventListener(w, loose); addEventListener("pointerup", loose); addEventListener("blur", () => { page.grab = null; });
  line.addEventListener("keydown", (ev) => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowUp: 0.05, PageDown: -1, PageUp: 1, Home: -99, End: 99 }[ev.key]; if (d) { ev.preventDefault(); go(page.z + d * (ev.shiftKey ? 10 : 1), "keys"); } });
  const under = (ev) => { const m = $("machine"), f = page.W < 700 ? page.W / 4.2 * (TO - FROM) : page.W, off = page.W < 700 ? parseFloat(m.style.backgroundPositionX) || 0 : 0, z = FROM + (ev.clientX - m.getBoundingClientRect().left - off) / f * (TO - FROM), gap = (e) => Math.max(0, Math.abs(e.z_m - z) - e.width_m / 2) + (e.kind === "corrector" ? -0.05 : e.kind === "solenoid" ? 0.001 : 0); return z < -0.02 ? data.index.elements.find((e) => e.name === "SolBF") : data.index.elements.reduce((a, b) => gap(b) < gap(a) ? b : a); };
  $("machine").addEventListener("click", (ev) => { const e = under(ev); go(e.z_m, "hand"); pick(e.name); }); 
  // what is under the pointer explains itself: one target moves there
  const probe = $("machine").appendChild(el("i", { id: "probe", "data-act": "", "aria-hidden": "true" }));
  for (const w of ["pointerdown", "pointermove"]) $("machine").addEventListener(w, (ev) => {
    const name = under(ev).name;
    if (probe.dataset.term !== `part:${name}`) { if (!Terms.held) Terms.close(); probe.dataset.term = `part:${name}`; probe.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: ev.pointerType })); }
    probe.style.left = `${ev.clientX - $("machine").getBoundingClientRect().left}px`;
  });
  // a finger was down before the target came
  $("machine").addEventListener("click", (ev) => { if (ev.pointerType === "touch") setTimeout(() => { Terms.put(probe); Terms.held = true; }); });
  await explained;
  document.addEventListener("keydown", (ev) => { if (ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest("input, dialog, select, textarea")) return; const k = ev.key.toLowerCase(), own = ev.target.closest("[role=slider]"), run = (back) => { if (page.flying && page.back === back) pace(page.speed * 2); else { page.back = back; fly(true); } };
    const f = { " ": ev.target.closest("button, a") ? null : () => fly(!page.flying), k: () => fly(false), j: () => run(true), l: () => run(false), i: () => trim(page.z, page.to), o: () => trim(page.from, page.z), f: () => focus(!page.focus), g: () => large(!page.large), "+": () => nearer(1.25), "=": () => nearer(1.25), "-": () => nearer(0.8), escape: () => (page.big === null ? focus(false) : enlarge(page.big)), arrowleft: page.big !== null ? () => beside(-1) : own ? null : () => { fly(false); go(page.z - (ev.shiftKey ? 0.5 : 0.05), "keys"); }, arrowright: page.big !== null ? () => beside(1) : own ? null : () => { fly(false); go(page.z + (ev.shiftKey ? 0.5 : 0.05), "keys"); } }[k]; if (f) { if (k !== "escape") ev.preventDefault(); f(); } }); document.addEventListener("mode", () => { page.stale = true; });
  const size = () => { arrange(); if (page.view === "sizes") requestAnimationFrame(() => sizes.draw()); page.W = $("line").clientWidth || page.W; choose(page.part); marks(); page.stale = true; }; new ResizeObserver(() => { size(); why.draw(); }).observe($("sim")); size(); if (ALL.includes(hold)) { document.querySelector(`[data-knob="${hold}"] input[type=range]`).focus({ preventScroll: innerWidth > 860 }); }
  if (page.kept.length) text($("views").children[1], `Compare in 3D (${page.kept.length} kept)`); changed(); await resolve(Setting.state(), false); if (q.has("runs")) sizes.open(Sizes.read(q.get("runs"))); show(q.has("compare") ? "many" : q.has("runs") ? "sizes" : "one"); if (q.has("big") && page.tiles[q.get("big")]) enlarge(Number(q.get("big")), true); if (q.has("full")) large(true, true); if (q.has("all")) all(true); requestAnimationFrame(tick); page.ready = true;
}
begin().catch((e) => { console.error(e); $("say").textContent = `The simulator did not start. ${e.message}`; });
