// The workbench: the table of settings, everything that comes out of them, and the list of runs, on one screen. ../flight.js
// calls mount() once, with an empty box over the window below the head, and the state it shares with Watch (`shared` there).
// This file holds the state of the page and hands each beam to its views; engine.js computes, the other files draw.
export const READY = true; // the switch "Workbench" opens this page; false: the older simulator

import { SCREENS } from "./beam.js";
import { Engine, LEVELS } from "./engine.js";
import { Large } from "./large.js";
import { KINDS, Line } from "./line.js";
import { begins, menu, saves } from "./menus.js";
import { Numbers } from "./numbers.js";
import { Pictures, shapesOf } from "./pictures.js";
import { RunList } from "./runs.js";
import { Spaces } from "./space.js";
import { Table } from "./table.js";
import { today } from "./today.js";
import { NUMBERS, brief, make, nameOf, put, withUnit } from "./words.js";
import "../../cloud.js"; // Spot draws its dots with it

const FRAME = `
  <aside class="settings" aria-label="Settings">
    <div class="tools"><input type="search" class="find" placeholder="Find a setting" aria-label="Find a setting" autocomplete="off" spellcheck="false">
      <button type="button" class="undo" title="Undo"><svg viewBox="0 0 20 20"><path d="M8 4 3.5 8.5 8 13M4 8.5h8a4.5 4.5 0 0 1 0 9h-2"/></svg></button><button type="button" class="redo" title="Do it again"><svg viewBox="0 0 20 20"><path d="m12 4 4.5 4.5L12 13M16 8.5H8a4.5 4.5 0 0 0 0 9h2"/></svg></button></div>
    <div class="tools two"><span class="holds"><button type="button" class="begin">Begin with</button></span><button type="button" class="only" aria-pressed="false">Only changed</button><button type="button" class="home">Back to today</button></div>
    <div class="columns" aria-hidden="true"><span>Setting</span><span>Value</span><span></span><span>Today</span></div>
    <div class="table"></div>
    <div class="about"></div>
  </aside>
  <section class="results" aria-label="Results">
    <div class="tools"><p class="sure" role="status"><i></i><i></i><i></i><i></i><span></span></p><label class="push" title="The digital twin leaves this push out behind YAG4. With it every change is computed anew."><input type="checkbox"> Push between electrons after YAG4</label><button type="button" class="fit" aria-pressed="false" title="Each picture at its own scale, or all at one">Fit each picture</button><span class="holds"><button type="button" class="save">Save and share</button></span></div>
    <div class="six"></div>
    <div class="along"><div class="kinds tabs" role="group" aria-label="What is shown along the line"></div></div>
    <div class="more"><div class="numbers"></div><div class="spaces"></div></div>
    <div class="large" hidden></div>
  </section>
  <section class="runs" aria-label="Runs"><div class="tools"><h2>Runs</h2><p class="hint"></p><button type="button" class="clear">Clear unnamed</button></div><div class="list" role="group" aria-label="Every run"></div></section>
  <div class="tabs sides" role="group" aria-label="Settings or results"><button type="button" data-side="settings" aria-pressed="true">Settings</button><button type="button" data-side="results" aria-pressed="false">Results</button></div>`;

