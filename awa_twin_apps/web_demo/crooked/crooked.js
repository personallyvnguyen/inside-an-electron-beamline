// A crooked machine: the three things an operator does, in their order, on a machine whose faults nobody knows (hidden.js). One sees
// only the screens. At the end: where the parts really were, and how near one came. `?machine=7` is the same machine for everybody.
import { Cma } from "../simulator/bench/cma.js";
import { Glow, reach } from "../simulator/bench/glow.js";
import { EDGE_MM } from "../screen.js";
import { Crooked, SCREENS } from "./hidden.js";

const $ = (id) => document.getElementById(id), make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; }, put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const mm = (v) => (v < 0.995 ? v.toFixed(2) : v < 9.95 ? v.toFixed(1) : v.toFixed(0)), minus = (v) => String(v).replace("-", "\u2212");
const STEER = 0.3, STRONG = 6; // how far the steering magnets go [T mm], and the four-pole magnets [1/m2]
const SCAN = [-2, -1, 0, 1, 2]; // DQ4's strengths while it is scanned
const NEAR = 3, STILL = 0.4, SMALL = 0.6, FOUND = 0.2; // the goals [mm]; the smallest size our own search found on twelve such machines
const STEERERS = [["DT1", "before YAG1"], ["DT4", "before YAG2"], ["DT7", "before YAG4"], ["DT8", "behind YAG4"]], QUADS = ["DQ4", "DQ5", "DQ6", "DQ7"];
const SAY = ["Bring the beam to the middle of the last screen. Work from the first screen to the last.", "DQ4 is being scanned. Steer until the spot stands still: then the beam goes through its middle.", "Squeeze the spot under 0.6 mm both ways. Each magnet squeezes one way and widens the other.", "This is what was hidden."];

const DARK = "#101614"; // beside a screen a camera sees nothing

const page = window.crooked = { task: -1, set: {}, beam: null, frames: null, done: [], ready: false };
let game;
const wall = SCREENS.map((s) => { const canvas = make("canvas"); canvas.setAttribute("role", "img"); $("wall").append(make("figure", {}, canvas, make("figcaption", { textContent: s }))); return { s, canvas, glow: new Glow(canvas, { cross: true, edge: EDGE_MM, beyond: DARK }) }; });
const close = { canvas: $("close").querySelector("canvas"), half: 0 };
close.glow = new Glow(close.canvas, { cross: true, edge: EDGE_MM, beyond: DARK });

// --- the magnets' controls

const knob = (n, u) => `${n}_strength_${u}`, get = (k) => page.set[k] || 0;
function turn(values) { Object.assign(page.set, values); show(); ask(); }
const limit = (v, most) => Math.min(most, Math.max(-most, Number(v.toFixed(4))));

// A steering magnet as a field: the point goes where the beam is pushed. A positive x kick pushes to the left
function pad([name, where]) {
  const dot = make("i"), field = make("button", { type: "button", className: "pad" }, dot), says = make("span");
  let from = null;
  const by = (dx, dy) => turn({ [knob(name, "x")]: limit(get(knob(name, "x")) - dx, STEER), [knob(name, "y")]: limit(get(knob(name, "y")) + dy, STEER) });
  field.addEventListener("pointerdown", (e) => { from = [e.clientX, e.clientY]; field.setPointerCapture(e.pointerId); });
  field.addEventListener("pointermove", (e) => { if (!from) return; const k = 2 * STEER / field.clientWidth * (e.shiftKey ? 0.1 : 1); by((e.clientX - from[0]) * k, (from[1] - e.clientY) * k); from = [e.clientX, e.clientY]; });
  for (const n of ["pointerup", "pointercancel"]) field.addEventListener(n, () => { from = null; });
  field.addEventListener("keydown", (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (d) { e.preventDefault(); const s = e.shiftKey ? 0.03 : 0.003; by(d[0] * s, d[1] * s); } });
  return { e: make("div", { className: "hand" }, make("b", { textContent: name }), says, field), show() { const [x, y] = ["x", "y"].map((u) => get(knob(name, u))); field.style.setProperty("--x", 0.5 - x / STEER / 2); field.style.setProperty("--y", 0.5 - y / STEER / 2); put(says, where); field.setAttribute("aria-label", `Steering magnet ${name}: ${minus(x.toFixed(3))} sideways, ${minus(y.toFixed(3))} up, T mm. Arrow keys`); } };
}
function slide(name) {
  const k = `${name}_K1`, input = make("input", { type: "range", min: -STRONG, max: STRONG, step: 0.05 }), says = make("span");
  input.setAttribute("aria-label", `Four-pole magnet ${name}`);
  input.addEventListener("input", () => turn({ [k]: Number(input.value) }));
  return { e: make("div", { className: "hand" }, make("b", { textContent: name }), input, says), show() { if (Number(input.value) !== get(k)) input.value = get(k); put(says, `${minus(get(k).toFixed(1))} 1/m\u00b2`); } };
}
let hands = [];
function show() { for (const h of hands) h.show(); }

