// The machine to hold in one's hands: the scene of ../beam3d/, with a card for the chosen part, its strength where the
// stored runs vary it, and the bunch to look at from all sides. The address has the same settings as the simulator's.
import { open, possible } from "../beam3d/beam3d.js";
import { VIEWS, controls, graph, ride, teller } from "../beam3d/ride.js";
import { values } from "./values.js";
import { views } from "../views.js";
import { inside } from "./inside.js";
import { story } from "./story.js";

const $ = (id) => document.getElementById(id), el = (tag, more = {}, ...inside) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(more)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...inside); return e; };
const COLOR = { cavity: "var(--copper)", solenoid: "var(--solenoid)", corrector: "var(--corrector)", quadrupole: "var(--quadrupole)", screen: "var(--steel)" };
const WORDS = {
  Gun: ["The gun", "photocathode gun", "Here the electrons start. A laser flash knocks them out of the plate at the closed end, and an electric field pulls them away."],
  cavity: ["A pushing chamber", "accelerating cavity", "Seven copper cells full of radio waves. When the bunch comes by, the wave pushes it on."],
  solenoid: ["A lens for electrons", "focusing solenoid", "Current runs round and round in the coils. The electrons begin to circle and come closer together."],
  corrector: ["A steering magnet", "corrector", "Flat coils on the pipe push the whole bunch aside, and leave its shape alone."],
  quadrupole: ["A four-pole magnet", "quadrupole", "It presses the bunch narrow one way and stretches it the other way. The nearest pole is cut off so that one can look in."],
  screen: ["A glowing screen", "YAG screen", "A crystal plate that is pushed into the beam. It glows where the electrons hit it."],
};
// The part each control belongs to, its name and unit, and how strong its value looks (0 to 1)
const KNOBS = {
  SolM_current: ["SolM", "Current in the coil", (v) => [`${Math.round(v)}`, "A"], (v) => v / 490], charge_pC: ["Gun", "Electrons in the bunch", (v) => [`${(v * 6.2415e-3).toFixed(1)}`, "billion"], (v) => 0.4 + v / 5000],
  Gun_phid: ["Gun", "Moment of the start", (v) => [`${v}`, "° of the wave"], () => 1], DT8_strength_x: ["DT8", "Push to the side", (v) => [v.toFixed(2), "T·mm"], (v) => v / 0.3], DQ4_K1: ["DQ4", "Strength", (v) => [v.toFixed(1), "1/m²"], (v) => v],
};
const page = { values: {}, part: null, apart: false, field: true };
let s, more, trip, deep, tale;

const mm = (v) => v.toFixed(2);
Runs.root = "../";
function address() {
  // the whole setting stays in the address, also what this page has no control for
  const q = Setting.write(new URLSearchParams()); $("whose").hidden = Boolean(Setting.stored());
  const sim = new URLSearchParams(q); sim.set("screen", "YAG7"); page.sim = `../simulator/?${sim}`; if (page.part) q.set("part", page.part.name); q.set("z", s.z.toFixed(2)); if (s.opened < 1) q.set("open", s.opened.toFixed(2)); const now = new URLSearchParams(location.search); for (const k of ["mode", "detail"]) if (now.get(k)) q.set(k, now.get(k));
  history.replaceState(null, "", `?${q}`);
}
const knobs = (name) => Object.entries(KNOBS).filter(([k, v]) => v[0] === name && Runs.axes()[k]);
function strength(name) { const k = knobs(name).find(([k]) => k !== "Gun_phid"); return k ? k[1][3](page.values[k[0]]) : { L1: 1, L2: 1, L3: 1, L5: 1, SolBF: 0.7 }[name] ?? 0; }
function lines() { s.field(null); const p = page.part; if (p && page.field && !(page.apart && p.kind === "cavity")) { const k = strength(p.name); s.field(p.name, k); s.field(`${p.name} current`, k); } }

// The bunch's rms length [mm] for each charge, from the runs that have it (at the start phase); the others lie between
const LONG = [[100, 0.471], [500, 0.499], [1000, 0.532], [2000, 0.594], [3000, 0.651]];
function long(pc) { let i = 1; while (i < LONG.length - 1 && LONG[i][0] < pc) i++; const [a, b] = [LONG[i - 1], LONG[i]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (pc - a[0]) / (b[0] - a[0]))); }

