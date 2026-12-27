// The simulator: the beam flies through the machine; for the part it is in the page says what that part does, how strong it
// is set and what becomes of the beam. The state is in the address: changed settings (../setting.js), `gun`, `at` [m], `door`, `expand`.
import { recenter } from "../recenter.js";
import { sizes } from "../size.js";
import { address, chosen, views } from "../views.js";
import { Bar } from "./bar.js";
import { Eye } from "./eye.js";
import { Gauge, shown } from "./gauge.js";
import { Machine } from "./machine.js";
import { Show } from "./show.js";
import { called, isOff, phaseAt, phaseOf, phases, sign, verdict } from "./phases.js";
import { Stage } from "./stage.js";
import { BeamDoor, NUMBERS, few } from "./doors/beam.js";
import { CompareDoor } from "./doors/compare.js";
import { edge } from "./doors/edge.js";
import { SettingsDoor } from "./doors/settings.js";
import { READY, mount } from "./bench/bench.js";
import { mount as analysis } from "./analyse/analyse.js";

const $ = (id) => document.getElementById(id);
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FIRST = "SolM"; // the part whose setting changes the most
// metres a second at the speed "Normal": in a part that acts, and between them
const IN_PART = 0.36, BETWEEN = 1.5;
// the first flight of a visit takes its time: [up to this place [m], this part of the usual speed]
const FIRST_FLIGHT = [[0.24, 0.14], [0.8, 0.26], [1.8, 0.6], [99, 0.85]];
const EXPERT = { solenoid: "solenoid", cavity: "linac", quadrupole: "quadrupole", corrector: "corrector", screen: "", Gun: "photocathode gun" };
const TASKS = {
  smallest: ["Make the spot at the end smaller than 1 mm.", (s) => Math.hypot(s.rms_x_mm, s.rms_y_mm) / Math.SQRT2 < 1, FIRST],
  steer: ["Push the spot at the end 5 mm off the middle.", (s) => Math.abs(s.x_mm) > 5, "DT8"],
  line: ["Make the spot at the end five times as long as it is wide.", (s) => Math.max(s.rms_x_mm / s.rms_y_mm, s.rms_y_mm / s.rms_x_mm) > 5, "DQ4"],
};

const query = new URLSearchParams(location.search);
const page = window.flight = { z: 0, playing: false, speed: 1, phase: null, picked: null, knob: "", door: "", ready: false };
let machine, stage, bar, gauge, eye, end, row, doors, scale, task;

// --- four ways of working with one state: "bench" (./bench/bench.js), "analyse" (./analyse/analyse.js), "watch" and "show" (this page's stage; ./show.js)

const hears = { place: [], way: [] };
export const shared = window.flight.shared = {
  get machine() { return machine; },        // get, turn(knob, value, moving), many(values), changed, beam, flight, on("beam" | "setting" | "work", f)
  get z() { return page.z; },               // the place of the bunch [m]
  get playing() { return page.playing; },
  get way() { return page.way; },
  go(z) { fly(false); go(z); remember(); },
  fly(yes) { fly(yes); },
  look(part, knob) { show("watch"); look(part, knob); }, // shows a part in the machine
  show(way) { show(way); },
  on(name, f) { hears[name].push(f); return shared; }, // "place": f(z), in each frame in which it changed; "way": f(way)
  half: () => scale.now,                    // from the middle to the edge of a round picture of the beam [mm], for an Eye
};
let bench, analyse, ways, showing;
const WAYS = ["show", "watch", "analyse", "bench"];
function show(way) {
  if (way === page.way) return;
  page.way = way;
  const from = $("flight").dataset.way;
  $("flight").dataset.way = way;
  if (way === "show") { if (from === "bench" && page.z > machine.end - 0.02) go(0); showing.begin(); showing.say(page.phase); if (!calm && !page.playing && !page.still) fly(true); } else showing.end();
  $("bench").hidden = way !== "bench";
  $("analyse").hidden = way !== "analyse";
  // the graphs run from left to right, and the line below them with them
  bar.turn(way !== "analyse");
  ways?.mark(way);
  if (way === "bench") { stage?.scene.stop(); bench ||= mount($("bench"), shared); bench.show(); } else if (way === "analyse") { bench?.hide(); stage?.scene.stop(); analyse ||= analysis($("analyse"), shared); page.stale = true; } else { bench?.hide(); stage?.scene.start(); page.stale = page.ended = true; open3d().then(() => { stage?.layout(); stage?.beam(); stage?.go(page.z, page.phase); stage?.shine(page.phase); }); }
  for (const f of hears.way) f(way);
  remember();
}

