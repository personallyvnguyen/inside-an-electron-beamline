// The beam along the whole line: the machine's parts in their places, a curve of the beam under them, each screen's picture
// tied to its place. A press on a part goes to its setting; the pointer reads the numbers at a place.
import { SCREENS, together } from "./beam.js";
import { reach } from "./glow.js";
import { make, put, three } from "./words.js";

// What the curve can show: [name, its columns, unit, from zero]
export const KINDS = [["Emittance", ["emit_x_um", "emit_y_um"], "mm\u00b7mrad", true], ["Energy", ["energy_mev"], "MeV", true], ["Alpha", ["alpha_x", "alpha_y"], "", false], ["Beta", ["beta_x", "beta_y"], "m", true], ["Gamma", ["gamma_x", "gamma_y"], "1/m", true], ["Lost", ["lost"], "%", true], ["Size", ["rms_x_mm", "rms_y_mm"], "mm", true], ["Off centre", ["x_mm", "y_mm"], "mm", false], ["Spread", ["spread_kev"], "keV", true], ["Length", ["length_ps"], "ps", true]];
export const FIRST_KIND = 6;
// These are many times larger for a moment in the field at the gun: the scale is for what comes after it [m]
const AFTER = { emit_x_um: 1, alpha_x: 1, gamma_x: 1 };
// A column of the line as it is shown
const percent = new WeakMap(), of = (line, k) => { if (k !== "lost" || !line.lost) return line[k] || []; if (!percent.has(line.lost)) percent.set(line.lost, Float32Array.from(line.lost, (v) => 100 * v)); return percent.get(line.lost); };
const TOP = 26, PARTS = 16, LEFT = 42, RIGHT = 8, FOOT = 20, HEAD = 36, GLIDE = 170;
const PAINT = { solenoid: "--solenoid", cavity: "--copper", quadrupole: "--quadrupole", corrector: "--corrector" };

