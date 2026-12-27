// The page: a first bunch and a tube as chosen, the wave behind it from wake.js, and a second bunch that is dragged.
import * as W from "./wake.js";
import { compare } from "./published.js";
import { plant } from "./plant.js";

const $ = (id) => document.getElementById(id), el = (t, more = {}, ...inside) => { const e = Object.assign(document.createElement(t), more); e.append(...inside); return e; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), show = (v) => { const a = Math.abs(v); return (a < 1e-3 ? "0" : a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : a >= 0.1 ? v.toFixed(2) : v.toPrecision(2)).replace("-", "\u2212"); };
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// --- what can be chosen
const WALLS = {
  ridged: ["Copper with ridges", null, "Copper with fine ridges, each as deep as set below and half as wide. They hold the wave back so that it flies along with the bunch."],
  quartz: ["Quartz", 3.81, "A glass tube in a metal pipe. The glass slows the wave so that it flies along with the bunch."],
  cordierite: ["Cordierite", 4.76, "A ceramic tube in a metal pipe, used in Argonne's early tests."],
  forsterite: ["Forsterite", 6.64, "A ceramic tube in a metal pipe, chosen by Argonne to take the energy out of the first beam."],
  dense: ["Dense ceramic", 16, "A ceramic that slows light four times, in a metal pipe, as in Argonne's test of 2007."],
  alumina: ["Alumina", 9.7, "A ceramic tube in a metal pipe, chosen by Argonne for the tube that pushes the second beam."],
};
// {key: [name, unit, least, most, where, what more of it does]}; sliders go in equal ratios
const KNOBS = {
  q: ["Charge", "nC", 0.05, 100, "bunch", "More electrons: a stronger wave, in the same measure."],
  s: ["Length of the bunch, rms", "mm", 0.02, 4, "bunch", "Longer than about a sixth of the wave, and its front and back work against each other: the wave fades."],
  r: ["Width of the bunch, rms", "mm", 0.01, 6, "bunch", "It has to fit through the hole. What hits the wall makes no wave here."],
  c: ["Charge of the second bunch", "nC", 0.001, 20, "bunch", "It leaves a wave too, turned the other way round. The more it carries, the more of the energy it takes, and the less each of its electrons wins."],
  a: ["Hole, across", "mm", 0.2, 20, "hole", "Half the hole gives up to four times the wave. That is why the tubes are so narrow, and so hard to hit."],
  t: ["Wall", "mm", 0.02, 6, "hole", "A thicker wall or a deeper ridge makes a longer, slower wave."],
};
// [name, sentence, values, energy MeV]
const CASES = [
  ["Argonne, ridged copper", "Designed at Argonne for a bunch of 10 nC, 0.5 mm long: 85.8 MV for each metre by their computation (2022). The width of the bunch is our choice.", { q: 10, s: 0.5, r: 0.2, a: 2.032, t: 0.5, wall: "ridged", c: 0.01, z: 0.5 }, 65],
  ["SLAC, quartz", "Measured in California in 2016: the first bunch lost 252 MeV for each metre, the second one won 320, 0.25 mm behind it.", { q: 1.504, s: 0.055, r: 0.03, a: 0.4, t: 0.065, wall: "quartz", c: 0.952, l: 0.03, at: 0.25 }, 20708],
  ["Argonne, wide ceramic tube", "The tube of Argonne's two-beam test with a hole of 7 mm, here with a single bunch of 20 nC, 1.5 mm long. The width of the bunch is our choice.", { q: 20, s: 1.5, r: 1, a: 7, t: 1.034, wall: "forsterite", c: 0.01, z: 0.5 }, 65],
  ["Argonne 2007, two bunches in front", "A bunch of 8 nC flies ten and a half waves ahead, out of the picture; then comes one of 20 nC. Both are braked about equally, and the push behind them is larger. Measured: 1.31 times more push. The width of the bunches is our choice.", { q: 20, s: 2, r: 1, a: 10, t: 1.34, wall: "dense", c: 0.01, z: 0.5, lead: { q: 8, s: 1.5, waves: 10.5 } }, 15],
  ["A bunch that grows to its tail", "Our own example: one bunch, thin at its front and dense at its tail, about two waves long. All of it is braked almost evenly, so the second bunch can win several times what it loses.", { q: 10, s: 1.29, r: 0.2, a: 2.032, t: 0.5, wall: "ridged", c: 0.01, top: true, ramp: true }, 65],
];
const SHAPES = [["The same at both ends", "Dense in the middle, thin at both ends, as bunches usually are."], ["Thin front, dense tail", "Grows evenly from its front to its tail. Its length is then 4.2 times the rms length."]];

