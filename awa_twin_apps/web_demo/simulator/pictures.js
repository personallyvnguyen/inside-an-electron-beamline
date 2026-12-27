// Two flat pictures on a canvas: what a screen shows (or two other values of each macroparticle against each other), and
// the beam's width along the whole line.

// {kind: [its name, what goes across, what goes up, one sentence]}, each value [key, sign, unit]
export const KINDS = {
  shape: ["Shape", ["x", "x", "mm"], ["y", "y", "mm"], "What a screen here would show. The orange ring is one rms."],
  x: ["Phase space x", ["x", "x", "mm"], ["xp", "x\u2032", "mrad"], "Each electron: its place left or right, and where it is heading. A thin line is an orderly beam."],
  y: ["Phase space y", ["y", "y", "mm"], ["yp", "y\u2032", "mrad"], "Each electron: its height, and where it is heading. A thin line is an orderly beam."],
  energy: ["Energy, time", ["dt", "t", "ps"], ["dk", "\u0394E", "keV"], "Early electrons are at the left. A slope means that early and late electrons differ in energy: a chirp."],
};
const STEPS = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 60], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), minus = (t) => String(t).replace("-", "\u2212");
export const step = (mm) => STEPS.find((s) => s >= mm) || 60;
const round = (span, n) => { const q = span / n, p = 10 ** Math.floor(Math.log10(q)), r = q / p; return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * p; };

function fit(canvas) {
  const k = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return null;
  if (canvas.width !== Math.round(W * k)) canvas.width = Math.round(W * k); if (canvas.height !== Math.round(H * k)) canvas.height = Math.round(H * k);
  const g = canvas.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; return { g, W, H };
}
// The beam at a place, `at` of Beam.at(): the sharp picture of ../shared/spot.js. The shape reaches `half` mm; the other
// kinds keep their scale until the beam has outgrown it or is far smaller, so that a change is seen as one
const held = {}, NICE = [1, 1.5, 2, 3, 4, 5, 6, 8, 10];
function hold(k, v) { let m = 0; const s = []; for (let i = 0; i < v.length; i += 3) if (v[i] === v[i]) s.push(Math.abs(v[i])); s.sort((a, b) => a - b); m = (s[Math.floor(s.length * 0.99)] || 1e-3) * 1.15; if (!held[k] || m > held[k] || m < held[k] / 3) { const e = 10 ** Math.floor(Math.log10(m)); held[k] = NICE.find((q) => q * e >= m) * e; } return held[k]; }
// How the beam is drawn: each macroparticle sharp (the start), smoothed as a camera sees it, or as density with contour lines
const LOOKS = [["dots", "Dots"], ["camera", "Camera"], ["density", "Density"]]; let look = "dots";
{
  const box = document.createElement("span"); box.id = "looks"; box.setAttribute("role", "group"); box.setAttribute("aria-label", "How the beam is drawn");
  for (const [k, name] of LOOKS) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = name; b.dataset.term = `look-${k}`; b.dataset.act = ""; b.setAttribute("aria-pressed", String(k === look));
    b.addEventListener("click", () => { look = k; for (const c of box.children) c.setAttribute("aria-pressed", String(c === b)); if (globalThis.sim) globalThis.sim.stale = true; }); box.append(b);
  }
  document.getElementById("drawn")?.prepend(box);
}
// `pan`: the graph's hold (../pan.js), `over`: what is drawn on top (../marks.js)
export function spot(canvas, at, kind, half, pan, over) {
  const [, across, up] = KINDS[kind], a = at[across[0]], b = at[up[0]], shape = kind === "shape", x = [], y = [];
  for (let i = 0; i < a.length; i++) if (a[i] === a[i] && b[i] === b[i]) { x.push(a[i]); y.push(b[i]); }
  const labels = [across, up].map(([, name, unit]) => `${name}, ${unit}`);
  const reach = shape ? [half, half] : [hold(across[0], a), hold(up[0], b)];
  const seen = Spot.draw(canvas, { x, y, how: look, ...pan.view([0, 0], reach), same: shape, labels, ellipse: true, over });
  if (seen) pan.drawn(seen, x, y, labels);
}
// The same without axes, for the corner of a phone
export function small(canvas, at, half) {
  const c = fit(canvas); if (!c) return; const { g, W, H } = c, h = H - 20, k = Math.min(W, h) / 2 / half; g.fillStyle = "#050807"; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(110,240,96,.5)"; for (let i = 0; i < at.x.length; i++) if (at.x[i] === at.x[i]) g.fillRect(W / 2 + at.x[i] * k - 0.7, h / 2 - at.y[i] * k - 0.7, 1.4, 1.4);
  g.fillStyle = "#f0f4f0"; g.font = "14px Barlow, sans-serif"; g.textAlign = "center"; g.fillText(`${at.numbers.rms_x_mm.toFixed(2)} \u00d7 ${at.numbers.rms_y_mm.toFixed(2)}`, W / 2, H - 6);
}

