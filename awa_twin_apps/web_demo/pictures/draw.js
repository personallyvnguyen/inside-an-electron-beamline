// What the page's moving pictures share: a canvas that draws only while it is in view, the colours, the glow of a beam.

const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const motion = { on: !calm.matches };
const stages = new Set();
/** Everything on the page moves, or stands still. */
export function move(on) { motion.on = on; for (const again of stages) again(); }

document.addEventListener("beam-direction", () => { for (const again of stages) again(); });

/** `draw(c, w, h, t)` on `canvas` whenever it is in view: `t` in seconds, or null when nothing moves. Returns a function that
 * asks for another picture; with `moves` false there is one only when asked. */
export function stage(canvas, draw, moves = true) {
  const c = canvas.getContext("2d");
  let seen = false, w = 0, h = 0, asked = 0;
  const again = () => { if (seen && w && !asked) asked = requestAnimationFrame(frame); };
  function frame(now) {
    asked = 0;
    const d = Math.min(2, devicePixelRatio || 1), W = Math.round(w * d), H = Math.round(h * d);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.font = "15px Barlow, sans-serif"; c.lineWidth = 1; c.globalAlpha = 1; c.textAlign = "left"; c.setLineDash([]);
    draw(c, w, h, motion.on ? now / 1000 : null);
    if (moves && motion.on) again();
  }
  new ResizeObserver(() => { w = canvas.clientWidth; h = canvas.clientHeight; again(); }).observe(canvas);
  new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; again(); }).observe(canvas);
  document.fonts?.ready.then(again);
  stages.add(again);
  return again;
}

// The drawings stay dark in both modes, as the inside of a pipe is, so their colours are fixed
export const C = { beam: "#a2ec68", ink: "#f6f2ea", dim: "#a9a297", line: "#4a4640", copper: "#cf7b43", solenoid: "#4a86ec", quadrupole: "#e0503f", corrector: "#ecba2a", steel: "#8b9196", crystal: "#d9e6a8" };

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, f) => a + (b - a) * f;
export const ease = (f) => { f = clamp(f); return f * f * (3 - 2 * f); };
/** The value of `ys` at `x`, straight between the places `xs`. */
export function between(xs, ys, x) {
  let i = 0; while (i < xs.length - 2 && xs[i + 1] < x) i++;
  return mix(ys[i], ys[i + 1], clamp((x - xs[i]) / (xs[i + 1] - xs[i])));
}

/** A soft round spot of rms size `rms` [px], `light` from 0 to 1. */
export function spot(c, x, y, rms, light = 1) {
  const r = Math.max(1.5, 2.6 * rms), g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, v] of [[0, 1], [0.2, 0.86], [0.4, 0.55], [0.6, 0.24], [0.8, 0.06], [1, 0]]) g.addColorStop(at, `rgba(${Math.round(mix(110, 205, v))},${Math.round(mix(200, 255, v))},${Math.round(mix(70, 160, v))},${v * light})`);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}

/** A line through `points` [[x, y], ...]. */
export function trace(c, points, colour, width = 2) {
  c.strokeStyle = colour; c.lineWidth = width; c.lineJoin = "round"; c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
}

/** Words on a drawing, kept inside its width `w`. */
export function word(c, text, x, y, colour = C.ink, align = "left", w = 1e9) {
  const n = c.measureText(text).width, from = align === "center" ? x - n / 2 : align === "right" ? x - n : x;
  c.fillStyle = colour; c.textAlign = "left"; c.fillText(text, clamp(from, 4, Math.max(4, w - n - 4)), y);
}

export const $ = (id) => document.getElementById(id);
export const few = (v, n = 1) => v.toFixed(n);
