"use strict";

// "You run the beamline tonight": one mission at a time (`missions.js`). A change sends a new bunch down the line, and
// the screen, the numbers and the judgement follow when it arrives. Everything comes from `setting()`: the stored run of
// a setting now, a live simulation later.

async function setting(values) {
  const at = Runs.find(values);
  if (!at) throw new Error("this setting was not computed");
  const beam = await Runs.beam(at);
  return { beam, spot: (screen) => spotOf(Runs.stats(at, screen)), at };
}

// what each control is, always beside it: [name, what turning it does, its colour in the machine, its value, its drawing
// in terms.json, its place on the line, what experts call it]
const KNOBS = {
  charge_pC: ["Bunch charge", "To the right: more electrons. They push each other apart harder.", "--glow", (v) => `${(v * 0.0062415).toFixed(1)} billion, ${v} pC`, "charge", "Gun", "how many electrons"],
  SolM_current: ["Focusing coil", "To the right: the ring of wire squeezes harder.", "--solenoid", (v) => `${Math.round(v)} A`, "solenoid", "SolM", "solenoid SolM"],
  DT8_strength_x: ["Steering magnet", "Pushes the whole beam to one side.", "--corrector", (v) => `${v > 0 ? "+" : v < 0 ? "\u2212" : ""}${Math.abs(v)} T\u00b7mm`, "corrector", "DT8", "corrector DT8"],
  DQ4_K1: ["Four-pole magnet", "In from two sides, out on the other two.", "--quadrupole", (v) => `${v > 0 ? "+" : v < 0 ? "\u2212" : ""}${Math.abs(v)} 1/m\u00b2`, "quadrupole", "DQ4", "quadrupole DQ4"],
};
const FLY_S = 1.15, narrow = matchMedia("(max-width: 860px)");
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
// the steps that are done, kept in this browser
const kept = {
  read() { try { return JSON.parse(localStorage.getItem("learn")) || []; } catch { return []; } },
  add(id) { try { localStorage.setItem("learn", JSON.stringify([...new Set([...this.read(), id])])); } catch { /* not kept then */ } },
  clear() { try { localStorage.removeItem("learn"); } catch { /* nothing was kept */ } },
};

let words = {}, light, line, m, now;
// `now`: values, goal (its number), shown (what is on the screen), next (what is on its way), fly [s], tried {measure: [values]}
const turnable = () => (now.goal && m.then) || m.turn;

function begin(id) {
  if (m) { const e = document.querySelector("#desk .after"); if (e) $(m.id).append(e); }
  m = MISSIONS.find((x) => x.id === id);
  now = { values: { ...START, ...m.set }, goal: 0, shown: null, next: null, fly: null, tried: {}, ask: 0, touched: false, pull: false, flash: null };
  $(m.id).classList.remove("won");
  for (const h of $(m.id).querySelectorAll("details")) h.open = false;
  for (const e of document.querySelectorAll("#deeper .lesson")) e.classList.toggle("on", e.id === `deeper-${m.lesson}`);
  goals(); controls(); measures(); says(m.fire ? "The screen is dark. Nothing has been fired yet." : "");
  if (!m.fire) send(false);
  again();
}

// --- from view to view (sheets.js): the seven steps, then the riddles and the rest

let why, restart;

// A lesson's address (words on other pages lead to it) is the step that it belongs to, with the lesson open
function stepOf(id) {
  if (!id.startsWith("deeper-")) return null;
  const has = (x) => x && `deeper-${x.lesson}` === id;
  const step = has(m) && Views.now?.id === m.id ? m : MISSIONS.find(has);
  return step ? $(step.id) : null;
}
const firstOpen = () => $((MISSIONS.find((x) => !kept.read().includes(x.id)) || MISSIONS[0]).id);

function arrive(view, id) {
  const step = MISSIONS.some((x) => x.id === view.id);
  document.body.dataset.at = step ? "step" : "more";
  if (step && (m?.id !== view.id || !id.startsWith("deeper-"))) begin(view.id);
  if (!m) begin(MISSIONS[0].id);
  lesson(id.startsWith("deeper-"));
  why.hidden = !step;
  document.title = `${view.dataset.sheet}: learn by playing`;
  ticks();
}