const v = { q: 10, s: 0.5, r: 0.2, a: 2.032, t: 0.5, wall: "ridged", c: 0.01, l: 0, z: 0.5 };       // z: the second bunch, in waves; l: its length [mm], 0 for a twenty-fifth of a wave
v.lead = null; v.ramp = false;
let view = "side", deep = null, energy = 65, chosen = 0, now = null, wake = null, flown = 0, still = false, last = 0, seen = true, asked = false, held = false;

// --- the wave of what is chosen
const kept = new Map();
function wavesOf(a, t) {
  const k = `${v.wall} ${a} ${t}`; if (!kept.has(k)) { if (kept.size > 200) kept.clear(); kept.set(k, v.wall === "ridged" ? W.ridged(a, t, t / 2, t) : W.lined(a, a + t, WALLS[v.wall][1])); }
  return kept.get(k);
}
function compute() {
  const a = v.a / 2000, t = v.t / 1000, all = wavesOf(a, t);
  if (!all.length) return null;
  const s = v.s / 1000, part = W.through(a, v.r / 1000), first = { q: v.q * 1e-9 * part, at: 0, s, ramp: v.ramp }, wave = W.C / all[0].f, train = v.lead ? [{ q: v.lead.q * 1e-9 * part, at: -v.lead.waves * wave, s: v.lead.s / 1000 }, first] : [first];
  const waves = all.filter((m, i) => !i || Math.exp(-((2 * Math.PI * m.f / W.C * s) ** 2) / 2) > 1e-4 || v.ramp && i < 5), n = v.lead ? 9000 : 3600, lo = train[0].at - 5 * train[0].s, far = Math.max(8.2 * wave, 6 * s), h = (far - lo) / n;
  const field = W.push(waves, train, lo, h, n), felt = train.map((b) => W.felt(field, lo, h, b)), Q = train.reduce((x, b) => x + b.q, 0), own = { mean: felt.reduce((x, f, i) => x + f.mean * train[i].q, 0) / Q, least: Math.min(...felt.map((f) => f.least)) };
  let peak = 0, trough = 0; for (let i = 0; i < n; i++) if (lo + i * h > Math.min(2 * s, wave)) { peak = Math.max(peak, field[i]); trough = Math.min(trough, field[i]); }
  return { a, t, s, part, first, train, Q, both: field, wave, waves: all, field, lo, h, n, own, peak, trough, most: Math.max(peak, -trough, -own.least) };
}
const at = (z) => { const x = (z - wake.lo) / wake.h, i = clamp(Math.floor(x), 0, wake.n - 2); return x < 0 ? 0 : wake.both[i] + (wake.both[i + 1] - wake.both[i]) * clamp(x - i, 0, 1); };
// The second bunch, and the wave of both
const second = () => ({ q: v.c * 1e-9, at: v.z * wake.wave, s: v.l ? v.l / 1000 : wake.wave / 25 });
function join() { const b = second(); wake.both = W.push(wake.waves, [...wake.train, b], wake.lo, wake.h, wake.n); wake.me = W.felt(wake.both, wake.lo, wake.h, b); }

