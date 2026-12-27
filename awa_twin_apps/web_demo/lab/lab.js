// The laboratory: the machine in 3D as the stage, its controls, and the beam at a place. The state is the address:
// changed knobs (setting.js), place, picture, colour, how far the machine is open.
import { behind, redo } from "./carry.js";
import { Data, Mix, fromLive } from "./data.js";
import { One, moments } from "./one.js";
import { AXES, COLOURS, LOOKS, Scales, colouring, draw, orderly, view } from "./look.js";
import { gradient } from "../beam3d/properties.js";
import { side } from "./side.js";
import { Happens } from "../happens.js";

const $ = (id) => document.getElementById(id), el = (tag, more = {}, ...inside) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(more)) k in e && k !== "list" ? e[k] = v : e.setAttribute(k, v); e.append(...inside); return e; }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const minus = (t) => t.replace("-", "\u2212"), few = (v) => minus(Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)), press = (b, on) => b.setAttribute("aria-pressed", String(on));
const MAIN = [["charge_pC", "Electrons in the bunch", "charge", "Gun", "copper"], ["SolM_current", "Focusing solenoid", "SolM current", "SolM", "solenoid"], ["DT8_strength_x", "Steering magnet", "DT8, kick in x", "DT8", "corrector"], ["DQ4_K1", "Quadrupole", "DQ4, K1", "DQ4", "quadrupole"]];
const COLOR = { cavity: "copper", solenoid: "solenoid", corrector: "corrector", quadrupole: "quadrupole", screen: "steel" };
const PARTS = {
  Gun: ["Electron gun", "photocathode gun", "A laser flash frees the electrons from a metal plate, and a radio wave pulls them away."], cavity: ["Accelerating cavity", "linac tank, seven cells", "Copper cells full of radio waves. The wave pushes the bunch on."], solenoid: ["Focusing solenoid", "lens for electrons", "Current runs round in its coils. The electrons begin to circle and come closer together."],
  corrector: ["Steering magnet", "corrector", "Small coils that push the whole bunch aside and leave its shape alone."], quadrupole: ["Quadrupole", "four-pole magnet", "Presses the bunch narrow one way and stretches it the other way."], screen: ["Screen", "YAG crystal", "A crystal plate that is pushed into the beam. It glows where the electrons hit it."],
};
const STOPS = [[0, "Closed"], [33, "Half open"], [67, "Cut open"], [100, "Only the beam"]];
const HELP = {
  shape: "What a screen shows here: the bunch from behind, x to the right. The ring is one rms.", x: "Each electron: how far left or right it is, and where it is heading. A thin line is an orderly beam that a lens can focus.", y: "Each electron: how high it is, and where it is heading. A thin line is an orderly beam that a lens can focus.",
  energy: "Early electrons are at the left. A slope means that early and late ones differ in energy: a chirp.", own: "Any two values against each other. Press an axis' name in the picture to change it.",
};
const page = window.lab = { z: 17.7927, look: "shape", by: "glow", own: ["x", "dk"], open: 67, ray: false, flat: false, part: null, flying: false, follow: false, choosing: null, cost: { carry: 0, scene: 0, pictures: 0 } };
let data, way, s, room, drawing, stale = true, last = 0, source = "", told = "", kept = "", feeding = false, fed = 0, blend = null, wanted = null, paths = null;
const scales = new Scales(), HOW = { tracked: " The points are our own tracker's: one bunch from the gun to the end, fitted to the run's size and centre.", carried: " The points are our own tracker's: one bunch from the gun to the end, behind YAG4 by the magnets' formulas, fitted to the run's size and centre.", waiting: " Between the screens a smooth way from one to the next, until our tracker has run." };

// --- the beam