// The lesson beside the task; on a phone in its place
function lesson(open) {
  document.body.toggleAttribute("data-why", open);
  why.setAttribute("aria-expanded", String(open));
  why.textContent = !open ? "Why?" : narrow.matches ? "Back to the task" : "Close the lesson";
  $("deeper").scrollTop = 0;
  again();
}

// Which steps are done; a step just done invites to the next
function ticks() {
  const done = kept.read();
  for (const a of document.querySelectorAll("#route a:not(.more)")) {
    const is = done.includes(a.hash.slice(1));
    a.classList.toggle("done", is);
    a.setAttribute("aria-label", `${a.textContent.trim().replace(/\s+/g, " ")}${is ? ", done" : ""}`);
  }
  restart.hidden = !done.length;
  Views.next.classList.toggle("main", document.body.dataset.at === "step" && $(m.id).classList.contains("won"));
}

function fromTheStart() {
  kept.clear();
  if (Views.now.id === MISSIONS[0].id) { begin(MISSIONS[0].id); lesson(false); ticks(); } else location.hash = MISSIONS[0].id;
}

function openViews() {
  why = make("button", { type: "button", className: "btn", id: "why" });
  why.setAttribute("aria-controls", "deeper");
  why.addEventListener("click", () => { lesson(!document.body.hasAttribute("data-why")); if (narrow.matches) scrollTo(0, 0); });
  restart = make("button", { type: "button", className: "btn plain", id: "restart", textContent: "Start again", title: "Forget which steps are done and go to step 1" });
  restart.addEventListener("click", fromTheStart);
  // a phone shows the riddle first, and how to read it when asked
  const fold = () => { document.querySelector(".how").open = !narrow.matches; };
  fold();
  narrow.addEventListener("change", () => { fold(); lesson(document.body.hasAttribute("data-why")); });
  Views.open({ find: stepOf, show: arrive, start: firstOpen });
  Views.back.after(make("div", { className: "between" }, why, restart));
}

function goals() {
  document.querySelector(`#${m.id} .goals`).replaceChildren(...m.goals.slice(0, now.goal + 1).map((g, i) => make("li", { textContent: g.say, className: i < now.goal ? "got" : "" })));
}
const says = (t) => { $("says").textContent = t; };

function controls() {
  const box = $("controls");
  if (m.fire) {
    const pull = make("input", { type: "checkbox" }), flash = make("button", { type: "button", className: "btn main flash", textContent: "Flash the laser" });
    pull.addEventListener("change", () => { now.pull = pull.checked; again(); });
    flash.addEventListener("click", () => { now.flash = 0; now.touched = true; if (now.pull) send(true); else { says(""); now.next = null; } again(); });
    box.replaceChildren(drawn("gun", "The gun", "A flash of light on a metal plate, and a field that can pull.", make("label", { className: "switch pull" }, "Pull: radio field in the gun", pull), flash));
    return;
  }
  box.replaceChildren(...turnable().map((k) => {
    const [name, what, , say, term, , expert] = KNOBS[k], xs = Runs.axes()[k], i = make("input", { type: "range", id: `k-${k}`, min: 0, max: xs.length - 1, step: 1, value: xs.indexOf(now.values[k]) }), o = make("output", { id: `k-${k}-now`, textContent: say(now.values[k]) }), l = make("label", { htmlFor: i.id, textContent: expert });
    l.setAttribute("aria-label", name);
    i.setAttribute("aria-valuetext", o.textContent);
    i.addEventListener("input", () => { now.values = { ...now.values, [k]: xs[Number(i.value)] }; o.textContent = say(now.values[k]); i.setAttribute("aria-valuetext", o.textContent); now.touched = true; send(true); });
    const t = make("div", { className: "turn" }, l, o, i);
    return drawn(term, name, what, t);
  }));
}
function drawn(term, name, what, ...rest) {
  const e = make("div", { className: "knob" }), w = words[term]; e.innerHTML = w ? w.drawing : "<svg></svg>";
  e.append(make("p", {}, make("b", { textContent: name }), make("span", { className: "what", textContent: what })), ...rest.map((r) => { r.style.gridColumn = "1 / -1"; return r; }));
  return e;
}

// --- a bunch on its way