function change(more = {}, keep) {
  Object.assign(v, more); if (!keep) chosen = -1; if (keep) { v.l = more.l || 0; v.lead = more.lead || null; v.ramp = Boolean(more.ramp); }
  wake = compute(); if (more.top) { let b = 0; for (let i = 0; i < wake.n; i++) { const z = (wake.lo + i * wake.h) / wake.wave; if (z > nearest() && z < nearest() + 1 && wake.field[i] > b) { b = wake.field[i]; v.z = z; } } } delete v.top; if (more.at) v.z = more.at / 1000 / wake.wave;
  v.z = clamp(v.z, nearest(), farthest()); delete v.at; tell(); ask();
}
const nearest = () => (v.ramp ? 1.7 * wake.s / wake.wave : Math.min(0.3, 3 * wake.s / wake.wave)), farthest = () => Math.min(8, look().waves - 0.25);

// --- the numbers and the words
const NUMBERS = [["The first bunch loses", "own"], ["The second bunch", "win"], ["Transformer ratio, at most", "ratio"], ["Of the lost energy the second takes", "share"], ["Of the first bunch fits through", "part"]], cells = {};
for (const [name, k] of NUMBERS) { const dt = el("dt", { textContent: name }), dd = el("dd"); cells[k] = [dt, dd]; $("numbers").append(el("div", {}, dt, dd)); }
const put = (k, x, unit, name) => { cells[k][1].replaceChildren(x, el("small", { textContent: ` ${unit}` })); if (name) cells[k][0].textContent = name; };

function tell() {
  join(); const own = -wake.own.mean / 1e6, me = wake.me, win = me.mean / 1e6, p = wake.peak ? me.mean / wake.peak : 0, d = v.z * wake.wave * 1000, len = wake.wave * 1000;
  put("own", show(own), "MeV per metre", v.lead ? "Both first bunches lose, on average" : "The first bunch loses, on average"); put("win", show(Math.abs(win)), "MeV per metre", win >= 0 ? "The second bunch wins" : "The second bunch loses"); put("ratio", show(wake.peak / -wake.own.least), ""); const share = 100 * me.mean * v.c * 1e-9 / (-wake.own.mean * wake.Q); put("share", share > 0 ? show(share) : "0", "%"); put("part", wake.part > 0.9995 ? "all" : show(100 * wake.part), wake.part > 0.9995 ? "" : "%");
  $("gap-now").textContent = `${show(d)} mm, ${v.z.toFixed(2)} waves`; $("gap").value = Math.round(1000 * (v.z - nearest()) / (farthest() - nearest())); $("gap").setAttribute("aria-valuetext", $("gap-now").textContent);
  // which end of the second bunch is pushed more
  const e = second().s, front = at(v.z * wake.wave - e), back = at(v.z * wake.wave + e), uneven = Math.abs(front - back) > 0.12 * wake.peak;
  let t = `The wave is ${show(len)} mm long and follows the first bunch at the same speed. `;
  t += Math.abs(p) < 0.12 ? `At ${show(d)} mm the push is just changing its direction, so the second bunch wins almost nothing.` : p > 0 ? `At ${show(d)} mm it pushes: after one metre of such tube each electron here would have won ${show(win)} MeV${p > 0.93 ? ", nearly the most this wave can give" : ""}. The first bunch, with ${show(energy)} MeV, could fly ${show(energy * 1e6 / -wake.own.least)} m before its most braked electrons stand still.` : `At ${show(d)} mm it brakes: the second bunch gives energy back to the wave, ${show(-win)} MeV for each metre.`;
  if (uneven) t += ` Its ${front > back ? "front is pushed forwards more than its back, so the energies spread" : "back is pushed forwards more than its front, so the back gains on it in energy"}.`;
  const spread = 2 * Math.PI * wake.s / wake.wave;
  if (wake.part < 0.9) t += ` Only ${show(100 * wake.part)} % of the first bunch fits through the hole: make it narrower or the hole wider.`;
  else if (spread > 1.5 && !v.ramp) t += " The first bunch is long for this wave, so most of what it stirs up cancels itself.";
  $("says").textContent = t;
  $("cases").querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", i === chosen)); $("case").textContent = chosen >= 0 ? CASES[chosen][1] : "Your own setting.";
  $("walls").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.value === v.wall)); $("wall-says").textContent = WALLS[v.wall][2];
  $("shapes").querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", i === Number(v.ramp))); $("shape-says").textContent = SHAPES[Number(v.ramp)][1];
  for (const [k, [, unit, lo, hi]] of Object.entries(KNOBS)) { const x = $(`k-${k}`); if (document.activeElement !== x || !held) x.value = 1000 * Math.log(v[k] / lo) / Math.log(hi / lo); $(`o-${k}`).textContent = `${show(v[k])} ${unit}`; }
  document.querySelector("label[for=k-t]").textContent = v.wall === "ridged" ? "Depth of the ridges" : "Thickness of the wall";
  clearTimeout(tell.late); tell.late = setTimeout(address, 300);
}
// A setting of the simulator that came with the link: its beam is taken once, and its numbers stay
const came = new URLSearchParams(location.search), theirs = (k) => /^(Sol|D[TQ]|ET2|L\d_|Gun_|gun_|charge_|laser_|work_)/.test(k);
function address() { const q = new URLSearchParams(location.search); for (const k of [...q.keys()]) if (theirs(k) || k === "from") q.delete(k); for (const k of [...Object.keys(KNOBS), "z", "wall"]) q.set(k, k === "wall" ? v.wall : Number(v[k].toPrecision(4))); for (const [k, x] of [["ramp", v.ramp], ["view", view === "deep" && "3d"]]) if (x) q.set(k, x === true ? 1 : x); else q.delete(k); history.replaceState(null, "", `?${q}`); }

