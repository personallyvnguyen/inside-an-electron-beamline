// One picture, large, over the results: the beam on a screen, phase space, or the energy. The settings and the list of runs
// stay beside it, so one goes on changing. Left and right: the next screen. Esc or the same press: back.
import { SCREENS } from "./beam.js";
import { ring } from "./glow.js";
import { EDGE_MM, onScreen } from "../../screen.js";
import { SPACES } from "./space.js";
import { make, put, three } from "./words.js";

const HOWS = [["camera", "As a camera sees it"], ["dots", "Every particle"], ["density", "Density"]];

export class Large {
  constructor(box, on) {
    Object.assign(this, { box, on, how: "camera", open: false });
    this.title = make("h2");
    this.say = make("p");
    this.hows = make("div", { className: "tabs" }, ...HOWS.map(([k, t]) => { const b = make("button", { type: "button", textContent: t }); b.dataset.how = k; b.addEventListener("click", () => { this.how = k; this.draw(); }); return b; }));
    const go = (t, way, d) => { const b = make("button", { type: "button", className: "btn round", title: t }); b.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`; b.setAttribute("aria-label", t); b.addEventListener("click", way); return b; };
    this.canvas = make("canvas");
    box.append(make("header", {}, this.title, this.hows, make("span", { className: "steps" }, go("Screen before", () => this.next(-1), "M12 4l-6 6 6 6"), go("Next screen", () => this.next(1), "M8 4l6 6-6 6")), go("Back to all results", () => this.shut(), "M4 4l12 12M16 4L4 16")), this.canvas, this.say);
    // they stand and point as the beam flies (../../direction.js)
    const steps = box.querySelector(".steps"); steps.dataset.along = ""; for (const s of steps.querySelectorAll("svg")) s.dataset.along = "";
  }
  show(what) { if (this.open && this.what === what) { this.shut(); return; } this.what = what; this.open = true; this.box.hidden = false; this.draw(); this.on.changed(); }
  shut() { if (!this.open) return; this.open = false; this.box.hidden = true; this.on.changed(); }
  next(way) { this.on.pick(SCREENS[(SCREENS.indexOf(this.picked) + way + SCREENS.length) % SCREENS.length]); }
  take(beam, picked, over) { Object.assign(this, { beam, picked, over }); if (this.open) this.draw(); }

  draw() {
    if (!this.beam) return;
    const q = this.beam.screens[this.picked], space = SPACES[this.what], [a, b, labels, key] = space ? [space[1], space[2], space[6], space[5]] : ["x", "y", ["x, mm", "y, mm"], "xy"], n = q.x.length;
    put(this.title, `${space ? space[0] : "The beam"} at ${this.picked}`);
    for (const e of this.hows.children) e.setAttribute("aria-pressed", String(e.dataset.how === this.how));
    if (n < 3) { put(this.say, "No electrons arrive here."); return; }
    const seen = Spot.draw(this.canvas, { x: q[a], y: q[b], how: this.how, same: !space, labels, over: (c, X, Y) => { if (!space) { c.save(); c.strokeStyle = "#aebab2"; c.lineWidth = 1.5; c.beginPath(); c.arc(X(0), Y(0), X(EDGE_MM) - X(0), 0, 2 * Math.PI); c.stroke(); c.restore(); } for (const o of this.over) ring(c, { ...o, e: o.shape[this.picked]?.[key] }, X, Y); } });
    if (!seen) return;
    put(this.say, `${n.toLocaleString("en-US")} particles${!space && onScreen(q) < 0.995 ? `, ${three(100 * (1 - onScreen(q)))} % beside the screen, which ends 25 mm from its middle` : ""}${seen.outside ? `, ${seen.outside} outside the picture` : ""}${seen.smooth ? `, smoothed over ${three(Math.max(...seen.smooth))} ${space ? space[3] : "mm"}` : ""}`);
  }
}
