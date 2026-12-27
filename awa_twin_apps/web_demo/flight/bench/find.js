// "Find it for me": the search for a setting that does one thing best. It runs in this browser; every step that is better
// becomes a line in the list of runs and is shown; one can stop it at any time.
//
// Magnets behind YAG4 are searched by their formulas (thousands of settings a second). Settings before it are searched with the
// estimate (sketch.js) near the best computed beam, then computed with 2,000 particles; where the estimate was right the next
// step may be larger, where it was wrong smaller. With another gun or a charge it has not learned there is no estimate: each trial
// is a run. One works from screen to screen: a section is what stands before its screen, and at first only what is new in it moves.
import { behind } from "../../lab/carry.js";
import { Cma } from "./cma.js";
import { GOALS, measure, measured, needs, thin } from "./goals.js";
import { make, nameOf, put, rangeOf, three } from "./words.js";

// Which settings may move. DQ1 to DQ3 and DQ8 to DQ10 are left out: papers have them turned, or in the side line (/results/)
const MAY = [
  ["Focusing coils", ["SolM_current", "SolL1_current", "SolL2_current", "SolL4_current", "SolBF_current"]],
  ["Four-pole magnets", ["DQ4_K1", "DQ5_K1", "DQ6_K1", "DQ7_K1"]],
  ["Laser", ["laser_sigma_mm", "laser_length_ps"]],
  ["Cavity power", ["Gun_P_actual", "L1_P_actual", "L2_P_actual", "L3_P_actual", "L4_P_actual", "L5_P_actual", "L6_P_actual"]],
  ["Cavity phase", ["Gun_phid", "L1_phid", "L2_phid"]],
];
const HELD = "SolBF_current", HELD_A = 550; // we assume that it is kept there: it moves only when one frees it
const SHORT = { laser_sigma_mm: "Spot size", laser_length_ps: "Pulse length", Gun_phid: "Gun", Gun_P_actual: "Gun" };
const STRONG = 10; // the four-pole magnets' reach here [1/m\u00b2]: the settings found on /results/ need up to 9.3
const STEPS = 14, STARTS = 8, SOME = 700; // computed steps, starts of a search with magnets only, particles for a trial

// A cavity goes up to its usual full power, 1, and not above
const reach = (k) => { if (/_K1$/.test(k)) return [-STRONG, STRONG]; const [lo, hi] = rangeOf(k); return [/^L[1235]_P/.test(k) ? 0.7 : lo, /_P_actual$/.test(k) ? 1 : hi]; };
const placeOf = (k) => (/^(laser|Gun)/.test(k) ? 0 : Runs.index.positions[k.split("_")[0]]);
const pause = () => new Promise((r) => setTimeout(r));

export class Find {
  // on: engine, now() {values, push, gun}, place(values, name): shows a step, end(values, name, with push)
  constructor(box, on) {
    Object.assign(this, { box, on, chosen: new Set(), held: true });
    this.goal = make("select", {}, ...Object.entries(GOALS).map(([k, { name }]) => make("option", { value: k, textContent: name })));
    this.screen = make("select");
    this.goal.setAttribute("aria-label", "What to look for"); this.screen.setAttribute("aria-label", "Up to which screen");
    const fill = () => { const at = GOALS[this.goal.value].sections, was = this.screen.value; this.screen.hidden = !at; this.screen.replaceChildren(...(at || []).map((s) => make("option", { value: s, textContent: `to ${s}` }))); if (at?.includes(was)) this.screen.value = was; };
    this.go = make("button", { type: "button", className: "btn main", textContent: "Start" });
    this.go.addEventListener("click", () => (this.runs ? this.stop() : this.start()));
    this.best = make("p", { className: "best" });
    this.path = make("canvas");
    this.path.setAttribute("aria-label", "The best value after each step");
    this.hold = make("button", { type: "button", className: "hold" });
    this.hold.addEventListener("click", () => { this.held = !this.held; if (this.held) this.chosen.delete(HELD); else this.chosen.add(HELD); this.show(); });
    const begin = () => { fill(); this.chosen = new Set(GOALS[this.goal.value].keys[this.screen.value || "YAG7"]); if (!this.held) this.chosen.add(HELD); this.show(); };
    this.goal.addEventListener("change", begin); this.screen.addEventListener("change", begin);
    const may = MAY.map(([name, keys]) => {
      const all = make("button", { type: "button", className: "all", textContent: name }), ones = keys.map((k) => { const b = make("button", { type: "button", textContent: SHORT[k] || k.split("_")[0] }); b.dataset.key = k; b.setAttribute("aria-label", nameOf(k)); b.addEventListener("click", () => { this.chosen.has(k) ? this.chosen.delete(k) : this.chosen.add(k); this.show(); }); return b; });
      all.addEventListener("click", () => { const open = keys.filter((k) => this._may(k)), every = open.every((k) => this.chosen.has(k)); for (const k of open) every ? this.chosen.delete(k) : this.chosen.add(k); this.show(); });
      return make("div", {}, all, ...ones);
    });
    box.append(make("div", { className: "asks" }, this.goal, this.screen, this.go), make("div", { className: "may" }, make("p", {}, "These may move. ", this.holds = make("span"), " ", this.hold), ...may), make("div", { className: "found" }, this.best, this.path));
    begin();
  }
  // What stands behind the section's screen cannot help there
  _may(k) { return (k !== HELD || !this.held) && placeOf(k) < Runs.index.positions[this.screen.value || "YAG7"]; }
  show() {
    for (const b of this.box.querySelectorAll("[data-key]")) { b.hidden = !this._may(b.dataset.key); b.setAttribute("aria-pressed", String(this.chosen.has(b.dataset.key))); }
    for (const row of this.box.querySelectorAll(".may > div")) row.hidden = !row.querySelector("[data-key]:not([hidden])");
    put(this.holds, this.held ? `SolBF stays at ${this._held()} A.` : "SolBF may move too.");
    put(this.hold, this.held ? "Free it" : `Hold it at ${this._held()} A`);
    this.go.disabled = !this.chosen.size && !this.runs;
  }
  // Another gun has a coil of its own around it: that one stays as it begins
  _held() { return this.on.now().gun === "today" ? HELD_A : Math.round(Setting.start(HELD)); }