const early = (v) => JSON.stringify(Object.entries(v).filter(([k, x]) => !behind(k) && Math.abs(x - (data.start()[k] ?? data.index.base[k])) > 1e-9).sort());
function take(beam, quick) {
  const at = beam.at?.stats, values = beam.values || Setting.state(); if (beam.carried) source = `${beam.live ? "Our own small tracker, not RF-Track," : "RF-Track"} to YAG4, then every electron by the magnets' formulas.`;
  else if (at) { const name = data.index.stats, r = { ...beam, stats: Object.fromEntries(Object.entries(at).map(([k, v]) => [k, Object.fromEntries(name.map((n, i) => [n, v[i]]))])) }; const [, w, more] = Setting.live.where(beam); source = `${w}: computed in your browser by our own small tracker, not RF-Track${more ? `; ${more}` : ""}. Its emittances are still being verified.`; beam = fromLive(r); }
  else source = `A stored run of RF-Track with ${data.index.particles.toLocaleString("en")} macroparticles.`;
  beam.values = { ...values }; beam.quick = quick; if (beam.planes && beam.live && !beam.carried) beam.track = beam; const next = new One(beam, data.where); if (!next.arrives) { say("Almost no electron gets through at this setting. The picture shows the last one that did."); return; }
  // two rough runs after each other have the same macroparticles: the pictures glide from one to the other
  const now = performance.now(), glide = quick && page.beam?.quick && beam.live && !beam.carried; blend = glide ? { from: way, to: next, t0: now, ms: clamp(now - page.beam.came, 60, 450) } : null; if (!glide) way = next;
  beam.came = now; page.beam = beam; stale = feeding = true; if (!beam.carried) { page.base = beam; page.sign = early(values); } kept = ""; if (page.part) card(); track(); say();
}
// The stored runs have the electrons only at the screens: between them our tracker's, run once for each setting
async function track() {
  const b = page.beam, sign = page.sign; if (b.track || b.live || page.moving) return; const old = track.kept.get(sign); if (old) { b.track = page.base.track = old; stale = feeding = true; return; }
  if (paths?.sign === sign) return; paths?.job.cancel(); const mod = await tracker(); if (page.sign !== sign || page.moving) return;
  const put = (r) => { if (page.sign !== sign || !r?.planes) return; page.beam.track = page.base.track = fromLive(r); stale = feeding = true; }, job = mod.run(page.base.values, { preview: true }, ({ preview }) => put(preview)); paths = { sign, job };
  try { const r = await job; track.kept.set(sign, fromLive(r)); if (track.kept.size > 6) track.kept.delete(track.kept.keys().next().value); put(r); } catch (e) { if (e.name !== "AbortError") console.error(e); } if (paths?.job === job) paths = null;
}
track.kept = new Map();
// The tracker, asked for the electrons at all its kept places too
const tracker = async () => Setting.live.mod ||= await import("../live/live.js").then((m) => ({ ...m, run: (state, options, told) => m.run(state, { ...options, planes: true }, told) }));
function setUp() {
  const l = Setting.live, ask = l.ask, shape = l.beam, stop = l.stop; let turn = 0; l.stop = function () { turn++; stop.call(this); }; l.beam = function (r, state, rough) { return Object.assign(shape.call(this, r, state, rough), { planes: r.planes, values: state }); };
  l.ask = async function (state, moving) { if (page.base && early(state) === page.sign) { wanted = state; stale = true; if (moving || !page.base.quick) { if (!page.base.quick) this.stop(); return; } }
    else wanted = null; paths?.job.cancel(); paths = null;
    // only magnets behind YAG4 are off the grid: the stored run to there, and on by their formulas
    const front = moving ? null : data.find(Object.fromEntries(Object.entries(state).filter(([k]) => !behind(k))));
    if (front) { this.stop(); const mine = turn, b = await data.beam(front).catch(() => null); if (mine !== turn) return; if (b) { b.values = Object.fromEntries(Object.entries(state).filter(([k]) => !behind(k))); take(b); wanted = state; stale = true; return; } } if (!this.mod) { const mine = ++turn; await tracker(); if (mine !== turn) return; } return ask.call(this, state, moving); };
}
function feed() { const b = page.beam, to = blend?.to || way, same = blend || b.carried; s.change({ z1: b.z1, z2: b.z2, screens: to.screens(data.stops, data.where) }, blend ? blend.ms : same ? 0 : 350); s.screen(s.inserted); s.dirty = true; }
function say(text) { told = text || ""; $("say").textContent = text || `${reading()} ${source}${page.beam?.live && page.how !== "waiting" ? "" : HOW[page.how] || ""}`; }

// What is happening to the beam here, and why (../shared/happens.js); what the chosen picture says of it stands in say()
let toldOf = 0; new ResizeObserver(() => { toldOf = $("happens").clientHeight; owed = true; }).observe($("happens"));
let story, flown = null, spoken = 0, owed = true;
function flight() { if (flown?.way !== way || flown.ready !== way.ready) { const v = page.beam.values, w = way; flown = { way, ready: way.ready, f: story.flight(w, (k) => v[k] ?? data.index.base[k]) }; } return flown.f; }
const reading = () => { if (!story || !way?.ready || page.look === "own") return HELP[page.look]; return page.look === "shape" ? flight().shape(page.z) : flight().reads(page.z, page.look); };
const text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
// The words change four times a second at most while something is dragged, once while the bunch flies, so that they can be read
function explain(now) {
  if (!owed || !way || !story || now - spoken < (page.flying ? 1000 : page.moving || blend || page.gliding ? 250 : 0) || !toldOf) return; spoken = now; owed = false; const t = flight().at(page.z), [title, words] = $("told").children; text(title, t.title); text(words, t.text); if (!told && !page.compare && !Terms.before) say(); if (!page.moving && !blend && !page.flying) marks();
}
// The main changes of the whole flight, marked on the line; a way through them all
function marks() {
  const stops = flight().stops; if (marks.of === stops) return; marks.of = page.stops = stops; $("marks").replaceChildren(...stops.map((q, i) => { const b = el("button", { type: "button", title: q.title, style: `left:${q.z / data.end * 100}%` }); b.setAttribute("aria-label", `${i + 1} of ${stops.length}: ${q.title}`); b.addEventListener("click", () => tour(i)); return b; })); if (page.tour != null) page.tour = Math.min(page.tour, stops.length - 1); touring();
}
function touring() { const i = page.tour, n = page.stops?.length || 0; body.toggle("touring", i != null); text($("count"), i != null ? `${i + 1} of ${n}` : ""); $("before").disabled = !i; $("next").disabled = i == null || i >= n - 1; [...$("marks").children].forEach((b, j) => b.classList.toggle("on", j === i)); }
function tour(i) {
  page.tour = i; touring(); if (i == null) return; fly(false); const from = page.z, to = page.stops[i].z, ms = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : clamp(Math.abs(to - from) * 350, 400, 2000), t0 = performance.now(), id = page.gliding = {};
  const f = (n) => { if (page.gliding !== id) return; const k = ms ? clamp((n - t0) / ms, 0, 1) : 1; if (k === 1) page.gliding = null; go(from + (to - from) * k * k * (3 - 2 * k)); if (k < 1) requestAnimationFrame(f); else later(); }; requestAnimationFrame(f);
}

// RF-Track's own electrons at a screen, a picture of its own beside the one bunch that flies along the line
const canCompare = () => { const n = screenAt(page.z), b = page.beam; return Boolean(n && b && !b.live && b.track && !(b.carried && page.z > data.where.YAG4 + 0.1)); };
function compare(yes) {
  page.compare = yes; press($("compare"), yes); stale = true; if (!yes) return say(); const b = way.bare(page.z), n = way.numbers(page.z), at = screenAt(page.z), s = (v) => few(moments(v)[1]);
  say(`RF-Track's own electrons at ${at}: rms ${few(n.rms_x_mm)} mm wide, ${few(n.rms_y_mm)} mm high. Our small tracker alone gives ${s(b.x)} and ${s(b.y)} mm; its points are fitted to RF-Track's size.`);
}