export function mount(box, shared) {
  const machine = shared.machine, wb = make("div", { className: "wb" });
  wb.innerHTML = FRAME;
  wb.dataset.side = "settings";
  box.append(wb);
  const $ = (s) => wb.querySelector(s);
  const page = window.workbench = { ready: false, picked: "YAG7", beam: null, trail: [], at: -1, times: [], push: Boolean(Setting.live.push) };
  const values = () => Object.fromEntries(Setting.changes().map((k) => [k, Setting.get(k)]));
  let start = null; // today's beam: {stats, shape, line}

  // --- the views
  const table = new Table($(".table"), { turn, back: (k) => { delete Setting.values[Setting.steeringOf(k)]; turn(k, Setting.start(k), false); }, add: (set, what) => many(set, what, page.push, true), paste: (text) => { try { const r = Files.read(text); many(r.values, `Loaded from ${r.from}`); } catch (e) { say(e.message); } }, tell, point: (k) => line.mark(k ? partOf(k) : null) });
  const pictures = new Pictures($(".six"), { pick, large: (s) => { pick(s); large.show("beam"); } });
  const line = new Line($(".along"), { on: { part: (n) => { side("settings"); table.go({ Gun: "Gun_P_actual" }[n] || Object.keys(Runs.index.knobs).find((k) => k.startsWith(`${n}_`))); } }, ties: () => { const left = $(".along").getBoundingClientRect().left; return innerWidth < 861 ? [] : pictures.all.map((p) => { const r = p.figure.getBoundingClientRect(); return r.width ? r.left + r.width / 2 - left : undefined; }); } });
  const spaces = new Spaces($(".spaces"), { large: (i) => large.show(i) });
  const numbers = new Numbers($(".numbers"));
  const large = new Large($(".large"), { pick, changed: () => wb.classList.toggle("looks", large.open) });
  const list = new RunList($(".list"), { go: back, over: paint, link });
  list.open();
  const kinds = $(".kinds");
  KINDS.forEach(([name, , unit], i) => { const b = make("button", { type: "button", textContent: name, title: unit }); b.setAttribute("aria-pressed", String(!i)); b.addEventListener("click", () => { line.kind = i; for (const x of kinds.children) x.setAttribute("aria-pressed", String(x === b)); paint(); }); kinds.append(b); });

  // --- the engine
  const engine = new Engine();
  engine.show = (beam, how) => {
    const better = page.beam && how.ms > 60 && !how.moving;
    page.beam = beam;
    page.how = how;
    if (!how.moving) { note(beam); if (page.wished) page.times.push({ level: beam.level, ms: Math.round(performance.now() - page.wished) }); }
    paint({ soft: better });
    sure();
  };
  engine.work = (part) => { page.part = part; sure(); };
  engine.fail = (e) => say(`This setting could not be computed: ${e.message}`);

  // Every change goes through here. `moving`: while a number is scrubbed; "steps": the arrow keys, one line for all of them
  function turn(k, v, moving) {
    const no = Setting.known(k) ? Setting.refused(k, v) : "There is no such setting.";
    if (no) { say(`${nameOf(k)}: ${no}`); return false; }
    page.wished = performance.now();
    machine.turn(k, v, true);
    clearTimeout(page.late);
    if (moving === "steps") { ask(true); page.late = setTimeout(settle, 350); } else if (moving) later(); else settle();
    return true;
  }
  function later() { if (page.waits) return; page.waits = requestAnimationFrame(() => { page.waits = 0; ask(true); }); }
  // Several at once, in place of the present setting or, with `more`, added to it
  function many(set, what, push = page.push, more = false) {
    page.wished = performance.now();
    page.push = push;
    if (!more) Setting.reset();
    for (const [k, v] of Object.entries(set)) Setting.set(k, v, true);
    settle(what);
  }
  function ask(moving) { table.show(); slide(); engine.ask(Setting.state(), { moving, push: page.push }); }
  function settle(what) {
    cancelAnimationFrame(page.waits); page.waits = 0;
    clearTimeout(page.late);
    const now = values(), known = list.find(now, page.push), run = known || list.add({ values: now, push: page.push, name: typeof what === "string" && Object.keys(now).length ? what : "" });
    if (list.now && list.now !== run && list.now.level < 3) owe(list.now);
    if (list.now !== run) { page.last = list.now; page.trail = [...page.trail.slice(0, page.at + 1), run.id]; page.at = page.trail.length - 1; }
    list.now = run;
    if (page.push !== Setting.live.push) { Setting.live.push = page.push; machine.tell("setting"); }
    $(".push input").checked = page.push;
    ask(false);
    list.show();
    buttons();
  }
  // A line left behind before 2,000 particles were through gets them when there is time
  function owe(run) {
    const v = stateOf(run.values);
    if (!engine.fill.some((w) => w.run === run)) engine.fill.push({ run, values: v, push: run.push, done: (beam) => { list.better(run, beam, shapesOf(beam), small(beam)); list.show(); } });
  }
  function note(beam) {
    const run = list.now;
    if (!run) return;
    list.better(run, beam, shapesOf(beam), small(beam));
    list.show();
  }
  // A run of the list, or a step back or forth
  function back(run, trail = true) {
    if (!run || run === list.now) return;
    page.wished = performance.now();
    Setting.reset();
    Object.assign(Setting.values, run.values);
    machine.tell("setting");
    page.push = run.push;
    if (trail) settle();
    else {
      page.last = list.now; list.now = run; Setting.live.push = page.push; $(".push input").checked = page.push;
      ask(false); list.show(); buttons();
    }
  }
  function step(way) {
    const id = page.trail[page.at + way], run = list.runs.find((r) => r.id === id);
    if (!run) return;
    page.at += way;
    back(run, false);
  }

  // --- drawing
  function pick(s) { page.picked = s; list.picked = s; list.show(); paint({ soft: true }); }
  function paint({ soft = false } = {}) {
    const { beam } = page;
    if (!beam) return;
    const over = list.over(), ink = [{ shape: start.shape, line: start.line, color: "#93a19a", dash: [3, 3] }, ...over], at = { picked: page.picked, moving: Boolean(page.how?.moving), soft };
    // today's outline only when something differs from it
    const outlines = Setting.changes().length || page.push ? ink : over;
    pictures.show(beam, { ...at, over: outlines });
    line.show(beam, { ...at, over: outlines });
    spaces.show(beam, { ...at, over: outlines });
    // while a number is scrubbed, the run before is the one it is scrubbed from
    const before = page.how?.moving ? list.now : list.runs.find((r) => r.id === list.now?.before);
    numbers.show(beam, { picked: page.picked, today: start.stats, before: before?.stats });
    large.take(beam, page.picked, outlines);
    put($(".hint"), over.length ? `${over.length === 1 ? "The ticked run is" : "The ticked runs are"} drawn over the present one as ${over.length === 1 ? "a coloured line" : "coloured lines"}.` : "Press a run to return to it. Tick runs to lay them over each other.");
    if (soft) glide();
  }
  function glide() { if (page.glides) return; const f = (now) => { const more = [pictures.tick(now), line.tick(), spaces.tick(now)].some(Boolean); page.glides = more ? requestAnimationFrame(f) : 0; }; page.glides = requestAnimationFrame(f); }
  function sure() {
    const { beam } = page, e = $(".sure");
    if (!beam) return;
    [...e.querySelectorAll("i")].forEach((x, i) => { x.classList.toggle("on", i < beam.level); x.style.setProperty("--part", !page.how?.moving && page.part && i === beam.level ? page.part : 0); });
    put(e.querySelector("span"), LEVELS[beam.level].name + (beam.level > 1 && beam.seconds ? `, ${beam.seconds.toFixed(1)} s` : ""));
    e.title = beam.level === 1 ? `A small trained model's estimate of the change${beam.unsure ? ", and it is unsure here" : ""}. The computed answer follows.` : "Computed in your browser by Pocketbeam, our own small tracker, not measured. Before 27 December's version it stayed within 6 % of RF-Track in size and 7 % in emittance in 95 of 100 comparisons with 2,000 particles; the new version is being compared.";
  }
  const thumb = make("canvas", { width: 48, height: 48 });
  // The beam on the last screen, all runs at one scale, 20 mm across
  function small(beam) {
    const c = thumb.getContext("2d"), q = beam.screens.YAG7, n = q.x.length, im = c.createImageData(48, 48), f = new Float32Array(48 * 48);
    for (let i = 0; i < n; i++) { const a = Math.floor(24 + q.x[i] * 2.4), b = Math.floor(24 - q.y[i] * 2.4); if (a >= 0 && a < 48 && b >= 0 && b < 48) f[b * 48 + a]++; }
    const g = blur(blur(f, 48, 48, 1.1, true), 48, 48, 1.1, false), top = g.reduce((a, b) => Math.max(a, b), 0) || 1, o = new Uint32Array(im.data.buffer);
    for (let i = 0; i < g.length; i++) o[i] = SHADES[Math.round(g[i] / top * (SHADES.length - 1))];
    c.putImageData(im, 0, 0);
    return thumb.toDataURL("image/png");
  }

  // --- words and buttons
  function tell(k) {
    const n = k.replace(".steering", ""), a = Setting.about(n), s = Settings.list[n], e = $(".about");
    if (e.dataset.of === n) return;
    e.dataset.of = n;
    const steer = Setting.isKick(n) && make("label", {}, "Steering part ", make("input", { type: "text", inputMode: "decimal", value: Setting.typed(Setting.get(Setting.steeringOf(n))) }), ` ${a.unit}, added to it`);
    if (steer) steer.querySelector("input").addEventListener("change", (ev) => { const v = Number(ev.target.value.replace(",", ".")); if (Number.isFinite(v)) turn(Setting.steeringOf(n), v, false); });
    // one slider, for the setting in hand: everything at the right follows while it moves
    page.slider = make("input", { type: "range", className: "slider", min: a.lo, max: a.hi, step: Setting.step(n) / 5 });
    page.slider.setAttribute("aria-label", nameOf(n));
    page.slider.addEventListener("input", (ev) => turn(n, Setting.clean(Number(ev.target.value)), true));
    page.slider.addEventListener("change", (ev) => turn(n, Setting.clean(Number(ev.target.value)), false));
    e.replaceChildren(make("p", { className: "hand" }, make("b", { textContent: nameOf(n) }), make("output")), page.slider, make("p", { textContent: s.plain }), steer || make("p", { className: "usual" }, `Usual: ${brief(a.lo)} to ${withUnit(n, a.hi)}. An arrow key changes it by ${brief(Setting.step(n))}.`, ...(a.part ? [" ", make("a", { href: Setting.source(a.part), textContent: "In the lattice" })] : [])));
    slide();
  }
  function slide() {
    const n = $(".about").dataset.of, e = page.slider;
    if (!n || !e) return;
    const v = Setting.get(n);
    if (Number(e.value) !== v) e.value = v;
    put($(".about output"), withUnit(n, v));
  }
  function say(text) { const e = $(".about"); delete e.dataset.of; e.replaceChildren(make("p", { className: "no", role: "alert", textContent: text })); }
  function buttons() {
    const n = Setting.changes().length;
    $(".undo").disabled = page.at < 1;
    $(".redo").disabled = page.at >= page.trail.length - 1;
    $(".home").disabled = !n && !page.push;
    put($(".home"), n ? `Back to today (${n})` : "Back to today");
  }
  function side(name) { wb.dataset.side = name; for (const b of $(".sides").children) b.setAttribute("aria-pressed", String(b.dataset.side === name)); if (name === "results") { pictures.again(); line.paint(); spaces.again(); } }
  async function link(run, button) {
    const q = new URLSearchParams();
    if (run) { for (const [k, v] of Object.entries(run.values)) q.set(k, Setting.clean(v)); if (run.push) q.set("push", "all"); } else Setting.write(q);
    const text = `${location.origin}${location.pathname}?${q}`, target = button.querySelector("b") || button, name = target.textContent;
    let told = "Copied";
    try { await navigator.clipboard.writeText(text); } catch { const t = make("textarea", { value: text }); t.style.cssText = "position:fixed;opacity:0"; document.body.append(t); t.select(); if (!document.execCommand("copy")) told = "Copy the address"; t.remove(); }
    target.textContent = told;
    setTimeout(() => { target.textContent = name; }, 1500);
  }
  menu($(".begin"), begins({ many }));
  menu($(".save"), saves({
    many, link, screen: () => page.picked, csv: () => list.csv(),
    json: () => Files.json({ at: { stats: 1, many: true, state: Setting.state() } }, { particles: page.beam.count, numbers: Object.fromEntries(SCREENS.map((s) => [s, Object.fromEntries(NUMBERS.map(([k]) => [k, page.beam.stats[s][k]]))])) }),
    control: async () => { await Control.open(); return Control.csv(Setting.values, location.href); },
    particles: () => { const q = page.beam.screens[page.picked]; return Files.particles({ screens: { at: { x: q.x, y: q.y, xp_mrad: q.xp, yp_mrad: q.yp, t_ps: q.dt, k_kev: q.dk } } }, "at"); },
  }));
  $(".find").addEventListener("input", (e) => table.lay({ find: e.target.value.trim() }));
  $(".find").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); table.rows.find((r) => r.row.offsetParent)?.value.focus(); } });
  $(".only").addEventListener("click", (e) => { const on = !table.only; e.currentTarget.setAttribute("aria-pressed", String(on)); table.lay({ only: on }); });
  $(".home").addEventListener("click", () => many({}, "Today's setting", false));
  $(".undo").addEventListener("click", () => step(-1));
  $(".redo").addEventListener("click", () => step(1));
  $(".fit").addEventListener("click", (e) => { pictures.fitted = !pictures.fitted; for (const p of pictures.all) p.half = 0; e.currentTarget.setAttribute("aria-pressed", String(pictures.fitted)); paint({ soft: true }); });
  $(".push input").addEventListener("change", (e) => { page.wished = performance.now(); page.push = e.target.checked; settle(); });
  $(".clear").addEventListener("click", () => list.clear());
  for (const b of $(".sides").children) b.addEventListener("click", () => side(b.dataset.side));
  const keys = (e) => {
    if (box.hidden) return;
    const typing = e.target.matches?.("input:not([type=checkbox]), textarea, select"), own = e.target.matches?.(".value");
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && (!typing || own)) { e.preventDefault(); if (own) delete e.target.dataset.typed; step(e.shiftKey ? 1 : -1); return; }
    if (e.key === "Escape" && large.open) { e.preventDefault(); large.shut(); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "/") { e.preventDefault(); $(".find").focus(); }
    if (/^[1-6]$/.test(e.key)) pick(SCREENS[e.key - 1]);
    if (large.open && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); large.next(e.key === "ArrowLeft" ? -1 : 1); }
  };
  document.addEventListener("keydown", keys, true);
  document.addEventListener("mode", () => paint());
  new ResizeObserver(() => { pictures.again(); line.paint(); spaces.again(); large.draw(); }).observe(wb);

  // --- the beginning: today's beam is there at once, stored
  const begin = (async () => {
    const [live, t] = await Promise.all([import("../../live/live.js"), today()]);
    await engine.open(live, t.front, t.ref);
    table.begin(); table.show();
    tell("SolM_current");
    const first = list.find({}, false) || list.add({ values: {}, what: "As it ran on 19 November 2026", from: null });
    list.now = null;
    const beam = engine.whole(t.front, { values: stateOf({}), push: false });
    start = { stats: beam.stats, shape: shapesOf(beam), line: beam.line };
    list.better(first, beam, start.shape, small(beam));
    list.now = first; page.trail = [first.id]; page.at = 0;
    page.beam = beam; page.how = { moving: false };
    paint(); sure(); buttons(); list.show();
    page.ready = true;
    if (Setting.changes().length || page.push) { page.wished = performance.now(); settle(); }
  })().catch((e) => { console.error(e); say(`The workbench did not start: ${e.message}`); });

  return {
    begin,
    show() { machine.rests = true; begin.then(() => { slide(); page.push = Boolean(Setting.live.push); if (page.ready && !list.find(values(), page.push)) settle(); else table.show(); }); },
    hide() { machine.rests = false; machine.ask(false); },
  };
}
const partOf = (k) => (/^(charge|laser|work|gun_|Gun)/.test(k) ? "Gun" : k.split("_")[0]);
// {knob: value} of a run, as the tracker takes it: the grid's settings always, a kick's two parts added
const stateOf = (values) => Setting.state({ ...Runs.start(), ...values });