// --- the place

function go(z, picked = null) {
  page.z = Math.min(machine.end, Math.max(0, z));
  page.picked = picked;
  const p = picked || phaseAt(row, page.z);
  if (p !== page.phase) turnTo(p);
  stage?.go(page.z, p);
  page.stale = true;
  for (const f of hears.place) f(page.z);
}
function look(name, knob) {
  const e = machine.elements.find((q) => q.name === (name === "SolBF" ? "Gun" : name));
  if (!e) return;
  fly(false);
  const p = phaseOf(e, machine);
  glide(p.kind === "screen" ? p.z : p.kind === "solenoid" ? p.to + 0.06 : p.z, p);
  if (knob && p.knobs.includes(knob)) choose(knob);
}
// The bunch slides to a place instead of jumping there
function glide(to, picked) {
  const from = page.z, began = performance.now(), ms = calm ? 1 : Math.min(1400, 300 + Math.abs(to - from) * 260), id = page.gliding = {};
  turnTo(picked);
  const step = (now) => {
    if (page.gliding !== id) return;
    const t = Math.min(1, (now - began) / ms);
    go(from + (to - from) * t * t * (3 - 2 * t), picked);
    if (t < 1) requestAnimationFrame(step); else { page.gliding = null; remember(); }
  };
  requestAnimationFrame(step);
}
function fly(yes) {
  page.gliding = null;
  clearTimeout(page.wait);
  if (yes && page.z > machine.end - 0.02) go(0);
  if (yes) page.picked = null;
  page.playing = yes;
  page.stale = true;
  if (!yes) remember();
}
function pace(z) {
  const first = page.way === "show" ? 0.7 : page.touched || page.flown ? 1 : FIRST_FLIGHT.find(([to]) => z < to)[1];
  return first * usual(z);
}
function usual(z) {
  const p = page.phase, near = Math.min(1, Math.max(0, (z - p.to) / 0.3));
  if (p.kind === "free") return BETWEEN;
  if (p.kind === "screen") return z < p.to ? 0.25 : IN_PART + (BETWEEN - IN_PART) * near;
  return z <= p.to ? IN_PART * (p.kind === "cavity" ? 1.5 : 1) : IN_PART + (BETWEEN - IN_PART) * near;
}

// --- the story of the phase

