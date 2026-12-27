"use strict";

// The improved page: the pipe with the beam flying through it, a slider for each knob the stored runs vary, the six
// screens, and the numbers. A slider stops only at settings that were run: every number is a stored run's
// (`runs.js`). Only the pictures move between two of them.

const $ = (id) => document.getElementById(id);
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// What a knob does, for someone who has never seen one: [name, sentence]. A knob without one shows the twin's own name.
const PLAIN = {
  SolM_current: ["Focusing magnet", "A coil around the pipe, just after the gun. It pulls the spreading electrons back together."],
  SolL1_current: ["Focusing magnet after the first cavity", "A second coil, two metres down the line."],
  SolL2_current: ["Focusing magnet after the second cavity", "A coil 4.6 metres down the line."],
  SolL4_current: ["Focusing magnet after the third cavity", "A coil 6.6 metres down the line."],
  charge_pC: ["Electrons", "How many fly together in one bunch. They repel one another, so a fuller bunch swells more."],
  Gun_phid: ["Timing of the gun", "How far the laser flash is from the peak of the gun's field."],
  DQ4_K1: ["Four-pole magnet", "It squeezes the beam in one direction and stretches it in the other."],
  DT8_strength_x: ["Steering magnet", "A weak kick sideways. The beam lands off centre."],
};
const KINDS = { cavity: "accelerating cavity", solenoid: "solenoid, a focusing coil", quadrupole: "quadrupole, a four-pole magnet", corrector: "corrector, a steering magnet", screen: "screen" };
const ELECTRONS_PER_PC = 1e-12 / 1.602176634e-19;
// The flight as drawn: its length [s], the rest after it, the drawn length of the bunch [m], the dots drawn
const FLIGHT = { s: 5.5, rest_s: 1.1, sigma_m: 0.1, dots: 900 };
const GLIDE_MS = 380;
// The half-height of the pipe as drawn and the radius of a disc [mm]
const PIPE_MM = 20, DISC_MM = 25;

const page = { values: {}, screen: "YAG3", plane: "x", at: null, now: null, start: null, from: null, glide: 0, playing: !calm, t: 0, element: null, request: 0 };
let d;

const knobElement = (k) => k.split("_")[0];
const digits = (v, n = 2) => (v === null || v === undefined ? "none" : Math.abs(v) < 10 ** -n / 2 ? (0).toFixed(n) : v.toFixed(n).replace("-", "\u2212"));
const value = (v) => String(Number(Number(v).toPrecision(5))).replace("-", "\u2212");
const changed = () => page.at.some((v, i) => v !== page.startAt[i]);
const names = () => [...d.screens.z1, ...d.screens.z2];
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function shown(k, v) {
  if (k === "charge_pC") return `${(v * ELECTRONS_PER_PC / 1e9).toFixed(1)} billion (${value(v)} pC)`;
  const u = d.knobs[k][1].replace("^2", "\u00b2").replace("*", "\u00b7");
  return `${value(v)}${u === "deg" ? "\u00b0" : u ? ` ${u}` : ""}`;
}

// --- the beam between the stored points

// The zone's envelope holding `z`, and `key` of it there
function along(beam, key, z) {
  const e = z <= beam.z1.z[beam.z1.z.length - 1] ? beam.z1 : beam.z2, n = e.z.length;
  const f = Math.max(0, Math.min(n - 1.001, (z - e.z[0]) / (e.z[n - 1] - e.z[0]) * (n - 1))), i = Math.floor(f);
  return e[key][i] + (e[key][i + 1] - e[key][i]) * (f - i);
}

// The beam as it is drawn while a change glides: `along()` of the two, mixed
function drawn(key, z) {
  const v = along(page.now, key, z);
  return page.from && page.glide < 1 ? along(page.from, key, z) * (1 - page.glide) + v * page.glide : v;
}

// Each macroparticle's place in the beam at a screen, in rms sizes: between two screens the dots go from one to the
// next, inside the size the run gives there
function placeInBeam(beam, screen, a) {
  const s = beam.screens[screen], v = s[a], n = v.length;
  if (!n) return v;
  let m = 0, q = 0;
  for (const x of v) m += x;
  m /= n;
  for (const x of v) q += (x - m) ** 2;
  const r = Math.sqrt(q / n) || 1;
  return v.map((x) => (x - m) / r);
}

