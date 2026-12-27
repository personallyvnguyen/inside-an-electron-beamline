// A cloud of particles as a small glowing picture, drawn so that a better answer fades in and nothing jumps; on it the outlines
// of the runs that are laid over it.
//
//   const p = new Glow(canvas, { cross, edge });     // lines through the middle; the edge of the screen [mm]; beyond: its colour outside
//   p.draw(x, y, { mid: [0, 0], half: [5, 5] }, outlines, soft)   // outlines: [{ e: ellipse(), color, dash }]; soft: fade over
import { ellipse } from "./beam.js";

const CELLS = 168, FADE = 170;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

export class Glow {
  constructor(canvas, { cross = false, edge = 0, beyond = "rgba(20,26,23,.62)" } = {}) {
    Object.assign(this, { canvas, cross, edge, beyond });
    const layer = () => Object.assign(document.createElement("canvas"), { width: CELLS, height: CELLS });
    this.now = layer(); this.was = layer();
  }

  draw(x, y, frame, outlines = [], soft = false) {
    [this.now, this.was] = [this.was, this.now];
    paint(this.now, x, y, frame);
    Object.assign(this, { frame, outlines, x, y });
    this.began = soft && !calm && this.any ? performance.now() : 0;
    this.any = true;
    this.show();
  }

  // Again on the canvas at its size on the page; true while it still fades
  show(at = performance.now()) {
    if (!this.any) return false;
    const { canvas } = this, r = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r);
    if (!w || !h) return false;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const c = canvas.getContext("2d"), t = this.began ? Math.min(1, (at - this.began) / FADE) : 1;
    c.imageSmoothingQuality = "high";
    if (t < 1) { c.globalAlpha = 1; c.drawImage(this.was, 0, 0, w, h); c.globalAlpha = t; }
    c.drawImage(this.now, 0, 0, w, h);
    c.globalAlpha = 1;
    const { mid, half } = this.frame, X = (v) => w / 2 * (1 + (v - mid[0]) / half[0]), Y = (v) => h / 2 * (1 - (v - mid[1]) / half[1]);
    if (this.cross) { c.strokeStyle = "rgba(255,255,255,.13)"; c.lineWidth = r; c.beginPath(); c.moveTo(Math.round(X(0)) + 0.5, 0); c.lineTo(Math.round(X(0)) + 0.5, h); c.moveTo(0, Math.round(Y(0)) + 0.5); c.lineTo(w, Math.round(Y(0)) + 0.5); c.stroke(); }
    // the edge of the screen: what lies beyond it no camera sees
    if (this.edge) { c.beginPath(); c.rect(0, 0, w, h); c.arc(X(0), Y(0), X(this.edge) - X(0), 0, 2 * Math.PI, true); c.fillStyle = this.beyond; c.fill(); c.strokeStyle = "#aebab2"; c.lineWidth = 1.25 * r; c.beginPath(); c.arc(X(0), Y(0), X(this.edge) - X(0), 0, 2 * Math.PI); c.stroke(); }
    for (const o of this.outlines) ring(c, o, X, Y, r);
    if (t >= 1) this.began = 0;
    return t < 1;
  }
}

// The line around about 86 of 100 electrons of a bell-shaped beam: twice the rms in every direction
export function ring(c, { e, color, dash = [] }, X, Y, r = 1) {
  if (!e || !(e.xx > 0) || !(e.yy > 0)) return;
  const s = Math.sqrt(e.xx), k = e.xy / s, z = Math.sqrt(Math.max(0, e.yy - k * k));
  c.strokeStyle = color; c.lineWidth = 1.5 * r; c.setLineDash(dash.map((v) => v * r)); c.beginPath();
  for (let i = 0; i <= 90; i++) { const t = i / 45 * Math.PI, a = X(e.x + 2 * s * Math.cos(t)), b = Y(e.y + 2 * (k * Math.cos(t) + z * Math.sin(t))); i ? c.lineTo(a, b) : c.moveTo(a, b); }
  c.stroke(); c.setLineDash([]);
}

function paint(canvas, x, y, { mid, half }) {
  const n = CELLS, f = new Float32Array(n * n), kx = n / 2 / half[0], ky = n / 2 / half[1];
  for (let i = 0; i < x.length; i++) { const a = Math.floor((x[i] - mid[0]) * kx + n / 2), b = Math.floor(n / 2 - (y[i] - mid[1]) * ky); if (a >= 0 && a < n && b >= 0 && b < n) f[b * n + a]++; }
  const e = ellipse(x, y), slant = e.xy * e.xy / (e.xx * e.yy || 1), part = 0.72 * (x.length || 1) ** (-1 / 6) * Math.max(0.3, Math.sqrt(Math.max(0, 1 - slant)));
  const sigma = [Math.sqrt(e.xx) * kx, Math.sqrt(e.yy) * ky].map((v) => Math.max(0.9, Math.min(n / 14, v * part)));
  const g = blur(blur(f, n, n, sigma[0], true), n, n, sigma[1], false);
  let top = 0; for (const v of g) if (v > top) top = v;
  const im = new ImageData(n, n), o = new Uint32Array(im.data.buffer), q = top ? (SHADES.length - 1) / top : 0;
  for (let i = 0; i < g.length; i++) o[i] = SHADES[Math.round(g[i] * q)];
  canvas.getContext("2d").putImageData(im, 0, 0);
}

// A round reach that holds `need`: it grows at once, and shrinks only when much smaller is enough and nothing is dragged
const STEPS = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
export function reach(need, was, moving) {
  if (!(need > 0)) return was || 1;
  if (was && need <= was && (moving || need > 0.55 * was)) return was;
  const p = 10 ** Math.floor(Math.log10(need));
  return p * STEPS.find((s) => s * p >= need * 0.9999);
}