// --- the beam: one run at a time, the newest wish next

async function ask() {
  page.wish = true;
  if (page.busy) return;
  page.busy = true;
  try {
    while (page.wish) {
      page.wish = false;
      const set = { ...page.set }, task = page.task;
      if (task === 1) { const frames = []; for (const k of SCAN) { frames.push(await game.run({ ...set, DQ4_K1: k })); if (page.wish && page.frames) break; } if (frames.length === SCAN.length && task === page.task) { page.frames = frames; page.beam = frames[2]; judge(); } } else { const b = await game.run(set); if (task === page.task) { page.beam = b; page.frames = null; draw(); judge(); } }
    }
  } catch (e) { console.error(e); put($("result"), "This could not be computed."); }
  page.busy = false;
}

// --- what one sees

function draw(b = page.beam, soft = false) {
  if (!b) return;
  for (const w of wall) { const p = b[w.s]; w.glow.draw(p.x, p.y, { mid: [0, 0], half: [EDGE_MM * 1.06, EDGE_MM * 1.06] }, [], soft); w.canvas.setAttribute("aria-label", `${w.s}: ${p.on < 0.02 ? "nothing to be seen" : `a spot ${mm(Math.hypot(p.mx, p.my))} mm from the middle`}`); }
  if (page.task < 1 || page.task > 2) return;
  const p = b.YAG7, all = page.frames || [b], mid = page.task === 1 ? [0, 1].map((i) => all.reduce((s, f) => s + (i ? f.YAG7.my : f.YAG7.mx), 0) / all.length) : [p.mx, p.my];
  const need = page.task === 1 ? Math.max(...all.map((f) => Math.hypot(f.YAG7.mx - mid[0], f.YAG7.my - mid[1]) + 2.2 * Math.max(f.YAG7.sx, f.YAG7.sy))) : Math.max(1.5, 2.8 * Math.max(p.sx, p.sy));
  close.half = reach(need, close.half, false);
  close.glow.draw(p.x, p.y, { mid, half: [close.half, close.half] }, [], soft);
  const bar = [0.2, 0.5, 1, 2, 5, 10].filter((v) => v < 0.8 * close.half).pop() || 0.2, e = $("close").querySelector(".bar");
  put(e, `${bar} mm`); e.style.width = `${50 * bar / close.half}%`;
  if (page.task === 1 && page.frames) trail(mid);
}
// The way of the spot's middle during the scan
function trail(mid) {
  const c = close.canvas.getContext("2d"), w = close.canvas.width, X = (v) => w / 2 * (1 + (v - mid[0]) / close.half), Y = (v) => w / 2 * (1 - (v - mid[1]) / close.half);
  c.strokeStyle = "#f2f5f1"; c.fillStyle = "#f2f5f1"; c.lineWidth = Math.max(1.5, w / 260); c.beginPath();
  for (const f of page.frames) c.lineTo(X(f.YAG7.mx), Y(f.YAG7.my));
  c.stroke();
  for (const f of page.frames) { c.beginPath(); c.arc(X(f.YAG7.mx), Y(f.YAG7.my), w / 110, 0, 7); c.fill(); }
}
// While the magnet is scanned the spot goes there and back
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
setInterval(() => { if (page.task !== 1 || !page.frames || document.hidden) return; const n = page.tick = ((page.tick || 0) + 1) % 8; draw(page.frames[calm ? 2 : n < 5 ? n : 8 - n]); }, 170);

// --- the goals

const moved = () => { const f = page.frames; return Math.max(...f.map((a) => Math.max(...f.map((b) => Math.hypot(a.YAG7.mx - b.YAG7.mx, a.YAG7.my - b.YAG7.my))))); };
function judge() {
  const p = page.beam.YAG7;
  let text = "", good = false;
  if (page.task === 0) {
    const first = SCREENS.find((s) => page.beam[s].on < 0.5), far = Math.hypot(p.mx, p.my);
    good = !first && p.on > 0.99 && far < NEAR;
    text = first ? `${page.beam[first].on < 0.02 ? "Nothing arrives at" : "Most of the beam misses"} ${first}.` : `At the last screen, ${mm(far)} mm from its middle.`;
  } else if (page.task === 1) { const m = moved(); good = m < STILL && p.on > 0.99; text = `The spot moves by ${mm(m)} mm.${good ? " It stands still." : ""}`; } else { good = p.sx < SMALL && p.sy < SMALL && p.on > 0.99; text = p.on < 0.99 ? "Part of the beam is off the screen." : `${mm(p.sx)} \u00d7 ${mm(p.sy)} mm.`; }
  put($("result"), text);
  $("next").disabled = !good;
  page.good = good;
}

