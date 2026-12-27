// The setting of the machine and its beam, for the whole page. The beam comes from a stored run of RF-Track where there is
// one, else it is computed here by Pocketbeam (../live). While a control is moved an estimate follows it at once
// (../live/slide.js), and the run takes over when it rests.
//
//   const m = await new Machine().open(query);
//   m.on("beam", () => ...);          // m.beam, m.flight and m.values are new
//   m.on("work", (part) => ...);      // 0 to 1 while it computes, null when it is done
//   m.turn("SolM_current", 430, true) // true: still being moved
import { Beams } from "../beams.js";
import { Happens } from "../happens.js";
import { GUNS } from "./doors/gun.js";

export class Machine {
  constructor() { this.gun = GUNS[0]; this.listeners = {}; }
  on(name, f) { (this.listeners[name] ||= []).push(f); return this; }
  tell(name, ...x) { for (const f of this.listeners[name] || []) f(...x); }

  async open(query) {
    Runs.root = "../";
    const [beams, strengths] = await Promise.all([
      new Beams("../data2/").open(), fetch("strengths.json").then((r) => r.json()), Runs.open(), Settings.open("../"),
    ]);
    this.beams = beams;
    this.data = beams.data;
    this.strengths = strengths.values;
    this.end = this.data.end;
    this.elements = this.data.index.elements;
    this.line = new Happens({ elements: this.elements, stops: this.data.stops, end: this.end });
    Setting.open({ changed: () => this.tell("setting"), beam() {}, working() {}, about() {}, say: (title, text) => this.tell("say", title, text) });
    Setting.live.ask = () => {}; // this page computes by itself, below
    Setting.read(query);
    this.tracker = await import("../live/live.js");
    this.follow = await this.tracker.follow(beams, (beam, about) => this._take(beam, about.values, about), {
      working: (part) => this.tell("work", part),
      failed: (e) => { console.warn(e.message); this.tell("work", null, /electron/.test(e.message) ? e.message : "This setting could not be computed."); },
    });
    beams.wait = () => this.follow.busy;
    beams.come = () => { if (this.beam?.ready && !this.whole && !this.beam.instant) this._take(this.beam, this.values); };
    await this.ask(false);
    return this;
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

  async ask(moving) {
    const values = Setting.state();
    if (moving) { this.follow.move(values); return; }
    if (this.beams.known(values)) this.beams.want([values]);
    await this.follow.rest(values);
  }
  // A control is about to be moved: what stands in while it moves is fetched
  hold(knob) { this.follow.take(knob.replace(".steering", "")); }

  // `about`: {how: "estimate" or "computed", error}, as ../live/slide.js says it
  _take(beam, values, about = this.about) {
    this.beam = beam;
    this.about = about;
    this.values = values;
    this.whole = beam.ready;
    this.flight = this.line.flight(beam, (k) => values[k] ?? this.data.index.base[k]);
    this.tell("beam");
  }

  // The spot at the last screen for each value of one knob, [[value, mm], ...]: from strengths.json while everything else
  // is as at the start, else null until scan() has computed it
  spots(knob) {
    const others = this.changed.filter((k) => k !== knob);
    if (!others.length) return (this.strengths[knob] || []).filter((r) => r[1] !== null).map(([v, w, h]) => [v, Math.hypot(w, h) / Math.SQRT2]);
    return this.scans?.key === this._others(knob) ? this.scans.rows : null;
  }
  _others(knob) { return JSON.stringify([knob, this.changed.filter((k) => k !== knob).map((k) => [k, this.get(k)])]); }
  async scan(knob, told) {
    const key = this._others(knob), values = Setting.state(), places = this.strengths[knob].map((r) => r[0]).filter((_, i) => i % 2 === 0), rows = [];
    let next = 0;
    const hand = async (worker) => {
      while (next < places.length) {
        const v = places[next++], r = await this.tracker.run({ ...values, [knob]: v }, { particles: 1000, worker }), s = r.stats.YAG7;
        if (s.rms_x_mm) rows.push([v, Math.hypot(s.rms_x_mm, s.rms_y_mm) / Math.SQRT2]);
        told(rows.length / places.length);
      }
    };
    await Promise.all([11, 12, 13].map(hand));
    this.scans = { key, rows: rows.sort((a, b) => a[0] - b[0]) };
  }
}