// --- the picture. It is written with forwards to the right and turned by ../direction.js; one millimetre is as long along the tube as across it, where that fits
const dots = [], light = []; { let q = 11; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, n = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(2 * Math.PI * r()); for (let i = 0; i < 1100; i++) dots.push([n(), n(), n(), r()]); for (let i = 0; i < 160; i++) light.push([n(), n()]); }
function look() {
  const c = view === "deep" ? $("deep") : $("tube"), w = c.clientWidth || 1000, h = c.clientHeight || 460, small = w < 700, high = Math.round(h * 0.47), out = (wake.a + wake.t) * 2 * 1.12, true_ = high / out;
  const side = small ? 34 : 70, true0 = high / out, ahead = clamp(3.2 * wake.s * true0, side, w * 0.22), waves = clamp((w - ahead) / true_ / wake.wave, small ? 1.7 : 2.6, 7.5), along = (w - ahead) / waves / wake.wave;
  return { w, h, small, high, across: true_, along, waves, front: w - ahead, size: clamp(w / 85, 16, 24), squeezed: true_ / along };
}
const toZ = (x) => { const L = look(); return (L.front - x) / L.along / wake.wave; };

function ask() { if (seen && !asked) { asked = true; requestAnimationFrame((t) => { asked = false; draw(t); }); } }
// how much slower than light the film runs: from 10^12 to 10^9.5 times
const slower = () => 10 ** (12.2 - 2.7 * $("speed").value / 100);

