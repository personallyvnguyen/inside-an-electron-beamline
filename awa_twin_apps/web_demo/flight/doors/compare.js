// The door "Compare": the spots of several settings at the last screen, beside each other at one scale; the visitor's own
// come first. A press shows one large; from there it goes into the machine. More of it, in 3D and along the line, is one link further.
import { Eye } from "../eye.js";

const KEPT = "flight-kept";
// [name, its settings, what it is called in an address: ?compare=charge]
const SETS = [
  ["The focusing coil turned up", [["360 A", { SolM_current: 360 }], ["399 A, as it ran", {}], ["430 A", { SolM_current: 430 }], ["460 A", { SolM_current: 460 }], ["490 A", { SolM_current: 490 }]], "solenoid"],
  ["More and more electrons", [["100 pC", { charge_pC: 100 }], ["500 pC", { charge_pC: 500 }], ["1,000 pC", { charge_pC: 1000 }], ["2,000 pC, as it ran", {}], ["3,000 pC", { charge_pC: 3000 }]], "charge"],
];
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };

export class CompareDoor {
  constructor(box, machine) {
    Object.assign(this, { box, machine });
    try { this.kept = JSON.parse(localStorage.getItem(KEPT)) || []; } catch { this.kept = []; }
    const keep = make("button", { type: "button", className: "btn main", textContent: "Keep the setting I have now" });
    keep.addEventListener("click", () => this._keep());
    this.mine = make("section");
    this.more = make("a", { textContent: "Compare along the line, and in a table" });
    this.sets = Object.fromEntries(SETS.map(([name, list, id]) => {
      const fly = make("a", { className: "btn", textContent: "Fly them side by side in 3D", href: `../simulator-before/?compare=${id}&full=1` });
      return [id, make("section", {}, make("h3", { textContent: name }), this._tiles(list), fly)];
    }));
    this._largeView();
    box.append(this.large, make("p", { className: "door-says", textContent: "The spot at the last screen, all at the same scale. Press one to see it large." }), keep, this.mine,
      ...Object.values(this.sets), make("nav", { className: "door-more" }, this.more));
  }
  // One of them over the whole width of the panel, in place of the row
  _largeView() {
    const back = make("button", { type: "button", className: "btn", textContent: "Back to all" }), use = make("button", { type: "button", className: "btn main", textContent: "Set the machine like this" });
    this.large = make("section", { className: "tile-large", hidden: true }, make("h2"), make("canvas"), make("p"), make("div", { className: "door-presets" }, use, back));
    back.addEventListener("click", () => this._close());
    use.addEventListener("click", () => { this.machine.many(this.opened.values); this._close(); });
  }
  _open(tile, name) {
    this.opened = tile;
    this.from = this.box.parentElement.scrollTop;
    this.box.classList.add("one-large");
    this.large.hidden = false;
    this.box.parentElement.scrollTop = 0;
    this.large.querySelector("h2").textContent = name;
    this._drawLarge();
  }
  _close() {
    this.box.classList.remove("one-large");
    this.large.hidden = true;
    this.box.parentElement.scrollTop = this.from;
    this.opened.focus({ preventScroll: true });
    this.opened = null;
  }
  async _drawLarge() {
    const t = this.opened, { data, beams } = this.machine, beam = await beams.at({ ...data.start(), ...t.values }, false), says = this.large.querySelector("p");
    if (t !== this.opened) return;
    if (!beam) { says.textContent = "This one is not computed yet. Set the machine like this, and it will be."; return; }
    const n = beam.numbers(data.end), f = (v) => v.toFixed(2);
    new Eye(this.large.querySelector("canvas")).draw(beam.at(data.end), { half: 14 });
    says.textContent = `${f(n.rms_x_mm)} mm wide and ${f(n.rms_y_mm)} mm high (rms), with an emittance of ${f(n.emit_x_um)} mm mrad and ${n.energy_mev.toFixed(1)} MeV. The marks are millimetres from the middle.`;
  }
  _keep() {
    const values = Object.fromEntries(this.machine.changed.map((k) => [k, this.machine.get(k)])), name = Object.entries(values).map(([k, v]) => `${Settings.list[k].label.replace(/ (current|power)$/, "")} ${Settings.value(k, v)}`).join(", ") || "As it ran";
    this.kept = [[name, values], ...this.kept.filter(([n]) => n !== name)].slice(0, 9);
    this._store();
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
    return make("div", { className: "tiles" }, ...list.map(([name, values]) => {
      const canvas = make("canvas"), size = make("span"), b = make("button", { type: "button", className: "tile" }, canvas, make("b", { textContent: name }), size);
      b.addEventListener("click", () => this._open(b, name));
      Object.assign(b, { values, canvasOf: canvas, sizeOf: size });
      return b;
    }));
  }
  show() {
    if (this.box.hidden) return;
    if (!this.made) { this.made = true; this._own(); }
    this.draw();
  }
  async draw() {
    const { data, beams } = this.machine, tiles = [...this.box.querySelectorAll(".tile")], turn = this.turn = (this.turn || 0) + 1;
    this.more.href = `../simulator-before/?${Setting.write(new URLSearchParams({ runs: "" }))}`;
    for (const t of tiles) {
      if (t.done) continue;
      const values = { ...data.start(), ...t.values }, beam = await beams.at(values, false);
      if (turn !== this.turn) return;
      if (!beam) { t.sizeOf.textContent = "press to compute"; continue; }
      const at = beam.at(data.end), n = beam.numbers(data.end);
      new Eye(t.canvasOf).draw(at, { half: 14, marks: false });
      t.sizeOf.textContent = `${Math.hypot(n.rms_x_mm, n.rms_y_mm) < 14 ? (Math.hypot(n.rms_x_mm, n.rms_y_mm) / Math.SQRT2).toFixed(2) : "over 10"} mm`;
      t.done = beams.known(values);
    }
  }
}