function prepare(beam) {
  if (!beam.places) beam.places = Object.fromEntries(["x", "y"].map((a) => [a, names().map((s) => placeInBeam(beam, s, a))]));
  return beam;
}

// --- the pipe

const view = { w: 0, h: 0, r: 1, lo: -0.35, hi: 18.15, back: null };
const px = (z) => (z - view.lo) / (view.hi - view.lo) * view.w;
const narrow = () => view.w < 760;
const pipe = () => { const h = narrow() ? 112 : 150; return { h, y: narrow() ? 108 : 164, mm: h / 2 / PIPE_MM }; };

function size(canvas) {
  const r = Math.min(2, devicePixelRatio || 1), b = canvas.getBoundingClientRect();
  const w = Math.round(b.width * r), h = Math.round(b.height * r);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const c = canvas.getContext("2d");
  c.setTransform(r, 0, 0, r, 0, 0);
  return { c, w: b.width, h: b.height, r };
}

function drawElement(c, e, p) {
  const top = p.y - p.h / 2, w = Math.max(px(e.z_m + e.width_m / 2) - px(e.z_m - e.width_m / 2), narrow() ? 2 : 4), x = px(e.z_m) - w / 2;
  const both = (h, f) => { f(top - h - 2, h); f(top + p.h + 2, h); };
  if (e.kind === "cavity") {
    // a row of copper cells
    const n = Math.max(1, Math.round(w / (narrow() ? 6 : 12))), cw = w / n;
    c.fillStyle = css("--copper");
    // a cavity without power accelerates nothing
    c.globalAlpha = d.base[`${e.name}_P_actual`] === 0 ? 0.35 : 1;
    both(narrow() ? 12 : 20, (y, h) => { for (let i = 0; i < n; i++) { c.beginPath(); c.roundRect(x + i * cw + 0.5, y, cw - 1, h, Math.min(4, cw / 3)); c.fill(); } });
    c.globalAlpha = 1;
  } else if (e.kind === "solenoid") {
    const m = Math.min(w, px(0.42) - px(0));
    c.fillStyle = css("--solenoid");
    both(narrow() ? 20 : 34, (y, h) => c.fillRect(x + w / 2 - m / 2, y, m, h));
  } else if (e.kind === "quadrupole" || e.kind === "corrector") {
    c.fillStyle = css(`--${e.kind}`);
    both(e.kind === "quadrupole" ? (narrow() ? 16 : 27) : (narrow() ? 7 : 11), (y, h) => c.fillRect(x, y, w, h));
  }
}

function envelopePath(c, f, p, sizes) {
  const n = Math.max(120, Math.round(view.w / 4)), z1 = d.range_m.z2[1];
  const y = (z, s) => p.y - (f(`${page.plane}_mm`, z) + s * sizes * f(`rms_${page.plane}_mm`, z)) * p.mm;
  c.beginPath();
  for (let i = 0; i <= n; i++) c.lineTo(px(z1 * i / n), y(z1 * i / n, 1));
  for (let i = n; i >= 0; i--) c.lineTo(px(z1 * i / n), y(z1 * i / n, -1));
  c.closePath();
}