function turnTo(p) {
  page.phase = p;
  if (!p.knobs.includes(page.knob)) page.knob = p.knobs[0] || "";
  bar.now(p.name);
  stage?.shine(p);
  story();
}
function choose(knob) { page.knob = knob; story(); }
function story() {
  showing.say(page.phase);
  const p = page.phase, knob = page.knob, v = verdict(p, knob, machine);
  if (page.signed !== `${p.kind}${p.name}${isOff(p, machine)}` || p.kind === "corrector" || p.kind === "quadrupole") { page.signed = `${p.kind}${p.name}${isOff(p, machine)}`; const s = sign(p, machine); if (s !== page.drawn) { page.drawn = s; $("sign").innerHTML = s; } }
  $("sign").classList.toggle("off", isOff(p, machine) || p.kind === "free" || p.kind === "screen");
  put($("title"), p.kind === "screen" ? `Screen ${p.name}` : p.title);
  put($("expert"), [EXPERT[p.kind], p.kind === "screen" || p.kind === "free" || p.kind === "Gun" ? "" : p.name].filter(Boolean).join(" "));
  put($("does"), p.does);
  put($("now"), p.kind === "free" ? drift(p) : v.more);
  const tabs = $("knobs"), key = p.knobs.join();
  if (tabs.dataset.of !== key) {
    tabs.dataset.of = key;
    tabs.hidden = p.knobs.length < 2;
    tabs.replaceChildren(...p.knobs.map((k) => { const b = document.createElement("button"); b.type = "button"; b.textContent = called(k); b.dataset.knob = k; b.addEventListener("click", () => choose(k)); return b; }));
  }
  for (const b of tabs.children) b.setAttribute("aria-pressed", String(b.dataset.knob === knob));
  $("value").hidden = !knob;
  if (knob) {
    const typed = $("typed");
    if (document.activeElement !== typed) typed.value = shown(machine.get(knob));
    typed.style.width = `${Math.max(2, typed.value.length) + 0.6}ch`;
    typed.setAttribute("aria-label", `${Settings.list[knob].called}, value`);
    put($("unit"), Settings.list[knob].unit);
    put($("verdict"), v.word);
    $("verdict").classList.toggle("good", Boolean(v.good));
  }
  $("facts").hidden = Boolean(knob);
  $("back-to-start").hidden = !knob || !machine.changed.includes(knob);
  gauge.show(p, knob, machine);
  $("seek").hidden = !(p.kind === "solenoid" && !machine.spots(knob));
  page.stale = true;
}
// What a beam does by itself between two parts
function drift(p) {
  const size = (z) => { const n = machine.beam.numbers(z); return Math.hypot(n.rms_x_mm, n.rms_y_mm); }, change = size(p.to) / size(p.from) - 1;
  return Math.abs(change) < 0.03 ? "It keeps its size." : change > 0 ? "By itself it gets wider." : "It is still getting narrower.";
}
// A part one flies through that is switched off
function idle(z) {
  const e = machine.elements.find((q) => ["cavity", "solenoid", "quadrupole", "corrector"].includes(q.kind) && q.name !== "SolBF" && Math.abs(q.z_m - z) <= q.width_m / 2);
  return e ? `Through the ${EXPERT[e.kind]} ${e.name}, which is switched off.` : "";
}
// Where there is nothing to turn the console has the numbers of the beam instead
const FACTS = ["Width, rms", "Height, rms", "Emittance x", "Energy", "Energy spread", "Charge"].map((name) => NUMBERS.find(([n]) => n === name));
function facts(n) {
  const box = $("facts");
  if (box.hidden) return;
  if (!box.children.length) box.append(...FACTS.map(([name, , unit]) => { const d = document.createElement("div"); d.innerHTML = `<dt>${name}</dt><dd><b></b> ${unit}</dd>`; return d; }));
  box.querySelectorAll("b").forEach((b, i) => put(b, few(FACTS[i][1](n))));
}
// What came into the part and what is there now
function effect(now) {
  const p = page.phase, was = machine.beam.numbers(Math.max(0.01, p.from - 0.02)), d = (v) => (v < 10 ? v.toFixed(1) : v.toFixed(0));
  if (p.kind === "Gun" || p.kind === "cavity") return [`${p.kind === "Gun" ? 0 : was.energy_mev.toFixed(1)} \u2192 ${now.energy_mev.toFixed(1)}`, "MeV"];
  if (p.kind === "quadrupole") return [`${d(now.rms_x_mm)} \u00d7 ${d(now.rms_y_mm)}`, "mm, width \u00d7 height"];
  if (p.kind === "screen") return [d(now.rms_x_mm), "mm wide"];
  return [`${d(was.rms_x_mm)} \u2192 ${d(now.rms_x_mm)}`, "mm wide"];
}

// --- the pictures, in one frame; words ten times a second

