// Pictures of the beam: its shape as a screen shows it, and any two of a macroparticle's values against each other, with
// the points in the beam's own light or coloured by a third. Drawn on a canvas; no scene is needed.
import { color, density, ellipse, range, ticks, twiss } from "../beam3d/properties.js";

// {axis: [sign, unit, plain words, its values]}
export const AXES = {
  x: ["x", "mm", "sideways"], xp: ["x'", "mrad", "heading"], y: ["y", "mm", "height"], yp: ["y'", "mrad", "heading"],
  dt: ["t", "ps", "arrival"], dk: ["ΔE", "keV", "energy"],
};
export const LOOKS = {
  shape: ["Shape", "as on a screen", ["x", "y"]], x: ["Phase <i>space </i>x", "x, x'", ["x", "xp"]], y: ["Phase <i>space </i>y", "y, y'", ["y", "yp"]], energy: ["Energy, time", "chirp: ΔE, t", ["dt", "dk"]], own: ["Own axes", "press an axis", ["x", "dk"]],
};
// {colour: [name, sign and unit, 1: from below to above zero]}
export const COLOURS = { glow: ["Glow", "as it looks", 0], dk: ["Energy", "ΔE, keV", 1], dt: ["Arrival", "t, ps", 1], xp: ["Heading x", "x', mrad", 1], yp: ["Heading y", "y', mrad", 1], density: ["Density", "pC/mm³", 0] };

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), STEPS = [2, 3, 5, 7.5, 10, 15, 20, 30, 40, 60], sprites = new Map();
function sprite(css, r) {
  const key = `${css}${r}`; if (sprites.has(key)) return sprites.get(key); const c = document.createElement("canvas"), n = c.width = c.height = Math.max(2, Math.ceil(r * 2)), g = c.getContext("2d"), f = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  f.addColorStop(0, `rgba(${css},1)`); f.addColorStop(0.35, `rgba(${css},.42)`); f.addColorStop(1, `rgba(${css},0)`); g.fillStyle = f; g.fillRect(0, 0, n, n); if (sprites.size > 200) sprites.clear(); sprites.set(key, c); return c;
}

// The colour value of each point, and its range
export function colouring(at, by, charge) {
  if (by === "glow") return null;
  if (by === "density") { const r = at.raw, i = finite(r.dt); if (at.dense?.r !== r) at.dense = { r, v: density({ x_mm: pick(r.x, i), y_mm: pick(r.y, i), t_ps: pick(r.dt, i) }, charge), i }; const v = new Float32Array(r.x.length).fill(NaN); at.dense.i.forEach((k, n) => { v[k] = at.dense.v[n]; }); return { v, range: range(at.dense.v), signed: 0 }; }
  const v = at.raw[by]; return { v, range: range(v.filter((q) => q === q), 1), signed: 1 };
}
const finite = (a) => { const o = []; a.forEach((v, i) => v === v && o.push(i)); return o; }, pick = (a, i) => Float32Array.from(i, (k) => a[k]);

// What a look shows of the beam at a place: {keys, lists, ranges, equal}
export function view(at, look, own, hold) {
  const keys = look === "own" ? own : LOOKS[look][2], shape = keys[0] === "x" && keys[1] === "y", lists = shape ? [at.x, at.y] : keys.map((k) => at.raw[k]);
  if (shape) { let m = 0; const s = [], n = at.x.length; for (let i = 0; i < n; i++) s.push(Math.max(Math.abs(at.x[i]), Math.abs(at.y[i]))); s.sort((a, b) => a - b); m = s[Math.floor(n * 0.995)] * 1.12; const half = hold || STEPS.find((q) => q >= m) || 60; return { keys, lists, ranges: [[-half, half], [-half, half]], shape, half }; }
  const ranges = lists.map((l) => { const s = l.filter((v) => v === v).sort(), a = s[Math.floor(s.length * 0.004)], b = s[Math.ceil(s.length * 0.996) - 1], p = (b - a || 1) * 0.1; return [a - p, b + p]; }); return { keys, lists, ranges };
}

