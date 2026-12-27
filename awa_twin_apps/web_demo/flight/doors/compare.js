// The door "Compare": the spots of several settings at the last screen, beside each other at one scale; the visitor's own
// come first, and each electron gun at the same setting. A press shows one large; from there it goes into the machine. More of it, in
// 3D and along the line, is one link further.
import { Eye } from "../eye.js";
import { Answers, packed, spotOf } from "./answers.js";

const KEPT = "flight-kept";
// [name, its settings, what it is called in an address: ?compare=charge]
export const SETS = [
  ["The focusing coil turned up", [["360 A", { SolM_current: 360 }], ["399 A, as it ran", {}], ["430 A", { SolM_current: 430 }], ["460 A", { SolM_current: 460 }], ["490 A", { SolM_current: 490 }]], "solenoid"],
  ["More and more electrons", [["100 pC", { charge_pC: 100 }], ["500 pC", { charge_pC: 500 }], ["1,000 pC", { charge_pC: 1000 }], ["2,000 pC, as it ran", {}], ["3,000 pC", { charge_pC: 3000 }]], "charge"],
];
const size = (n) => { const s = Math.hypot(n.rms_x_mm, n.rms_y_mm) / Math.SQRT2; return s < 10 ? s.toFixed(2) : "over 10"; };
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };

