// How strong the present setting is: a track from off to too strong, today's value as a thin mark, the stretch that gives
// the smallest spot at the end as a light band, and a thumb to turn it. The value beside it can be typed.
import { best } from "./phases.js";

const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
export const shown = (v) => String(Number(Number(v).toPrecision(4))).replace("-", "\u2212");

export class Gauge {
  // `on.turn(knob, value, moving)`
  constructor(box, on) {
    this.box = box;
    this.on = on;
    box.innerHTML = `<div class="gauge-track"><i class="gauge-band"></i><i class="gauge-start"></i>
      <input class="slider" type="range" step="any"></div><div class="gauge-words"></div>`;
    [this.track, this.words] = box.children;
    [this.band, this.mark, this.input] = this.track.children;
    this.input.addEventListener("input", () => this.on.turn(this.knob, this._stepped(), true));
    this.input.addEventListener("change", () => this.on.turn(this.knob, this._stepped(), false));
    // near today's value it catches
    this.input.addEventListener("pointerdown", () => { this.held = true; });
    for (const w of ["pointerenter", "pointerdown", "focus"]) this.input.addEventListener(w, () => this.on.hold?.(this.knob));
    addEventListener("pointerup", () => { this.held = false; });
  }
  _stepped() {
    const v = Number(this.input.value), start = this.start;
    return Math.abs(v - start) < (this.hi - this.lo) * 0.008 ? start : Number(v.toPrecision(4));
  }
  _x(v) { return Math.min(1, Math.max(0, (v - this.lo) / (this.hi - this.lo))); }

  show(phase, knob, machine) {
    const fresh = knob !== this.knob;
    this.knob = knob;
    this.box.hidden = !knob;
    if (!knob) return;
    [this.lo, this.hi] = phase.kind === "solenoid" ? [0, Setting.range(knob)[1]] : Setting.range(knob);
    this.start = machine.start(knob);
    const v = machine.get(knob), name = Settings.list[knob];
    if (fresh) { this.input.min = this.lo; this.input.max = this.hi; this.input.setAttribute("aria-label", `${name.called}, ${name.label}`); }
    if (!this.held || fresh) this.input.value = v;
    this.input.setAttribute("aria-valuetext", Settings.value(knob, v));
    this.mark.style.left = `${this._x(this.start) * 100}%`;
    this.mark.hidden = Math.abs(this.start - v) < 1e-6;
    const band = phase.kind === "solenoid" ? best(machine.spots(knob)) : null;
    this.band.hidden = !band;
    if (band) { this.band.style.left = `${this._x(band.from) * 100}%`; this.band.style.width = `${(this._x(band.to) - this._x(band.from)) * 100}%`; }
    this._words(phase, band);
  }

  // At most three words under the track, never two on one place
  _words(phase, band) {
    const list = [];
    if (phase.kind === "solenoid" || phase.kind === "cavity") list.push([0, "off"]);
    if (phase.kind === "solenoid" && band) {
      const mid = (this._x(band.from) + this._x(band.to)) / 2;
      list.push([mid / 2, "too weak"], [mid, "right"]);
      if (mid < 0.82) list.push([1, "too strong"]);
    } else if (phase.kind === "solenoid") list.push([1, "strong"]);
    if (phase.kind === "cavity") list.push([this._x(1), "full"]);
    if (phase.kind === "quadrupole") list.push([0, "flat and wide"], [0.5, "off"], [1, "tall and narrow"]);
    if (phase.kind === "corrector") list.push([0, this.knob.endsWith("x") ? "right" : "down"], [0.5, "off"], [1, this.knob.endsWith("x") ? "left" : "up"]);
    if (phase.kind === "Gun") list.push(...({ charge_pC: [[0, "few"], [1, "many electrons"]], Gun_P_actual: [[0, "weaker"], [1, "stronger"]], Gun_phid: [[0, "early"], [1, "late"]] }[this.knob]));
    const key = JSON.stringify(list);
    if (key === this.told) return;
    this.told = key;
    this.words.replaceChildren(...list.map(([x, t]) => {
      const e = document.createElement("span");
      put(e, t);
      e.className = t === "right" && phase.kind === "solenoid" ? "good" : "";
      e.style.left = `${x * 100}%`;
      e.style.transform = `translateX(${x < 0.04 ? 0 : x > 0.96 ? -100 : -50}%)`;
      return e;
    }));
  }
}