// --- the place

const screenAt = (z) => way?.screenAt(z) || null;
function go(z, by) {
  z = clamp(z, 0, data.end); if (by === "hand") for (const n of data.stops) if (Math.abs(data.where[n] - z) < 0.1) z = data.where[n];
  const dz = z - page.z; if (dz && page.compare) compare(false); if (by) page.gliding = null; if (by === "hand") page.pulled = performance.now(); page.z = z; stale = true; if (s) { const on = screenAt(z); if (on !== s.inserted) s.screen(on); s.at(z); if (page.follow && !s.fly) { s.view.x += dz; s.dirty = true; } } if (by) later();
}
function fly(yes) { page.flying = yes; $("play").classList.toggle("on", yes); $("play").setAttribute("aria-label", yes ? "Hold the bunch still" : "Let the bunch fly"); if (yes && page.z > data.end - 0.05) go(0); if (!yes) later(); }
function whereabouts() {
  const n = screenAt(page.z); if (n) return `screen ${n}`; const e = data.index.elements.find((q) => q.kind !== "screen" && Math.abs(q.z_m - page.z) <= q.width_m / 2 + 0.02); if (e) return `in ${e.name}`; const b = data.index.elements.filter((q) => q.z_m < page.z).pop(); return b ? `after ${b.name}` : "at the start";
}

// --- the pictures

// The large picture, the small ones, the numbers and the pictures at a part: all of one beam, in one frame
function picture() {
  if (!way) return; const shown = blend ? new Mix(blend.from, blend.to, clamp((performance.now() - blend.t0) / blend.ms, 0, 1)) : way, own = !blend && canCompare() && screenAt(page.z), at = page.compare && own ? way.stored(own) : shown.at(page.z), n = shown.numbers(page.z), charge = Setting.get("charge_pC"), big = $("big").firstElementChild, W = big.clientWidth, H = big.clientHeight;
  if (document.activeElement !== $("z") || page.flying) $("z").value = page.z; const easing = scales.aim(at), half = scales.now;
  const v = view(at, page.look, page.own, half), paint = colouring(at, page.by, charge), plane = page.look === "x" || page.look === "y" ? page.look : null, t = plane && orderly(at, plane, n.energy_mev);
  draw(big, v, { box: [48, 34, W - 62, H - 78], paint, spot: v.shape ? n : null, ring: t?.ring });
  small = { at, half, paint, plane, t, n, left: 5 }; smalls(moving() ? 2 : 5); written = { v, t, plane, at, n, paint, own }; if (!moving()) write();
  owed = true; if (page.part) around(shown); page.drawn = (page.drawn || 0) + 1; stale = Boolean(easing || blend); if (blend && performance.now() - blend.t0 >= blend.ms) { way = blend.to; blend = null; stale = true; }
}
const moving = () => page.moving || page.flying || page.gliding || blend || performance.now() - (page.pulled || 0) < 200;
// The small pictures: while something moves two in each frame, in turns; then the ones that are left
let small = null, next = 0;
function smalls(most) {
  const { at, half, paint, plane, t, n } = small, all = $("looks").children; for (; most && small.left; most--, small.left--) { const b = all[next = (next + 1) % all.length], k = b.dataset.look; if (b.firstChild.clientWidth) draw(b.firstChild, view(at, k, page.own, half), { small: true, paint, ring: k === "x" || k === "y" ? k === plane ? t.ring : orderly(at, k, n.energy_mev).ring : null }); }
}
// The words and numbers of the last picture: read by people, so ten times a second are enough
let written = null, wrote = 0;
function write() {
  const { v, t, plane, at, n, paint, own } = written; written = null; wrote = performance.now(); $("compare").hidden = !own; const text = (e, x) => { if (e.textContent !== x) e.textContent = x; };
  const [ax, ay] = v.keys; text($("across"), `${AXES[ax][0]}, ${AXES[ax][1]}`); text($("upward"), `${AXES[ay][0]}, ${AXES[ay][1]}`);
  $("caption").textContent = t ? `ε ${few(n[`emit_${plane}_um`] ?? t.emit_um)} mm mrad  β ${few(t.beta)} m  α ${few(t.alpha)}` : v.shape ? at.exact ? `Screen ${at.exact}` : `Beam at ${page.z.toFixed(2)} m` : ""; if (!v.shape && !t) $("caption").textContent = at.exact ? `Screen ${at.exact}` : `Beam at ${page.z.toFixed(2)} m`;
  if (page.how !== at.how) { page.how = at.how; if (!told && !Terms.before) say(); }
  for (const b of $("colours").querySelectorAll("[data-by]")) { const on = b.dataset.by === page.by, m = b.querySelector("small"); if (on && paint) m.textContent = `${paint.signed ? "\u00b1" : `${few(paint.range[0])} to `}${few(paint.range[1])} ${page.by === "density" ? "" : COLOURS[page.by][1].split(", ").pop()}`; else m.textContent = COLOURS[b.dataset.by][1]; }
  const q = [["rms x, width", n.rms_x_mm, "mm", "rms"], ["rms y, height", n.rms_y_mm, "mm", "rms"], ["centre x", n.x_mm, "mm", "centroid"], ["emittance εx", n.emit_x_um, "mm mrad", "emittance"], ["emittance εy", n.emit_y_um, "mm mrad", "emittance"], ["mean energy", n.energy_mev, "MeV", "energy"], ["length, rms", n.length_ps, "ps", "length"]];
  if ($("numbers").children.length !== q.length) $("numbers").replaceChildren(...q.map(([a, , u, term]) => el("div", {}, el("dt", {}, el("span", { "data-term": term, tabIndex: 0, textContent: a })), el("dd", {}, el("b"), ` ${u}`)))); q.forEach(([, x], i) => { $("numbers").children[i].querySelector("b").textContent = few(Math.abs(x) < 0.005 ? 0 : x); });
  const ns = (blend?.to || way).clock.at(page.z).toFixed(1); $("place").firstChild.replaceChildren(`${page.z.toFixed(2)} m`, el("small", { textContent: `${ns} ns` })); $("place").lastChild.textContent = PHONE() ? `${ns} ns${screenAt(page.z) ? `, ${screenAt(page.z)}` : ""}` : `${whereabouts()}, ${few(n.energy_mev)} MeV`; $("z").setAttribute("aria-valuetext", `${page.z.toFixed(2)} metres, ${ns} nanoseconds after the start, ${whereabouts()}`);
}
let slow = 0.016, odd = false;
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(0.1, (now - last) / 1000); last = now; if (page.flying) { const z = page.z + dt * 1.5; z >= data.end ? (go(data.end), page.pause = (page.pause || 0) + dt) : go(z); if (page.pause > 1.6) { page.pause = 0; go(0); } }
  // where a frame takes long: the new beam in one, its pictures in the next; the 3D scene goes on in each
  slow += (dt - slow) * 0.1; const both = !(moving() && slow > 0.021), turn = both || (odd = !odd);
  if (wanted && turn) { const v = wanted, c0 = performance.now(); wanted = null; take({ ...redo(page.base, v, data.where, page.moving), values: v }, page.moving); page.cost.carry += performance.now() - c0; }
  if (feeding && s && !(page.moving && page.beam.carried && now - fed < (slow > 0.021 ? 160 : 80))) { feeding = false; fed = now; const c0 = performance.now(); feed(); page.cost.scene += performance.now() - c0; } if (stale && (both || !turn)) { const c0 = performance.now(); picture(); page.cost.pictures += performance.now() - c0; if (page.flat) drawing.draw(blend?.to || way, page.z, page.part); } else if (small?.left && !stale) smalls(2); if (written && (!moving() || performance.now() - wrote > 100)) write(); if (page.part) lead(); explain(now);
}

