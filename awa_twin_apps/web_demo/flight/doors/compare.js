// The door "Compare": the spots of several settings at the last screen, beside each other at one scale; the visitor's own
// come first, and each electron gun at the same setting. A press shows one large; from there it goes into the machine. More of it, in
// 3D and along the line, is one link further.
import { Eye } from "../eye.js";

const KEPT = "flight-kept";
// [name, its settings, what it is called in an address: ?compare=charge]
const SETS = [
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
    machine.on("beam", () => this.show()).on("gun", () => this.show());
    this.more = make("a", { textContent: "Compare along the line, and in a table" });
    this.sets = Object.fromEntries(SETS.map(([name, list, id]) => {
      const fly = make("a", { className: "btn", textContent: "Fly them side by side in 3D", href: `../simulator-before/?compare=${id}&full=1` });
      return [id, make("section", {}, make("h3", { textContent: `${name}, with the gun of today` }), this._tiles(list), fly)];
    }));
    this._largeView();
    if (this.guns) this.sets.guns = this.guns;
    box.append(this.large, make("p", { className: "door-says", textContent: "The spot at the last screen, each group at one scale. Press one to see it large." }), keep, this.mine, ...(this.guns ? [this.guns] : []),
      ...Object.values(this.sets).filter((s) => s !== this.guns), make("nav", { className: "door-more" }, this.more));
  }
  // The same setting with each gun, and each gun at its own start; every one computed here by Pocketbeam, else a difference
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
      note("Pocketbeam computes all of these here, also the gun of today, so the difference comes from the guns and not from the program. Simulated, not measured."),
      note("The same amperes do not give the same field in both focusing coils, and the amperes of the older one are our assumption."));
  }
  // One after the other, in a worker of its own, so that nothing here stops the machine's run
  async _twins() {
    const { machine } = this;
    this.want = true;
    if (!this.guns || this.twinning) return;
    this.twinning = true;
    this.ran ||= new Map();
    try {
      while (this.want) {
        this.want = false;
        for (const t of this.guns.querySelectorAll(".twin")) {
          const values = t.start ? { ...machine.data.start(), ...t.gun.start } : Setting.state(), key = `${t.gun.id} ${JSON.stringify(Object.entries(values).sort())}`;
          if (t.shown === key) continue;
          if (!this.ran.has(key)) {
            t.sizeOf.textContent = "computing";
            const { run } = await import("../../live/live.js"), r = await run(values, { particles: 2000, worker: 14, machine: t.gun.id }).catch((e) => { console.error(e); return null; });
            this.ran.set(key, r && { ...r.screens.YAG7, numbers: r.stats.YAG7 });
            if (this.ran.size > 40) this.ran.delete(this.ran.keys().next().value);
          }
          const at = this.ran.get(key), n = at?.numbers;
          t.shown = key;
          t.seen = n?.rms_x_mm ? { at, n, half: 20 } : null;
          new Eye(t.canvasOf).draw(n?.rms_x_mm ? at : null, { half: 20, marks: false });
          t.sizeOf.textContent = n?.rms_x_mm ? `${size(n)} mm, ${n.energy_mev.toFixed(1)} MeV, ${Math.round(n.charge_pc)} pC` : "almost no electron arrives";
          if (this.want || this.box.hidden) break;
        }
        if (this.box.hidden) break;
      }
    } finally { this.twinning = false; }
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
    if (!seen) { says.textContent = "This one is not computed yet. Set the machine like this, and it will be."; return; }
    new Eye(canvas).draw(seen.at, { half: seen.half });
    says.textContent = `${f(seen.n.rms_x_mm)} mm wide and ${f(seen.n.rms_y_mm)} mm high (rms), with an emittance of ${f(seen.n.emit_x_um)} mm mrad and ${seen.n.energy_mev.toFixed(1)} MeV. The marks are millimetres from the middle.`;
  }
  _keep() {
    const gun = this.machine.gun, values = Object.fromEntries(this.machine.changed.map((k) => [k, this.machine.get(k)])), set = Object.entries(values).map(([k, v]) => `${Settings.list[k].label.replace(/ (current|power)$/, "")} ${Settings.value(k, v)}`).join(", ") || (gun.id === "today" ? "As it ran" : "Its start setting");
    const name = gun.id === "today" ? set : `${gun.name}: ${set}`;
    this.kept = [[name, values, gun.id], ...this.kept.filter(([n]) => n !== name)].slice(0, 9);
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
    return make("div", { className: "tiles" }, ...list.filter(([, , gun = "today"]) => this.machine.guns.some((g) => g.id === gun)).map(([name, values, gun = "today"]) => {
      const canvas = make("canvas"), size = make("span"), b = make("button", { type: "button", className: "tile" }, canvas, make("b", { textContent: name }), size);
      b.addEventListener("click", () => this._open(b));
      Object.assign(b, { values, gun: this.machine.guns.find((g) => g.id === gun), name, use: () => this.machine.setGun(gun, values), canvasOf: canvas, sizeOf: size });
      return b;
    }));
  }
  show() {
    if (this.box.hidden) return;
    if (!this.made) { this.made = true; this._own(); }
    this.draw();
  }
  async draw() {
    const { data } = this.machine, tiles = [...this.box.querySelectorAll(".tile:not(.twin)")], turn = this.turn = (this.turn || 0) + 1;
    this.more.href = `../simulator-before/?${Setting.write(new URLSearchParams({ runs: "" }))}`;
    this._twins();
    for (const t of tiles) {
      if (t.done) continue;
      const beams = this.machine.beamsOf(t.gun.id), values = { ...data.start(), ...t.gun.start, ...t.values }, beam = await beams.at(values, false);
      if (turn !== this.turn) return;
      if (!beam) { t.sizeOf.textContent = "press to compute"; continue; }
      const at = beam.at(data.end), n = beam.numbers(data.end);
      t.seen = { at, n, half: 14 };
      new Eye(t.canvasOf).draw(at, { half: 14, marks: false });
      t.sizeOf.textContent = `${size(n)} mm`;
      t.done = beams.known(values);
    }
  }
}
