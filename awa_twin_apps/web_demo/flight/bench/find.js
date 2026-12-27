// "Find it for me": the search for a setting that does one thing best. It runs in this browser; every step that is better
// becomes a line in the list of runs and is shown; one can stop it at any time.
//
// Magnets behind YAG4 are searched by their formulas (thousands of settings a second). Settings before it are searched with the
// estimate (sketch.js) near the best computed beam, then computed with 2,000 particles; where the estimate was right the next
// step may be larger, where it was wrong smaller. With another gun there is no estimate: each trial is a run.
import { behind } from "../../lab/carry.js";
import { few } from "./beam.js";
import { Cma } from "./cma.js";
import { GOALS, measure, measured } from "./goals.js";
import { make, nameOf, put, three } from "./words.js";

// Which settings may move. DQ1 to DQ3 and DQ8 to DQ10 are left out: papers have them turned, or in the side line (/results/)
const MAY = [
  ["Four-pole magnets", ["DQ4_K1", "DQ5_K1", "DQ6_K1", "DQ7_K1"]],
  ["Focusing coils", ["SolBF_current", "SolM_current", "SolL1_current", "SolL2_current", "SolL4_current"]],
  ["Laser and phases", ["laser_sigma_mm", "laser_length_ps", "Gun_phid", "L1_phid", "L2_phid"]],
];
const SHORT = { laser_sigma_mm: "Spot size", laser_length_ps: "Pulse length", Gun_phid: "Gun", L1_phid: "L1", L2_phid: "L2" };
const STRONG = 10; // the four-pole magnets' reach here [1/m\u00b2]: the settings found on /results/ need up to 9.3
const STEPS = 14, STARTS = 8, SOME = 700; // computed steps, starts of a search with magnets only, particles for a trial

const reach = (k) => (/_K1$/.test(k) ? [-STRONG, STRONG] : Setting.range(k));
const pause = () => new Promise((r) => setTimeout(r));

export class Find {
  // on: engine, now() {values, push, gun}, place(values, name): shows a step, end(values, name, with push)
  constructor(box, on) {
    Object.assign(this, { box, on, chosen: new Set(MAY[0][1]) });
    this.goal = make("select", {}, ...Object.entries(GOALS).map(([k, [name]]) => make("option", { value: k, textContent: name })));
    this.screen = make("select");
    this.goal.setAttribute("aria-label", "What to look for"); this.screen.setAttribute("aria-label", "At which screen");
    const fill = () => { const at = GOALS[this.goal.value][2]; this.screen.hidden = !at; this.screen.replaceChildren(...(at || []).map((s) => make("option", { value: s, textContent: `at ${s}` }))); };
    this.goal.addEventListener("change", fill); fill();
    this.go = make("button", { type: "button", className: "btn main", textContent: "Start" });
    this.go.addEventListener("click", () => (this.runs ? this.stop() : this.start()));
    this.best = make("p", { className: "best" });
    this.path = make("canvas");
    this.path.setAttribute("aria-label", "The best value after each step");
    const may = MAY.map(([name, keys]) => {
      const all = make("button", { type: "button", className: "all", textContent: name }), ones = keys.map((k) => { const b = make("button", { type: "button", textContent: SHORT[k] || nameOf(k).split(" ").pop() }); b.dataset.key = k; b.setAttribute("aria-label", nameOf(k)); b.addEventListener("click", () => { this.chosen.has(k) ? this.chosen.delete(k) : this.chosen.add(k); this.show(); }); return b; });
      all.addEventListener("click", () => { const every = keys.every((k) => this.chosen.has(k)); for (const k of keys) every ? this.chosen.delete(k) : this.chosen.add(k); this.show(); });
      return make("div", {}, all, ...ones);
    });
    box.append(make("div", { className: "asks" }, this.goal, this.screen, this.go), make("div", { className: "may" }, make("p", { textContent: "These may move" }), ...may), make("div", { className: "found" }, this.best, this.path));
    this.show();
  }
  show() { for (const b of this.box.querySelectorAll("[data-key]")) b.setAttribute("aria-pressed", String(this.chosen.has(b.dataset.key))); this.go.disabled = !this.chosen.size && !this.runs; }