async function send(fly) {
  const id = ++now.ask, mission = m;
  let r;
  try { r = await setting(now.values); } catch (e) { says(`This beam did not load. ${e.message}`); return; }
  if (mission !== m || id !== now.ask) return;
  now.next = { ...r, values: now.values, spot: r.spot(m.screen), glow: await glow(r, m.screen) }; now.ways = null;
  if (!fly || !moving) { land(!fly); return; }
  now.fly = 0; now.left = performance.now();
}
async function glow(r, screen) { return (await look(r.at ? valuesAt(r.at) : {}, screen, m.mm, 560)).picture; }
const valuesAt = (at) => { const o = {}; for (const [g, i] of [[Runs.index.zone1, at[0]], [Runs.index.zone2, at[1]]]) { let n = i; for (const [k, xs] of Object.entries(g).reverse()) { o[k] = xs[n % xs.length]; n = Math.floor(n / xs.length); } } return o; };

function land(quiet) {
  if (!now.next) return;
  now.shown = now.next; now.next = null; now.fly = null; now.hit = 1;
  const s = now.shown.spot;
  if (!quiet || !now.touched) for (const [k, x] of Object.entries(MEASURES)) (now.tried[k] ||= []).push(x[2](s));
  measures(); again();
  $("spot").setAttribute("aria-label", `The spot on the screen: ${s.sx.toFixed(2)} mm wide, ${s.sy.toFixed(2)} mm high, ${s.x.toFixed(1)} mm from the middle`);
  if (quiet) return;
  const g = m.goals[now.goal];
  if (!g || !reached(g, s, now.shown.values)) { says(g ? comment(s, g) : ""); return; }
  now.goal++;
  if (now.goal < m.goals.length) { says(m.goals[now.goal].free ? "There it is." : "Yes. Now the next one."); goals(); if (m.then) controls(); measures(); return; }
  goals(); kept.add(m.id); $(m.id).classList.add("won"); ticks();
  says(best(s)); measures();
  // on a phone the words come to where the hand is
  if (narrow.matches) $("says").after(document.querySelector(`#${m.id} .after`));
}

// what changed since the last try, in words
function comment(s, g) {
  const [k] = g.want.find(([n, lo, hi]) => { const v = MEASURES[n][2](s); return v < lo || v > hi; }) || g.want[0], t = now.tried[k] || [], v = t[t.length - 1], was = t[t.length - 2];
  const f = (x) => `${num(k === "x" ? Math.abs(x) : x, MEASURES[k][3])} ${MEASURES[k][1]}`;
  if (k === "pC") return `Only ${f(v)} electrons now. The goal needs more.`;
  if (k === "x") return Math.abs(v) > m.mm ? `Out of the picture: ${f(v)} to the ${v < 0 ? "left" : "right"}.` : `${f(v)} to the ${v < 0 ? "left" : "right"} of the middle.`;
  if (was === undefined || Math.abs(v - was) < 0.005) return `${f(v)}. Not there yet.`;
  return v < was ? `Smaller: ${f(v)}, before ${f(was)}.` : `Larger: ${f(v)}, before ${f(was)}.`;
}
// an honest comparison with everything that was computed
function best(s) {
  if (m.fire) return `${MEASURES.pC[2](s).toFixed(1)} billion electrons arrived.`;
  if (m.id === "squeeze") return `At 460 A the spot was ${Math.min(...now.tried.size).toFixed(2)} mm, now it is ${MEASURES.size[2](s).toFixed(2)} mm. The best of the 7 computed currents was 460 A.`;
  if (m.id === "aim") return `${Math.abs(s.x).toFixed(1)} mm to the left, and the spot is still ${s.sx.toFixed(2)} mm in size.`;
  if (m.id === "flatten") return `${s.sx.toFixed(2)} mm wide, ${s.sy.toFixed(2)} mm high.`;
  const i = Runs.index.screens.z2.indexOf(m.screen);
  if (i < 0) return `Yours is ${MEASURES.size[2](s).toFixed(2)} mm, the smallest this control can do here.`;
  const all = Runs.index.stats2.flat().map((x) => spotOf(x[i])), full = all.filter((x) => x.pC >= s.pC - 1), top = Math.min(...full.map(MEASURES.size[2]));
  return `Yours: ${MEASURES.size[2](s).toFixed(2)} mm. The best with as many electrons, of ${all.length} computed settings: ${top.toFixed(2)} mm.`;
}

