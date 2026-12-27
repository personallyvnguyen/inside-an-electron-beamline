"use strict";

// The sketches of "How it computes". The first is a small simulation of its own: dots in a plane, their charge counted
// on a grid, the grid's push, a magnet's squeeze, and a step in time, in the order the real one has.

const $ = (id) => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const GREEN = "#a2ec68", BLUE = "#6ea0f4", PALE = "#e9e4d8", DIM = "rgba(233,228,216,.28)";
const MINUS = "\u2212";

// The van der Corput sequence of base `b`
function halton(i, b) { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; }
function disk(n, u) { return Array.from({ length: n }, (_, i) => { const [a, b] = u(i), r = Math.sqrt(a), t = 2 * Math.PI * b; return [r * Math.cos(t), r * Math.sin(t)]; }); }
const even = (n) => disk(n, (i) => [halton(i + 1, 2), halton(i + 1, 3)]);

function fit(canvas) {
  const r = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
  const c = canvas.getContext("2d");
  c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
  return [c, w, h];
}
function dots(c, p, x, y, k, r = 1.7) { c.fillStyle = GREEN; for (const q of p) { c.beginPath(); c.arc(x + q[0] * k, y + q[1] * k, r, 0, 7); c.fill(); } }
function arrow(c, x, y, dx, dy, color) {
  const l = Math.hypot(dx, dy);
  if (l < 3) return;
  const a = dx / l, b = dy / l, h = Math.min(7, l * 0.5);
  c.strokeStyle = c.fillStyle = color; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx - a * h, y + dy - b * h); c.stroke();
  c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx - a * h - b * h * 0.6, y + dy - b * h + a * h * 0.6); c.lineTo(x + dx - a * h + b * h * 0.6, y + dy - b * h - a * h * 0.6); c.fill();
}

// --- the loop
const N = 500, CELLS = 14, SPAN = 1.7, DT = 0.08, OWN = 0.9, LENS = 1.9, PHASE_MS = [4000, 4000, 4000, 3000], past = [];
// how long a phase stays while it plays: 7 s at the slow end of the pace, half a second at the fast one
function pace() { const s = 7 * (0.5 / 7) ** (Number($("pace").value) / 100); PHASE_MS.splice(0, 4, ...[1, 1, 1, 0.75].map((q) => q * s * 1000)); }
const sim = { p: [], v: [], f: [], m: [], phase: 0, at: 0, steps: 0, run: false, own: true, lens: true, move: 0 };

function reset() { sim.p = even(N).map(([x, y]) => [x * 0.9, y * 0.9]); sim.v = sim.p.map(() => [0, 0]); sim.steps = 0; sim.phase = 0; past.length = 0; count(); }

function count() {
  const g = new Float64Array(CELLS * CELLS), h = 2 * SPAN / CELLS;
  for (const [x, y] of sim.p) { const i = Math.floor((x + SPAN) / h), j = Math.floor((y + SPAN) / h); if (i >= 0 && j >= 0 && i < CELLS && j < CELLS) g[j * CELLS + i] += 1 / N; }
  sim.g = g;
  // each full box pushes: in a plane the push falls with the distance
  const full = [];
  g.forEach((q, k) => { if (q) full.push([-SPAN + (k % CELLS + 0.5) * h, -SPAN + (Math.floor(k / CELLS) + 0.5) * h, q]); });
  sim.f = sim.p.map(([x, y]) => { let a = 0, b = 0; for (const [u, w, q] of full) { const dx = x - u, dy = y - w, r = dx * dx + dy * dy + h * h * 0.4; a += q * dx / r; b += q * dy / r; } return sim.own ? [a * OWN, b * OWN] : [0, 0]; });
  sim.m = sim.p.map(([x, y]) => (sim.lens ? [-x * LENS, -y * LENS] : [0, 0]));
}

function next() {
  past.push({ p: sim.p, v: sim.v, old: sim.old, phase: sim.phase, steps: sim.steps }); if (past.length > 400) past.shift();
  sim.phase = (sim.phase + 1) % 4; sim.at = 0;
  if (sim.phase === 3) {
    sim.old = sim.p;
    sim.v = sim.v.map(([a, b], i) => [a + (sim.f[i][0] + sim.m[i][0]) * DT, b + (sim.f[i][1] + sim.m[i][1]) * DT]);
    // four steps are shown as one, so that the change is seen
    let p = sim.p;
    for (let s = 0; s < 4; s++) { sim.p = p = p.map(([x, y], i) => [x + sim.v[i][0] * DT, y + sim.v[i][1] * DT]); if (s < 3) { count(); sim.v = sim.v.map(([a, b], i) => [a + (sim.f[i][0] + sim.m[i][0]) * DT, b + (sim.f[i][1] + sim.m[i][1]) * DT]); } }
    sim.steps += 4;
  } else if (sim.phase === 0) {
    // nothing holds them: again from the start before they leave the picture
    if (Math.sqrt(sim.p.reduce((s, [x, y]) => s + x * x + y * y, 0) / N) > 1.5) reset(); else count();
  }
  tell();
}