  _tell(value) {
    this.track.push(value);
    const unit = GOALS[this.goal.value][1];
    this.best.replaceChildren(make("b", { textContent: `${three(value)} ${unit}` }), ` from ${three(this.track[0])}`);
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
    const halt = this.runs = new AbortController(), goal = { what: this.goal.value, screen: this.screen.value }, at = GOALS[goal.what], name = `${at[0].replace(/ for .*/, "")}${at[2] ? ` at ${goal.screen}` : ""}`, now = this.on.now(), keys = [...this.chosen];
    this.halt = halt.signal;
    this.track = [];
    put(this.go, "Stop");
    this.box.classList.add("runs-now");
    let best = null, steps = 0;
    const better = (one) => { best = one; this._tell(one.f); this.on.place(one.values, `${name}, step ${++steps}`); };
    try {
      const front = await this.on.engine.front({ ...now, push: false }, 3, 41, this.halt);
      this.on.engine.keep(front);
      best = { values: now.values, front, f: measured(goal, front, now.values) };
      this._tell(best.f);
      const back = keys.filter(behind), fore = keys.filter((k) => !behind(k));
      if (!fore.length) await this._magnets(goal, best, back, STARTS, better);
      else await this._all(goal, best, fore, back, now, better);
    } catch (e) { if (e.name !== "AbortError") this.on.wrong("The search stopped", e.message); }
    this.runs = null;
    put(this.go, "Start");
    this.box.classList.remove("runs-now");
    if (steps) this.on.end(best.values, name, goal.what !== "emittance" && goal.screen !== "YAG4"); else if (!halt.signal.aborted) this.best.append(". Nothing better found.");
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
    const some = few(from.front.screens.YAG4, SOME), at4 = from.front.stats.YAG4, room = Object.fromEntries(keys.map((k) => [k, reach(k)])), f = (v) => measure(goal, some, at4, v);
    const values = { ...Object.fromEntries(keys.map((k) => [k, Setting.start(k)])), ...from.values };
    let best = from;
    for (let s = 0; s < starts; s++) {
      const one = await this._look(f, values, keys, room, s ? 0.25 : 0.08, 220, 7 + 13 * s, s ? keys.map((_, i) => ((s * [0.618, 0.755, 0.382, 0.245][i % 4]) + 0.31 * i) % 1) : null), all = one.values && measured(goal, from.front, one.values);
      if (all < 0.98 * best.f) { best = { values: one.values, front: from.front, f: all }; better(best); }
    }
    return best;
  }

  async _all(goal, best, fore, back, now, better) {
    const { engine } = this.on, whole = Object.fromEntries([...fore, ...back].map((k) => [k, reach(k)]));
    let size = 0.12, misses = 0;
    if (back.length) best = await this._magnets(goal, best, back, 3, better);
    for (let step = 0; step < STEPS && misses < 5; step++) {
      const thin = { ...best.front, screens: { ...best.front.screens, YAG4: few(best.front.screens.YAG4, SOME) } };
      const values = { ...Object.fromEntries([...fore, ...back].map((k) => [k, Setting.start(k)])), ...best.values };
      // near the best beam in the settings before YAG4; the magnets behind it are free
      const room = { ...whole };
      for (const k of fore) { const [lo, hi] = whole[k], d = size * (hi - lo); room[k] = [Math.max(lo, values[k] - d), Math.min(hi, values[k] + d)]; }
      const guess = (v) => { const g = engine.sketch.at4(thin, v); return g ? measure(goal, g.particles, g.stats, v) : Infinity; };
      const asked = now.gun === "today" ? await this._look(guess, values, [...fore, ...back], room, 0.2, 60, 100 + step) : await this._tried(goal, values, fore, room, now, step);
      if (!asked.values) { misses++; size /= 2; continue; }
      const front = await engine.front({ values: asked.values, push: false, gun: now.gun }, 3, 41, this.halt);
      let one = { values: asked.values, front, f: measured(goal, front, asked.values) };
      if (back.length && Number.isFinite(one.f)) {
        const own = await this._look((v) => measure(goal, few(front.screens.YAG4, SOME), front.stats.YAG4, v), one.values, back, whole, 0.05, 120, 300 + step);
        const f = own.values ? measured(goal, front, own.values) : Infinity;
        if (f < one.f) one = { values: own.values, front, f };
      }
      if (one.f < 0.995 * best.f) { size = Math.min(0.3, size * 1.4); misses = one.f < 0.97 * best.f ? 0 : misses + 1; engine.keep(front); better(best = one); } else { size /= 2.2; misses++; }
    }
    return best;
  }
  // Without an estimate: a handful of rough runs at once, the best of them
  async _tried(goal, values, fore, room, now, step) {
    const points = new Cma(fore.map(() => 0.5), 0.3, 500 + step).ask().slice(0, 9).map(({ x }) => { const v = { ...values }; fore.forEach((k, i) => { v[k] = room[k][0] + x[i] * (room[k][1] - room[k][0]); }); return { values: v }; });
    let next = 0;
    await Promise.all([42, 43, 44].map(async (worker) => { while (next < points.length) { const p = points[next++], front = await this.on.engine.front({ values: p.values, push: false, gun: now.gun }, 2, worker, this.halt); p.f = measured(goal, front, p.values); } }));
    return points.sort((a, b) => a.f - b.f)[0];
  }
}