// Everything that stands still: kept, and drawn again when the size or the setting changes
function drawBack() {
  const { c, w, h } = size($("tunnel"));
  Object.assign(view, { w, h });
  const p = pipe(), top = p.y - p.h / 2, turn = new Set(Object.keys(Runs.axes()).map(knobElement));
  c.clearRect(0, 0, w, h);
  for (const e of d.elements) drawElement(c, e, p);
  c.fillStyle = css("--dark");
  c.fillRect(0, top, w, p.h);
  c.save();
  c.beginPath(); c.rect(0, top, w, p.h); c.clip();
  envelopePath(c, drawn, p, 2);
  c.fillStyle = "rgba(201,239,85,.2)"; c.fill();
  envelopePath(c, drawn, p, 1);
  c.fillStyle = "rgba(201,239,85,.26)"; c.fill();
  if (changed()) {
    envelopePath(c, (k, z) => along(page.start, k, z), p, 2);
    c.strokeStyle = "rgba(233,237,235,.75)"; c.setLineDash([5, 5]); c.lineWidth = 1.25; c.stroke(); c.setLineDash([]);
  }
  c.restore();
  // the screens, and the names
  c.textBaseline = "alphabetic";
  for (const e of d.elements.filter((x) => x.kind === "screen")) {
    const s = e.name === page.screen;
    c.fillStyle = s ? "#fff" : "rgba(233,237,235,.55)";
    c.fillRect(px(e.z_m) - (s ? 1.5 : 0.75), top, s ? 3 : 1.5, p.h);
  }
  const f = "\"Helvetica Neue\", Helvetica, Arial, sans-serif";
  if (narrow()) {
    // a phone has room for the magnets one can turn and the screens
    c.font = `700 13px ${f}`; c.fillStyle = css("--ink");
    for (const e of d.elements.filter((x) => turn.has(x.name))) {
      const t = e.name, tw = c.measureText(t).width;
      c.fillText(t, Math.max(4, Math.min(w - tw - 4, px(e.z_m) - tw / 2)), top - 28);
    }
    c.font = `12px ${f}`;
    let last = -99;
    for (const e of d.elements.filter((x) => x.kind === "screen")) {
      const t = e.name.replace("YAG", "Y"), x = Math.min(w - 20, Math.max(last + 20, px(e.z_m) - 8));
      c.fillText(t, x, top + p.h + 36); last = x;
    }
  } else {
    let last = 0;
    for (const e of [...d.elements].sort((a, b) => a.z_m - b.z_m)) {
      const x = Math.max(last + 15, px(e.z_m) + 5), hot = turn.has(e.name) || e.name === page.screen;
      last = x;
      c.save(); c.translate(x, top - 42); c.rotate(-Math.PI / 2);
      c.font = `${hot ? 700 : 400} 13px ${f}`; c.fillStyle = css(hot ? "--ink" : "--ink-2");
      c.fillText(e.name, 0, 0); c.restore();
    }
  }
  c.font = `12px ${f}`; c.fillStyle = css("--ink-2");
  const step = narrow() ? 5 : 2;
  for (let z = 0; z <= 17; z += step) {
    const x = px(z);
    c.fillText(z ? `${z} m` : "0", x - (z ? 9 : 3), h - 8);
    c.fillRect(x - 0.5, h - 28, 1, 6);
  }
  if (page.element) {
    c.strokeStyle = css("--ink"); c.lineWidth = 2;
    const e = page.element, m = Math.max(10, px(e.width_m) - px(0)) + 6;
    c.strokeRect(px(e.z_m) - m / 2, top - 38, m, p.h + 76);
  }
  view.back = view.back || document.createElement("canvas");
  view.back.width = $("tunnel").width; view.back.height = $("tunnel").height;
  view.back.getContext("2d").drawImage($("tunnel"), 0, 0);
}

// The bunch with its middle at `z0`
function drawBunch(z0) {
  const c = $("tunnel").getContext("2d");
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, view.back.width, view.back.height); c.drawImage(view.back, 0, 0); c.restore();
  if (z0 === null) return;
  const p = pipe(), s = names(), at = s.map((n) => d.positions[n]), u = page.now.places[page.plane], half = p.h / 2;
  const end = d.range_m.z2[1];
  c.fillStyle = css("--glow");
  c.globalAlpha = 0.8;
  for (let k = 0; k < FLIGHT.dots; k++) {
    const z = z0 + page.spread[k] * FLIGHT.sigma_m;
    if (z < 0 || z > end) continue;
    let i = 0;
    while (i < at.length - 1 && z > at[i + 1]) i++;
    const a = u[i], b = u[Math.min(i + 1, u.length - 1)];
    if (k >= a.length || k >= b.length) continue;
    const g = z <= at[0] ? 0 : Math.min(1, (z - at[i]) / ((at[i + 1] ?? end) - at[i] || 1));
    const y = (drawn(`${page.plane}_mm`, z) + drawn(`rms_${page.plane}_mm`, z) * (a[k] * (1 - g) + b[k] * g)) * p.mm;
    if (Math.abs(y) < half - 1) c.fillRect(px(z) - 0.9, p.y - y - 0.9, 1.8, 1.8);
  }
  c.globalAlpha = 1;
}

// --- the screens