function draw(t) {
  const c = $("tube"), g = c.getContext("2d"), k = Math.min(devicePixelRatio || 1, 2), L = look(), { w, h, along, across, front, size } = L, css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  if (!still) { flown += Math.min(0.05, (t - last) / 1000) * W.C / slower(); ask(); } last = t;
  if (view === "side" && c.width !== Math.round(w * k)) c.width = Math.round(w * k); if (c.height !== Math.round(h * k)) c.height = Math.round(h * k);
  if (view === "deep") { if (deep) deep.draw({ v, wake, at, x2: v.z * wake.wave, l2: second().s, flown, dots, light, css }); return; }
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); Direction.canvas(g, w);
  const mid = size * 2.2 + L.high / 2, A = wake.a * across, B = (wake.a + wake.t) * across, metal = Math.max(5, 0.06 * L.high), x2 = front - v.z * wake.wave * along, ink = css("--ink"), ink2 = css("--ink-2"), push = css("--push"), brake = css("--brake");
  g.font = `600 ${size}px Barlow, sans-serif`;
  // the hole: how the wave pushes at each place
  g.fillStyle = "#040605"; g.fillRect(0, mid - A, w, 2 * A);
  for (let x = 0; x < w; x += 2) { const p = at((front - x) / along) / wake.most; if (Math.abs(p) > 0.02) { g.globalAlpha = Math.abs(p) * 0.8; g.fillStyle = p > 0 ? "#b48cff" : "#6a5a86"; g.fillRect(x, mid - A, 2, 2 * A); } }
  // where it brakes, slanted lines: the difference is not only a color
  g.globalAlpha = 0.5; g.strokeStyle = "#040605"; g.lineWidth = 3; g.beginPath(); for (let x = -2 * A; x < w; x += 13) for (let y = -A; y < A; y += 6) { const X = x + (y + A) * 0.6; if (X > 0 && X < front && at((front - X) / along) < -0.08 * wake.most) { g.moveTo(X, mid + y); g.lineTo(X + 3.6, mid + y + 6); } } g.stroke(); g.globalAlpha = 1;
  // the wall passes by, because one flies along with the bunches
  const copper = css("--copper");
  if (v.wall === "ridged") {
    const p = wake.t * along, o = (flown * along) % p, fast = p < 5;
    g.fillStyle = copper; g.fillRect(0, mid - B - metal, w, metal); g.fillRect(0, mid + B, w, metal);
    g.fillStyle = "#040605"; g.fillRect(0, mid - B, w, B - A); g.fillRect(0, mid + A, w, B - A); g.fillStyle = copper;
    if (fast) { g.globalAlpha = 0.6; g.fillRect(0, mid - B, w, B - A); g.fillRect(0, mid + A, w, B - A); g.globalAlpha = 1; } else for (let x = -o; x < w; x += p) { g.fillRect(x, mid - B - 1, p / 2, B - A + 1); g.fillRect(x, mid + A, p / 2, B - A + 1); }
  } else {
    g.fillStyle = css("--steel"); g.fillRect(0, mid - B - metal, w, metal); g.fillRect(0, mid + B, w, metal);
    g.fillStyle = { quartz: "#a9c6cf", cordierite: "#d8c9a8", forsterite: "#c3cdb0", alumina: "#e8e6de" }[v.wall]; g.fillRect(0, mid - B, w, B - A); g.fillRect(0, mid + A, w, B - A);
    const step = Math.max(90, 2 * A * 0.6), o = (flown * along) % step; g.fillStyle = "rgba(0,0,0,.35)"; for (let x = -o; x < w; x += step) { g.fillRect(x, mid - B - metal, 3, metal); g.fillRect(x, mid + B, 3, metal); g.fillRect(x, mid - B, 2, B - A); g.fillRect(x, mid + A, 2, B - A); }
  }
  // the bunches, each as long and as wide as it is
  g.fillStyle = "#a2ec68"; const dot = L.small ? 1.6 : 2.1, sx = wake.s * along, sy = v.r / 1000 * across;
  for (const [a0, b, d, u] of dots) { if (Math.hypot(b, d) * sy > A) continue; const a = v.ramp ? Math.sqrt(8) - Math.sqrt(18 * u) : a0; g.globalAlpha = 0.85; g.beginPath(); g.arc(front + a * sx, mid + b * sy, dot, 0, 7); g.fill(); }
  g.globalAlpha = 1; for (const [a, b] of light) { g.beginPath(); g.arc(x2 + a * second().s * along, mid + clamp(b * Math.min(sy * 0.6, A * 0.16), -A, A), dot, 0, 7); g.fill(); }
  // names above
  const name = (text, x, right) => { const m = g.measureText(text).width / 2 + 8; g.textAlign = "center"; const X = clamp(x, m, (right || w) - m); g.fillStyle = ink; g.fillText(text, X, size); g.strokeStyle = ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(clamp(x, X - m + 10, X + m - 10), size * 1.35); g.lineTo(x, mid - B - metal - 3); g.stroke(); return X - m; };
  const l = name(L.small ? "first" : "first bunch", front); name(L.small ? "second" : "second bunch", x2, l - 6);
  // under the tube: the same wave as a curve, on the same places
  const top = mid + B + metal + size * 1.1, low = h - size * 1.7, zero = top + (low - top) * wake.peak / (wake.peak - Math.min(wake.trough, wake.own.least)), Y = (p) => zero - p / wake.peak * (zero - top);
  const line = (sign) => { g.beginPath(); g.moveTo(0, zero); for (let x = 0; x <= w; x += 1.5) { const p = at((front - x) / along); g.lineTo(x, Y(sign > 0 ? Math.max(0, p) : Math.min(0, p))); } g.lineTo(w, zero); g.closePath(); };
  line(1); g.fillStyle = push; g.fill(); line(-1); g.fillStyle = brake; g.globalAlpha = 0.45; g.fill(); g.globalAlpha = 1; g.strokeStyle = brake; g.lineWidth = 2; g.stroke();
  g.strokeStyle = css("--edge"); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, zero); g.lineTo(w, zero); g.stroke();
  g.font = `400 ${size * 0.92}px Barlow, sans-serif`; g.fillStyle = ink2; g.textAlign = "left"; g.lineWidth = 6; g.strokeStyle = css("--room"); g.lineJoin = "round"; for (const [y, s] of [[top + size * 0.6, L.small ? "pushes" : `pushes: up to ${show(wake.peak / 1e6)} MV per metre behind the first bunch alone`], [low - 2, "brakes"]]) { g.strokeText(s, 12, y); g.fillText(s, 12, y); }
  // where the second bunch sits on it
  const p2 = wake.me.mean, y2 = Y(p2); g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x2, mid + B + metal + 2); g.lineTo(x2, low + 4); g.stroke();
  g.fillStyle = css("--glow"); g.strokeStyle = css("--room"); g.lineWidth = 3; g.beginPath(); g.arc(x2, y2, L.small ? 9 : 11, 0, 7); g.fill(); g.stroke();
  const word = Math.abs(p2) < 0.12 * wake.peak ? "no push" : `${p2 > 0 ? "wins" : "loses"} ${show(Math.abs(p2) / 1e6)} MeV per metre`; g.font = `600 ${size}px Barlow, sans-serif`; const m = g.measureText(word).width, side = x2 + m + 26 < w - 10 ? 1 : -1, tx = x2 + side * 18, ty = clamp(p2 > 0 ? y2 + 4 : y2 + 6, top + size, low);
  g.textAlign = side > 0 ? "left" : "right"; g.lineWidth = 6; g.strokeStyle = css("--room"); g.lineJoin = "round"; g.strokeText(word, tx, ty); g.fillStyle = ink; g.fillText(word, tx, ty);
  // how large it is, and how far they have flown
  const nice = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20].find((x) => x / 1000 * along > 60) || 20, bl = nice / 1000 * along; g.font = `400 ${size * 0.92}px Barlow, sans-serif`; g.fillStyle = ink2; g.strokeStyle = ink2; g.lineWidth = 2; g.beginPath(); g.moveTo(12, h - size * 0.95); g.lineTo(12, h - size * 0.45); g.lineTo(12 + bl, h - size * 0.45); g.lineTo(12 + bl, h - size * 0.95); g.stroke(); g.textAlign = "left"; g.fillText(`${nice} mm${L.squeezed > 1.12 && !L.small ? `, drawn ${L.squeezed.toFixed(1)} times wider than long` : L.squeezed < 0.89 && !L.small ? `, drawn ${(1 / L.squeezed).toFixed(1)} times longer than wide` : ""}`, 20 + bl, h - size * 0.4);
  g.textAlign = "right"; const far = flown % 1, own = -wake.own.mean / 1e6; g.fillText(L.small ? `flown ${(far * 100).toFixed(1)} cm` : `flown ${(far * 100).toFixed(1)} cm: first ${show(-own * far)} MeV, second ${p2 > 0 ? "+" : ""}${show(p2 / 1e6 * far)} MeV`, w - 12, h - size * 0.4);
}

