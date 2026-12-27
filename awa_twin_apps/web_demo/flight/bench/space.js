// Phase space and energy at the chosen screen, small: position against direction, sideways and up and down, and time against energy.
import { Glow, reach } from "./glow.js";
import { make, put, three } from "./words.js";

// [name, across, up, their units, the outline in a run's shapes, the full names of the axes]
export const SPACES = [
  ["Phase space x", "x", "xp", "mm", "mrad", "xxp", ["x, mm", "x\u2032, mrad"]],
  ["Phase space y", "y", "yp", "mm", "mrad", "yyp", ["y, mm", "y\u2032, mrad"]],
  ["Time and energy", "dt", "dk", "ps", "keV", "tk", ["time, ps", "energy \u2212 mean, keV"]],
];

export class Spaces {
  constructor(box, on) {
    this.all = SPACES.map(([name, a, b, ua, ub, shape], i) => {
      const canvas = make("canvas"), wide = make("small", { className: "across" }), high = make("small", { className: "up" }), open = make("button", { type: "button", className: "vac", title: `${name}, larger` }, canvas, high, wide);
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", name);
      open.addEventListener("click", () => on.large(i));
      box.append(make("figure", {}, open, make("figcaption", { textContent: name })));
      return { a, b, ua, ub, shape, wide, high, glow: new Glow(canvas), half: [0, 0] };
    });
  }

  show(beam, { picked, over, moving, soft }) {
    const q = beam.screens[picked];
    for (const p of this.all) {
      const [mx, rx] = spread(q[p.a]), [my, ry] = spread(q[p.b]);
      p.half = [reach(3 * rx, p.half[0], moving), reach(3.2 * ry, p.half[1], moving)];
      p.glow.draw(q[p.a], q[p.b], { mid: [mx, my], half: p.half }, over.map((o) => ({ ...o, e: o.shape[picked]?.[p.shape] })), soft);
      put(p.wide, `\u00b1${three(p.half[0])} ${p.ua}`);
      put(p.high, `\u00b1${three(p.half[1])} ${p.ub}`);
    }
  }
  tick(now) { let more = false; for (const p of this.all) more = (p.glow.began && p.glow.show(now)) || more; return more; }
  again() { for (const p of this.all) p.glow.show(); }
}
function spread(v) { let s = 0, q = 0; for (const a of v) { s += a; q += a * a; } const n = v.length || 1; s /= n; return [s, Math.sqrt(Math.max(0, q / n - s * s))]; }