  _tell({ value, lost }) {
    this.track.push(value);
    this.best.replaceChildren(make("b", { textContent: `${three(value)} ${GOALS[this.goal.value].unit}` }), ` from ${three(this.track[0])}, ${lost > 0.002 ? `${three(100 * lost)} % lost` : "nothing lost"}`);
    this.draw();
  }
  draw() {
    const c = this.path, r = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight, t = this.track || [];
    if (!W || !t.length) return;
    c.width = W * r; c.height = H * r;
    const g = c.getContext("2d"), css = getComputedStyle(c), top = Math.log(Math.max(...t)), low = Math.log(Math.min(...t)), X = (i) => 8 + (W - 16) * i / Math.max(8, t.length - 1), Y = (v) => 10 + (H - 20) * (top > low ? (top - Math.log(v)) / (top - low) : 0.5);
    g.scale(r, r); g.strokeStyle = css.getPropertyValue("--ink-2"); g.fillStyle = css.getPropertyValue("--ink"); g.lineWidth = 2; g.beginPath(); t.forEach((v, i) => g.lineTo(X(i), Y(v))); g.stroke();
    t.forEach((v, i) => { g.beginPath(); g.arc(X(i), Y(v), 4, 0, 7); g.fill(); });
  }

  stop() { this.runs?.abort(); }

  async start() {
    const halt = this.runs = new AbortController(), goal = { what: this.goal.value, screen: this.screen.value }, at = GOALS[goal.what], name = `${at.name.replace(/ (for|without) .*/, "")}${at.sections ? ` at ${goal.screen}` : ""}`, now = this.on.now(), keys = [...this.chosen].filter((k) => this._may(k));
    if (this.held) now.values = { ...now.values, [HELD]: this._held() };
    this.halt = halt.signal;
    this.track = [];
    put(this.go, "Stop");
    this.box.classList.add("runs-now");
    let best = null, steps = 0;
    const better = (one) => { best = one; this._tell(one); this.on.place(one.values, `${name}, step ${++steps}`); };
    try {
      const front = await this.on.engine.front({ ...now, push: false }, 3, 41, this.halt);
      this.on.engine.keep(front);
      best = { values: now.values, front, ...measured(goal, front, now.values) };
      this._tell(best);
      this.enough = (one) => at.enough && one.f <= at.enough;
      if (goal.what === "energy") {
        // every cavity at its full power is the place to begin
        const values = { ...best.values, ...Object.fromEntries(keys.filter((k) => /_P_actual$/.test(k)).map((k) => [k, 1])) }, full = await this.on.engine.front({ values, push: false, gun: now.gun }, 3, 41, this.halt), one = { values, front: full, ...measured(goal, full, values) };
        if (one.f < 0.999 * best.f) { this.on.engine.keep(full); better(one); }
      }
      const back = keys.filter(behind), fore = keys.filter((k) => !behind(k));
      if (!fore.length) await this._magnets(goal, best, back, STARTS, better);
      else await this._all(goal, best, fore, back, now, better);
    } catch (e) { if (e.name !== "AbortError") this.on.wrong("The search stopped", e.message); }
    this.runs = null;
    put(this.go, "Start");
    this.box.classList.remove("runs-now");
    if (steps) this.on.end(best.values, name, /fits|spot|tube/.test(goal.what) && (!at.sections || goal.screen === "YAG7")); else if (!halt.signal.aborted) this.best.append(this.enough?.(best) ? ". It fits." : ". Nothing better found.");
  }