export class Line {
  // on.part(name): a part was pressed; ties(): the middle of each picture [px from the left of the box]
  constructor(box, { on, ties }) {
    this.kind = FIRST_KIND;
    this.top = 0;
    this.canvas = make("canvas");
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "The beam along the line, from the cathode to the last screen");
    this.read = make("p", { className: "read", hidden: true });
    this.ties = ties;
    box.append(this.canvas, this.read);
    this.canvas.addEventListener("pointermove", (e) => this._point(e));
    this.canvas.addEventListener("pointerleave", () => { this.at = null; this.read.hidden = true; this.paint(); });
    this.canvas.addEventListener("click", (e) => { const p = this._part(this._in(e.offsetX), e.offsetY); if (p) on.part(p.name); });
  }

  show(beam, { over, moving, soft }) {
    const [, columns] = KINDS[this.kind];
    this.from = soft && this.beam && this.shownKind === this.kind ? this._curves() : null;
    this.began = this.from ? performance.now() : 0;
    Object.assign(this, { beam, over, shownKind: this.kind });
    let need = 0;
    for (const l of [beam.line, ...over.map((o) => o.line)]) for (const c of columns) of(l, c).forEach((v, i) => { if (l.z[i] >= (AFTER[columns[0]] || 0) && Math.abs(v) > need) need = Math.abs(v); });
    if (columns[0] === "lost") need = Math.max(need, 1);
    this.top = reach(need * 1.04, this.lastKind === this.kind ? this.top : 0, moving);
    this.lastKind = this.kind;
    this.paint();
  }
  _curves() { const [, columns] = KINDS[this.kind], t = this.began ? Math.min(1, (performance.now() - this.began) / GLIDE) : 1; return columns.map((c, i) => (this.from && t < 1 ? together(this.from[i], of(this.beam.line, c), t) : of(this.beam.line, c))); }
  tick() { if (!this.began) return false; const more = performance.now() - this.began < GLIDE; this.paint(); if (!more) { this.began = 0; this.from = null; } return more; }

  // The settings' part that is shown in the row of parts, or null
  mark(name) { if (this.marked === name) return; this.marked = name; this.paint(); }

  // Places are counted from the gun's side, whichever that is (../../direction.js)
  _in(x) { return Direction.rtl ? this.canvas.clientWidth - x : x; }
  _x(z) { const w = this.canvas.clientWidth - LEFT - RIGHT; return LEFT + z / 17.7927 * w; }
  _part(x, y) {
    if (y < TOP - 4 || y > TOP + PARTS + 8) return null;
    return Runs.index.elements.filter((e) => PAINT[e.kind]).map((e) => [Math.max(0, Math.abs(this._x(e.z_m) - x) - (this._x(e.width_m) - LEFT) / 2), e]).filter(([d]) => d < 7).sort((a, b) => a[0] - b[0])[0]?.[1] || null;
  }
  _point(e) {
    const p = this._part(this._in(e.offsetX), e.offsetY), z = (this._in(e.offsetX) - LEFT) / (this.canvas.clientWidth - LEFT - RIGHT) * 17.7927;
    this.canvas.style.cursor = p ? "pointer" : "";
    if (!this.beam || z < 0 || z > 17.7927) return;
    this.at = p ? null : z;
    const l = this.beam.line, i = l.z.findIndex((v) => v >= z), [name, columns, unit] = KINDS[this.kind], n = (c) => three(of(l, c)[i < 0 ? l.z.length - 1 : i]);
    put(this.read, p ? `${{ solenoid: "Focusing coil", cavity: p.name === "Gun" ? "Electron gun" : "Accelerating cavity", quadrupole: "Four-pole magnet", corrector: "Steering magnet" }[p.kind]} ${p.name === "Gun" ? "" : p.name} at ${p.z_m.toFixed(1)} m` : `${z.toFixed(1)} m: ${name.toLowerCase()} ${columns.map(n).join(" / ")} ${unit}`);
    this.read.hidden = false;
    const wide = this.canvas.clientWidth, x = p ? this._in(this._x(p.z_m)) : e.offsetX;
    this.read.style.left = `${Math.max(Direction.say(4, LEFT), Math.min(wide - this.read.offsetWidth - 4, x - this.read.offsetWidth / 2))}px`;
    this.paint();
  }

  paint() {
    const { canvas, beam } = this, r = Math.min(3, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H || !beam) return;
    const w = Math.round(W * r), h = Math.round(H * r);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const c = canvas.getContext("2d"), css = getComputedStyle(canvas), color = (n) => css.getPropertyValue(n).trim(), [, columns, unit, zero] = KINDS[this.kind], X = (z) => this._x(z), F = H - FOOT, T = TOP + PARTS + HEAD, Y = zero ? (v) => F - v / this.top * (F - T) : (v) => (F + T) / 2 - v / this.top * (F - T) / 2;
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H); Direction.canvas(c, W);
    // each picture's thread to its place
    const ties = this.ties().map((x) => (x === undefined ? x : this._in(x)));
    c.strokeStyle = color("--edge"); c.lineWidth = 1; c.globalAlpha = 0.8;
    SCREENS.forEach((s, i) => { const x = Math.round(X(Runs.index.positions[s])) + 0.5; c.beginPath(); if (ties[i] !== undefined) { c.moveTo(ties[i], 0); c.bezierCurveTo(ties[i], 14, x, 8, x, TOP - 2); } else c.moveTo(x, TOP - 2); c.lineTo(x, F); c.stroke(); });
    c.globalAlpha = 1;
    // the parts
    c.fillStyle = color("--slot"); c.fillRect(X(0), TOP + PARTS / 2 - 1, X(17.7927) - X(0), 2);
    for (const e of Runs.index.elements) {
      if (!PAINT[e.kind]) continue;
      const k = e.kind === "corrector" ? 3 : Math.max(3, X(e.width_m) - X(0)), tall = { corrector: 8, quadrupole: 16, solenoid: 16, cavity: 10 }[e.kind], on = this.marked === e.name;
      c.fillStyle = color(PAINT[e.kind]); c.globalAlpha = on || !this.marked ? 1 : 0.4;
      c.fillRect(Math.max(LEFT, X(e.z_m) - k / 2), TOP + (PARTS - tall) / 2, k, tall);
      if (on) { c.globalAlpha = 1; c.strokeStyle = color("--ink"); c.lineWidth = 2; c.strokeRect(Math.max(LEFT, X(e.z_m) - k / 2) - 3, TOP + (PARTS - tall) / 2 - 3, k + 6, tall + 6); }
    }
    c.globalAlpha = 1;
    // the scale
    c.font = `14px ${css.fontFamily}`; c.fillStyle = color("--ink-2"); c.strokeStyle = color("--slot"); c.lineWidth = 1; c.textAlign = "right"; c.textBaseline = "middle";
    for (const v of zero ? [0, this.top / 2, this.top] : [-this.top, 0, this.top]) { const y = Math.round(Y(v)) + 0.5; c.beginPath(); c.moveTo(LEFT, y); c.lineTo(W - RIGHT, y); c.stroke(); c.fillText(three(v), LEFT - 6, y + (v === this.top ? 4 : v === 0 && zero ? -3 : 0)); }
    c.textBaseline = "alphabetic"; c.fillText(unit, LEFT - 6, T - 12); c.textAlign = "center";
    for (let z = 0; z <= 16; z += 2) c.fillText(z ? String(z) : "0 m", X(z) + (z ? 0 : 6), H - 4);
    c.save(); c.beginPath(); c.rect(LEFT, T - 3, W - LEFT - RIGHT, F - T + 6); c.clip();
    const draw = (z, v, style, width, dash) => { c.strokeStyle = style; c.lineWidth = width; c.setLineDash(dash); c.beginPath(); for (let i = 0; i < z.length; i++) i ? c.lineTo(X(z[i]), Y(v[i])) : c.moveTo(X(z[i]), Y(v[i])); c.stroke(); c.setLineDash([]); };
    for (const o of this.over) columns.forEach((k, i) => { c.globalAlpha = i ? 0.55 : 1; draw(o.line.z, of(o.line, k), o.color, 1.5, i ? [2, 4] : []); });
    c.globalAlpha = 1;
    this._curves().forEach((v, i) => draw(beam.line.z, v, color("--glow"), i ? 1.75 : 2.5, i ? [4, 4] : []));
    c.restore();
    if (this.at) { c.strokeStyle = color("--ink"); c.globalAlpha = 0.6; c.beginPath(); c.moveTo(X(this.at), T); c.lineTo(X(this.at), F); c.stroke(); c.globalAlpha = 1; }
    this.unit = unit;
  }
}