function begin(task) {
  page.task = task;
  page.good = false;
  $("crooked").dataset.task = task;
  [...$("tasks").children].forEach((e, i) => { e.className = i === task ? "now" : i < task ? "done" : ""; });
  put($("say"), SAY[task]);
  $("close").hidden = task < 1;
  $("end").hidden = task < 3;
  $("next").disabled = true;
  put($("next"), "Next"); put($("help"), "Show me");
  hands = task === 0 ? STEERERS.map(pad) : task === 1 ? [pad(STEERERS[3])] : task === 2 ? QUADS.map(slide) : [];
  $("hands").replaceChildren(...hands.map((h) => h.e));
  close.half = 0;
  page.frames = null;
  show();
  if (task === 3) finish(); else { put($("close").querySelector("figcaption"), "YAG7"); ask(); }
}
$("next").addEventListener("click", async () => {
  if (page.task === 3) { location.search = `?machine=${1 + Math.floor(999 * Math.random())}`; return; }
  if (page.task === 0) page.before = Math.hypot(...game.past(page.beam, "DQ4"));
  if (page.task === 1) page.after = Math.hypot(...game.past(page.beam, "DQ4"));
  begin(page.task + 1);
});

// --- "Show me": the same three things done by a program that also sees only the screens

const idle = () => new Promise((ok) => { const f = () => (page.busy ? setTimeout(f, 30) : ok()); f(); });
async function glide(values) { const from = { ...page.set }, began = performance.now(); for (let t = 0; t < 1;) { t = calm ? 1 : Math.min(1, (performance.now() - began) / 700); turn(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, (from[k] || 0) + (v - (from[k] || 0)) * t]))); await new Promise(requestAnimationFrame); } await idle(); }
async function steer(name, see) {
  const keys = ["x", "y"].map((u) => knob(name, u)), a = await see(page.set), b = await see({ ...page.set, [keys[0]]: get(keys[0]) + 0.03, [keys[1]]: get(keys[1]) + 0.03 });
  await glide(Object.fromEntries(keys.map((k, i) => [k, limit(get(k) - 0.03 * a[i] / (b[i] - a[i]), STEER)])));
}
$("help").addEventListener("click", async () => {
  if (page.task === 3) { page.set = {}; begin(0); return; }
  $("help").disabled = true;
  await idle();
  const at = (s) => async (set) => { const b = (await game.run(set))[s]; return [b.mx, b.my]; };
  if (page.task === 0) { for (const [n, s] of [["DT1", "YAG2"], ["DT4", "YAG4"], ["DT7", "YAG7"], ["DT1", "YAG2"], ["DT4", "YAG4"], ["DT7", "YAG7"]]) await steer(n, at(s)); } else if (page.task === 1) {
    const walk = async (set) => { const [a, b] = [await game.run({ ...set, DQ4_K1: -2 }), await game.run({ ...set, DQ4_K1: 2 })]; return [b.YAG7.mx - a.YAG7.mx, b.YAG7.my - a.YAG7.my]; };
    await steer("DT8", walk); await steer("DT8", walk);
  } else {
    const cma = new Cma(QUADS.map(() => 0.5), 0.2, 3), of = (x) => Object.fromEntries(QUADS.map((n, i) => [`${n}_K1`, limit(2 * STRONG * x[i] - STRONG, STRONG)]));
    let best = { f: Infinity };
    for (let i = 0; i < 18; i++) { const points = cma.ask(); for (const q of points) { const s = (await game.run({ ...page.set, ...of(q.x) })).YAG7; q.f = s.on < 0.99 ? 99 : Math.max(s.sx, s.sy); if (q.f < best.f) best = { f: q.f, x: q.x }; } cma.tell(points); put($("result"), `Looking: ${mm(best.f)} mm.`); }
    await glide(of(best.x));
  }
  $("help").disabled = false;
});

// --- the end: the faults, the beam's way between them, and the marks