  // Smallest value of f(values) with `keys` within `room` {key: [from, to]}, from `values`; asks for a pause to keep the page alive
  async _look(f, values, keys, room, sigma, turns, seed, start) {
    const to = (x) => { const v = { ...values }; keys.forEach((k, i) => { v[k] = room[k][0] + x[i] * (room[k][1] - room[k][0]); }); return v; };
    const cma = new Cma(start || keys.map((k) => Math.min(1, Math.max(0, (values[k] - room[k][0]) / (room[k][1] - room[k][0] || 1)))), sigma, seed);
    let best = { f: Infinity }, since = performance.now(), idle = 0;
    for (let t = 0; t < turns && cma.sigma > 1e-5 && idle < 40; t++) {
      const points = cma.ask();
      for (const p of points) { p.f = await f(to(p.x)); if (performance.now() - since > 10) { await pause(); since = performance.now(); if (this.halt.aborted) throw new DOMException("", "AbortError"); } }
      const first = cma.tell(points);
      if (first.f < best.f * 0.9995) idle = 0; else idle++;
      if (first.f < best.f) best = { f: first.f, values: to(first.x) };
    }
    return best;
  }

  // Only magnets behind YAG4: from here, and from places drawn by lot, because there are several valleys
  async _magnets(goal, from, keys, starts, better) {
    if (!keys.length) return from;
    const some = thin(from.front, SOME), room = Object.fromEntries(keys.map((k) => [k, reach(k)])), f = (v) => measure(goal, some, v).f;
    const values = { ...Object.fromEntries(keys.map((k) => [k, Setting.start(k)])), ...from.values };
    let best = from;
    for (let s = 0; s < starts && !this.enough(best); s++) {
      const one = await this._look(f, values, keys, room, s ? 0.25 : 0.08, 220, 7 + 13 * s, s ? keys.map((_, i) => ((s * [0.618, 0.755, 0.382, 0.245][i % 4]) + 0.31 * i) % 1) : null), all = one.values && measured(goal, from.front, one.values);
      if (all?.f < 0.98 * best.f) { best = { values: one.values, front: from.front, ...all }; better(best); }
    }
    return best;
  }

  async _all(goal, best, fore, back, now, better) {
    const { engine } = this.on, whole = Object.fromEntries([...fore, ...back].map((k) => [k, reach(k)]));
    let size = 0.12, misses = 0;
    if (back.length) best = await this._magnets(goal, best, back, 3, better);
    for (let step = 0; step < STEPS && misses < 5 && !this.enough(best); step++) {
      const some = thin(best.front, SOME), need = needs(goal);
      const values = { ...Object.fromEntries([...fore, ...back].map((k) => [k, Setting.start(k)])), ...best.values };
      // near the best beam in the settings before YAG4; the magnets behind it are free
      const room = { ...whole };
      for (const k of fore) { const [lo, hi] = whole[k], d = size * (hi - lo); room[k] = [Math.max(lo, values[k] - d), Math.min(hi, values[k] + d)]; }
      const guess = (v) => { const g = engine.sketch.part(some, v, need); return g ? measure(goal, g, v).f : Infinity; };
      const known = now.gun === "today" && Number.isFinite(guess(values)), asked = known ? await this._look(guess, values, [...fore, ...back], room, 0.2, 60, 100 + step) : await this._tried(goal, values, fore, room, now, step);
      if (!asked.values) { misses++; size /= 2; continue; }
      const front = await engine.front({ values: asked.values, push: false, gun: now.gun }, 3, 41, this.halt);
      let one = { values: asked.values, front, ...measured(goal, front, asked.values) };
      if (back.length && Number.isFinite(one.f)) {
        const mine = thin(front, SOME), own = await this._look((v) => measure(goal, mine, v).f, one.values, back, whole, 0.05, 120, 300 + step);
        const all = own.values && measured(goal, front, own.values);
        if (all?.f < one.f) one = { values: own.values, front, ...all };
      }
      if (one.f < 0.995 * best.f) { size = Math.min(0.3, size * 1.4); misses = one.f < 0.97 * best.f ? 0 : misses + 1; engine.keep(front); better(best = one); } else { size /= 2.2; misses++; }
    }
    return best;
  }
  // Without an estimate: a handful of rough runs at once, the best of them
  async _tried(goal, values, fore, room, now, step) {
    const points = new Cma(fore.map(() => 0.5), 0.3, 500 + step).ask().slice(0, 9).map(({ x }) => { const v = { ...values }; fore.forEach((k, i) => { v[k] = room[k][0] + x[i] * (room[k][1] - room[k][0]); }); return { values: v }; });
    let next = 0;
    await Promise.all([42, 43, 44].map(async (worker) => { while (next < points.length) { const p = points[next++], front = await this.on.engine.front({ values: p.values, push: false, gun: now.gun }, 2, worker, this.halt); p.f = measured(goal, front, p.values).f; } }));
    return points.sort((a, b) => a.f - b.f)[0];
  }
}
