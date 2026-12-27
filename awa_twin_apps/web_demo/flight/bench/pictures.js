// The beam on all six screens at once, at one scale. A press on a picture makes it large; a press on its name takes the
// numbers and the phase space from that screen.
import { SCREENS, ellipse } from "./beam.js";
import { Glow, reach } from "./glow.js";
import { EDGE_MM, wordFor } from "../../screen.js";
import { make, put, three } from "./words.js";

export class Pictures {
  // on.pick(screen), on.large(screen)
  constructor(box, on) {
    this.half = 0;
    this.fitted = false;
    this.all = SCREENS.map((s) => {
      const canvas = make("canvas"), open = make("button", { type: "button", className: "vac", title: `${s}, larger` }, canvas), size = make("span"), name = make("button", { type: "button", className: "screen", title: `The numbers at ${s}` }, make("b", { textContent: s }), size), bar = make("span", { className: "bar" }), word = make("span", { className: "word" });
      canvas.setAttribute("role", "img");
      open.append(bar, word);
      open.addEventListener("click", () => on.large(s));
      name.addEventListener("click", () => on.pick(s));
      const figure = make("figure", {}, open, name);
      box.append(figure);
      return { s, canvas, name, size, bar, figure, word, glow: new Glow(canvas, { cross: true, edge: EDGE_MM }), half: 0 };
    });
  }

  show(beam, { picked, over, moving, soft }) {
    const need = (s) => { const n = beam.stats[s]; return Math.max(Math.abs(n.x_mm) + 2.7 * n.rms_x_mm, Math.abs(n.y_mm) + 2.7 * n.rms_y_mm); };
    this.half = reach(Math.max(...SCREENS.map(need)), this.half, moving);
    for (const p of this.all) {
      const q = beam.screens[p.s], n = beam.stats[p.s];
      p.half = this.fitted ? reach(need(p.s), p.half, moving) : this.half;
      p.glow.draw(q.x, q.y, { mid: [0, 0], half: [p.half, p.half] }, over.map((o) => ({ ...o, e: o.shape[p.s]?.xy })), soft);
      const off = wordFor(q);
      put(p.word, off && { "too wide": "Too large", "mostly off": "Mostly off", missed: "Off the screen" }[off]);
      put(p.size, n.arriving ? `${three(n.rms_x_mm)} \u00d7 ${three(n.rms_y_mm)}` : "no beam");
      p.name.setAttribute("aria-pressed", String(p.s === picked));
      p.canvas.setAttribute("aria-label", `The beam on ${p.s}: ${three(n.rms_x_mm)} by ${three(n.rms_y_mm)} mm rms${off && `, ${{ "too wide": "larger than the screen", "mostly off": "mostly beside the screen", missed: "beside the screen" }[off]}`}`);
      // a length one can compare with, about a third of the picture
      const l = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].filter((v) => v < 0.8 * p.half).pop() || 0.01;
      p.bar.hidden = !this.fitted && p !== this.all[0];
      put(p.bar, `${l} mm`);
      p.bar.style.setProperty("--long", `${50 * l / p.half}%`);
    }
  }
  tick(now) { let more = false; for (const p of this.all) more = (p.glow.began && p.glow.show(now)) || more; return more; }
  again() { for (const p of this.all) p.glow.show(); }
}
export const shapesOf = (beam) => Object.fromEntries(SCREENS.map((s) => { const p = beam.screens[s]; return [s, { xy: ellipse(p.x, p.y), xxp: ellipse(p.x, p.xp), yyp: ellipse(p.y, p.yp), tk: ellipse(p.dt, p.dk) }]; }));