// --- the controls

function knob(k, title, label, color, small) {
  if (!Setting.known(k)) { const box = el("div", { className: "knob locked" }, el("h2", {}, title, el("small", { textContent: `${label}: locked while our tracker's vertical kick is verified` }))); box.show = () => {}; return box; }
  const a = Setting.about(k), [lo, hi] = data.axes[k] && !small ? [data.axes[k][0], data.axes[k].at(-1)] : [a.lo, a.hi], slide = el("input", { type: "range", min: lo, max: hi, step: "any" }), box = el("div", { className: "knob", style: `--c:var(--${color})` }), first = Setting.start(k), back = el("button", { type: "button", className: "back", textContent: "put back" });
  slide.setAttribute("aria-label", `${title}, ${label}`); const marks = el("i", { className: "marks" }); if (!small) for (const x of data.axes[k] || []) marks.append(el("i", { style: `--p:${(x - lo) / (hi - lo)}` }));
  const near = (v) => { for (const x of [...(data.axes[k] || []), first]) if (Math.abs(x - v) < (hi - lo) * 0.012) return x; const q = Setting.step(k); return Setting.clean(Math.round(v / q) * q); };
  slide.addEventListener("input", () => { page.moving = true; Setting.set(k, near(Number(slide.value)), true); }); slide.addEventListener("change", () => { page.moving = false; Setting.go(); });
  slide.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); Setting.set(k, Setting.clean(Setting.get(k) + d * Setting.step(k) * (e.shiftKey ? 10 : 1)), "steps"); } });
  back.addEventListener("click", () => { Setting.set(k, first); });
  const name = el("h2", {}, el("span", { textContent: title }), el("small", { textContent: label })); if (!small) { name.tabIndex = 0; name.setAttribute("role", "button"); name.title = "Show this part"; const show = () => choose(data.index.elements.find((e) => e.name === MAIN.find((m) => m[0] === k)[3])); name.addEventListener("click", show); name.addEventListener("keydown", (e) => e.key === "Enter" && show()); }
  box.append(name, el("p", { className: "value" }, Setting.field(k, { ariaLabel: `${title}, exact value` }), el("span", { textContent: a.unit.replace("W", "") }), Setting.stepper(k, -1), Setting.stepper(k, 1)), el("div", { className: "slide" }, slide, marks), back);
  const wide = () => { const f = box.querySelector(".exact"); f.style.width = `${Math.max(1.4, f.value.replace(/[.\u2212-]/g, "").length * 0.64 + (f.value.length - f.value.replace(/[.\u2212-]/g, "").length) * 0.4 + 0.1)}em`; }; { const f = box.querySelector(".exact"); f.addEventListener("input", wide); f.addEventListener("focus", () => { f.value = Setting.typed(Setting.get(k)); wide(); f.select(); }); f.addEventListener("blur", () => setTimeout(() => box.show())); }
  box.show = () => { const v = Setting.get(k); slide.value = v; slide.style.setProperty("--p", clamp((v - lo) / (hi - lo), 0, 1)); slide.setAttribute("aria-valuetext", `${Setting.typed(v)} ${a.unit}`); const f = box.querySelector(".exact"); if (document.activeElement !== f || !f.matches(":focus-visible") || Math.abs(Number(f.value) - v) > Math.abs(v) * 1e-4) f.value = short(v); wide(); back.hidden = !Setting.edited(k); }; box.show(); return box;
}
const short = (v) => String(Number(v.toPrecision(4)));
const FIRST = ["charge_pC", "Gun_phid", "Gun_P_actual", "laser_sigma_mm", "laser_length_ps", "laser_x_mm", "laser_y_mm"], turn = (k) => FIRST.includes(k) ? FIRST.indexOf(k) : 99;
const knobsOf = (e) => Object.keys(data.index.knobs).filter((k) => e.name === "Gun" ? /^(charge|Gun_|gun_|laser_|work_)/.test(k) : k.startsWith(`${e.name}_`)).sort((a, b) => turn(a) - turn(b));
function changed() { for (const b of document.querySelectorAll(".knob")) b.show(); later(); }