// `b` {x, y} [mm] as a camera sees it, `mm` across, on a canvas of `n` cells: smoothed over the macroparticles' spacing
function drawGlow(canvas, b, mm, rms) {
  const n = canvas.width, h = new Float32Array(n * n), k = n / mm;
  for (let i = 0; i < b.x.length; i++) {
    const x = Math.floor(b.x[i] * k + n / 2), y = Math.floor(n / 2 - b.y[i] * k);
    if (x >= 0 && x < n && y >= 0 && y < n) h[y * n + x] += 1;
  }
  const s = [0, 1].map((a) => Math.max(0.8, Math.min(n / 14, rms[a] * k * 0.24)));
  const g = blur(blur(h, n, s[0], 1), n, s[1], n);
  let top = 0;
  for (const v of g) top = Math.max(top, v);
  const c = canvas.getContext("2d"), im = c.createImageData(n, n);
  for (let i = 0; i < g.length; i++) {
    const v = top ? (g[i] / top) ** 0.7 : 0, w = Math.max(0, v - 0.72) / 0.28;
    im.data[4 * i] = 13 + (201 - 13) * v + 45 * w;
    im.data[4 * i + 1] = 21 + (239 - 21) * v + 14 * w;
    im.data[4 * i + 2] = 18 + (70 - 18) * v + 150 * w;
    im.data[4 * i + 3] = 255;
  }
  c.putImageData(im, 0, 0);
}

function blur(h, n, sigma, stride) {
  const r = Math.ceil(3 * sigma), w = Array.from({ length: r + 1 }, (_, i) => Math.exp(-(i * i) / (2 * sigma * sigma))), o = new Float32Array(h.length);
  const other = stride === 1 ? n : 1;
  for (let line = 0; line < n; line++) {
    for (let i = 0; i < n; i++) {
      const v = h[line * other + i * stride];
      if (!v) continue;
      for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) o[line * other + j * stride] += v * w[Math.abs(i - j)];
    }
  }
  return o;
}

// A screen's macroparticles while a change glides: the same ones, on their way from one run to the next
function onScreen(name) {
  const b = page.now.screens[name], a = page.from && page.glide < 1 ? page.from.screens[name] : null;
  if (!a) return b;
  const n = Math.min(a.x.length, b.x.length), g = page.glide, mix = (u, v) => Float32Array.from({ length: n }, (_, i) => u[i] * (1 - g) + v[i] * g);
  return { x: mix(a.x, b.x), y: mix(a.y, b.y) };
}

function drawDiscs() {
  for (const n of names()) {
    const s = Runs.stats(page.at, n);
    drawGlow($(`disc-${n}`), onScreen(n), 2 * DISC_MM, [s[4] || 1, s[5] || 1]);
  }
}

function writeDiscs() {
  for (const n of names()) {
    const s = Runs.stats(page.at, n), b = $(`disc-${n}`).parentElement;
    b.setAttribute("aria-pressed", String(n === page.screen));
    b.querySelector(".size").textContent = s[0] ? `${digits(s[4])} \u00d7 ${digits(s[5])} mm` : "no beam";
  }
}

// --- one screen in detail

function drawCloser() {
  const n = page.screen, s = Runs.stats(page.at, n), o = Runs.stats(page.startAt, n), z = d.positions[n];
  $("closer-title").textContent = `Screen ${n}, ${z.toFixed(2)} m from the cathode`;
  const rows = [["Width, rms x", s[4], o[4], "mm"], ["Height, rms y", s[5], o[5], "mm"], ["Width over height, rms x / y", s[4] / s[5], o[4] / o[5], ""],
    ["Position x", s[2], o[2], "mm"], ["Position y", s[3], o[3], "mm"], ["Charge", s[1], o[1], "pC"],
    ["Mean kinetic energy", along(page.now, "energy_mev", z), along(page.start, "energy_mev", z), "MeV"], ["Macroparticles that arrive", s[0], o[0], ""]];
  $("numbers").tBodies[0].replaceChildren(...rows.map(([k, a, b, u]) => {
    const f = (v) => (u === "pC" || k.startsWith("Macro") ? value(v) : digits(v)) + (u ? ` ${u}` : "");
    return el("tr", {}, el("th", { scope: "row", textContent: k }), el("td", { textContent: f(a) }), el("td", { textContent: f(b) }));
  }));
  const big = $("big"), half = [2, 3, 5, 8, 12, 18, 25].find((v) => v > 3 * Math.max(s[4], s[5]) + Math.max(Math.abs(s[2]), Math.abs(s[3]))) || 40;
  const t = big.scratch ||= el("canvas", { width: 220, height: 220 });
  drawGlow(t, page.now.screens[n], 2 * half, [s[4] || 1, s[5] || 1]);
  const { c, w } = size(big);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(t, 0, 0, w, w);
  // a bar of a round length
  const bar = [1, 2, 5, 10].reduce((a, v) => (v < half * 0.7 ? v : a), 1);
  c.fillStyle = "#e9edeb"; c.fillRect(18, w - 22, bar / (2 * half) * w, 3);
  c.font = "15px \"Helvetica Neue\", Helvetica, Arial, sans-serif"; c.fillText(`${bar} mm`, 18, w - 30);
  big.setAttribute("aria-label", `The beam on ${n}: rms ${digits(s[4])} mm wide, ${digits(s[5])} mm high`);
  drawProfiles(half);
}