// The beam from above along the line: `lines` (Beam.line()), the one of `lit` filled, the others as outlines; `start` dashed.
// `X(z)` gives the place of z metres [px], `half` the mm from the middle to the edge, `focus` [[z, width, color, on], ...]
// Returns where it wrote: {names: [[screen, middle, width], ...], ns: [middle, width] of the last time, font} [px]
export function along(canvas, { lines, lit = 0, start, X, half, focus, screens, end, clock }) {
  const c = fit(canvas); if (!c) return; const { g, W, H } = c, font = clamp(W / 100, 14, 19), h = H - font * 2.9, mid = h / 2, k = h / 2 / half;
  g.clearRect(0, 0, W, H); g.fillStyle = "#050807"; g.fillRect(X(0), 0, X(end) - X(0), h);
  g.save(); g.beginPath(); g.rect(X(0), 0, X(end) - X(0), h); g.clip();
  // where a magnet squeezes: its color, over the whole height
  for (const [z, wide, css, on] of focus) { const x = X(z - wide / 2), w = Math.max(2, X(z + wide / 2) - x); g.globalAlpha = on ? 0.42 : 0.12; g.fillStyle = css; g.fillRect(x, 0, w, h); } g.globalAlpha = 1;
  const edge = (w, m, s) => { const l = w; for (let j = 0; j < l.z.length; j++) { const i = s < 0 ? l.z.length - 1 - j : j; g.lineTo(X(l.z[i]), mid - (l.x_mm[i] + s * m * l.rms_x_mm[i]) * k); } };
  lines.forEach((way, i) => { if (i !== lit) return; for (const [m, a] of [[2.1, 0.26], [1.5, 0.3], [0.9, 0.44]]) { g.beginPath(); edge(way, m, 1); edge(way, m, -1); g.closePath(); g.fillStyle = `rgba(84,224,88,${a})`; g.fill(); } });
  const outline = (way) => { for (const s of [1, -1]) { g.beginPath(); edge(way, 2.1, s); g.stroke(); } };
  g.lineWidth = 1.5; g.strokeStyle = "rgba(190,240,180,.55)"; lines.forEach((way, i) => { if (i !== lit) outline(way); }); if (start) { g.setLineDash([5, 5]); g.strokeStyle = "rgba(255,255,255,.7)"; outline(start); g.setLineDash([]); }
  g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 1; g.beginPath(); g.moveTo(X(0), Math.round(mid) + 0.5); g.lineTo(X(end), Math.round(mid) + 0.5); g.stroke(); g.restore();
  const ink = getComputedStyle(canvas).color; g.font = `${font}px Barlow, sans-serif`; g.fillStyle = ink; let last = -99, time = null; const names = [];
  // where two names do not fit beside each other, as on a phone, the last screen keeps its own
  const final = screens.at(-1)[0];
 
  for (const [n, z] of screens) { const x = X(z), w = g.measureText(n).width; g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(Math.round(x), 0, 1, h); g.fillStyle = ink; const at = clamp(x, w / 2 + 4, W - w / 2 - 4); if (at - w / 2 < last + 6 || (n !== final && at + w / 2 > W - g.measureText(final).width - 10)) continue; last = at + w / 2; g.textAlign = "center"; g.fillText(n, at, h + font * 1.15); names.push([n, at, w]); }
  // the same line in time
  const total = clock.at(end), each = W < 600 ? 10 : 5; g.fillRect(X(0), h + font * 1.55, X(end) - X(0), 1); for (let ns = 0; ns < total; ns += each) { const x = X(clock.place(ns)), name = ns + each > total ? `${ns} ns` : String(ns); g.fillRect(Math.round(x), h + font * 1.55, 1, 5); g.fillText(name, Math.max(x, 8), H - 2); time = [Math.max(x, 8), g.measureText(name).width]; }
  return { names, ns: time, font };
}