async function finish() {
  $("end").hidden = false; $("next").disabled = false; $("help").disabled = false;
  put($("next"), "Another machine"); put($("help"), "This one again"); put($("result"), "");
  const b = page.beam, p = b.YAG7, { away } = game, big = Object.entries(away.parts).map(([n, q]) => [n, Math.hypot(q.dx_mm, q.dy_mm)]).sort((x, y) => y[1] - x[1]).slice(0, 3);
  const straight = await game.run(page.set, { straight: true }), li = (t, ...x) => make("li", {}, make("b", { textContent: t }), ...x);
  $("end").querySelector("ul").replaceChildren(
    li(`${Math.round(100 * p.on)} % on the last screen`, `${mm(Math.hypot(p.mx, p.my))} mm from its middle`),
    li(`${mm(page.after)} mm beside the middle of DQ4`, `${mm(page.before)} mm before you centred it`),
    li(`${mm(p.sx)} \u00d7 ${mm(p.sy)} mm`, `${mm(straight.YAG7.sx)} \u00d7 ${mm(straight.YAG7.sy)} mm on a straight machine; our search found ${FOUND} mm`),
    li("The largest faults", `${big.map(([n, v]) => `${n} ${mm(v)} mm`).join(", ")}; the laser ${mm(Math.hypot(...away.laser))} mm`));
  page.path = b.line;
  reveal();
}
function reveal() {
  const c = $("end").querySelector("canvas"), r = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight, { away } = game;
  if (!W || !H || !page.path) return;
  c.width = W * r; c.height = H * r;
  const g = c.getContext("2d"), css = getComputedStyle(c), color = (n) => css.getPropertyValue(n).trim(), PAINT = { solenoid: "--solenoid", cavity: "--copper", quadrupole: "--quadrupole" }, X = (z) => 8 + z / 17.7927 * (W - 16);
  g.scale(r, r); Direction.canvas(g, W); g.font = `${W < 500 ? 14 : 16}px ${css.fontFamily}`;
  [["Seen from above", "x", "dx_mm", 0], ["Seen from the side", "y", "dy_mm", 1]].forEach(([name, u, d, i]) => {
    const top = i * H / 2 + 24, h = H / 2 - 34, mid = top + h / 2, most = Math.max(3, ...page.path[u].map(Math.abs)) * 1.1, up = i ? 1 : Direction.say(-1, 1), Y = (v) => mid - up * v / most * h / 2; // seen from above with the beam to the left, the other side is up
    g.fillStyle = color("--ink-2"); g.textAlign = "left"; g.fillText(`${name}, ${mm(most)} mm${W < 500 ? "" : " up and down"}. ${i ? "Lines: each part's middle" : "Green: your beam"}`, 8, top - 8);
    g.strokeStyle = color("--edge"); g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(0), mid); g.lineTo(X(17.7927), mid); g.stroke(); g.setLineDash([]);
    for (const e of Runs.index.elements) {
      const off = away.parts[e.name], w = Math.max(5, X(e.width_m) - 8);
      if (e.kind === "screen") { g.strokeStyle = color("--slot"); g.beginPath(); g.moveTo(X(e.z_m), top); g.lineTo(X(e.z_m), top + h); g.stroke(); continue; }
      if (!off || !PAINT[e.kind]) continue;
      // the part, moved as it really is, with its own middle as a line
      g.fillStyle = color(PAINT[e.kind]); g.globalAlpha = 0.5; const t = Math.min(h * 0.3, 44); g.fillRect(X(e.z_m) - w / 2, Y(off[d]) - t / 2, w, t); g.globalAlpha = 1;
      g.strokeStyle = color("--ink"); g.lineWidth = 2; g.beginPath(); g.moveTo(X(e.z_m) - w / 2, Y(off[d])); g.lineTo(X(e.z_m) + w / 2, Y(off[d])); g.stroke();
      if (e.name === "DQ4" || e.name === "SolM") { g.fillStyle = color("--ink"); g.textAlign = "center"; g.fillText(e.name, X(e.z_m), Y(off[d]) + (up * off[d] > 0 ? -t / 2 - 5 : t / 2 + 16)); }
    }
    g.strokeStyle = color("--glow"); g.lineWidth = 2.5; g.beginPath(); page.path.z.forEach((z, j) => { const v = page.path[u][j]; if (v === v) g.lineTo(X(z), Y(v)); }); g.stroke();
  });
}
new ResizeObserver(() => { for (const w of wall) w.glow.show(); if (page.task === 3) reveal(); else draw(); }).observe($("crooked"));
document.addEventListener("mode", () => page.task === 3 && reveal());

(async () => {
  Runs.root = "../";
  const [live] = await Promise.all([import("../live/live.js"), Runs.open()]), asked = Number(new URLSearchParams(location.search).get("machine")), number = Number.isInteger(asked) && asked > 0 ? asked : 1 + Math.floor(999 * Math.random());
  history.replaceState(null, "", `?machine=${number}`);
  put($("which"), `Machine ${number}`);
  game = page.game = await new Crooked(live, number, matchMedia("(pointer: coarse)").matches ? 500 : 1000).begin();
  begin(0);
  page.ready = true;
})().catch((e) => { console.error(e); put($("say"), "The machine did not start."); });