const COLORS = { x: "var(--solenoid)", y: "var(--copper)" };
const line = (points, color, dash = "") => `<polyline points="${points.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="${color}" stroke-width="2.25"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;

function drawProfiles(half) {
  const W = narrow() ? 380 : 720, H = 230, L = 8, B = 34, bins = 41, b = page.now.screens[page.screen];
  const X = (v) => L + (v + half) / (2 * half) * (W - 2 * L);
  const one = (v) => {
    const h = new Array(bins).fill(0);
    for (const q of v) { const i = Math.floor((q + half) / (2 * half) * bins); if (i >= 0 && i < bins) h[i]++; }
    const m = Math.max(...h) || 1;
    return h.map((q, i) => [X(-half + (i + 0.5) * 2 * half / bins), H - B - q / m * (H - B - 28)]);
  };
  let s = "";
  for (const v of [-half, -half / 2, 0, half / 2, half]) s += `<line x1="${X(v)}" x2="${X(v)}" y1="26" y2="${H - B}" stroke="var(--rule)"/><text x="${X(v)}" y="${H - 14}" text-anchor="${v === -half ? "start" : v === half ? "end" : "middle"}">${value(v)}${v === half ? " mm" : ""}</text>`;
  s += line(one(b.x), COLORS.x) + line(one(b.y), COLORS.y);
  s += `<text x="${L}" y="16" style="fill:${COLORS.x};font-weight:700">Horizontal profile, x</text><text x="${L + 170}" y="16" style="fill:${COLORS.y};font-weight:700">Vertical profile, y</text>`;
  $("profiles").setAttribute("viewBox", `0 0 ${W} ${H}`);
  $("profiles").innerHTML = s;
}

function drawAlong() {
  const W = narrow() ? 380 : 1380, H = narrow() ? 330 : 380, L = 40, R = 14, cut = H * 0.6, end = 18, n = 240;
  const X = (z) => L + z / end * (W - L - R), zs = Array.from({ length: n + 1 }, (_, i) => d.range_m.z2[1] * i / n);
  const top = Math.max(...zs.map((z) => Math.max(along(page.now, "rms_x_mm", z), along(page.now, "rms_y_mm", z), along(page.start, "rms_x_mm", z))));
  const mm = [2, 4, 6, 8, 10, 15, 20, 30, 50, 80].find((v) => v >= top) || 100, mev = Math.ceil(Math.max(...zs.map((z) => along(page.now, "energy_mev", z))) / 20) * 20;
  const Y = (v) => cut - v / mm * (cut - 30), E = (v) => H - 30 - v / mev * (H - 30 - cut - 40);
  const of = (b, k, f) => zs.map((z) => [X(z), f(along(b, k, z))]);
  let s = "";
  for (const v of [0, mm / 2, mm]) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${value(v)}</text>`;
  for (const v of [0, mev]) s += `<line x1="${L}" x2="${W - R}" y1="${E(v)}" y2="${E(v)}" stroke="var(--rule)"/><text x="${L - 8}" y="${E(v) + 4}" text-anchor="end">${v}</text>`;
  for (let z = 0; z <= 16; z += narrow() ? 4 : 2) s += `<text x="${X(z)}" y="${H - 8}" text-anchor="middle">${z ? `${z} m` : 0}</text>`;
  if (changed()) s += line(of(page.start, "rms_x_mm", Y), "var(--ink-2)", "4 5");
  s += line(of(page.now, "rms_x_mm", Y), COLORS.x) + line(of(page.now, "rms_y_mm", Y), COLORS.y, "9 4") + line(of(page.now, "energy_mev", E), "var(--ink)");
  s += `<text x="${L}" y="16"><tspan style="fill:${COLORS.x};font-weight:700">rms x</tspan>  <tspan dx="8" style="fill:${COLORS.y};font-weight:700">rms y (dashed)</tspan><tspan dx="8">mm</tspan>${changed() ? "<tspan dx=\"8\">dotted: at the start</tspan>" : ""}</text>`;
  s += `<text x="${L}" y="${cut + 28}" style="fill:var(--ink);font-weight:700">Mean kinetic energy, MeV</text>`;
  $("along").setAttribute("viewBox", `0 0 ${W} ${H}`);
  $("along").innerHTML = s;
  $("along-read").textContent = `The beam leaves the last cavity with ${digits(d.energy_mev[page.at[0]], 1)} MeV of kinetic energy.`;
}