export class CompareDoor {
  constructor(box, machine) {
    Object.assign(this, { box, machine });
    try { this.kept = JSON.parse(localStorage.getItem(KEPT)) || []; } catch { this.kept = []; }
    const keep = make("button", { type: "button", className: "btn main", textContent: "Keep the setting I have now" });
    keep.addEventListener("click", () => this._keep());
    this.mine = make("section");
    this.guns = this._guns();
    this.answers = new Answers(machine, () => this._paint());
    machine.on("beam", () => this.show()).on("gun", () => this.show());
    this.more = make("a", { textContent: "Compare along the line, and in a table" });
    this.sets = Object.fromEntries(SETS.map(([name, list, id]) => {
      const fly = make("a", { className: "btn", textContent: "Fly them side by side in 3D", href: `../side-by-side/?compare=${id}&full=1` });
      return [id, make("section", {}, make("h3", { textContent: `${name}, with the gun of today` }), this._tiles(list), fly)];
    }));
    this._largeView();
    if (this.guns) this.sets.guns = this.guns;
    box.append(this.large, make("p", { className: "door-says", textContent: "The spot at the last screen, each group at one scale. Press one to see it large." }), keep, this.mine, ...(this.guns ? [this.guns] : []),
      ...Object.values(this.sets).filter((s) => s !== this.guns), make("nav", { className: "door-more" }, this.more));
  }
  // The same setting with each gun, and each gun at its own start; every one by Pocketbeam, else a difference
  // could be the program's and not the gun's
  _guns() {
    const { machine } = this;
    if (machine.guns.length < 2) return null;
    const all = machine.guns.length === 2 ? "The two guns" : "The guns";
    const row = (start) => make("div", { className: "tiles pair" }, ...machine.guns.map((gun) => {
      const canvas = make("canvas"), size = make("span"), b = make("button", { type: "button", className: "tile twin" }, canvas, make("b", { textContent: gun.name }), size);
      b.addEventListener("click", () => this._open(b));
      return Object.assign(b, { gun, start, name: `${gun.name}, at ${start ? "its own start setting" : "the setting you have now"}`, use: () => machine.setGun(gun.id, start ? {} : Setting.state()), canvasOf: canvas, sizeOf: size });
    }));
    const note = (text) => make("p", { className: "door-source", textContent: text });
    return make("section", {}, make("h3", { textContent: `${all}, each at its own start setting` }), row(true), make("h3", { textContent: `${all}, at the setting you have now` }), row(false),
      note("Pocketbeam computed all of these, also the gun of today, so the difference comes from the guns and not from the program. Simulated, not measured."),
      note("The same amperes do not give the same field in both focusing coils, and the amperes of the older one are our assumption."));
  }
  // One of them over the whole width of the panel, in place of the row
  _largeView() {
    const back = make("button", { type: "button", className: "btn", textContent: "Back to all" }), use = make("button", { type: "button", className: "btn main", textContent: "Set the machine like this" });
    this.large = make("section", { className: "tile-large", hidden: true }, make("h2"), make("canvas"), make("p"), make("div", { className: "door-presets" }, use, back));
    back.addEventListener("click", () => this._close());
    use.addEventListener("click", () => { this.opened.use(); this._close(); });
  }
  _open(tile) {
    this.opened = tile;
    this.from = this.box.parentElement.scrollTop;
    this.box.classList.add("one-large");
    this.large.hidden = false;
    this.box.parentElement.scrollTop = 0;
    this.large.querySelector("h2").textContent = tile.name;
    this._drawLarge();
  }
  _close() {
    this.box.classList.remove("one-large");
    this.large.hidden = true;
    this.box.parentElement.scrollTop = this.from;
    this.opened.focus({ preventScroll: true });
    this.opened = null;
  }
  _drawLarge() {
    const { seen } = this.opened, says = this.large.querySelector("p"), canvas = this.large.querySelector("canvas"), f = (v) => v.toFixed(2);
    canvas.hidden = !seen;
    if (!seen) { says.textContent = "This one is being computed, or almost no electron arrives."; return; }
    new Eye(canvas).draw(seen.at, { half: seen.half });
    says.textContent = `${seen.rough ? "An estimate, the full run follows: " : ""}${f(seen.n.rms_x_mm)} mm wide and ${f(seen.n.rms_y_mm)} mm high (rms), with an emittance of ${f(seen.n.emit_x_um)} mm mrad and ${seen.n.energy_mev.toFixed(1)} MeV. The marks are millimetres from the middle.`;
  }
  _keep() {
    const gun = this.machine.gun, values = Object.fromEntries(this.machine.changed.map((k) => [k, this.machine.get(k)])), set = Object.entries(values).map(([k, v]) => `${Settings.list[k].label.replace(/ (current|power)$/, "")} ${Settings.value(k, v)}`).join(", ") || (gun.id === "today" ? "As it ran" : "Its start setting");
    const name = gun.id === "today" ? set : `${gun.name}: ${set}`;
    this.kept = [[name, values, gun.id, this._now() && packed(this._now())], ...this.kept.filter(([n]) => n !== name)].slice(0, 9);
    this._store();
  }
  // The spot of the machine as it is shown, if that is the beam of the present setting
  _now() {
    const { beam, values, data } = this.machine, now = Setting.state();
    return beam && Object.keys(now).every((k) => values[k] === now[k]) ? { ...beam.at(data.end), numbers: beam.numbers(data.end) } : null;
  }
  // The set an address asked for comes first
  first(id) { const s = this.sets[id]; if (s) this.mine.after(s); }
  _store() { try { localStorage.setItem(KEPT, JSON.stringify(this.kept)); } catch { /* a browser that keeps nothing */ } this._own(); this.draw(); }
  _own() {
    const clear = make("button", { type: "button", className: "btn plain", textContent: "Forget mine" });
    clear.addEventListener("click", () => { this.kept = []; this._store(); });
    this.mine.replaceChildren(...(this.kept.length ? [make("h3", { textContent: "Yours" }), this._tiles(this.kept), clear] : []));
  }
  _tiles(list) {
    return make("div", { className: "tiles" }, ...list.filter(([, , gun = "today"]) => this.machine.guns.some((g) => g.id === gun)).map(([name, values, gun = "today", spot]) => {
      const canvas = make("canvas"), size = make("span"), b = make("button", { type: "button", className: "tile" }, canvas, make("b", { textContent: name }), size);
      b.addEventListener("click", () => this._open(b));
      Object.assign(b, { values, near: spot && spotOf(spot), gun: this.machine.guns.find((g) => g.id === gun), name, use: () => this.machine.setGun(gun, values), canvasOf: canvas, sizeOf: size });
      return b;
    }));
  }
  show() {
    if (this.box.hidden) return void this.answers.want([]);
    if (!this.made) { this.made = true; this._own(); }
    this.draw();
  }
  // Each picture's setting; what is not known yet is asked for. The pictures come from answers.js, by _paint()
  async draw() {
    const { data } = this.machine, base = data.index.base, start = data.start(), wish = [], turn = this.turn = (this.turn || 0) + 1;
    this.more.href = `../side-by-side/?${Setting.write(new URLSearchParams({ runs: "" }))}`;
    for (const t of this.box.querySelectorAll(".tile")) {
      t.all = { ...base, ...start, ...(t.values || t.start ? t.gun.start : Setting.state()), ...t.values };
      // the visitor's own and the sets: a run that the machine has already is as good
      t.run = t.values && ((t.gun.id === "today" && this.answers.run(t.all)) || t.run);
      // until it is computed: the spot kept with the setting, or the one the machine shows now
      if (!t.values && !t.start) t.near = t.gun === this.machine.gun ? this._now() : null;
      if (!t.run) wish.push([t.gun.id, t.all, Boolean(t.near)]);
    }
    this._paint();
    await Promise.all([...this.box.querySelectorAll(".tile")].map(async (t) => {
      if (!t.values || t.run) return;
      const beams = this.machine.beamsOf(t.gun.id), beam = beams.known({ ...start, ...t.gun.start, ...t.values }) && await beams.at({ ...start, ...t.gun.start, ...t.values }, false);
      if (beam) t.run = { at: { ...beam.at(data.end), numbers: beam.numbers(data.end) }, part: 1 };
    }));
    if (turn !== this.turn) return;
    this._paint();
    if (!wish.length) this.answers.ready(this.machine.guns.at(-1).id);
    this.answers.want(wish.filter(([gun, all]) => ![...this.box.querySelectorAll(".tile")].some((t) => t.run && t.all === all)));
  }
  // The picture, its size in words, and a thin line that fills while the full run is computed
  _paint() {
    if (this.box.hidden) return;
    for (const t of this.box.querySelectorAll(".tile")) {
      if (!t.all) continue;
      const got = t.run || this.answers.get(t.gun.id, t.all), { part, rough } = got, at = got.at || t.near, n = at?.numbers;
      if (!t.line) t.canvasOf.after(t.line = make("i", { className: "tile-line" }));
      t.line.style.transform = `scaleX(${part})`;
      t.line.style.visibility = part < 1 ? "visible" : "hidden";
      if (at ? t.shown === at : t.shown) { if (!at) t.sizeOf.textContent = "being computed"; continue; }
      t.shown = at;
      t.seen = n?.rms_x_mm ? { at, n, rough, half: t.values ? 14 : 20 } : null;
      if (t === this.opened) this._drawLarge();
      new Eye(t.canvasOf).draw(n?.rms_x_mm ? at : null, { half: t.values ? 14 : 20, marks: false });
      t.sizeOf.textContent = !at ? "being computed" : !n.rms_x_mm ? "almost no electron arrives" : `${rough ? "about " : ""}${size(n)} mm${t.values ? "" : `, ${n.energy_mev.toFixed(1)} MeV, ${Math.round(n.charge_pc)} pC`}`;
    }
  }
}