// --- the hands
CASES.forEach(([name, , values, e], i) => $("cases").append(el("button", { type: "button", textContent: name, onclick: () => { energy = e; chosen = i; $("from").textContent = ""; change({ ...values }, true); } })));
for (const [k, [name]] of Object.entries(WALLS)) $("walls").append(el("button", { type: "button", value: k, textContent: name, onclick: () => change({ wall: k }) }));
for (const [k, [name, , lo, hi, where, what]] of Object.entries(KNOBS)) {
  const i = el("input", { type: "range", id: `k-${k}`, min: 0, max: 1000, step: 1 }), l = el("label", { textContent: name }), o = el("output", { id: `o-${k}` }); l.htmlFor = i.id;
  i.addEventListener("input", () => { held = true; change({ [k]: lo * (hi / lo) ** (i.value / 1000) }); held = false; }); $(where).append(el("div", { className: "knob" }, l, o, i, el("p", { textContent: what })));
}
$("gap").addEventListener("input", () => { v.z = nearest() + (farthest() - nearest()) * $("gap").value / 1000; tell(); ask(); });
$("speed").addEventListener("input", speed); function speed() { const s = 10 ** Math.round(Math.log10(slower())); $("slower").textContent = `about ${s >= 1e12 ? "a million million" : s >= 1e11 ? "a hundred thousand million" : s >= 1e10 ? "ten thousand million" : "a thousand million"} times slower than real`; }
const pause = (yes) => { still = yes; $("play").setAttribute("aria-pressed", yes); $("play").textContent = yes ? "Play" : "Pause"; ask(); };
$("play").addEventListener("click", () => pause(!still));
{ const c = $("tube"); let on = false; const go = (e) => { v.z = clamp(toZ(Direction.place((e.clientX - c.getBoundingClientRect().left) / c.clientWidth) * c.clientWidth), nearest(), farthest()); tell(); ask(); }; c.addEventListener("pointerdown", (e) => { if (e.button) return; on = true; c.setPointerCapture(e.pointerId); go(e); }); c.addEventListener("pointermove", (e) => on && go(e)); for (const t of ["pointerup", "pointercancel"]) c.addEventListener(t, () => { on = false; }); }
$("fit").addEventListener("click", () => { const old = v.t; let best = [0, old]; for (let i = 0; i <= 26; i++) { v.t = v.a / 2 * 0.04 * 40 ** (i / 26); const w = compute(); if (w && w.peak > best[0]) best = [w.peak, v.t]; } v.t = old; change({ t: clamp(best[1], KNOBS.t[2], KNOBS.t[3]) }); });
document.addEventListener("mode", ask); new ResizeObserver(() => { if (wake) { tell(); ask(); } }).observe($("tube")); new IntersectionObserver((e) => { if (view === "side") seen = e.at(-1).isIntersecting; ask(); }).observe($("tube")); document.fonts?.ready.then(ask);