let asked = 0, told = 0, numbers = "";
const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
async function change(name, value) {
  page.values[name] = Setting.values[name] = value; page.live = null; tale.set(); const id = ++asked; address(); lines(); if (more.needs()) { more.forget(); more.full(); return; }
  try { const b = { ...await Runs.beam(Runs.find(page.values)), length_mm: long(page.values.charge_pC) }; if (id === asked) s.change(b); } catch (e) { $("numbers").textContent = `This setting did not load. ${e.message}`; }
}

function card() {
  const p = page.part, c = $("card"); c.replaceChildren();
  for (const b of $("parts").children) b.setAttribute("aria-pressed", String(b.dataset.name === p?.name));
  if (!p) { c.append(el("h2", { textContent: "Press a part" }), el("p", { textContent: "Drag to turn the machine, scroll or pinch to come nearer. Drag with two fingers, the right mouse button or Shift to move the picture. Every magnet and chamber can be taken apart, and four of them can be turned up and down." })); return; }
  const [plain, term, text] = WORDS[p.name] || WORDS[p.kind], mine = knobs(p.name), off = !strength(p.name) && p.kind !== "screen";
  c.append(el("h2", { textContent: plain }, el("small", { textContent: `${p.name}, ${term}, at ${p.z_m.toFixed(2)} m` })), el("p", { textContent: text }));
  for (const [k, [, label, say]] of mine) {
    const xs = Runs.axes()[k], [v, u] = say(page.values[k]), b = el("b", { textContent: v }), i = el("input", { type: "range", min: 0, max: xs.length - 1, step: 1, value: xs.indexOf(page.values[k]) }); i.setAttribute("aria-label", label); i.setAttribute("aria-valuetext", `${v} ${u}`);
    i.addEventListener("input", () => { const [v2] = say(xs[i.value]); b.textContent = v2; i.setAttribute("aria-valuetext", `${v2} ${u}`); change(k, xs[i.value]); });
    c.append(el("label", { className: "strength" }, el("span", {}, label, el("span", { style: "display:inline" }, b, ` ${u}`)), i));
  }
  if (p.kind === "solenoid") c.append(el("p", { className: "calm", textContent: "Its size and what is inside are not public: it is drawn after photographs and after its field." }));
  if (["DT8", "DQ4"].includes(p.name)) c.append(el("p", { className: "calm", textContent: "At 0 it does nothing. Turn it up." }));
  if (!mine.length && p.kind !== "screen") c.append(el("p", { className: "calm", textContent: off ? "It is off, or very weak, in all stored runs." : "Its strength is the same in all stored runs." }));
  const acts = el("div", { className: "acts" }), toggle = (label, on, f) => { const b = el("button", { type: "button", textContent: label }); b.setAttribute("aria-pressed", String(on)); b.addEventListener("click", () => { const v = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", String(v)); f(v); }); acts.append(b); };
  if (p.kind !== "screen") toggle("Take it apart", page.apart, (v) => { page.apart = v; lines(); s.apart(v ? p.name : null); s.camera(v ? { x: p.z_m, y: 0, z: 0, az: 32, el: 20, d: p.kind === "cavity" ? 1.9 : 1.15, fov: 34 } : p.name); });
  else toggle("Put it in the beam", s.inserted === p.name, (v) => { s.screen(v ? p.name : null); if (v) { if (s.opened < 0.7) saw(1); hold(true); s.at(p.z_m + 0.25); s.camera({ x: p.z_m, y: 0, z: 0, az: 62, el: 10, d: 0.42, fov: 34 }); } });
  if (p.kind !== "screen" && !off || mine.length) toggle(p.kind === "cavity" ? "The wave's push" : "Field lines", page.field, (v) => { page.field = v; lines(); });
  const way = s.machine.wires?.get(p.name)?.userData.way;
  if (way) { const said = el("p", { className: "calm" }); toggle("Follow its wires", page.wires === p.name, (v) => { page.wires = v ? p.name : null; s.wires(page.wires); said.textContent = v ? `They run behind the line to the tray on the wall, along it, and over the ceiling to supply ${way.to} in the aisle. No photograph shows which supply it is: this way is ours.` : ""; if (v) { hold(true); const far = way.way.at(-1)[0], sign = far > p.z_m ? 1 : -1; s.camera({ x: p.z_m + 0.3 * (far - p.z_m), y: 0.42, z: -0.5, az: -54 * sign, el: 3, d: Math.min(3.4, 2 + Math.abs(far - p.z_m) * 0.3), fov: 62 }, 1.8); } else s.camera(p.name); }); c.append(acts, said); }
  c.append(acts);
}
function choose(p, fly = true) {
  if (fly && more.state.space !== "shape") more.back();
  if (page.apart) s.apart(null); page.apart = false; if (page.wires && page.wires !== p?.name) { page.wires = null; s.wires(null); } page.part = p; if (p) { if (fly) s.camera(p.name); if (!s.flying) { s.at(p.kind === "screen" ? p.z_m - 0.12 : p.z_m); } } card(); lines(); address(); s.start();
}
// The camera before the bunch. At the last screen it would stand behind the screen's housing: there it looks at the plate
// from the other side, and the plate is in the beam, so that one sees the bunch come and leave its spot
function front(seconds) {
  const last = s.index.elements.filter((e) => e.kind === "screen").pop(); if (s.z < last.z_m - 0.13) return s.camera("bunch", seconds);
  if (!s.inserted) s.screen(last.name); if (s.opened < 0.7) saw(1); return s.camera({ x: last.z_m, y: 0, z: 0, az: 76, el: 7, d: 0.36, fov: 38 }, seconds);
}
page.front = front;
function saw(k) { s.cut(k); $("open").value = k; address(); }
function hold(yes) { yes ? trip.stop() : trip.play(); }
// The words beside the picture: what happens at this place; for phase space, what its picture says there
const PLOTS = { x: "x", y: "y", energy: "energy" }; let read = {}, looked = 0;
function words(z) {
  const kind = PLOTS[more?.state.space]; if (!kind) return document.body.classList.contains("plotting") ? null : tale.at(z);
  const at = s.passed().z, key = `${kind} ${at} ${s.stamp} ${tale.beam?.ready}`; if (read.key !== key) { const said = tale.reads(at, kind), text = /mm mrad\.$/.test(said) ? `${said} (RF-Track\u2019s run; the number in the panel is our own tracker\u2019s.)` : said; read = { key, t: text ? { title: "What this picture says", text } : null }; } return read.t;
}
function looks() {
  const now = performance.now(), key = `${s.z.toFixed(2)} ${s.stamp} ${tale.beam?.ready}`; if (looks.key === key || deep.state.tab !== "shape" || now - looked < (s.flying ? 1000 : 150)) return; looked = now; looks.key = key; $("looks").textContent = tale.shape(s.z);
}
let rest = 0, shown = 0;
function show() {
  // nothing moves: what comes by itself (the tracker's electrons) is looked for four times a second
  rest = s.dirty || s.flying || s.morph || s.gliding || s.fly || trip.playing ? 0 : rest + 1; const now = performance.now(); if (rest > 20 && now - shown < 250) return; shown = now;
  looks();
  more.draw(); deep.draw(); ruler();
  const z = Math.min(17.79, Math.max(0, s.z)), n = s.numbers(z); put($("when"), `${z.toFixed(2)} m, ${trip.ns(z).toFixed(1)} ns after the laser flash`); if (document.activeElement !== $("z") || s.flying) $("z").value = z;
  if (s.flying && now - told < 100) return; told = now; const text = `<span><b>${z.toFixed(2)}</b> m from the start</span><span><b>${trip.ns(z).toFixed(1)}</b> ns after the laser flash</span><span><b>${mm(n.rms_x_mm)}</b> mm wide, <b>${mm(n.rms_y_mm)}</b> mm high (rms)</span><span><b>${n.energy_mev.toFixed(1)}</b> MeV</span>${s.opened < 0.35 ? `<span class="why">The closed machine hides the bunch</span>` : ""}${(Math.max(Math.abs(n.x_mm) + 2 * n.rms_x_mm, Math.abs(n.y_mm) + 2 * n.rms_y_mm)) * s.wide > 25.4 && s.opened > 0.35 ? `<span class="why">Only the enlarged drawing puts it outside the pipe: in the run it stays inside</span>` : ""}`; if (text !== numbers) $("numbers").innerHTML = numbers = text;
}

// How large the bunch is, once in words and as two rulers beside it: across the beam and along the flight
const fine = (v) => { const p = 10 ** Math.floor(Math.log10(v)); return [5, 2, 1].find((k) => k * p <= v) * p; }, short = (v) => String(Number(v.toPrecision(2)));
function ruler() {
  const e = $("ruler"), on = s.close(5) && s.born && !trip.playing && trip.view !== "inside" && !["forces", "one", "slices"].includes(deep.state.tab) && s.points.material.uniforms.m.value < 0.01, q = on && s.numbers(); e.style.visibility = on ? "" : "hidden"; $("size").hidden = !on; if (!on) return;
  const long = (s.span[1] - s.span[0]) * s.length_mm, high = 4 * q.rms_y_mm, W = s.wide / 1000, L = s.long / 1000, a = fine(high * 0.5), b = fine(long * 0.6), y = q.y_mm * W, z = -q.x_mm * W * s.hand, x0 = s.z - long / 2 * L, below = y - high * 0.62 * W, side = s.z + long / 2 * L + (high * 0.12 + q.rms_x_mm * 1.1) * W;
  $("size").textContent = `${$("real").checked ? "This is its real shape" : "In truth it is"}: ${short(4 * q.rms_x_mm)} mm wide, ${short(high)} mm high, ${short(long)} mm long (nearly all electrons)${$("real").checked ? ". The pipe round it is drawn 25 mm in radius; the simulation lets through what is within 15 mm" : ""}`;
  const p = [[x0, below, z], [x0 + b * L, below, z], [side, y - a / 2 * W, z], [side, y + a / 2 * W, z]].map((v) => s.project(...v)); if (p.some((v) => !v)) return;
  const free = s.cssw - (s.cssw > 860 ? 392 : 0), line = (u, v) => { const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, n = [-(v[1] - u[1]) / l * 6, (v[0] - u[0]) / l * 6]; return `M${u[0] - n[0]} ${u[1] - n[1]}L${u[0] + n[0]} ${u[1] + n[1]}M${u[0]} ${u[1]}L${v[0]} ${v[1]}M${v[0] - n[0]} ${v[1] - n[1]}L${v[0] + n[0]} ${v[1] + n[1]}`; }, d = line(p[0], p[1]) + line(p[2], p[3]);
  e.innerHTML = `<path class="under" d="${d}"/><path d="${d}"/><text x="${(p[0][0] + p[1][0]) / 2}" y="${(p[0][1] + p[1][1]) / 2 + 27}" text-anchor="middle">${short(b)} mm along the flight</text><text ${p[2][0] + 118 > free ? `x="${free - 12}" y="${Math.max(p[2][1], p[3][1]) + 27}" text-anchor="end"` : `x="${Math.max(p[2][0], p[3][0]) + 13}" y="${(p[2][1] + p[3][1]) / 2 + 6}"`}>${short(a)} mm across</text>`;
}

function fail(why) { $("load")?.remove(); $("stage").append(el("div", { id: "failed" }, el("p", { textContent: why }), el("p", {}, el("a", { href: "../simulator/", textContent: "The simulator shows the same runs in two dimensions" })))); }

async function begin() {
  if (!possible()) return fail("This browser cannot draw in 3D (it has no WebGL 2).");
  const q = new URLSearchParams(location.search); await Runs.open(); const axes = Runs.axes(); page.values = Runs.start();
  Setting.open({}); Setting.read(q); views($("ways"), { here: "ride", place: () => (s ? Math.min(17.79, Math.max(0, s.z)) : null) });
  for (const [k, xs] of Object.entries(axes)) if (q.has(k) && xs.includes(Number(q.get(k)))) page.values[k] = Number(q.get(k));
  const [scene, beam] = await Promise.all([open($("scene"), { index: Runs.index, mode: document.documentElement.dataset.mode, sharp: true, real: { full: "full", light: "light" }[q.get("detail")] || true, first: Number(q.get("z")) || 1.5, progress: (k) => { if (!$("load")) return; const n = Math.round(10 + 85 * k); $("load").firstChild.textContent = `Loading the machine, ${n} %`; $("load").querySelector("b").style.width = `${n}%`; } }), Runs.beam(Runs.find(page.values))]); beam.length_mm = long(page.values.charge_pC);
  $("load").remove(); s = window.scene3d = scene; s.change(beam, 0); s.tube.material.uniforms.k.value = 0.5; s.at(Number(q.get("z")) || 1.0);
  const end = 17.79; for (const e of s.index.elements) { const b = el("button", { type: "button" }); b.dataset.name = e.name; b.setAttribute("aria-label", `${e.name}, ${(WORDS[e.name] || WORDS[e.kind])[1]}`); b.style.cssText = `--c:${COLOR[e.kind]};left:${Math.max(0, (e.z_m - e.width_m / 2) / end * 100)}%;width:${(e.name === "SolBF" ? 0.09 : e.width_m) / end * 100}%${e.name === "SolBF" ? ";margin-left:-6px" : ""}`; b.addEventListener("click", () => choose(e)); $("parts").append(b); }
  $("open").addEventListener("input", () => s.cut(Number($("open").value))); $("open").addEventListener("change", address); if (q.has("open")) { s.cut(Number(q.get("open")) || 0); $("open").value = s.opened; }
  $("detail").value = q.get("detail") || "auto"; $("detail").addEventListener("change", () => { const u = new URLSearchParams(location.search), v = $("detail").value; v === "auto" ? u.delete("detail") : u.set("detail", v); location.search = u; });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches; tale = page.tale = story(page); trip = ride(s, { calm, strength, story: words, before() { more.back(); if (s.opened < 0.7) saw(1); if (page.apart) { page.apart = false; s.apart(null); card(); lines(); } } });
  more = values(s, page, hold); deep = page.deep = inside(s, page, more, hold);
  // on a phone the words stand under the picture, not over it
  const narrow = matchMedia("(max-width: 860px)"), put = () => narrow.matches ? $("stage").after($("now")) : $("stage").append($("now")); put(); narrow.addEventListener("change", put);
  s.on("press", (p, at) => { if (!deep.touch(at) && p) choose(p); }).on("frame", show).on("lost", () => fail("The graphics stopped. Load the page again."));
  document.addEventListener("mode", () => s.theme(document.documentElement.dataset.mode));
  trip.on((r) => { $("play").classList.toggle("on", r.playing); $("play").setAttribute("aria-label", r.playing ? "Stop" : "Play"); document.body.classList.toggle("riding", r.playing || r.view !== "still"); }); controls($("ride"), trip, { play: false }); teller($("now"), trip); graph($("graph"), trip, s);
  $("back").addEventListener("click", () => { more.back(); trip.step(-0.05); }); $("on").addEventListener("click", () => { more.back(); trip.step(0.05); });
  $("play").addEventListener("click", () => hold(trip.playing)); $("z").addEventListener("input", () => { hold(true); if (more.move(Number($("z").value))) return; s.at(Number($("z").value) > 17.785 ? 17.87 : Number($("z").value)); if (!page.apart && trip.view === "still") front(0.35); }); $("z").addEventListener("change", address);
  $("whole").addEventListener("click", () => { more.back(); choose(null, false); s.camera({ x: 14.6, y: -0.35, z: 0, az: 66, el: 7, d: 4.6, fov: 48 }, 1.6); }); $("see").addEventListener("click", () => { hold(true); if (s.opened < 0.7) saw(1); more.back(); if (s.z < 0.1) s.at(1); front(1.6); });
  $("wiring").addEventListener("click", () => { const on = $("wiring").getAttribute("aria-pressed") !== "true"; $("wiring").setAttribute("aria-pressed", String(on)); s.wiring(on); });
  $("real").addEventListener("change", () => { s.real($("real").checked); $("see").click(); });
  $("scene").addEventListener("keydown", (e) => { const a = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]; if (a) e.shiftKey ? s.slide(-a[0] * 8, a[1] * 9) : s.turn(...a); else if ("+=".includes(e.key)) s.nearer(0.9); else if (e.key === "-") s.nearer(1.1); else if (e.key === " ") hold(s.flying); else return; e.preventDefault(); });
  const wide = () => { s.side = s.cssw > 860 ? -0.06 : 0; s.shift = s.cssw > 860 ? 0 : 0.1; s.dirty = true; }; wide(); addEventListener("resize", wide);
  const first = s.index.elements.find((e) => e.name === q.get("part")); if (first) { s.camera(first.name, 0); choose(first, false); } else { s.camera({ x: 2.1, y: -0.12, z: 0, az: -34, el: 9, d: 2.9, fov: 40 }, 0); card(); address(); if (!calm) { if (!q.has("z")) s.at(-0.1); trip.look("side").play(); } }
  if (q.has("z")) s.at(Number(q.get("z"))); s.start(); if (q.has("follow")) trip.look(q.get("follow") in VIEWS ? q.get("follow") : "side"); page.ready = true; window.page3d = page; tale.set();
}
begin().catch((e) => { console.error(e); fail(`The stored results did not load. ${e.message}`); });