function reach() {
  const { rms_x_mm: a, rms_y_mm: b, x_mm: x, y_mm: y, z } = machine.beam.line();
  let most = 0;
  for (let i = 0; i < z.length; i++) most = Math.max(most, Math.abs(x[i]) + 2.3 * a[i], Math.abs(y[i]) + 2.3 * b[i]);
  // room for the words above the beam
  return [3, 4, 5, 6, 8, 10, 12, 14, 17, 20, 25, 32, 45, 60].find((s) => s >= most * 1.22) || 60;
}
function draw(now) {
  const beam = machine.beam, at = beam.at(page.z), p = page.phase, came = beam.numbers(Math.max(0.01, p.from - 0.02));
  eye.draw(at, { half: scale.now, marks: innerWidth > 860, before: p.kind === "screen" || p.kind === "free" ? null : { x: came.x_mm, y: came.y_mm, a: came.rms_x_mm, b: came.rms_y_mm } });
  const still = !page.playing && !page.gliding;
  if (still || now - (page.wrote || 0) > 100) {
    page.wrote = now;
    const [change, unit] = effect(at.numbers || beam.numbers(page.z));
    put($("change"), change);
    put($("change-unit"), unit);
    facts(beam.numbers(page.z));
    if (p.kind === "free") put($("now"), idle(page.z) || drift(p));
    bar.show(page.z, page.playing, true);
  } else bar.show(page.z, page.playing, false);
  doors.Beam.show(page.z, still);
}
// The spot at the last screen, which every change is for
function last() {
  const at = machine.beam.at(machine.end), n = machine.beam.numbers(machine.end), size = Math.hypot(n.rms_x_mm, n.rms_y_mm) / Math.SQRT2;
  end.draw(at, { half: scale.now, marks: false });
  // how sure it is: a quiet word, only while the run is not through
  const { how, error } = machine.about || {};
  put($("sure"), how === "estimate" ? `estimate, within ${within(error)} %` : "");
  put($("end-size"), `${size < 10 ? size.toFixed(1) : size.toFixed(0)} mm`);
  if (task) { const done = task[1](n); $("task").classList.toggle("done", done); put($("task-text"), done ? "Done. " + task[0] : task[0]); }
}
// The width of the beam, all along the line, was no further from the run than this at the measured settings beside this one
const within = (v) => (v < 0.1 ? "0.1" : v.toFixed(v < 3 ? 1 : 0));
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (page.last || now)) / 1000);
  page.last = now;
  if (page.playing) {
    go(page.z + dt * page.speed * pace(page.z));
    if (page.z >= machine.end - 1e-4) { fly(false); landed(); page.flown = true; }
  }
  if (Math.abs(scale.now - scale.to) > 0.02) { scale.now += (scale.to - scale.now) * (1 - Math.exp(-dt * 7)); page.stale = page.ended = true; } else if (scale.now !== scale.to) { scale.now = scale.to; page.stale = page.ended = true; }
  if (page.way === "bench") return;
  if (page.way === "analyse") {
    if (page.stale) { page.stale = false; const still = !page.playing && !page.gliding; analyse.show(page.z); bar.show(page.z, page.playing, true); doors.Beam.show(page.z, still); }
    return;
  }
  if (page.stale) { page.stale = false; draw(now); }
  if (page.ended) { page.ended = false; last(); }
}
// The first flight is over: back to the part that is worth turning
function landed() {
  if (page.way === "show") { showing.landed(); return; }
  if (page.touched || query.has("at")) return;
  page.wait = setTimeout(() => { if (!page.touched && !page.playing) { look(FIRST); invite(true); } }, 2200);
}
function invite(yes) { $("console").classList.toggle("invites", yes); $("invite").hidden = !yes; }

// --- the doors, one open at a time

function door(name) {
  page.door = page.door === name ? "" : name;
  $("flight").classList.toggle("open", Boolean(page.door));
  $("panel").hidden = !page.door;
  for (const b of $("doors").children) {
    const on = b.textContent === page.door;
    b.setAttribute("aria-expanded", String(on));
    b.setAttribute("aria-pressed", String(on));
    doors[b.textContent].box.hidden = !on;
  }
  $("panel").scrollTop = 0;
  if (page.door) doors[page.door].show(page.z, true);
  stage?.layout();
  page.stale = page.ended = true;
  remember();
}

function remember() {
  clearTimeout(remember.late);
  remember.late = setTimeout(() => {
    const q = Setting.write(new URLSearchParams()), old = new URLSearchParams(location.search);
    for (const k of ["mode", "expand", "task", "machine"]) if (old.has(k)) q.set(k, old.get(k));
    if (!page.playing && page.touched) q.set("at", page.z.toFixed(2));
    if (page.door) q.set("door", page.door.toLowerCase());
    if (READY && page.way !== "bench") q.set("way", page.way);
    history.replaceState(null, "", `${location.pathname}${`${q}` ? `?${q}` : ""}`);
  }, 400);
}