// Seen from the side or in 3D; the 3D program is fetched when it is wanted
async function see(which) {
  view = which; $("tube").hidden = which === "deep"; $("deep").hidden = which !== "deep"; $("views").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.value === which));
  if (which === "deep" && !deep) try { deep = (await import("./deep.js")).open($("deep"), ask); } catch (e) { $("case").textContent = `The 3D view needs WebGL, which did not start here: ${e.message}`; see("side"); return; }
  tell(); ask();
}
$("views").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => see(b.value))); new IntersectionObserver((e) => { if (view === "deep") seen = e.at(-1).isIntersecting; ask(); }).observe($("deep"));
SHAPES.forEach(([name], i) => $("shapes").append(el("button", { type: "button", textContent: name, onclick: () => change({ ramp: Boolean(i), lead: null, ...(i ? { s: Math.max(v.s, 2 * wake.wave * 1000 / Math.sqrt(18)) } : {}) }) })));
$("ramp").addEventListener("click", () => { $("cases").lastChild.click(); $("ride").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); });
plant({ $, el, show, clamp, calm });

// The beam at the last screen of the simulator, at the setting in the address or at today's
async function mine() {
  const say = (t) => { $("from").textContent = t; }; $("mine").disabled = true; say("Computing the beam along the whole line, a second or two.");
  try {
    Runs.root = "../"; await Runs.open(); Setting.read(came);
    const L = await import("../live/live.js"), b = (await L.run(Setting.state(), {})).stats.YAG7;
    if (!b) throw new Error("no electrons reach the last screen at this setting");
    const s = b.length_ps * 0.299792458, r = Math.sqrt(b.rms_x_mm * b.rms_y_mm); energy = b.energy_mev; v.l = 0; v.lead = null; v.ramp = false; const few = W.through(v.a / 2000, r / 1000) < 0.2, wide = few ? { a: 7, t: 1.034, wall: "forsterite", z: 0.5 } : {};
    change({ ...wide, c: 0.01, q: clamp(b.charge_pc / 1000, KNOBS.q[2], KNOBS.q[3]), s: clamp(s, KNOBS.s[2], KNOBS.s[3]), r: clamp(r, KNOBS.r[2], KNOBS.r[3]) });
    say(`At the last screen, YAG7: ${show(b.charge_pc / 1000)} nC, ${show(b.length_ps)} ps or ${show(s)} mm long, ${show(r)} mm wide, ${show(b.energy_mev)} MeV. Computed in your browser by our own small tracker.${few ? " It is too wide for the tube shown before, so this is Argonne's wide ceramic one." : ""}`);
  } catch (e) { say(`The beam could not be computed: ${e.message}`); }
  $("mine").disabled = false;
}
$("mine").addEventListener("click", mine);

