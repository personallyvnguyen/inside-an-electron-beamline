// A flat graph of spot.js that one can take hold of: drag it, zoom it with the wheel, two fingers, + and -; press twice or
// "Back to the middle" to see it as it was. Pointing at an electron shows its two values.
//
//   import { Pan } from "../pan.js";
//   const pan = new Pan(canvas, { changed: () => draw() });          // the canvas's parent needs a position (relative)
//   const { mid, half } = pan.view([0, 0], [5, 5]);                  // what to draw instead of the usual middle and reach
//   pan.drawn(Spot.draw(canvas, { x, y, mid, half, ... }), x, y, ["x, mm", "x′, mrad"]);
//
// A page that scrolls is not caught: the wheel zooms, and one finger drags up and down, only after a press into the graph.
import { recenter } from "./recenter.js";

const NEAR = 14, LEAST = 0.2, MOST = 40;
const minus = (t) => t.replace("-", "\u2212");

export class Pan {
  constructor(canvas, { changed }) {
    Object.assign(this, { canvas, changed, off: [0, 0], zoom: 1, fingers: new Map() });
    canvas.tabIndex = 0;
    canvas.classList.add("pan");
    this.tip = document.createElement("span");
    this.tip.className = "electron";
    this.tip.hidden = true;
    this.tip.append(document.createElement("b"));
    canvas.parentNode.append(this.tip);
    this.button = recenter(canvas.parentNode, { moved: () => this.moved, back: () => this.reset() });
    this._listen();
  }
  get moved() { return this.zoom !== 1 || this.off[0] !== 0 || this.off[1] !== 0; }
  view(mid, half) { return { mid: mid.map((m, i) => m + this.off[i]), half: half.map((h) => h / this.zoom) }; }
  // What stands on the canvas now, as Spot.draw() returned it
  drawn(seen, x, y, labels) { Object.assign(this, { seen, x, y, labels }); this.tip.hidden = true; }
  reset() { this.off = [0, 0]; this.zoom = 1; this._moved(); }

  _moved() { this.tip.hidden = true; this.button.show(); this.changed(); }
  // The picture inside the axes, in the window
  _box() {
    const r = this.canvas.getBoundingClientRect(), e = Spot.EDGE;
    return { left: r.left + e.left, top: r.top + e.top, w: r.width - e.left - e.right, h: r.height - e.top - e.bottom };
  }
  _drag(dx, dy) {
    if (!this.seen) return;
    const { w, h } = this._box(), [a, b] = this.seen.half;
    this.off = [this.off[0] - dx / w * 2 * a, this.off[1] + dy / h * 2 * b];
    this._moved();
  }
  // Nearer by `factor`; what is under the place (x, y) of the window stays there
  _nearer(factor, x, y) {
    if (!this.seen) return;
    const to = Math.min(MOST, Math.max(LEAST, this.zoom * factor)), box = this._box(), [a, b] = this.seen.half;
    const stays = 1 - this.zoom / to;
    if (x !== undefined) {
      this.off = [
        this.off[0] + ((x - box.left) / box.w * 2 - 1) * a * stays,
        this.off[1] - ((y - box.top) / box.h * 2 - 1) * b * stays,
      ];
    }
    this.zoom = to;
    this._moved();
  }

  _listen() {
    const { canvas, fingers } = this, held = () => document.activeElement === canvas;
    canvas.addEventListener("pointerdown", (ev) => {
      if (ev.button) return;
      fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
      this.gap = 0;
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener("pointermove", (ev) => {
      const was = fingers.get(ev.pointerId);
      if (!was) { this._point(ev); return; }
      fingers.set(ev.pointerId, [ev.clientX, ev.clientY]);
      if (fingers.size === 1) { this._drag(ev.clientX - was[0], ev.clientY - was[1]); return; }
      const [a, b] = [...fingers.values()], gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (this.gap) this._nearer(gap / this.gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      this.gap = gap;
    });
    for (const w of ["pointerup", "pointercancel"]) canvas.addEventListener(w, (ev) => { fingers.delete(ev.pointerId); this.gap = 0; });
    canvas.addEventListener("pointerleave", () => { this.tip.hidden = true; });
    canvas.addEventListener("wheel", (ev) => {
      if (!held() && !ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault();
      this._nearer(Math.exp(-Math.max(-60, Math.min(60, ev.deltaY)) * 0.004), ev.clientX, ev.clientY);
    }, { passive: false });
    canvas.addEventListener("dblclick", () => this.reset());
    canvas.addEventListener("keydown", (ev) => {
      const factor = { "+": 1.25, "=": 1.25, "-": 0.8 }[ev.key];
      if (!factor || ev.ctrlKey || ev.metaKey) return;
      ev.preventDefault();
      this._nearer(factor);
    });
  }

  // The electron next to the pointer, with its values
  _point(ev) {
    if (!this.seen || ev.pointerType !== "mouse") return;
    const { x, y, labels, seen: { mid, half } } = this, box = this._box();
    const kx = box.w / 2 / half[0], ky = box.h / 2 / half[1];
    const px = ev.clientX - box.left - box.w / 2, py = ev.clientY - box.top - box.h / 2;
    let best = -1, least = NEAR * NEAR;
    for (let i = 0; i < x.length; i++) {
      const d = ((x[i] - mid[0]) * kx - px) ** 2 + ((y[i] - mid[1]) * ky + py) ** 2;
      if (d < least) { least = d; best = i; }
    }
    this.tip.hidden = best < 0;
    if (best < 0) return;
    const value = (v, label) => { const [name, unit] = label.split(", "); return `${name} ${minus(v.toFixed(2))} ${unit}`; };
    const at = this.canvas.parentNode.getBoundingClientRect(), left = box.left + box.w / 2 + (x[best] - mid[0]) * kx - at.left;
    this.tip.firstChild.textContent = `${value(x[best], labels[0])}, ${value(y[best], labels[1])}`;
    this.tip.style.left = `${left}px`;
    this.tip.style.top = `${box.top + box.h / 2 - (y[best] - mid[1]) * ky - at.top}px`;
    this.tip.classList.toggle("before", left > at.width / 2);
  }
}