// --- the words and tables

function writeResult() {
  const n = page.screen, s = Runs.stats(page.at, n), o = Runs.stats(page.startAt, n), z = d.positions[n].toFixed(1);
  const where = `On screen ${n}, ${z} m down the line, the beam is ${digits(s[4], 1)} mm wide and ${digits(s[5], 1)} mm high`;
  const r = $("result");
  if (!changed()) { r.textContent = `${where}. Move a slider and watch it change.`; return; }
  const say = (a, b, more, less) => { const c = Math.round(100 * (a / b - 1)); return Math.abs(c) < 2 ? null : `${Math.abs(c)}% ${c > 0 ? more : less}`; };
  const round = Math.abs(s[4] / o[4] / (s[5] / o[5]) - 1) < 0.02;
  const parts = (round ? [say(s[4], o[4], "larger", "smaller")] : [say(s[4], o[4], "wider", "narrower"), say(s[5], o[5], "taller", "flatter")]).filter(Boolean);
  const off = Math.hypot(s[2] - o[2], s[3] - o[3]);
  if (off > 0.2) parts.push(`${digits(off, 1)} mm off to the side`);
  r.replaceChildren(`${where}. ${parts.length ? `That is ${parts.length > 2 ? `${parts[0]}, ${parts[1]} and ${parts[2]}` : parts.join(" and ")} compared with the start.` : "That is the same as at the start: this setting acts elsewhere on the line."} `,
    el("button", { type: "button", textContent: "Back to the start", onclick: () => { page.values = Runs.start(); sync(); go(); } }));
}

function writeTables() {
  const t = $("all-screens").querySelector("table"), cols = ["Screen", "From the cathode", "rms x", "rms y", "rms x / y", "Position x", "Position y", "Charge", "Energy"];
  t.tHead.replaceChildren(el("tr", {}, ...cols.map((c) => el("th", { scope: "col", textContent: c }))));
  t.tBodies[0].replaceChildren(...names().map((n) => {
    const s = Runs.stats(page.at, n), z = d.positions[n];
    return el("tr", {}, el("th", { scope: "row", textContent: n }), ...[`${z.toFixed(3)} m`, `${digits(s[4], 3)} mm`, `${digits(s[5], 3)} mm`, digits(s[4] / s[5], 3), `${digits(s[2], 3)} mm`,
      `${digits(s[3], 3)} mm`, `${value(s[1])} pC`, `${digits(along(page.now, "energy_mev", z))} MeV`].map((x) => el("td", { textContent: x })));
  }));
  $("all-settings").querySelector("tbody").replaceChildren(...Object.entries(d.knobs).filter(([k]) => k !== "EEX_D1_P_MeV").map(([k, [name, unit, note]]) =>
    el("tr", {}, el("th", { scope: "row", textContent: name }), el("td", { textContent: k }), el("td", { textContent: `${value(page.values[k] ?? d.base[k])} ${unit}` }),
      el("td", { textContent: k in Runs.axes() ? `stored at ${Runs.axes()[k].map(value).join(", ")}` : note }))));
}