// each number of the goal with a scale: the goal's stretch, what was tried, and now
function measures() {
  const g = m.goals[Math.min(now.goal, m.goals.length - 1)], s = now.shown && now.shown.spot;
  $("measures").replaceChildren(...g.want.map(([k, lo, hi]) => {
    const [name, unit, f, n] = MEASURES[k], c = make("canvas"); c.setAttribute("aria-hidden", "true");
    const e = make("div", { className: "measure" }, make("span", { textContent: name }), make("b", { textContent: s ? `${num(f(s), n)} ${unit}` : "none yet" }), c);
    requestAnimationFrame(() => {
      const { c: x, w } = size(c), max = k === "pC" ? 19 : k === "x" ? m.mm : Math.max(m.mm / 1.7, 5), min = k === "x" ? -max : 0, at = (v) => 5 + clamp((v - min) / (max - min), 0, 1) * (w - 10), a = at(Math.max(lo, min)), b = at(Math.min(hi, max));
      x.fillStyle = css("--slot"); x.fillRect(0, 14, w, 8); x.fillStyle = css("--ink-2"); x.globalAlpha = 0.6; x.fillRect(a - (b - a < 6 ? 4 : 0), 14, Math.max(b - a, 8), 8); x.globalAlpha = 1;
      for (const v of (now.tried[k] || []).slice(0, -1)) dot(x, at(v), 18, 3, css("--ink-2"));
      if (s) { x.fillStyle = css("--ink"); x.beginPath(); x.moveTo(at(f(s)), 12); x.lineTo(at(f(s)) - 7, 1); x.lineTo(at(f(s)) + 7, 1); x.fill(); x.fillRect(at(f(s)) - 1.5, 10, 3, 14); }
      text(x, k === "pC" ? "goal: 12 or more" : k === "x" ? "goal" : hi > 90 ? `goal: over ${lo}` : `goal: under ${hi}`, clamp((a + b) / 2, k === "x" ? 20 : 48, w - 58), 36, { px: 15, color: css("--ink-2"), align: "center" });
    });
    return e;
  }));
}

// --- the pictures

const hash = (i) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

function band() {
  act($("band"), (t, dt, me) => {
    const box = m.id + now.goal + document.documentElement.dataset.mode;
    if (me.resized || me.box !== box) {
      me.box = box; const { c, w, h } = size($("machine")); line = new Line(d, w, h); now.ways = null;
      const lit = new Set(m.fire ? ["Gun"] : turnable().map((k) => KNOBS[k][5])); line.draw(c, (e) => !lit.has(e.name));
      // the part in hand and the screen that is watched
      for (const n of lit) { const x = line.px(d.positions[n]), k = Object.values(KNOBS).find((q) => q[5] === n); c.fillStyle = m.fire ? css("--ink") : css(k[2]); c.beginPath(); c.moveTo(x, h - 9); c.lineTo(x - 8, h); c.lineTo(x + 8, h); c.fill(); }
      const x = line.px(d.positions[m.screen]); c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.moveTo(x - line.ph * 0.045, h - line.top); c.lineTo(x + line.ph * 0.045, line.top); c.stroke();
    }
    const end = d.positions[m.screen], r = now.fly === null ? now.shown : now.next;
    if (now.fly !== null) { now.fly = moving ? (performance.now() - now.left) / 1000 : FLY_S; if (now.fly >= FLY_S) land(false); }
    if (r && now.ways === null) { now.ways = line.threads(r.beam, line.w < 700 ? 200 : 380); for (let i = 0; i < now.ways.length; i += 4) if (now.ways[i + 2] > end) now.ways[i + 3] = 0; }
    const z = now.fly === null ? null : now.fly / FLY_S * (end + 0.2);
    let points = r && z !== null ? line.bunch(r.beam, z).map((v, i, a) => (i % 4 === 3 && a[i - 3] > line.px(end) ? 0 : v)) : null;
    if (now.flash !== null) {
      // the flash on the plate; without a pull what comes out stays there and falls back (a sketch)
      now.flash += dt || 2; const f = now.flash; if (!now.pull && f > 0.25) { const n = 160, q = f < 1.6 ? Math.sin(Math.min(1, (f - 0.25) / 1.35) * Math.PI) : 0; points = new Float32Array(n * 4); for (let i = 0; i < n; i++) points.set([line.px(0) + 3 + 26 * q * hash(i) ** 1.5, line.y + line.ph * 0.17 * Math.sin(i * 2.4) * Math.sqrt(i / n), 9, q ? 0.32 : 0], 4 * i); }
      const { c } = size($("ray")); if (f < 0.55) { const x = line.px(0), a = clamp(f / 0.2, 0, 1), b = clamp((f - 0.12) / 0.2, 0, 1), at = (q) => [mix(x + line.w * 0.16, x, q), mix(line.top + 6, line.y, q)]; c.globalAlpha = f < 0.32 ? 1 : 1 - (f - 0.32) / 0.23; path(c, [at(b), at(a)], "#b9a2ff", 5); if (a === 1) dot(c, x, line.y, 13, "rgba(200,180,255,.75)"); }
      if (f >= 0.55) size($("ray"));
      if (f > 1.7) { if (!now.pull) says("Electrons came out, and fell back onto the plate. Nothing pulls them away."); now.flash = null; }
    }
    light.draw({ points, threads: r && (now.shown || z !== null) ? now.ways : null, each: EACH, z0: z ?? 99 });
  });
}

