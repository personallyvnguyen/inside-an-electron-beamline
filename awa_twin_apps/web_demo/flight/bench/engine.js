// What the workbench shows and where it comes from: one beam at a time, in four steps, each better than the one before.
//
//   1  an estimate, at once: the last computed beam, moved and widened as the trained copy (../../quick/) says a change does.
//      What only acts behind YAG4 needs no estimate: there the magnets' formulas (../../lab/carry.js) are what the tracker uses
//   2  500 particles in coarse steps, 3  2,000 particles, 4  10,000 on a grid twice as fine: Pocketbeam (../../live/)
//
// Few particles in coarse steps make the emittance too large (at today's setting 500 give 7.9 and 2,000 give 6.3 mm mrad where
// 10,000 give 5.9). So the numbers of steps 2 and 3 are put right by what the same step was off at the setting before, where all
// steps are known (`_right`). The particles themselves are shown as they came.
//
//   const engine = await new Engine().open(root);
//   engine.show = (beam, how) => {};      // a beam came: {level, count, screens, stats, line, seconds}; how: {ms since the wish}
//   engine.wait = () => {};               // nothing can be shown until the first run is through
//   engine.ask(values, { moving, push, gun }); // values: Setting.state(); gun: its id. A beam is never shown for another gun
//   await engine.front(wish, level, worker, signal)  // one run by itself; engine.whole(front, wish): its beam
//   engine.fill = [{ values, push, gun, done }] // earlier settings that still wait for step 3; computed when nothing else is
import { behindYag4, finish, fromRun, keyOf } from "./beam.js";
import { Sketch } from "./sketch.js";

export const LEVELS = [null, { count: 0, name: "Estimate" }, { count: 500, name: "500 particles" }, { count: 2000, name: "2,000 particles" }, { count: 10000, name: "10,000 particles" }];
const RUNS = { 2: { particles: 500, rough: true, worker: 21 }, 3: { particles: 2000, worker: 22 }, 4: { particles: 10000, grid: 2, worker: 23 } };
const STRAYS = ["rms_x_mm", "rms_y_mm", "emit_x_um", "emit_y_um", "length_ps", "spread_kev"]; // what the number of particles acts on
const KEPT = 24; // beams whose particles stay in memory

const chargeOf = (values) => values.charge_pC ?? Runs.index.base.charge_pC;

export class Engine {
  constructor() { this.known = new Map(); this.jobs = new Map(); this.turn = 0; this.fill = []; this.show = () => {}; this.work = () => {}; this.wait = () => {}; this.fail = () => {}; }

  // `today`: the beam of the start setting as make/today.mjs stored it
  // and `ref`, its numbers at every step: {level: {stats, line}}
  async open(live, today, ref) {
    this.refs = { today: ref };
    this.raw = {};
    this.live = live;
    this.sketch = new Sketch();
    this.keep(today);
    this.anchor = this.first = today;
    this.most = (navigator.hardwareConcurrency || 4) < 4 || matchMedia("(pointer: coarse)").matches ? 3 : 4;
    return this;
  }

  keep(front) {
    const k = keyOf(front), old = this.known.get(k);
    if (old && old.level > front.level) return;
    this.known.delete(k);
    this.known.set(k, front);
    for (const name of this.known.keys()) { if (this.known.size <= KEPT) break; if (this.known.get(name) !== this.anchor && name !== "[]") this.known.delete(name); }
  }

  ask(values, { moving = false, push = false, gun = "today", hold = false } = {}) {
    const turn = ++this.turn, began = performance.now(), want = { values, push, gun, moving, turn, began };
    this.want = want;
    const front = this.known.get(keyOf(want));
    if (front) this._give(front, want); else if (!this._estimate(want)) { this.shown = null; if (!moving) this.wait(); }
    // a step of a search: shown as it is, nothing more is computed
    if (hold && front) { this._stop(); this.work(null); return; }
    if (front && front.level >= (moving ? 2 : this.most)) { if (!moving) { this._stop(); this._filling(); } this.work(null); return; }
    if (moving) this._quick(want); else this._well(want, front ? front.level : 1);
  }

  // Everything behind YAG4 is worked out from the particles there, unless they push each other there too
  _give(front, want) {
    if (want.turn !== this.turn) return;
    this.anchor = front;
    const beam = want.push && front.push ? front.whole : behindYag4(front, want.values, want.moving);
    beam.level = front.level;
    this._tell(beam, want);
  }

  _estimate(want) {
    // the trained copy knows the gun of today only
    const front = want.gun === "today" && this.sketch.move(this.anchor.gun === "today" ? this.anchor : this.first, want.values);
    if (!front) return false;
    const beam = behindYag4(front, want.values, true);
    Object.assign(beam, { level: 1, unsure: front.unsure });
    this._tell(beam, want);
    return true;
  }
  _tell(beam, want) {
    finish(beam, chargeOf(want.values));
    this.shown = beam;
    this.show(beam, { ms: performance.now() - want.began, moving: want.moving, values: want.values, push: want.push });
  }