function tell(e) {
  page.element = e;
  const k = Object.keys(d.knobs).filter((x) => knobElement(x) === e.name).map((x) => `${d.knobs[x][0].replace(`${e.name} `, "")} ${value(page.values[x] ?? d.base[x])} ${d.knobs[x][1]}`.trim());
  $("element").replaceChildren(el("b", { textContent: e.name }), `, ${KINDS[e.kind]}, ${e.z_m.toFixed(2)} m from the cathode${k.length ? `: ${k.join(", ")}` : ""}`);
}

// --- a change

function writeUrl() {
  const q = new URLSearchParams(), s = Runs.start();
  for (const [k, v] of Object.entries(page.values)) if (v !== s[k]) q.set(k, v);
  if (page.screen !== "YAG3") q.set("screen", page.screen);
  if (page.plane !== "x") q.set("plane", page.plane);
  history.replaceState(null, "", String(q) ? `?${q}` : location.pathname);
}

function readUrl() {
  const q = new URLSearchParams(location.search);
  page.values = Runs.start();
  for (const [k, xs] of Object.entries(Runs.axes())) if (xs.includes(Number(q.get(k))) && q.has(k)) page.values[k] = Number(q.get(k));
  if (names().includes(q.get("screen"))) page.screen = q.get("screen");
  if (q.get("plane") === "y") page.plane = "y";
}

function sync() {
  for (const [k, xs] of Object.entries(Runs.axes())) {
    const i = $(`dial-${k}`);
    i.value = xs.indexOf(page.values[k]);
    i.setAttribute("aria-valuetext", shown(k, page.values[k]));
    $(`out-${k}`).textContent = shown(k, page.values[k]);
  }
}

async function go() {
  const id = ++page.request, at = Runs.find(page.values);
  writeUrl();
  let b;
  try { b = prepare(await Runs.beam(at)); } catch (e) { if (id === page.request) $("result").textContent = `The result for this setting did not load. ${e.message}`; return; }
  if (id !== page.request) return;
  page.from = page.now; page.now = b; page.at = at;
  page.glide = page.from && page.from !== b && !calm ? 0 : 1; page.glideFrom = performance.now();
  writeAll();
}

function writeAll() {
  writeResult(); writeDiscs(); writeTables(); drawCloser(); drawAlong(); drawBack(); drawDiscs();
  if (page.element) tell(page.element);
  if (!page.playing) drawBunch(null);
}

function choose(screen) { page.screen = screen; writeUrl(); writeResult(); writeDiscs(); drawCloser(); drawBack(); if (!page.playing) drawBunch(null); }

let last = null;
function frame(now) {
  if (page.glide < 1) {
    page.glide = Math.min(1, (now - page.glideFrom) / GLIDE_MS);
    drawBack(); drawDiscs();
    if (!page.playing) drawBunch(null);
  }
  if (page.playing) {
    page.t = (page.t + Math.min(0.05, (now - (last ?? now)) / 1000)) % (FLIGHT.s + FLIGHT.rest_s);
    drawBunch(page.t < FLIGHT.s ? page.t / FLIGHT.s * (d.range_m.z2[1] + 0.3) : null);
  }
  last = now;
  requestAnimationFrame(frame);
}

// --- the page