function view() {
  act($("seen"), (t, dt) => {
    const { c, w } = size($("spot")), R = w / 2, k = (R - 4) / m.mm, g = m.goals[Math.min(now.goal, m.goals.length - 1)], won = now.goal >= m.goals.length;
    c.save(); c.beginPath(); c.arc(R, R, R - 3, 0, TAU); c.clip(); c.fillStyle = "#040605"; c.fillRect(0, 0, w, w);
    now.hit = Math.max(0, (now.hit || 0) - dt / 0.6);
    if (now.shown) { c.globalAlpha = now.fly === null ? 1 : 0.4; c.filter = now.hit ? `brightness(${1 + 0.6 * now.hit})` : "none"; c.drawImage(now.shown.glow, 4, 4, w - 8, w - 8); c.filter = "none"; c.globalAlpha = 1; }
    c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(R - 9, R); c.lineTo(R + 9, R); c.moveTo(R, R - 9); c.lineTo(R, R + 9); c.stroke();
    // the goal, drawn where the edge of an even spot of that size would be (twice its rms)
    c.strokeStyle = won ? "#c8fb95" : "#fff"; c.lineWidth = 2; c.setLineDash([7, 7]); c.beginPath();
    for (const [q, lo, hi] of g.want) {
      if (q === "size" && hi < 90) c.arc(R, R, 2 * hi * k, 0, TAU);
      if (q === "wide" && g.want.length === 1) for (const s of [-1, 1]) { c.moveTo(R + s * 2 * hi * k, 0); c.lineTo(R + s * 2 * hi * k, w); }
      if (q === "wide" && g.want.length > 1) { c.moveTo(R + 2 * hi * k, R); c.arc(R, R, 2 * hi * k, 0, TAU); }
      if (q === "high" && g.want.length === 1) for (const s of [-1, 1]) { c.moveTo(0, R + s * 2 * hi * k); c.lineTo(w, R + s * 2 * hi * k); }
      if (q === "x" && g.want.length === 1) { const x = R + (lo + hi) / 2 * k; c.moveTo(x + 2.3 * k, R); c.arc(x, R, 2.3 * k, 0, TAU); }
    }
    c.stroke(); c.setLineDash([]);
    path(c, [[R - 2.5 * k, w - 34], [R + 2.5 * k, w - 34]], "rgba(255,255,255,.8)", 2); text(c, "5 mm", R, w - 40, { px: 15, align: "center", color: "#fff" });
    c.restore(); c.strokeStyle = css("--steel"); c.lineWidth = 3; c.beginPath(); c.arc(R, R, R - 2, 0, TAU); c.stroke();
    const s = `What the ${m.screen === "YAG1" ? "first" : "last"} screen sees, ${m.screen}`; if ($("where").textContent !== s) $("where").textContent = s;
  });
}

async function init() {
  Runs.root = "../"; d = await Runs.open();
  try { words = await (await fetch("../terms.json")).json(); } catch { words = {}; }
  if (document.fonts) await Promise.race([Promise.all([document.fonts.load("600 16px Barlow"), document.fonts.load("16px Barlow")]), new Promise((ok) => setTimeout(ok, 1500))]);
  light = new Light($("light"), false);
  openViews(); band(); view(); lessons();
  document.addEventListener("mode", () => { again(); measures(); });
  addEventListener("resize", () => measures());
  requestAnimationFrame(tick);
}
init().catch((e) => { $("says").textContent = `The missions could not load their stored results. ${e.message}`; });
