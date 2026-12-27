// The setting of the machine and its beam, for the whole page. The beam comes from a stored run of RF-Track where there is
// one, else it is computed here by Pocketbeam (../live). While a control is moved, a mix of the nearest runs or a rough run
// stands in, and the full one follows when it is let go.
//
//   const m = await new Machine().open(query);
//   m.on("beam", () => ...);          // m.beam, m.flight and m.values are new
//   m.on("work", (part) => ...);      // 0 to 1 while it computes, null when it is done
//   m.setGun("gun-2016")               // m.gun, from m.guns; m.on("gun", () => ...)
//   m.turn("SolM_current", 430, true) // true: still being moved
import { Beams } from "../beams.js";
import { Happens } from "../happens.js";
import { guns } from "./doors/gun.js";

const PARTICLES = 2000;

export class Machine {
  constructor() { this.listeners = {}; this.asked = 0; this.job = null; }
  on(name, f) { (this.listeners[name] ||= []).push(f); return this; }
  tell(name, ...x) { for (const f of this.listeners[name] || []) f(...x); }

  async open(query) {
    Runs.root = "../";
    const [beams, strengths, , , list] = await Promise.all([
      new Beams("../data2/").open(), fetch("strengths.json").then((r) => r.json()), Runs.open(), Settings.open("../"), guns(),
    ]);
    this.guns = list;
    this.beams = beams;
    this.each = new Map([["today", beams]]);
    this.data = beams.data;
    this.strengths = strengths.values;
    this.end = this.data.end;
    this.elements = this.data.index.elements;
    this.line = new Happens({ elements: this.elements, stops: this.data.stops, end: this.end });
    Setting.open({ guns: true, changed: () => this.tell("setting"), beam() {}, working() {}, about() {}, say: (title, text) => this.tell("say", title, text) });
    Setting.live.ask = () => {}; // this page computes by itself, below
    this._gun(query.get("gun"));
    Setting.read(query);
    await this.ask(false);
    return this;
  }

  // The beams of each gun apart, so that no run is shown for the wrong one
  beamsOf(id) {
    if (!this.each.has(id)) this.each.set(id, this.each.get("today").of(id));
    return this.each.get(id);
  }
  _gun(id) {
    this.gun = this.guns.find((g) => g.id === id) || this.guns[0];
    const old = this.beams, beams = this.beams = this.beamsOf(this.gun.id);
    if (old !== beams) { old.hush(); old.want([]); }
    beams.wait = () => Boolean(this.job);
    beams.come = () => { if (beams === this.beams && this.beam?.ready && !this.whole) this._take(this.beam, this.values); };
    Setting.machine(this.gun);
  }
  // Another gun at its own start values, with what the visitor has changed himself; or at `values`
  setGun(id, values) {
    if (id === this.gun.id && !values) return;
    const mine = values || Object.fromEntries(this.changed.map((k) => [k, this.get(k)]));
    this._gun(id);
    this.scans = this.next = null;
    for (const [k, v] of Object.entries(mine)) Setting.set(k, v, true);
    this.tell("gun");
    this.tell("setting");
    return this.ask(false);
  }

  get(knob) { return Setting.get(knob); }
  start(knob) { return Setting.start(knob); }
  get changed() { return Setting.changes(); }

  turn(knob, value, moving = false) { if (Setting.set(knob, value, moving)) this.ask(moving); }
  many(values, alone = true) {
    if (alone) Setting.reset();
    for (const [k, v] of Object.entries(values)) Setting.set(k, v, true);
    this.tell("setting");
    return this.ask(false);
  }

  // `rests`: the workbench computes by itself, with the same settings
  async ask(moving) {
    if (this.rests) return;
    const values = Setting.state(), id = ++this.asked, beams = this.beams;
    const near = await beams.at(values, moving);
    if (id !== this.asked) return;
    if (near) this._take(near, values);
    if (!moving && !beams.known(values)) return this._compute(values, id);
    if (!moving) { beams.want([values]); this.tell("work", null); } else if (!near) this._rough(values);
  }

  _take(beam, values) {
    this.beam = beam;
    this.values = values;
    this.whole = beam.ready;
    this.flight = this.line.flight(beam, (k) => values[k] ?? Setting.start(k));
    this.tell("beam");
  }

  // The tracker, one run at a time; a run nobody waits for any more is given up
  async _run(values, options, told) {
    this.tracker ||= await import("../live/live.js");
    this.job?.cancel();
    this.beams.hush();
    const job = this.job = this.tracker.run(values, { particles: PARTICLES, planes: true, machine: this.gun.id, ...options }, told);
    try { return await job; } finally { if (this.job === job) this.job = null; }
  }
  async _compute(values, id) {
    const beams = this.beams;
    this.tell("work", 0);
    try {
      const r = await this._run(values, {}, ({ progress }) => { if (id === this.asked) this.tell("work", progress); });
      beams.keep(values, r);
      const beam = await beams.at(values, false);
      if (id === this.asked && beam) this._take(beam, values);
      if (id === this.asked) this.tell("work", null, beam ? "" : "Almost no electron gets through at this setting.");
    } catch (e) { if (e.name !== "AbortError") { console.error(e); this.tell("work", null, "This setting could not be computed."); } }
  }
  // Only the newest wish is computed; the one under way is let end, so that something comes while one drags
  async _rough(values) {
    this.next = values;
    if (this.rushing) return;
    this.rushing = true;
    while (this.next) {
      const now = this.next, id = this.asked, beams = this.beams;
      this.next = null;
      try {
        beams.keep(now, await this._run(now, { rough: true }), true);
        const beam = beams === this.beams && await beams.at(now, true);
        if (beam && id <= this.asked && this.rushing) this._take(beam, now);
      } catch (e) { if (e.name !== "AbortError") console.error(e); break; }
    }
    this.rushing = false;
  }

  // The spot at the last screen for each value of one knob, [[value, mm], ...]: from strengths.json while everything else
  // is as at the start with the gun of today, else null until scan() has computed it
  spots(knob) {
    const others = this.changed.filter((k) => k !== knob);
    if (!others.length && this.gun.id === "today") return (this.strengths[knob] || []).filter((r) => r[1] !== null).map(([v, w, h]) => [v, Math.hypot(w, h) / Math.SQRT2]);
    return this.scans?.key === this._others(knob) ? this.scans.rows : null;
  }
  _others(knob) { return JSON.stringify([this.gun.id, knob, this.changed.filter((k) => k !== knob).map((k) => [k, this.get(k)])]); }
  async scan(knob, told) {
    const key = this._others(knob), values = Setting.state(), machine = this.gun.id, [lo, hi] = Setting.range(knob), rows = [];
    // another gun may need quite another current than today's
    const places = machine !== "today" && this.gun.start[knob] ? Array.from({ length: 13 }, (_, i) => lo + (hi - lo) * i / 12) : this.strengths[knob].map((r) => r[0]).filter((_, i) => i % 2 === 0);
    this.tracker ||= await import("../live/live.js");
    let next = 0;
    const hand = async (worker) => {
      while (next < places.length) {
        const v = places[next++], r = await this.tracker.run({ ...values, [knob]: v }, { particles: 1000, worker, machine }), s = r.stats.YAG7;
        if (s.rms_x_mm) rows.push([v, Math.hypot(s.rms_x_mm, s.rms_y_mm) / Math.SQRT2]);
        told(rows.length / places.length);
      }
    };
    await Promise.all([11, 12, 13].map(hand));
    if (key === this._others(knob)) this.scans = { key, rows: rows.sort((a, b) => a[0] - b[0]) };
  }
}