function hands() {
  $("typed").addEventListener("change", (e) => {
    const v = Number(e.target.value.replace(",", ".").replace("\u2212", "-"));
    if (e.target.value.trim() && Number.isFinite(v)) { touched(); machine.turn(page.knob, v); }
    e.target.blur();
    story();
  });
  $("typed").addEventListener("focus", (e) => e.target.select());
  $("back-to-start").addEventListener("click", () => machine.turn(page.knob, machine.start(page.knob)));
  $("seek").addEventListener("click", async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    await machine.scan(page.knob, (part) => put(b, `Trying ${Math.round(part * 100)} %`));
    b.disabled = false;
    put(b, "Find the right strength");
    story();
  });
  for (const b of $("doors").children) b.addEventListener("click", () => { touched(); door(b.textContent); });
  $("shut").addEventListener("click", () => { if (page.door) door(page.door); });
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select, dialog, a, #line") || e.ctrlKey || e.metaKey || e.altKey) return;
    const act = { " ": () => fly(!page.playing), k: () => fly(!page.playing), ArrowLeft: () => next(-1), ArrowRight: () => next(1), j: () => next(-1), l: () => next(1) }[e.key];
    if (!act || (e.key === " " && e.target.closest("button"))) { if (e.key === "Escape" && page.door) door(page.door); return; }
    e.preventDefault();
    touched();
    act();
  });
}
const touched = () => { page.touched = true; clearTimeout(page.wait); invite(false); };
// One phase on or back
function next(way) {
  const i = row.findIndex((p) => p === page.phase || (p.name && p.name === page.phase.name)), at = i < 0 ? row.findIndex((p) => p.z > page.z) - (way > 0 ? 1 : 0) : i, p = row[Math.min(row.length - 1, Math.max(0, at + way))];
  if (p.name) look(p.name); else { fly(false); glide(p.z, p); }
}

// The 3D machine: made when Watch is first shown, so that the workbench does not wait for it
let made = null;
const open3d = () => made ||= (async () => {
  // no WebGL 2, or the files do not come: the picture of the stage stays, all else works
  const made3d = Stage.possible() && await new Stage(machine).open(document.querySelector("#stage canvas"), document.documentElement.dataset.mode || "dark").catch((e) => { console.warn("the 3D machine:", e.message); return null; });
  if (made3d) {
    stage = made3d;
    window.flight.stage = stage;
    stage.on("press", (part) => { if (part) { touched(); look(part.name); } });
    document.addEventListener("mode", () => { stage.theme(document.documentElement.dataset.mode); page.stale = page.ended = true; });
    const middle = recenter($("corner"), { moved: () => stage.free, back: () => stage.back() });
    stage.moved = () => middle.show();
    // said once to each visitor, with an arrow at the start of the line
    let said = false;
    try { said = Boolean(localStorage.getItem("aisle-said")); localStorage.setItem("aisle-said", "1"); } catch { /* a browser that keeps nothing */ }
    if (!said && !task) { $("aisle").hidden = false; $("flight").classList.add("tells-way"); setTimeout(() => { $("aisle").hidden = true; $("flight").classList.remove("tells-way"); }, 12000); }
  } else { $("flight").classList.add("flat"); document.querySelector(".stage-load")?.remove(); document.addEventListener("mode", () => { page.stale = page.ended = true; }); }
})();