function back() { const q = past.pop(); if (!q) return; Object.assign(sim, q, { at: PHASE_MS[3] }); count(); tell(); }

function tell() {
  $("back").disabled = !past.length;
  [...$("phases").children].forEach((e, i) => (i === sim.phase ? e.setAttribute("aria-current", "step") : e.removeAttribute("aria-current")));
  $("say").textContent = `${sim.steps} steps, width ${Math.sqrt(sim.p.reduce((s, [x]) => s + x * x, 0) / N).toFixed(2)}`;
}

const numbers = [];
function draw() {
  const [c, w, h] = fit($("stage")), k = Math.min(w, h) / (2 * SPAN), x = w / 2, y = h / 2, s = 2 * SPAN * k / CELLS;
  if (sim.phase < 2) {
    const top = Math.max(...sim.g); numbers.length = 0;
    sim.g.forEach((q, i) => { const u = x - SPAN * k + (i % CELLS) * s, v = y - SPAN * k + Math.floor(i / CELLS) * s; if (q) { c.fillStyle = `rgba(162,236,104,${0.42 * q / top})`; c.fillRect(u, v, s, s); if (!sim.phase && s > 15) numbers.push([Math.round(q * N), u + s / 2, v + s / 2]); } c.strokeStyle = "rgba(233,228,216,.13)"; c.lineWidth = 1; c.strokeRect(u + 0.5, v + 0.5, s, s); });
  }
  if (sim.phase === 2 && sim.lens) { c.strokeStyle = BLUE; c.lineWidth = 9; c.globalAlpha = 0.75; c.beginPath(); c.arc(x, y, Math.min(w, h) / 2 - 8, 0, 7); c.stroke(); c.globalAlpha = 1; }
  const f = sim.phase === 3 && sim.old ? Math.min(1, sim.at / PHASE_MS[3]) : 1;
  dots(c, f < 1 ? sim.p.map(([a, b], i) => [sim.old[i][0] * (1 - f) + a * f, sim.old[i][1] * (1 - f) + b * f]) : sim.p, x, y, k);
  if (!sim.phase) { c.font = `600 ${Math.max(11, Math.round(s * 0.5))}px Barlow, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 3; c.strokeStyle = "rgba(10,12,10,.85)"; c.fillStyle = "#fff"; for (const [n, u, v] of numbers) { c.strokeText(n, u, v); c.fillText(n, u, v); } }
  const F = sim.phase === 1 ? sim.f : sim.phase === 2 ? sim.m : null;
  if (F) for (let i = 0; i < N; i += 11) arrow(c, x + sim.p[i][0] * k, y + sim.p[i][1] * k, F[i][0] * k * 0.42, F[i][1] * k * 0.42, sim.phase === 1 ? PALE : BLUE);
}

let seen = false, last = 0;
function frame(t) {
  const d = Math.min(60, t - last); last = t;
  if (seen && (sim.run || sim.phase === 3 && sim.at < PHASE_MS[3])) { sim.at += d; if (sim.run && sim.at > PHASE_MS[sim.phase]) next(); draw(); }
  requestAnimationFrame(frame);
}
new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; }).observe($("stage"));
const keep = (on) => { sim.run = on; $("run").textContent = on ? "Pause" : "Play"; };
$("run").addEventListener("click", () => keep(!sim.run));
$("one").addEventListener("click", () => { keep(false); next(); if (calm) sim.at = PHASE_MS[3]; draw(); });
$("back").addEventListener("click", () => { keep(false); back(); draw(); });
$("pace").addEventListener("input", pace); pace();
// a phase pressed: on to it, one after the other, as the real one goes
[...$("phases").querySelectorAll("button")].forEach((b, i) => b.addEventListener("click", () => { keep(false); for (let n = 0; n < 4 && sim.phase !== i; n++) next(); sim.at = 0; draw(); }));
$("again").addEventListener("click", () => { reset(); tell(); draw(); });
for (const [id, k, name] of [["own", "own", "Own push"], ["lens", "lens", "Magnet"]]) $(id).addEventListener("click", (e) => { sim[k] = !sim[k]; e.target.setAttribute("aria-pressed", sim[k]); e.target.textContent = `${name} ${sim[k] ? "on" : "off"}`; count(); draw(); });

// --- the still pictures
// a fixed sequence of dice, so that the picture is the same for everybody
function dice(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

function start() {
  for (const [id, p] of [["dice", (() => { const d = dice(7); return disk(400, () => [d(), d()]); })()], ["even", even(400)]]) { const [c, w, h] = fit($(id)); dots(c, p, w / 2, h / 2, w * 0.46, 2); }
}

function push() {
  const p = even(60);
  { const [c, w, h] = fit($("pairs")), k = w * 0.44; c.strokeStyle = "rgba(233,228,216,.24)"; c.lineWidth = 1; c.beginPath(); p.forEach((a, i) => { for (let j = 0; j < i; j++) { c.moveTo(w / 2 + a[0] * k, h / 2 + a[1] * k); c.lineTo(w / 2 + p[j][0] * k, h / 2 + p[j][1] * k); } }); c.stroke(); dots(c, p, w / 2, h / 2, k, 2.6); }
  const [c, w, h] = fit($("boxes")), n = 7, s = w * 0.94 / n, k = w * 0.44, g = {};
  for (const [a, b] of p) { const q = `${Math.floor((w / 2 + a * k - w * 0.03) / s)} ${Math.floor((h / 2 + b * k - w * 0.03) / s)}`; g[q] = (g[q] || 0) + 1; }
  c.font = "600 16px Barlow, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const q = g[`${i} ${j}`] || 0, x = w * 0.03 + i * s, y = w * 0.03 + j * s; c.fillStyle = `rgba(162,236,104,${q * 0.13})`; c.fillRect(x, y, s, s); c.strokeStyle = DIM; c.lineWidth = 1; c.strokeRect(x, y, s, s); if (q) { c.fillStyle = PALE; c.fillText(q, x + s / 2, y + s / 2 + 1); } }
}

// A coil's field: on the axis b(z), of a current loop; a line keeps its flux, r^2 b is the same all along
function field() {
  const [c, w, h] = fit($("field")), R = 30, y = h / 2, mm = h / 2 / 34, off = Number($("off").value), b = (z) => (1 + (z / R) ** 2) ** -1.5, z = (x) => (x - w / 2) / mm;
  c.fillStyle = BLUE; for (const s of [-1, 1]) c.fillRect(w / 2 - 14, y + s * R * mm - 9, 28, 18);
  c.lineWidth = 1.5; c.strokeStyle = "rgba(110,160,244,.75)";
  for (const r of [4, 8, 12, 16, 20]) for (const s of [-1, 1]) { c.beginPath(); for (let x = 0; x <= w; x += 4) { const q = r / Math.sqrt(b(z(x))); if (q < 60) c.lineTo(x, y + s * q * mm); } c.stroke(); }
  c.strokeStyle = PALE; c.lineWidth = 1; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
  c.strokeStyle = GREEN; c.beginPath(); c.moveTo(0, y - off * mm); c.lineTo(w, y - off * mm); c.stroke(); c.setLineDash([]);
  for (let x = 30; x < w - 10; x += 44) { const q = z(x), d = 0.01, db = (b(q + d) - b(q - d)) / (2 * d), dd = (b(q + d) - 2 * b(q) + b(q - d)) / (d * d); const u = b(q) - off * off * dd / 4, v = -off * db / 2, l = Math.hypot(u, v), k = (12 + 26 * Math.min(1, l)) / l; arrow(c, x - u * k / 2, y - off * mm + v * k / 2, u * k, -v * k, GREEN); }
  $("offsay").textContent = off ? `${off} mm: at the ends of the coil the field leans sideways` : "0 mm: the field points straight along the pipe";
}

function speed() {
  const mev = 10 ** (Number($("speed").value) / 100 * 4.65) / 1000, g = 1 + mev / 0.51099895, left = 1 / (g * g);
  $("left").style.width = `${Math.max(0.15, left * 100)}%`;
  $("speedsay").textContent = `${mev < 0.1 ? `${Math.round(mev * 1000)} keV` : `${mev.toFixed(mev < 10 ? 1 : 0)} MeV`}: ${left > 0.1 ? `${Math.round(left * 100)} percent` : `one part in ${Math.round(g * g).toLocaleString("en")}`} of the push is left`;
}

function all() { draw(); start(); push(); field(); }
reset(); tell(); keep(sim.run); all(); speed();
$("off").addEventListener("input", field); $("speed").addEventListener("input", speed);
new ResizeObserver(all).observe(document.querySelector("main"));
document.fonts.ready.then(push);
requestAnimationFrame(frame);