// --- a part: the camera flies there, its label with the controls opens beside it

function choose(e, jump) {
  page.part = e || null; if (e) page.sight = null; $("part").hidden = $("lead").toggleAttribute("hidden", !e); $("part").hidden = !e; for (const b of $("parts").children) press(b, b.dataset.name === e?.name); if (e) { card(true); if (s && !page.flat) { s.side = innerWidth > 860 ? knobsOf(e).length > 4 ? 0.25 : 0.12 : 0;  s.camera({ x: e.z_m, y: 0.02, z: 0, az: 24, el: 15, d: clamp(e.width_m * 2.6, 0.95, 2.3), fov: 34 }, jump ? 0 : 1.1); page.follow = false; press($("follow"), false); } if (e.kind === "screen") go(e.z_m); } else if (s) { s.side = 0; s.shift = 0; s.dirty = true; } stale = true; later();
}
function card(fresh) {
  const e = page.part, c = $("part"); if (!fresh && c.dataset.name === e.name) return; c.dataset.name = e.name; const [plain, term, text] = PARTS[e.name] || PARTS[e.kind], mine = knobsOf(e), color = COLOR[e.kind], shut = el("button", { type: "button", className: "shut", textContent: "Close" }); shut.addEventListener("click", () => choose(null)); c.style.setProperty("--c", `var(--${color})`); c.className = mine.length > 4 ? "many" : "";
  c.replaceChildren(el("header", {}, el("h2", { textContent: plain }, el("small", { textContent: `${e.name}, ${term}, at ${e.z_m.toFixed(2)} m` })), shut), el("p", { textContent: text }));
  if (mine.length) c.append(el("div", { className: "set" }, ...mine.map((k) => { const a = Setting.about(k); return knob(k, a.name.replace(`${e.name} `, "").replace(/^./, (x) => x.toUpperCase()), a.plain && a.plain !== "Electrons in the bunch" ? a.plain : k, color, true); })));
  if (e.kind !== "screen" && e.name !== "Gun") c.append(el("div", { className: "around" }, el("figure", {}, el("canvas"), el("figcaption", { textContent: "before it" })), el("figure", {}, el("canvas"), el("figcaption", { textContent: "1 m after it" })))); around();
}
function around(shown = way) { const f = $("part").querySelectorAll(".around canvas"), e = page.part; if (!f.length || !shown) return; const a = shown.at(Math.max(0.02, e.z_m - e.width_m / 2)), b = shown.at(Math.min(data.end, e.z_m + e.width_m / 2 + 1)), half = scales.now; [a, b].forEach((q, i) => draw(f[i], view(q, "shape", null, half), { small: true, paint: colouring(q, page.by, Setting.get("charge_pC")) })); }
function lead() {
  const e = page.part, r = $("part").getBoundingClientRect(), t = $("stage").getBoundingClientRect(), p = page.flat ? [drawing.x(e.z_m), t.height * 0.27] : s?.project(e.z_m, 0.03, 0); if (!p) return; const x = r.left - t.left, y = r.top - t.top + 24, side = p[0] < x; $("lead").style.visibility = side && innerWidth > 860 ? "" : "hidden"; $("lead").firstChild.setAttribute("d", `M${p[0]} ${p[1]}L${Math.max(p[0], x - 40)} ${y}H${x}`); $("lead").lastChild.setAttribute("cx", p[0]); $("lead").lastChild.setAttribute("cy", p[1]);
}

// --- the stage

const aspect = () => { const c = $("stage"); return c.clientWidth / Math.max(1, c.clientHeight); }, PHONE = () => innerWidth <= 860, WHOLE = () => PHONE() ? { x: 8.6, y: -0.15, z: 0, az: -52, el: 15, d: 9.2, fov: 40 } : { x: 9.7 - 1.5 * clamp(3.1 / aspect() - 1, 0, 1), y: -0.1, z: 0, az: -20, el: 13, d: 12 * Math.max(1, 3.25 / aspect()), fov: 32 };
// the first view: along the hall from the gun, as in the photograph of 2013
const HALL = () => PHONE() ? { x: 2.2, y: -0.12, z: 0, az: -52, el: 13, d: 2.9, fov: 44 } : { x: 3.0 - 0.5 * clamp(3 / aspect() - 1, 0, 1), y: -0.1, z: 0, az: -40, el: 13, d: 3.9 * clamp((3 / aspect()) ** 0.75, 1, 1.6), fov: 38 };

// --- how the page is divided: the picture and the controls, only the picture, the whole screen, a large graph

