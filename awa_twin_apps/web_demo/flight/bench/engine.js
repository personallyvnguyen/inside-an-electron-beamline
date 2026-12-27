// What the workbench shows and where it comes from: one beam at a time, in four steps, each better than the one before.
//
//   1  an estimate, at once: the last computed beam, moved and widened as the trained copy (../../quick/) says a change does.
//      What only acts behind YAG4 needs no estimate: there the magnets' formulas (../../lab/carry.js) are what the tracker uses
//   2  500 particles in coarse steps, 3  2,000 particles, 4  10,000 on a grid twice as fine: Pocketbeam (../../live/)
//
//   const engine = await new Engine().open(root);
//   engine.show = (beam, how) => {};      // a beam came: {level, count, screens, stats, line, seconds}; how: {ms since the wish}
//   engine.ask(values, { moving, push }); // values: Setting.state()
//   engine.fill = [{ values, push, done }] // earlier settings that still wait for step 3; computed when nothing else is
import { behindYag4, fromRun, keyOf } from "./beam.js";
import { Sketch } from "./sketch.js";

export const LEVELS = [null, { count: 0, name: "Estimate" }, { count: 500, name: "500 particles, coarse" }, { count: 2000, name: "2,000 particles" }, { count: 10000, name: "10,000 particles" }];
const RUNS = { 2: { particles: 500, rough: true, worker: 21 }, 3: { particles: 2000, worker: 22 }, 4: { particles: 10000, grid: 2, worker: 23 } };
const KEPT = 24; // beams whose particles stay in memory

export class Engine {
  constructor() { this.known = new Map(); this.jobs = new Map(); this.turn = 0; this.fill = []; this.show = () => {}; this.work = () => {}; this.fail = () => {}; }

  // `today`: the beam of the start setting as make/today.mjs stored it
  async open(live, today) {
    this.live = live;
    this.sketch = new Sketch();
    this.keep(today);
    this.anchor = today;
    this.most = (navigator.hardwareConcurrency || 4) < 4 || matchMedia("(pointer: coarse)").matches ? 3 : 4;
    return this;
  }

  keep(front) {
    const k = keyOf(front.values, front.push), old = this.known.get(k);
    if (old && old.level > front.level) return;
    this.known.delete(k);
    this.known.set(k, front);
    for (const name of this.known.keys()) { if (this.known.size <= KEPT) break; if (this.known.get(name) !== this.anchor && name !== "[]") this.known.delete(name); }
  }

  ask(values, { moving = false, push = false } = {}) {
    const turn = ++this.turn, began = performance.now(), want = { values, push, moving, turn, began };
    this.want = want;
    const front = this.known.get(keyOf(values, push));
    if (front) this._give(front, want); else this._estimate(want);
    if (front && front.level >= (moving ? 2 : this.most)) { if (!moving) { this._stop(); this._filling(); } this.work(null); return; }
    if (moving) this._quick(want); else this._well(want, front ? front.level : 1);
  }

  // Everything behind YAG4 is worked out from the particles there, unless they push each other there too
  _give(front, want) {
    if (want.turn !== this.turn) return;
    this.anchor = front;
    const beam = want.push && front.push ? front.whole : behindYag4(front, want.values, want.moving);
    beam.level = beam.like = front.level;
    this._tell(beam, want);
  }

  _estimate(want) {
    const front = this.sketch.move(this.anchor, want.values);
    if (!front) return;
    const beam = behindYag4(front, want.values, true);
    // `like`: the run it was moved from, whose small errors it shares
    Object.assign(beam, { level: 1, like: this.anchor.level, unsure: front.unsure });
    this._tell(beam, want);
  }
  _tell(beam, want) {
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
        else if (this.want.moving || !this.known.has(keyOf(this.want.values, this.want.push))) { this.anchor = front; if (this.want.moving) this._estimate(this.want); }
      }
    } catch (e) { if (e.name !== "AbortError") this.fail(e); }
    this.rushing = false;
  }

  _stop() { this.next = null; for (const job of this.jobs.values()) job.cancel(); this.jobs.clear(); }

  // The three runs side by side, each shown when it is better than what is there
  _well(want, have) {
    this._stop();
    let left = 0;
    for (let level = have + 1; level <= this.most; level++) {
      if (level < 2) continue;
      left++;
      this._run(level, want, (part) => { if (want.turn === this.turn && level === this.most) this.work(part); }).then((front) => {
        this.keep(front);
        if (want.turn === this.turn && front.level >= (this.shown?.level || 0)) this._give(front, want);
      }).catch((e) => { if (e.name !== "AbortError") { console.error(e); this.fail(e); } }).finally(() => {
        if (--left === 0 && want.turn === this.turn) { this.work(null); this._filling(); }
      });
    }
  }

  async _run(level, { values, push }, told) {
    const { particles, ...how } = RUNS[level], job = this.live.run(values, { particles, ...how, spaceChargeAfterYAG4: push }, ({ progress }) => told(progress));
    this.jobs.set(level, job);
    try { return fromRun(await job, { values, push, level, count: particles }); } finally { if (this.jobs.get(level) === job) this.jobs.delete(level); }
  }

  // Lines of the list whose number was changed on before 2,000 particles had been through
  async _filling() {
    if (this.filling) return;
    this.filling = true;
    while (this.fill.length && !this.jobs.size && !this.rushing) {
      const w = this.fill.shift();
      try {
        const known = this.known.get(keyOf(w.values, w.push));
        const front = known?.level >= 3 ? known : await this._run(3, w, () => {});
        this.keep(front);
        w.done(this.whole(front, w));
      } catch (e) { if (e.name === "AbortError") this.fill.unshift(w); else console.error(e); break; }
    }
    this.filling = false;
  }

  whole(front, { values, push }) { const b = push && front.push ? front.whole : behindYag4(front, values, false); b.level = b.like = front.level; return b; }

  // One run by itself in a worker of its own, for a search or a scan: its beam at `level`
  async alone(values, push, level, worker) {
    const known = this.known.get(keyOf(values, push));
    const front = known?.level >= level ? known : fromRun(await this.live.run(values, { ...RUNS[level], worker, spaceChargeAfterYAG4: push }), { values, push, level, count: RUNS[level].particles });
    return this.whole(front, { values, push });
  }
}