function build() {
  $("controls").replaceChildren(...Object.entries(Runs.axes()).map(([k, xs]) => {
    const [name, does] = PLAIN[k] || [d.knobs[k][0], d.knobs[k][2]], i = el("input", { type: "range", id: `dial-${k}`, min: 0, max: xs.length - 1, step: 1 });
    i.addEventListener("input", () => { page.values[k] = xs[Number(i.value)]; sync(); go(); });
    const e = k === "charge_pC" ? "" : ` Its name on the line is ${knobElement(k)}.`;
    return el("div", { className: "dial" }, el("label", { htmlFor: i.id, textContent: name }), el("output", { id: `out-${k}`, htmlFor: i.id }), i, el("p", { className: "does", textContent: does + e }));
  }));
  $("discs").replaceChildren(...names().map((n) => el("button", { type: "button", className: "disc", onclick: () => choose(n) },
    el("canvas", { id: `disc-${n}`, width: 140, height: 140 }), el("b", { textContent: n }), el("span", { textContent: `at ${d.positions[n].toFixed(1)} m` }), el("span", { className: "size" }))));
  $("discs-note").textContent = `Each disc is ${2 * DISC_MM} mm across, and each is as bright as its own brightest spot. Sizes are rms, width \u00d7 height: about six in ten electrons land within that distance of the centre, to either side. Pick a screen to look closer.`;
  $("all-elements").querySelector("tbody").replaceChildren(...d.elements.map((e) => el("tr", {}, el("th", { scope: "row", textContent: e.name }), el("td", { textContent: KINDS[e.kind] }),
    el("td", { textContent: `${e.z_m.toFixed(3)} m` }), el("td", { textContent: `${e.width_m.toFixed(3)} m` }))));
  const runs = Object.values(Runs.axes()).reduce((n, x) => n * x.length, 1), ns = d.range_m.z2[1] / 0.299792458;
  $("about").textContent = `The line is the Argonne Wakefield Accelerator near Chicago, ${d.range_m.z2[1].toFixed(1)} metres of it. RadiaSoft's digital twin of it, built on the program RF-Track, was run ahead of time at all ${runs} combinations of the settings above, with ${d.particles} macroparticles standing in for the billions of electrons. `
    + `The sliders stop only at settings that were run, and no number is estimated between two of them. The start is the machine's magnet settings of 19 November 2026. The real flight takes ${Math.round(ns)} billionths of a second. The dark band shows ${2 * PIPE_MM} mm from top to bottom, far larger than the length beside it, and the bunch is drawn longer than it is. The pale cavities, L4 and L6, are switched off in this state. Between two screens the dots follow the computed size of the beam.`;
  for (const b of document.querySelectorAll("[data-plane]")) b.addEventListener("click", () => { page.plane = b.dataset.plane; views(); writeUrl(); drawBack(); if (!page.playing) drawBunch(null); });
  $("play").addEventListener("click", () => { page.playing = !page.playing; views(); if (!page.playing) drawBunch(null); });
  const c = $("tunnel"), near = (x) => d.elements.reduce((a, e) => (Math.abs(px(e.z_m) - x) < Math.abs(px(a.z_m) - x) ? e : a));
  const point = (ev) => { const e = near(ev.clientX - c.getBoundingClientRect().left); if (e !== page.element) { tell(e); drawBack(); if (!page.playing) drawBunch(null); } return e; };
  c.tabIndex = 0;
  c.addEventListener("pointermove", (ev) => { if (ev.pointerType === "mouse") point(ev); });
  c.addEventListener("click", (ev) => { const e = point(ev); if (e.kind === "screen") choose(e.name); });
  c.addEventListener("keydown", (ev) => {
    const s = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (!s) return;
    ev.preventDefault();
    tell(d.elements[Math.max(0, Math.min(d.elements.length - 1, d.elements.indexOf(page.element) + s))]);
    drawBack(); if (!page.playing) drawBunch(null);
  });
  let w = 0;
  new ResizeObserver(() => { const n = c.clientWidth; if (n !== w) { w = n; drawBack(); drawCloser(); drawAlong(); if (!page.playing) drawBunch(null); } }).observe(c);
}

function views() {
  for (const b of document.querySelectorAll("[data-plane]")) b.setAttribute("aria-pressed", String(b.dataset.plane === page.plane));
  $("play").textContent = page.playing ? "Pause the flight" : "Play the flight";
  $("play").setAttribute("aria-pressed", String(page.playing));
}

async function init() {
  try {
    d = await Runs.open();
    // the bunch's length as drawn: a fixed spread, one number a dot
    page.spread = Array.from({ length: FLIGHT.dots }, (_, i) => Math.sqrt(-2 * Math.log((i + 0.5) / FLIGHT.dots)) * Math.cos(i * 2.399963));
    readUrl();
    page.startAt = Runs.find({});
    page.start = page.now = prepare(await Runs.beam(page.startAt));
    page.at = page.startAt;
    view.w = $("tunnel").clientWidth;
    $("element").textContent = "Point at a part of the line, or tap it, to read its name.";
    build(); sync(); views(); writeAll();
    await go();
    requestAnimationFrame(frame);
  } catch (e) {
    $("result").textContent = `The page could not load its stored results. ${e.message}`;
  }
}

init();