// `box`: the plot's place on the canvas [CSS px]; small pictures have the whole canvas
export function draw(canvas, v, { paint = null, small = false, box, ring = null, spot = null, ink = "#c9d3cb" } = {}) {
  const k = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return; if (canvas.width !== Math.round(W * k)) canvas.width = Math.round(W * k); if (canvas.height !== Math.round(H * k)) canvas.height = Math.round(H * k);
  const g = canvas.getContext("2d"), [X, Y, w, h] = box || [0, 0, W, H], [[x0, x1], [y0, y1]] = v.ranges; g.setTransform(k, 0, 0, k, 0, 0); g.globalCompositeOperation = "source-over"; g.fillStyle = "#050807"; g.fillRect(0, 0, W, H);
  // one scale for both directions of a shape: the smaller side has the whole range
  const m = Math.min(w, h), px = (x) => v.shape ? X + w / 2 + x / v.half * m / 2 : X + (x - x0) / (x1 - x0) * w, py = (y) => v.shape ? Y + h / 2 - y / v.half * m / 2 : Y + h - (y - y0) / (y1 - y0) * h;
  if (!small) {
    g.strokeStyle = "rgba(190,215,200,.13)"; g.lineWidth = 1; g.fillStyle = ink; g.font = "14px Barlow, sans-serif"; const spanx = v.shape ? [-v.half * w / m, v.half * w / m] : v.ranges[0], spany = v.shape ? [-v.half * h / m, v.half * h / m] : v.ranges[1];
    g.beginPath(); for (const [x, t] of ticks(spanx, Math.max(3, Math.round(w / 62)))) { const p = Math.round(px(x)) + 0.5; g.moveTo(p, Y); g.lineTo(p, Y + h); g.textAlign = "center"; if (p > X + 8 && p < X + w - 8) g.fillText(t, p, Y + h + 18); } for (const [y, t] of ticks(spany, Math.max(3, Math.round(h / 52)))) { const p = Math.round(py(y)) + 0.5; g.moveTo(X, p); g.lineTo(X + w, p); g.textAlign = "right"; if (p > Y + 6 && p < Y + h - 4) g.fillText(t, X - 8, p + 5); } g.stroke();
    g.strokeStyle = "rgba(200,225,210,.34)"; g.beginPath(); if (x0 < 0 && x1 > 0) { const p = Math.round(px(0)) + 0.5; g.moveTo(p, Y); g.lineTo(p, Y + h); } if (y0 < 0 && y1 > 0) { const p = Math.round(py(0)) + 0.5; g.moveTo(X, p); g.lineTo(X + w, p); } g.stroke();
  }
  g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip();
  const [a, b] = v.lists, n = a.length;
  if (paint) { // opaque points, the middle of the scale first, so that both ends can be seen
    const r = small ? 1.1 : 2.3, [lo, hi] = paint.range; for (let i = 0; i < n; i++) { const c = paint.v[i]; if (c !== c || a[i] !== a[i]) continue; const q = color((c - lo) / (hi - lo), paint.signed); g.fillStyle = `rgb(${q.map((x) => Math.round(x * 255))})`; g.beginPath(); g.arc(px(a[i]), py(b[i]), r, 0, 7); g.fill(); }
  } else {
    // as bright as they are crowded: a dense middle comes near white, a thin edge stays single points of light
    g.globalCompositeOperation = "lighter"; // the first ones stand for all: they come from a quasi-random sequence, of which every second one would not
    const m1 = small ? Math.min(n, 650) : n, r = small ? 1.7 : 2.6, area = blot(a, b, px, py, r * 2), crowd = m1 * r * r * 4 / area, k1 = clamp(1.5 / crowd, 0.022, 0.9), k2 = clamp(3.2 / crowd, 0.05, 1), wide = sprite("26,150,48", r * 2.8), core = sprite("120,235,84", r);
    g.globalAlpha = k1; for (let i = 0; i < m1; i++) if (a[i] === a[i]) g.drawImage(wide, px(a[i]) - r * 2.8, py(b[i]) - r * 2.8); g.globalAlpha = k2; for (let i = 0; i < m1; i++) if (a[i] === a[i]) g.drawImage(core, px(a[i]) - r, py(b[i]) - r); g.globalAlpha = 1;
  }
  g.globalCompositeOperation = "source-over"; if (ring) { g.strokeStyle = "#fff"; g.lineWidth = small ? 1 : 1.5; g.beginPath(); ring.forEach(([x, y], i) => i ? g.lineTo(px(x), py(y)) : g.moveTo(px(x), py(y))); g.stroke(); }
  if (spot) { g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1.5; g.beginPath(); g.ellipse(px(spot.x_mm), py(spot.y_mm), Math.abs(px(spot.rms_x_mm) - px(0)), Math.abs(py(spot.rms_y_mm) - py(0)), 0, 0, 7); g.stroke(); }
  g.restore();
}
// The area [px] that the points cover, from their covariance
function blot(a, b, px, py, least) { let n = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0; for (let i = 0; i < a.length; i++) if (a[i] === a[i]) { const x = px(a[i]), y = py(b[i]); n++; mx += x; my += y; xx += x * x; yy += y * y; xy += x * y; } if (!n) return 1; mx /= n; my /= n; xx = xx / n - mx * mx + least * least; yy = yy / n - my * my + least * least; xy = xy / n - mx * my; return 4 * Math.PI * Math.sqrt(Math.max(1, xx * yy - xy * xy)); }

// The rms ellipse of a phase space, and its numbers
export function orderly(at, plane, energy) {
  const r = at.raw, i = finite(r.dk), t = twiss({ [`${plane}_mm`]: pick(r[plane], i), [`${plane}p_mrad`]: pick(r[`${plane}p`], i), xp_mrad: pick(r.xp, i), yp_mrad: pick(r.yp, i), k_kev: pick(r.dk, i) }, plane, energy); return { ...t, ring: ellipse(t) };
}