const LEAST = 318, body = document.body.classList, keep = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
const lab = () => $("lab").style, lowNow = () => body.contains("wide") ? 0 : ($("low").getBoundingClientRect().height || $("knobs").getBoundingClientRect().height), most = () => Math.max(LEAST, Math.min($("lab").clientHeight - 270, PHONE() && $("knobs").offsetHeight ? $("low").scrollHeight && [...$("low").children].reduce((n, c) => n + c.offsetHeight, 0) : Infinity)), usual = () => PHONE() ? Math.min(386, innerHeight * 0.48) : clamp(innerHeight * 0.41, 332, 480);
const height = () => clamp(page.low ? page.low / 100 * innerHeight : usual(), LEAST, most());
function names() {
  const wide = body.contains("wide"), full = body.contains("full"), large = body.contains("large"), graph = body.contains("graph"); $("hide").textContent = wide ? "Show the controls" : "Hide the controls"; $("full").textContent = full ? "Leave full screen" : "Full screen"; $("graph").textContent = graph ? "Put the graph away" : "Show a graph"; press($("graph"), graph); $("larger").textContent = large ? "Smaller" : "Larger";
  $("split").setAttribute("aria-valuenow", wide ? 0 : Math.round(height() / innerHeight * 100)); $("split").setAttribute("aria-valuemin", 0); $("split").setAttribute("aria-valuemax", 80); stale = true;
}
function lay() { lab().setProperty("--low", `${height()}px`); body.toggle("tight", !PHONE() && height() < 374); names(); }
let gliding = 0;
// The controls slide down and away, or up from below. `keepIt`: the choice stays for the next visit and in the link
function hide(yes, keepIt = true) {
  if (keepIt) { keep("lab-controls", yes ? "hidden" : "shown"); page.before = null; } const tall = height(), from = yes ? lowNow() : 0, to = yes ? 0 : tall, id = ++gliding, done = () => { body.remove("glide"); lab().removeProperty("--tall"); body.toggle("wide", yes); lay(); later(); };
  if (yes === body.contains("wide") && !body.contains("glide")) return done(); if (body.contains("large") || matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
  body.remove("wide"); body.add("glide"); lab().setProperty("--tall", `${tall}px`); lab().setProperty("--low", `${from}px`); $("hide").textContent = yes ? "Show the controls" : "Hide the controls"; const t0 = performance.now(); stale = true;
  const f = (n) => { if (id !== gliding) return; const k = clamp((n - t0) / 240, 0, 1); if (k === 1) return done(); lab().setProperty("--low", `${from + (to - from) * (1 - (1 - k) ** 3)}px`); requestAnimationFrame(f); }; requestAnimationFrame(f);
}
function large(yes) { body.toggle("large", yes); names(); }
function graph(yes) { body.toggle("graph", yes); if (!yes) body.remove("large"); names(); }
// The browser's own full screen where there is one, otherwise the whole window
function full(yes) {
  if (yes === body.contains("full")) return; body.toggle("full", yes); const root = document.documentElement;
  if (yes) { page.before = body.contains("wide"); body.add("wide"); (root.requestFullscreen?.() || root.webkitRequestFullscreen?.())?.catch?.(() => {}); }
  else { if (page.before !== null) body.toggle("wide", page.before); if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); page.before = null; }
  gliding++; body.remove("glide"); lab().removeProperty("--tall"); lay(); later();
}
function divide() {
  const bar = $("split"); let from = null;
  const to = (h) => { gliding++; body.remove("glide"); lab().removeProperty("--tall"); const away = h < LEAST * 0.62; body.toggle("wide", away); if (!away) page.low = clamp(h, LEAST, most()) / innerHeight * 100; lay(); }, rest = () => { keep("lab-controls", body.contains("wide") ? "hidden" : "shown"); keep("lab-low", page.low ? page.low.toFixed(1) : null); page.before = null; later(); };
  bar.addEventListener("pointerdown", (e) => { from = [e.clientY, lowNow()]; bar.setPointerCapture(e.pointerId); bar.classList.add("held"); }); bar.addEventListener("pointermove", (e) => { if (from && (from[2] ||= Math.abs(e.clientY - from[0]) > 3)) to(from[1] + from[0] - e.clientY); });
  const end = () => { if (from?.[2]) rest(); from = null; bar.classList.remove("held"); }; bar.addEventListener("pointerup", end); bar.addEventListener("pointercancel", end); bar.addEventListener("dblclick", () => { page.low = 0; body.remove("wide"); lay(); rest(); });
  bar.addEventListener("keydown", (e) => { const d = { ArrowUp: 24, ArrowDown: -24 }[e.key]; if (d) { e.preventDefault(); to(body.contains("wide") ? d > 0 ? LEAST : 0 : height() + d < LEAST ? 0 : height() + d); rest(); } else if (e.key === "Enter") hide(!body.contains("wide")); });
  $("hide").addEventListener("click", () => hide(!body.contains("wide"))); $("full").addEventListener("click", () => full(!body.contains("full"))); $("graph").addEventListener("click", () => graph(!body.contains("graph"))); $("away-graph").addEventListener("click", () => graph(false));
  $("larger").addEventListener("click", () => large(!body.contains("large"))); $("big").firstElementChild.addEventListener("click", () => large(!body.contains("large")));
  for (const n of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(n, () => { if (!document.fullscreenElement && !document.webkitFullscreenElement) full(false); });
  addEventListener("resize", () => { if (!body.contains("glide")) lay(); }); new ResizeObserver(() => { if (way) picture(); }).observe($("big")); lay();
}
function veil(v, now) { page.open = v; $("veil").value = v; $("veil").style.setProperty("--p", v / 100); const at = STOPS.reduce((a, x) => Math.abs(x[0] - v) < Math.abs(a[0] - v) ? x : a); for (const b of $("stops").children) press(b, Number(b.dataset.v) === at[0] && Math.abs(at[0] - v) < 3); $("veil").setAttribute("aria-valuetext", at[1]); if (s) s.unveil(v === 33 ? 1 / 3 : v === 67 ? 2 / 3 : v / 100, page.ray); if (!now) later(); }
function slideTo(v) { const from = page.open, t0 = performance.now(), f = (n) => { const k = clamp((n - t0) / 650, 0, 1); veil(k < 1 ? from + (v - from) * k * k * (3 - 2 * k) : v, k < 1); if (k < 1) requestAnimationFrame(f); }; matchMedia("(prefers-reduced-motion: reduce)").matches ? veil(v) : requestAnimationFrame(f); }
function calm(yes) { page.flat = yes; press($("calm"), yes); $("flat").hidden = !yes; $("scene").hidden = yes; document.body.classList.toggle("calm", yes); if (s) yes ? s.stop() : (s.start(), s.dirty = true); stale = true; later(); }
function grip(m) { if (s) s.grip = m; press($("move"), m === "move"); press($("turn"), m === "turn"); }
function tone() { if (!s) return; const m = document.documentElement.dataset.mode; s.theme(m); room(s, { tone: m === "light" ? { floor: 0xbcc3bf, wall: 0xefede8, exposure: 0.84 } : { room: 0x23282b, floor: 0x5d6562, wall: 0x9a9b97, exposure: 0.95, key: 0.75, fill: 0.34, bloom: 0.8 } }); veil(page.open, true); stale = true; }
let timer; function later() { clearTimeout(timer); timer = setTimeout(address, 250); }
function address() { const q = Setting.write(new URLSearchParams()), mode = new URLSearchParams(location.search).get("mode"); if (Math.abs(page.z - data.end) > 0.005) q.set("z", page.z.toFixed(2)); if (page.look !== "shape") q.set("look", page.look); if (page.by !== "glow") q.set("colour", page.by); if (page.look === "own") q.set("axes", page.own.join(",")); if (page.open !== 67) q.set("open", Math.round(page.open)); if (page.ray) q.set("xray", 1); if (page.before ?? body.contains("wide")) q.set("controls", "hidden"); if (page.low) q.set("low", Math.round(page.low)); if (page.flat) q.set("view", "drawing"); if (page.part) q.set("part", page.part.name); if (mode) q.set("mode", mode); history.replaceState(null, "", `${location.pathname}${[...q].length ? `?${q}` : ""}`); const a = $("more"); if (a) a.href = `${a.dataset.to}?${Setting.write(new URLSearchParams())}`; }

function look(k) { page.look = k; page.choosing = null; for (const b of $("looks").children) press(b, b.dataset.look === k); choices(); stale = true;  say(); later(); }
function choices() {
  const c = $("colours"); if (page.choosing === null) { c.replaceChildren(...Object.entries(COLOURS).map(([k, [name, unit, signed]]) => { const b = el("button", { type: "button", "data-by": k }, el("i", { style: `background:${k === "glow" ? "linear-gradient(90deg,#04140a,#2fbf46,#d9ffb0)" : gradient(signed)}` }), el("span", { textContent: name }), el("small", { textContent: unit })); press(b, k === page.by); b.addEventListener("click", () => { page.by = k; for (const o of c.children) press(o, o === b); stale = true;  later(); }); return b; })); return; }
  c.replaceChildren(...Object.entries(AXES).map(([k, [sign, unit, plain]]) => { const b = el("button", { type: "button" }, el("span", { textContent: `${sign}, ${unit}` }), el("small", { textContent: plain })), keys = page.look === "own" ? page.own : LOOKS[page.look][2]; press(b, keys[page.choosing] === k); b.addEventListener("click", () => { const o = [...keys]; o[page.choosing] = k; page.own = o; look("own"); }); return b; })); say(page.choosing ? "Choose what goes up." : "Choose what goes across."); c.querySelector("[aria-pressed=true]")?.focus({ preventScroll: true });
}

async function begin() {
  const q = new URLSearchParams(location.search); data = await new Data("../data2/").open(); page.z = data.end;
  // setting.js asks the stored runs through this
  window.Runs = { index: data.index, axes: () => data.axes, start: () => data.start(), find: (v) => page.moving ? null : data.find(v), beam: async (at) => ({ ...await data.beam(at) }) };
  Setting.open({ changed, beam: take, working() { const l = Setting.live; $("say").classList.toggle("busy", l.running); if (l.running) say(`Computing this setting in your browser, ${Math.round(l.part * 100)} %`); }, say: (t, x) => say(`${t} ${x || ""}`), about() {} });
  setUp(); Setting.read(q); if (q.has("z")) page.z = clamp(Number(q.get("z")) || 0, 0, data.end); for (const n of data.stops) if (Math.abs(data.where[n] - page.z) < 0.012) page.z = data.where[n]; if (q.get("screen") in data.where) page.z = data.where[q.get("screen")]; if (LOOKS[q.get("look")]) page.look = q.get("look"); if (COLOURS[q.get("colour")]) page.by = q.get("colour"); const own = (q.get("axes") || "").split(","); if (own.length === 2 && own.every((k) => AXES[k])) page.own = own; if (q.has("open")) page.open = clamp(Number(q.get("open")) || 0, 0, 100); page.ray = q.has("xray"); { let low = 0; try { low = localStorage.getItem("lab-low"); } catch {} low = Number(q.get("low") || low); page.low = low >= 20 && low <= 80 ? low : 0; }
  $("knobs").append(...MAIN.map(([k, a, b, , c]) => knob(k, a, b, c)));
  for (const [k, [a, b]] of Object.entries(LOOKS)) { const e = el("button", { type: "button", "data-look": k }, el("canvas"), el("span", { innerHTML: a }), el("small", { textContent: b })); e.addEventListener("click", () => page.look === k && !page.choosing ? large(!body.contains("large")) : look(k)); $("looks").append(e); }
  for (const [v, t] of STOPS) { const b = el("button", { type: "button", textContent: t, "data-v": v }); b.addEventListener("click", () => slideTo(v)); $("stops").append(b); }
  for (const e of data.index.elements) { const b = el("button", { type: "button", title: `${e.name}, ${(PARTS[e.name] || PARTS[e.kind])[0]}` }); b.dataset.name = e.name; b.dataset.kind = e.kind; b.setAttribute("aria-label", b.title); b.style.cssText = `--c:var(--${COLOR[e.kind]});left:${Math.max(0, (e.z_m - e.width_m / 2) / data.end * 100)}%;width:${Math.min(e.width_m, data.end - e.z_m + e.width_m / 2) / data.end * 100}%`; if (e.kind === "screen") b.append(el("span", { textContent: e.name })); b.addEventListener("click", () => choose(page.part === e ? null : e)); $("parts").append(b); }
  Object.defineProperty(page, "way", { get: () => way }); $("compare").addEventListener("click", () => compare(!page.compare)); story = new Happens({ elements: data.index.elements, stops: data.stops, end: data.end }); $("explain").addEventListener("click", () => page.stops && tour(0)); $("before").addEventListener("click", () => tour(page.tour - 1)); $("next").addEventListener("click", () => tour(page.tour + 1)); $("done").addEventListener("click", () => tour(null)); divide(); drawing = side($("flat"), data.index, data.end); look(page.look); veil(page.open, true); changed();
  $("veil").addEventListener("input", () => { let v = Number($("veil").value); for (const [x] of STOPS) if (Math.abs(x - v) < 3) v = x; veil(v); });
  $("ray").addEventListener("click", () => { page.ray = !page.ray; press($("ray"), page.ray); veil(page.open); }); press($("ray"), page.ray); $("calm").addEventListener("click", () => { if (s) calm(!page.flat); });
  $("move").addEventListener("click", () => grip("move")); $("turn").addEventListener("click", () => grip("turn")); const step = (f) => { if (!s) return; const v = s.now(); page.sight = null; s.camera({ ...v, d: clamp(v.d * f, 0.16, 32) }, 0.3); }; $("nearer").addEventListener("click", () => step(0.72)); $("away").addEventListener("click", () => step(1.39));
  const whole = () => { choose(null); page.follow = false; press($("follow"), false); page.sight = "whole"; s?.camera(WHOLE(), 1.4); }; $("whole").addEventListener("click", whole); $("follow").addEventListener("click", () => { page.follow = !page.follow; press($("follow"), page.follow); if (page.follow && s) { choose(null); page.sight = null; s.camera({ x: page.z, y: 0, z: 0, az: 26, el: 14, d: 0.9, fov: 36 }, 0.9); } });
  $("play").addEventListener("click", () => fly(!page.flying)); $("z").addEventListener("input", () => { if (page.flying) fly(false); go(Number($("z").value), "hand"); }); $("z").addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); fly(false); go(page.z + d * (e.shiftKey ? 0.5 : 0.05), "keys"); } });
  for (const [b, i] of [[$("across"), 0], [$("upward"), 1]]) b.addEventListener("click", () => { page.choosing = page.choosing === i ? null : i; choices(); if (page.choosing === null) say(); });
  $("flat").addEventListener("click", (e) => { const p = drawing.at(e.offsetX, e.offsetY); p ? choose(p) : go(drawing.z(e.offsetX), "hand"); });
  $("scene").addEventListener("keydown", (e) => { if (!s) return; const t = e.shiftKey, a = { ArrowLeft: () => t ? s.spin(-6, 0) : s.pan(60, 0), ArrowRight: () => t ? s.spin(6, 0) : s.pan(-60, 0), ArrowUp: () => t ? s.spin(0, 5) : s.pan(0, 40), ArrowDown: () => t ? s.spin(0, -5) : s.pan(0, -40), "+": () => step(0.8), "=": () => step(0.8), "-": () => step(1.25), 0: whole, " ": () => fly(!page.flying) }[e.key]; if (a) { e.preventDefault(); a(); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open]")) { if (body.contains("large")) large(false); else if (page.part) choose(null); else full(false); }
    if (e.target.matches("input:not([type=range])") || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const key = { h: () => hide(!body.contains("wide")), f: () => full(!body.contains("full")), g: () => body.contains("wide") ? graph(!body.contains("graph")) : large(!body.contains("large")) }[e.key.toLowerCase()]; if (key) return key(); const k = Object.keys(LOOKS)[Number(e.key) - 1]; if (k) look(k); });
  document.addEventListener("mode", () => { tone(); stale = true; }); addEventListener("resize", () => { stale = true;  if (s && !page.part && !s.fly && !page.held) s.dirty = true; });
  const to = document.querySelector('#way a[href$="data/"], .head a[href$="data/"]'); if (to) { const a = el("a", { id: "more", textContent: "Plots, scans and tables of this setting" }); a.dataset.to = to.getAttribute("href"); $("tools").append(a); }
  // on a phone the picture stands above the controls, its colours below them
  const settle = () => { const c = $("colours"), low = PHONE(); if (low !== (c.parentElement.id === "low")) low ? $("low").append(c) : $("looks").after(c); }; settle(); addEventListener("resize", settle);
  const link = el("button", { type: "button", id: "link", textContent: "Copy link" }); Setting.share?.(link); $("calm").after(link);
  Terms.open("../", () => $("say"));
  const first = data.index.elements.find((e) => e.name === q.get("part"));
  requestAnimationFrame(tick); Setting.go();
  const ok = (() => { try { return !q.has("nogl") && !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })();
  if (!ok) { document.body.classList.add("no3d"); calm(true); $("calm").disabled = true; if (first) choose(first, true); page.ready = true; return; }
  if (q.get("view") === "drawing") calm(true);
  try {
    const h = await import("./hall.js"); room = h.room; const scene = await h.hall($("scene"), data.index, { mode: document.documentElement.dataset.mode }); while (!way) await new Promise((k) => setTimeout(k, 20));
    s = page.scene = scene; feeding = true; feed(); tone(); go(page.z); s.framed = () => { const v = { hall: HALL, whole: WHOLE }[page.sight]?.(); if (v) s.fly ? s.fly.to.d = v.d : s.camera(v, 0); }; page.sight = "hall"; s.camera(HALL(), 0); if (first) choose(first, true); s.on("press", (e) => { if (e) choose(e); else if (page.part) choose(null); }).on("turn", () => { page.held = true; page.sight = null; if (page.follow) { page.follow = false; press($("follow"), false); } }).on("lost", () => { s = null; calm(true); $("calm").disabled = true; }); if (!page.flat) s.start(); document.body.classList.add("ready");
  } catch (e) { console.error(e); calm(true); $("calm").disabled = true; }
  page.ready = true;
}
begin().catch((e) => { console.error(e); $("say").textContent = `The stored results did not load. ${e.message}`; });