// --- the table of published tubes
for (const c of compare()) {
  const body = el("tbody"); for (const [what, unit, theirs, ours] of c.rows) { const d = 100 * (ours / theirs - 1); body.append(el("tr", {}, el("th", { textContent: what, scope: "row" }), el("td", { textContent: `${theirs}${unit ? ` ${unit}` : ""}` }), el("td", { textContent: Number(ours.toPrecision(3)) }), el("td", { textContent: `${d >= 0 ? "+" : "\u2212"}${Math.abs(d).toFixed(0)} %` }))); }
  const a = el("a", { href: c.source[1], textContent: c.source[0] }), head = el("tr"); for (const x of ["", c.measured ? "measured" : "their computation", "ours", "apart"]) head.append(el("th", { textContent: x, scope: "col" }));
  $("checks").append(el("article", {}, el("h3", { textContent: c.tube }), el("table", {}, el("thead", {}, head), body), el("p", {}, a)));
}

{ const q = came, own = {}; for (const [k, [, , lo, hi]] of Object.entries(KNOBS)) { const x = Number(q.get(k)); if (x > 0) own[k] = clamp(x, lo, hi); } if (Number(q.get("z")) > 0) own.z = Number(q.get("z")); if (q.get("wall") in WALLS) own.wall = q.get("wall"); if (q.get("ramp")) own.ramp = true;
  const any = Object.keys(own).length; wake = compute(); change(any ? own : { ...CASES[0][2] }, !any); speed(); see(q.get("view") === "3d" ? "deep" : "side"); if (calm.matches) pause(true); if (q.has("from") || [...q.keys()].some(theirs)) mine(); }
