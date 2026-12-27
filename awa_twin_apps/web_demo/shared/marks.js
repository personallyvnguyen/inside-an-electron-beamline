// Draws into a graph of the beam what it means: the halves where electrons head out and back, where the dots go next, and ten
// electrons one can follow from graph to graph. For the picture of spot.js:
//
//   import { follow, marks } from "../marks.js";
//   const ten = follow(beam);                         // once for each beam; [] while beam.ready is false
//   Spot.draw(canvas, { x, y, ..., over: marks(kind, p, { halves: true, arrows: true, ten }) });   // p: beam.at(z); any of the three left out: not drawn
//
// kind: "shape" | "x" | "y" | "energy". AHEAD(kind, p) is the flight [m] that the arrows show: say it beside the graph.

// From the front of the bunch to its back, on the pictures' black
export const COLORS = ["#6db7ff", "#3fd6e0", "#ffffff", "#ffe14d", "#ffb13b", "#ff7d5c", "#ff5f9e", "#d38bff", "#9f8cff", "#c9c2b4"];
const raw = (p) => p.raw || p, COLUMNS = { shape: ["x", "y"], x: ["x", "xp"], y: ["y", "yp"], energy: ["dt", "dk"] };

// Ten macroparticles from the front of the bunch to its back, on both sides of the middle; the same ones everywhere on the line,
// all of which reach its end
export function follow(beam, from = 1.5, to = 17.7) {
  if (beam.ready === false) return []; const a = raw(beam.at(from)), dt = Float32Array.from(a.dt), x = Float32Array.from(a.x), y = Float32Array.from(a.y), last = raw(beam.at(to)); if (last.x.length !== x.length) return [];
  const all = []; let s = 0; for (let i = 0; i < x.length; i++) if (dt[i] === dt[i] && last.x[i] === last.x[i]) { all.push(i); s += x[i] * x[i]; } if (all.length < 100) return []; s = Math.sqrt(s / all.length); all.sort((i, j) => dt[i] - dt[j]);
  // in each tenth of the bunch the one nearest to a place that goes round the middle
  return COLORS.map((_, k) => { const part = all.slice(Math.floor(k * all.length / 10), Math.floor((k + 1) * all.length / 10)), t = k * 2.4, u = 1.1 * s * Math.cos(t), v = 1.1 * s * Math.sin(t), d = (i) => (x[i] - u) ** 2 + (y[i] - v) ** 2; return part.reduce((b, i) => d(i) < d(b) ? i : b, part[0]); });
}

function middle(A, B) { let n = 0, a = 0, b = 0, q = 0, r = 0, c = 0; for (let i = 0; i < A.length; i++) if (A[i] === A[i] && B[i] === B[i]) { n++; a += A[i]; b += B[i]; q += A[i] ** 2; r += B[i] ** 2; c += A[i] * B[i]; } a /= n; b /= n; return { a, b, s: Math.sqrt(q / n - a * a), t: Math.sqrt(r / n - b * b), k: c / n - a * b }; }
const NICE = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
// The flight in which an electron of the usual direction crosses two thirds of the beam's rms width, rounded
export function AHEAD(kind, p) { p = raw(p); if (kind === "energy") return 0; const x = middle(p.x, p.xp), y = middle(p.y, p.yp), l = 0.7 * (kind === "y" ? y.s / y.t : kind === "x" ? x.s / x.t : Math.min(x.s / x.t, y.s / y.t)); return NICE.filter((v) => v <= l).at(-1) || NICE[0]; }

function arrow(c, x, y, u, v) { const l = Math.hypot(u - x, v - y); if (l < 5) return; const d = Math.min(9, l * 0.5) / l, a = (u - x) * d, b = (v - y) * d; c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.moveTo(u - a - b * 0.55, v - b + a * 0.55); c.lineTo(u, v); c.lineTo(u - a + b * 0.55, v - b - a * 0.55); c.stroke(); }

export function marks(kind, p, { halves, arrows, ten = [] } = {}) {
  p = raw(p); const [A, B] = COLUMNS[kind].map((k) => p[k]), space = kind === "x" || kind === "y";
  return (c, X, Y, { left, top, w, h }) => {
    c.save(); const m = middle(A, B), mx = X(m.a), my = Y(m.b), L = arrows ? AHEAD(kind, p) : 0;
    if (halves && space) {
      const part = (x0, y0, x1, y1, css) => { c.fillStyle = css; c.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)); }, out = "rgba(255,150,90,.17)", back = "rgba(80,150,255,.2)", r = left + w, b = top + h;
      part(mx, top, r, my, out); part(left, my, mx, b, out); part(left, top, mx, my, back); part(mx, my, r, b, back);
      c.font = "600 15px Barlow, sans-serif"; c.lineWidth = 4; c.strokeStyle = "rgba(4,6,5,.85)"; const say = (t, x, y, side) => { c.textAlign = side; c.strokeText(t, x, y); c.fillText(t, x, y); };
      // in the corners that the cloud leaves free: names of the halves that are nearly empty stand there too
      c.fillStyle = "#ffb68c"; say("widening", r - 8, top + 20, "right"); say("widening", left + 8, b - 10, "left"); c.fillStyle = "#9cc6ff"; say("narrowing", left + 8, top + 20, "left"); say("narrowing", r - 8, b - 10, "right");
    }
    if (L && kind !== "energy") {
      c.strokeStyle = "#fff"; c.lineWidth = 1.8;
      if (space) { const z = Math.sqrt(Math.max(0, m.t * m.t - (m.k / m.s) ** 2)); for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8 * 2 * Math.PI, a = m.a + 1.7 * m.s * Math.cos(t), b = m.b + 1.7 * (m.k / m.s * Math.cos(t) + z * Math.sin(t)); arrow(c, X(a), Y(b), X(a + b * L), Y(b)); } }
      else for (const i of ten.length ? ten : [])  arrow(c, X(p.x[i]), Y(p.y[i]), X(p.x[i] + p.xp[i] * L), Y(p.y[i] + p.yp[i] * L));
    }
    ten.forEach((i, k) => { if (A[i] !== A[i] || B[i] !== B[i]) return; c.beginPath(); c.arc(X(A[i]), Y(B[i]), 5, 0, 7); c.fillStyle = COLORS[k]; c.fill(); c.lineWidth = 2; c.strokeStyle = "#040605"; c.stroke(); });
    c.restore();
  };
}