  // While a number is scrubbed: a run is let finish, then the newest wish has its turn
  async _quick(want) {
    this.next = want;
    for (const [level, job] of this.jobs) if (level > 2) { job.cancel(); this.jobs.delete(level); }
    if (this.rushing) return;
    this.rushing = true;
    try {
      while (this.next) {
        const now = this.next;
        this.next = null;
        const front = await this._run(2, now, () => {});
        this.keep(front);
        // the beam of a moment ago is the better ground for the next estimate
        if (now.turn === this.turn) this._give(front, now);
        else if (this.want.moving || !this.known.has(keyOf(this.want))) { this.anchor = front; if (this.want.moving && !this._estimate(this.want) && now.gun === this.want.gun) this._give(front, { ...now, turn: this.turn }); }
      }
    } catch (e) { if (e.name !== "AbortError") this.fail(e); }
    this.rushing = false;
  }

  _stop() { this.next = null; for (const job of this.jobs.values()) job.cancel(); this.jobs.clear(); }

  // 500 and 2,000 particles side by side, then 10,000; each is shown when it is better than what is there
  async _well(want, have) {
    this._stop();
    const one = (level) => this._run(level, want, (part) => { if (want.turn === this.turn && level > 2) this.work(part); }).then((front) => {
      this.keep(front);
      if (want.turn === this.turn && front.level >= (this.shown?.level || 0)) this._give(front, want);
    });
    try {
      await Promise.all([2, 3].filter((l) => l > have).map(one));
      if (want.turn === this.turn && this.most > 3) await one(4);
    } catch (e) { if (e.name !== "AbortError") { console.error(e); this.fail(e); } }
    if (want.turn === this.turn) { this.work(null); this._filling(); }
  }

  async _run(level, { values, push, gun = "today" }, told) {
    const { particles, ...how } = RUNS[level], job = this.live.run(values, { particles, ...how, machine: gun, spaceChargeAfterYAG4: push }, ({ progress }) => told(progress));
    this.jobs.set(level, job);
    try { return this._right(fromRun(await job, { values, push, gun, level, count: particles }), true); } finally { if (this.jobs.get(level) === job) this.jobs.delete(level); }
  }

  // Lines of the list whose number was changed on before 2,000 particles had been through
  async _filling() {
    if (this.filling) return;
    this.filling = true;
    while (this.fill.length && !this.jobs.size && !this.rushing) {
      const w = this.fill.shift();
      try {
        const known = this.known.get(keyOf(w));
        const front = known?.level >= 3 ? known : await this._run(3, w, () => {});
        this.keep(front);
        w.done(this.whole(front, w));
      } catch (e) { if (e.name === "AbortError") this.fill.unshift(w); else console.error(e); break; }
    }
    this.filling = false;
  }

  // `front` with its numbers put right; `note`: it is one of the steps of the present setting, the next reference
  _right(front, note) {
    const { level, push, gun } = front, key = keyOf(front), ref = this.refs[gun] || {};
    if (note && !push && this.most > 3) {
      if (this.raw.key !== key) this.raw = { key };
      this.raw[level] = { stats: front.stats, line: front.line };
    }
    const good = ref[4], same = ref[level];
    if (level < 4 && !push && same) {
      const by = (k, a, b, v) => (STRAYS.includes(k) && a > 0 && b > 0 ? v * Math.min(1.5, Math.max(0.5, a / b)) : v);
      front = { ...front, stats: Object.fromEntries(Object.entries(front.stats).map(([s, n]) => [s, Object.fromEntries(Object.entries(n).map(([k, v]) => [k, by(k, good.stats[s][k], same.stats[s][k], v)]))])), line: Object.fromEntries(Object.entries(front.line).map(([k, v]) => [k, STRAYS.includes(k) ? v.map((x, i) => by(k, good.line[k][i], same.line[k][i], x)) : v])) };
    }
    if (note && level === 4 && this.raw.key === key && this.raw[2] && this.raw[3]) this.refs[gun] = this.raw;
    return front;
  }

  whole(front, { values, push }) { const b = push && front.push ? front.whole : behindYag4(front, values, false); b.level = front.level; return finish(b, chargeOf(values)); }

  // A front by itself in a worker of its own, for a search or a scan
  // `raw`: its numbers as they came, not put right by the setting before
  async front({ values, push, gun = "today" }, level, worker, signal, raw = false) {
    if (raw) return fromRun(await this.live.run(values, { ...RUNS[level], worker, signal, machine: gun, spaceChargeAfterYAG4: push }), { values, push, gun, level, count: RUNS[level].particles });
    const known = this.known.get(keyOf({ values, push, gun }));
    return known?.level >= level ? known : this._right(fromRun(await this.live.run(values, { ...RUNS[level], worker, signal, machine: gun, spaceChargeAfterYAG4: push }), { values, push, gun, level, count: RUNS[level].particles }));
  }
}