async function begin() {
  Runs.root = "../";
  // whoever took the workbench last time gets it again, unless the link is one into the machine
  if (!READY && chosen() === "bench" && !["way", "task", "door", "compare", "hold", "at", "screen", "expand", "gun"].some((k) => query.has(k))) {
    await Runs.open();
    Setting.read(query);
    location.replace(address("bench"));
    return;
  }
  if (["show", "watch"].includes(query.get("way") || chosen()) || (query.has("at") && !query.has("way"))) Stage.ahead();
  machine = await new Machine().open(query);
  row = phases(machine);
  page.phase = row[0];
  page.knob = row[0].knobs[0];
  scale = { now: reach(), to: reach() };
  eye = new Eye($("eye"));
  end = new Eye($("end-eye"));
  bar = new Bar($("bar"), machine, {
    play: () => { touched(); fly(!page.playing); }, hold: () => { touched(); fly(false); }, go: (z) => go(z), pick: look, speed: (k) => { page.speed = k; },
  });
  showing = new Show($("say"), { drift, expert: (p) => [EXPERT[p.kind], p.kind === "Gun" || p.kind === "free" ? "" : p.name].filter(Boolean).join(" "), again: () => { if (!page.playing) fly(true); } });
  gauge = new Gauge($("gauge"), { hold: (knob) => machine.hold(knob), turn(knob, value, moving) { touched(); if (page.playing) fly(false); machine.turn(knob, value, moving); } });
  doors = {
    Settings: new SettingsDoor($("settings"), machine, { look, bench: READY ? () => show("bench") : null }),
    Beam: new BeamDoor($("beam"), machine, { real: (yes) => stage?.scene.real(yes), look: (view) => stage?.look(view) }),
    Compare: new CompareDoor($("compare"), machine),
  };
  // which gun computes, always under the part's name: a press leads to the choice
  const gun = () => put($("which-gun"), `With ${machine.gun.name[0].toLowerCase()}${machine.gun.name.slice(1)}`);
  gun();
  machine.on("gun", gun);
  $("which-gun").addEventListener("click", () => { touched(); if (page.playing) fly(false); if (page.door !== "Settings") door("Settings"); $("gun-choice").scrollIntoView({ block: "start" }); });
  machine.on("setting", () => { story(); remember(); });
  machine.on("beam", () => {
    row = phases(machine);
    if (!page.picked && !page.playing && !page.gliding) { page.phase = phaseAt(row, page.z); if (!page.phase.knobs.includes(page.knob)) page.knob = page.phase.knobs[0] || ""; }
    scale.to = reach();
    stage?.beam();
    stage?.shine(page.phase);
    story();
    page.stale = page.ended = true;
  });
  machine.on("work", (part, text = "") => { $("work").hidden = part === null && !text; put($("work"), part === null ? text : `Computing ${Math.round(part * 100)} %`); });
  machine.on("say", (title, text) => { $("work").hidden = false; put($("work"), `${title} ${text}`); });
  hands();
  machine.tell("setting");

  // links to a task, a door, a comparison or a control are links into the machine
  const into = ["task", "door", "compare", "hold", "at"].some((k) => query.has(k)), known = (w) => (WAYS.includes(w) ? w : null);
  const first = !READY ? "watch" : known(query.get("way")) || (into ? "watch" : known(chosen()) || "bench");
  page.still = query.has("at");
  edge($("flight"), $("panel"), () => { stage?.layout(); page.stale = page.ended = true; });
  sizes($("flight"), { name: "simulator", put: $("corner") });
  new ResizeObserver(() => { stage?.layout(); page.stale = page.ended = true; }).observe($("flight"));

  const wish = query.get("task");
  if (Object.hasOwn(TASKS, wish)) { task = TASKS[wish]; $("task").hidden = false; }
  const asked = query.get("at") ?? query.get("z"), hold = query.get("hold"), screen = query.get("screen");
  turnTo(page.phase);
  go(0);
  if (task) { page.touched = true; look(task[2]); } else if (hold && machine.strengths[hold]) { page.touched = true; look(/^(charge|laser|work|gun_|Gun)/.test(hold) ? "Gun" : hold.split("_")[0], hold); }
  else if (asked !== null && Number.isFinite(Number(asked))) { page.touched = true; go(Number(asked)); }
  else if (screen && machine.data.where[screen]) { page.touched = true; look(screen); }
  else if (calm) { look(FIRST); invite(true); } else fly(true);
  const compare = query.get("compare"), wanted = compare !== null || query.has("runs") ? "compare" : query.get("door");
  if (compare) doors.Compare.first(compare);
  const open = [...$("doors").children].find((b) => b.textContent.toLowerCase() === wanted);
  if (open) door(open.textContent);
  ways = views($("ways"), { here: "watch", place: () => (page.touched ? page.z : null), stay: (id) => { if (READY && id === "bench" || id === "watch" || id === "show" || id === "analyse") { page.still = false; show(id); return true; } return false; } });
  show(first);
  if (page.way === "bench") { fly(false); go(machine.end); }
  page.ready = page.ended = true;
  $("flight").classList.add("ready");
  requestAnimationFrame(frame);
}
begin().catch((e) => { console.error(e); $("work").hidden = false; put($("work"), `The simulator did not start: ${e.message}`); });
