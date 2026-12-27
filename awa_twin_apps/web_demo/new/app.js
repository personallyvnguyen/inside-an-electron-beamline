"use strict";

// The new page. On one axis from the gun to the last screen: the windows of the screens, the graph of the beam's size
// and energy, and the machine with a bunch flying through it. Below: a fader for each knob the stored runs vary, on the
// side its magnet is and joined to it by a cable, under the curve of what it does; between them the picture on the
// chosen screen and its numbers. The rest is in one sheet. A fader stops only at settings that were run: every number
// is a stored run's (`runs.js`). Only the pictures move between two.

const $ = (id) => document.getElementById(id);
// A colour of the style's, kept for the mode it was read in
const kept = { mode: null };
function css(name) {
  const m = document.documentElement.dataset.mode;
  if (kept.mode !== m) { for (const k of Object.keys(kept)) delete kept[k]; kept.mode = m; }
  return kept[name] ||= getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const REPOSITORY = "https://github.com/radiasoft/awa-twin-apps", COMMIT = "093de36";
const DEMO = "https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/web-demo/awa_twin_apps/web_demo";
// Each part's line in the lattice, lattices/rftrack/twin/sources/zone<zone>_source.py at `COMMIT`: [zone, line]
const LINES = { Gun: [1, 17], SolBF: [1, 37], SolM: [1, 55], DT1: [1, 73], L1: [1, 90], DT2: [1, 110], SolL1: [1, 127], YAG1: [1, 145], L2: [1, 161], DT3: [1, 181], SolL2: [1, 198], L3: [1, 216], YAG2: [1, 236], SolL4: [1, 252], DT4: [1, 270], DT5: [1, 287], L4: [1, 304], L5: [1, 324], YAG3: [1, 344], DT6: [1, 360], L6: [1, 377], DT7: [1, 397], YAG4: [1, 414], D_YAG4_DT8: [2, 18], DT8: [2, 39], D_DT8_DQ1: [2, 62], DQ1: [2, 83], D_DQ1_DQ2: [2, 105], DQ2: [2, 126], D_DQ2_DQ3: [2, 148], DQ3: [2, 169], D_DQ3_DT9: [2, 191], DT9: [2, 212], D_DT9_DT10: [2, 235], DT10: [2, 256], D_DT10_DQ4: [2, 279], DQ4: [2, 300], D_DQ4_DQ5: [2, 322], DQ5: [2, 343], D_DQ5_DQ6: [2, 365], DQ6: [2, 386], D_DQ6_DQ7: [2, 408], DQ7: [2, 429], D_DQ7_DT12: [2, 451], DT12: [2, 472], D_DT12_YAG5: [2, 495], YAG5: [2, 516], D_YAG5_DQ8: [2, 538], DQ8: [2, 559], D_DQ8_DQ9: [2, 581], DQ9: [2, 602], D_DQ9_ET2: [2, 624], ET2: [2, 645], D_ET2_DQ10: [2, 668], DQ10: [2, 689], D_DQ10_YAG7: [2, 711], YAG7: [2, 732] };
const source = (n) => `${REPOSITORY}/blob/${COMMIT}/lattices/rftrack/twin/sources/zone${LINES[n][0]}_source.py#L${LINES[n][1]}`;

// A knob of the grid: its term, its meaning, its colour and where its cable leaves the line [m]; more is in
// `WORDS`. A knob without one has the twin's own name and its element's colour and place.
const PLAIN = {
  charge_pC: ["Bunch charge", "electrons per bunch", "--glow", -0.14],
  SolM_current: ["SolM solenoid", "focusing coil", "--solenoid", 0.36],
  DT8_strength_x: ["DT8 corrector", "steering magnet", "--corrector"],
  DQ4_K1: ["DQ4 quadrupole", "four-pole magnet", "--quadrupole"],
};
// The kind of an element: [its term, its meaning, what is told when it is touched]
const KINDS = {
  cavity: ["RF cavity", "Accelerating cavity", "Radio waves fill its copper cells, and at the right moment they push the electrons on in every cell, like a swing."],
  solenoid: ["solenoid", "Lens for electrons", "A ring-shaped coil that squeezes the beam together from all sides."],
  quadrupole: ["quadrupole", "Four-pole magnet", "It presses the beam narrower one way and lets it grow the other way."],
  corrector: ["corrector", "Steering magnet", "A pair of small coils beside the pipe that nudges the beam sideways, or up and down."],
  screen: ["YAG screen", "Glowing screen", "This YAG crystal glows where electrons hit. The model has no YAG6."],
};
const GUN = ["RF gun", "Electron gun", "A laser flash knocks electrons out of a metal plate, and a radio field pulls them away before they can spread."];
const FIRST = ["You are at the controls.", " Drag along the pipe to see the beam at any place. Turn a magnet: the goal is a small, round spot."];
// What the front page sends people here to do, `?task=`: [its title, what to do, whether the beam `s` (`Runs.stats()`)
// does it, what then]
const TASKS = {
  smallest: ["Make the spot as small as you can.", " Turn SolM and watch rms x.", (s) => Math.hypot(s[4], s[5]) < 1.4, " Under 1 mm. Smaller still? Take electrons out."],
  steer: ["Hit the edge, then come back.", " Turn DT8 to the right, then bring it back to 0.", (s) => Math.abs(s[2]) > 5, " You are at the edge. Now bring it back to 0."],
  line: ["Draw a line.", " Turn DQ4 all the way up, then all the way down.", (s) => Math.max(s[4] / s[5], s[5] / s[4]) > 5, " That is a line. The other end of DQ4 turns it round."],
};
const ELECTRONS_PER_PC = 1e-12 / 1.602176634e-19;
// The flight as drawn: its length [s], the rest after it, the drawn length of the bunch [m]
const FLIGHT = { s: 6.5, rest_s: 0.9, sigma_m: 0.085 };
const GLIDE_MS = 420;
// A place let go of this near to a screen [px] is drawn to it; the time of that, and of the way to a place that was pressed
const SNAP = { px: 10, ms: 170, far_ms: 380 };
// The threads of light: how many macroparticles have one, and its points
const THREADS = 420, EACH = 130;
// The half-height of the pipe as drawn; the half-width of a small picture and the half-height of the large one, as long
// as the beam fits in [mm]
const PIPE_MM = 15, DISC_MM = 14, BIG_MM = 9.5;
const START_SCREEN = "YAG7";

const page = { values: {}, screen: START_SCREEN, plane: "x", at: null, now: null, start: null, from: null, glide: 0, playing: !calm, t: 0, element: null, cursor: null, mouse: null, request: 0, zoom: false, z: null, peek: null, follow: false, tab: "screens", task: null, hit: 9, preview: null };
let d, threads, big;

const knobElement = (k) => k.split("_")[0];
const digits = (v, n = 2) => (v === null || v === undefined ? "none" : Math.abs(v) < 10 ** -n / 2 ? (0).toFixed(n) : v.toFixed(n).replace("-", "\u2212"));
const value = (v) => String(Number(Number(v).toPrecision(5))).replace("-", "\u2212");
const unit = (u) => u.replace("^2", "\u00b2").replace("*", "\u00b7").replace("deg", "\u00b0");
const changed = () => page.at.some((v, i) => v !== page.startAt[i]);
const names = () => [...d.screens.z1, ...d.screens.z2];
const element = (n) => d.elements.find((e) => e.name === n);
// What a part's own name says: SolM is the matching solenoid (its field map is sol_matching), and the numbers count along
// the line
const own = (e) => { const n = e.name.match(/^(?:DT|DQ|L)(\d+)$/); return e.name === "SolM" ? "The matching solenoid. " : n ? `${KINDS[e.kind][1]} number ${n[1]} on this line. ` : ""; };
const called = (e) => (e.kind === "screen" ? `${KINDS.screen[1]}, ${e.name}` : `${kind(e)[1]}, ${e.name === "Gun" ? "" : `${e.name} `}${kind(e)[0]}`);
const kind = (e) => (e.name === "Gun" ? GUN : KINDS[e.kind]);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const link = (href, text) => el("a", { href, textContent: text });
const knob = (k) => { const p = PLAIN[k] || [d.knobs[k][0], d.knobs[k][2], undefined, undefined], e = element(knobElement(k)); return { term: p[0], meaning: p[1], color: p[2] || (e ? `--${e.kind}` : "--steel"), z: p[3] ?? (e ? e.z_m : 0), told: (WORDS[k] || [])[2] || "" }; };
const axisKnobs = () => Object.keys(Runs.axes()).sort((a, b) => knob(a).z - knob(b).z);

// The term each knob's part and unit is in terms.json, and a value with its unit marked as one
const TERM = { charge_pC: ["charge", "pC"], SolM_current: ["solenoid", "A"], DT8_strength_x: ["corrector", "Tmm"], DQ4_K1: ["quadrupole", "K1"], Gun_phid: ["gun", "deg"] };
const KIND_TERM = { cavity: "cavity", solenoid: "solenoid", quadrupole: "quadrupole", corrector: "corrector", screen: "YAG" };

// A knob's value with its unit, and in other words
function shown(k, v) {
  if (k === "charge_pC") return [`${value(v)} pC`, `${(v * ELECTRONS_PER_PC / 1e9).toFixed(1)} billion`];
  const u = unit(d.knobs[k][1]);
  if (k === "DT8_strength_x") return [`${value(v)} ${u}`, v === 0 ? "off" : v > 0 ? "to the left" : "to the right"];
  if (k === "DQ4_K1") return [`${value(v)} ${u}`, v === 0 ? "off" : v > 0 ? "squeezes x" : "squeezes y"];
  return [`${value(v)}${u === "\u00b0" ? "" : " "}${u}`, "current"];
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

// The nearest stored point of the line to `z` [m]: {z, and each of the index's `envelope`}, of the current run
function point(z) {
  const e = z <= page.now.z1.z[page.now.z1.z.length - 1] ? page.now.z1 : page.now.z2, n = e.z.length;
  const i = Math.max(0, Math.min(n - 1, Math.round((z - e.z[0]) / (e.z[n - 1] - e.z[0]) * (n - 1))));
  return Object.fromEntries(["z", ...d.envelope].map((k) => [k, e[k][i]]));
}

// --- the machine

const view = { w: 0, h: 0, lo: -0.5, hi: 18.45 };
const px = (z) => (z - view.lo) / (view.hi - view.lo) * view.w;
const zAt = (x) => view.lo + x / view.w * (view.hi - view.lo);
const end = () => d.range_m.z2[1];
const narrow = () => view.w <= 860;
// Above and below the pipe's wall, `t` thick, are the magnets, `m` high
const pipe = () => { const t = narrow() ? 3 : 5, m = Math.round(view.h * 0.21), h = view.h - 2 * m - 2 * t; return { t, m, h, top: m + t, y: view.h / 2, mm: h / 2 / PIPE_MM }; };

function size(canvas) {
  const r = Light.sharp(), b = canvas.getBoundingClientRect();
  const w = Math.round(b.width * r), h = Math.round(b.height * r);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const c = canvas.getContext("2d");
  c.setTransform(r, 0, 0, r, 0, 0);
  return { c, w: b.width, h: b.height, r };
}

function shade(c, y0, y1, ...stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}

// One half of an element, drawn above the pipe with its foot on the wall at y = 0 and up as negative y
function drawHalf(c, e, m, t, lit) {
  const w0 = px(e.width_m) - px(0), small = narrow(), x = px(e.z_m);
  if (e.kind === "cavity") {
    // copper, cut open: thin discs stand between the cells, and the cells are open to the beam
    const h = m * 0.74, off = d.base[`${e.name}_P_actual`] === 0, n = e.name === "Gun" ? (small ? 1 : 2) : Math.max(4, Math.round(w0 / (small ? 6.5 : 10.5))), w = Math.max(w0, 8), x0 = x - w / 2, cell = w / n, disc = small ? 1.6 : 2.8;
    c.globalAlpha = off ? 0.38 : 1;
    c.fillStyle = shade(c, -h, t, "#f3b283", "#c36f3a", "#8a4823", "#6b3417"); c.beginPath(); c.roundRect(x0 - 1, -h, w + 2, h + t, [4, 4, 0, 0]); c.fill();
    for (let i = 0; i < n; i++) {
      c.fillStyle = shade(c, -h + 4, t, "#6d3517", "#3a1a0a", "#120804");
      c.beginPath(); c.roundRect(x0 + i * cell + disc / 2, -h + (small ? 3 : 5), cell - disc, h + t, [Math.min(4, cell / 3), Math.min(4, cell / 3), 0, 0]); c.fill();
      // the light on the far wall of the cell
      if (!small) { c.fillStyle = "rgba(255,190,140,.28)"; c.fillRect(x0 + i * cell + disc / 2 + 1.5, -h + 9, 1.2, h - 12); }
    }
    c.fillStyle = "rgba(255,225,200,.6)"; c.fillRect(x0 + 2, -h + 1, w - 4, 1);
  } else if (e.kind === "solenoid") {
    // a coil cut open: its iron and the ends of its windings
    const w = Math.max(w0, 8), x0 = x - w / 2, h = m - 3, r = small ? 1.3 : 2.1, s = small ? 3.6 : 5.4, nx = Math.max(1, Math.floor((w - 4) / s)), ny = Math.floor((h - 5) / s);
    c.fillStyle = shade(c, -h, 0, "#7fb0ff", "#2f62c4", "#1b3c80", "#122a5c"); c.beginPath(); c.roundRect(x0, -h, w, h, 2); c.fill();
    c.fillStyle = "#0c1c40"; c.fillRect(x0 + 2, -h + 3, w - 4, h - 5);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const cx = x0 + w / 2 + (i - (nx - 1) / 2) * s, cy = -h + 3 + (h - 5) / 2 + (j - (ny - 1) / 2) * s;
      c.fillStyle = "#4a86ec"; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
      if (!small) { c.fillStyle = "rgba(255,255,255,.65)"; c.fillRect(cx - 1, cy - 1.4, 1.2, 1.2); }
    }
  } else if (e.kind === "quadrupole") {
    // an iron pole with a rounded tip, its coil around the neck
    const w = Math.max(w0, small ? 4 : 10), x0 = x - w / 2, h = m * 0.94, g = c.createLinearGradient(x0, 0, x0 + w, 0);
    g.addColorStop(0, "#ff8d7c"); g.addColorStop(0.35, "#dd4b3a"); g.addColorStop(1, "#7d1f15");
    c.fillStyle = g; c.beginPath(); c.moveTo(x0, -h); c.lineTo(x0 + w, -h); c.lineTo(x0 + w, -h * 0.72); c.lineTo(x0 + w * 0.82, -h * 0.62); c.lineTo(x0 + w * 0.82, -w * 0.35); c.quadraticCurveTo(x0 + w / 2, w * 0.2, x0 + w * 0.18, -w * 0.35); c.lineTo(x0 + w * 0.18, -h * 0.62); c.lineTo(x0, -h * 0.72); c.fill();
    c.fillStyle = "#8f4a22"; c.fillRect(x0 - 1, -h * 0.56, w + 2, h * 0.3);
    c.fillStyle = "#e09460"; for (let y = 1; y < h * 0.3; y += small ? 2.5 : 3) c.fillRect(x0 - 1, -h * 0.56 + y, w + 2, 1);
  } else if (e.kind === "corrector") {
    const w = Math.max(w0, small ? 3 : 7), x0 = x - w / 2, h = m * 0.42;
    c.fillStyle = shade(c, -h, 0, "#ffe07a", "#e0ab1d", "#7e5c08"); c.beginPath(); c.roundRect(x0, -h, w, h, 1.5); c.fill();
    c.fillStyle = "rgba(60,40,0,.5)"; for (let y = 3; y < h - 1; y += 3) c.fillRect(x0, -h + y, w, 1);
  }
  c.globalAlpha = 1;
}

// What stands still: the machine, cut open along its middle
function drawMachine() {
  const { c, w, h } = size($("tunnel"));
  Object.assign(view, { w, h });
  const p = pipe(), turn = new Set(Object.keys(Runs.axes()).map(knobElement)), order = [...d.elements].sort((a, b) => (a.kind === "cavity") - (b.kind === "cavity") || turn.has(a.name) - turn.has(b.name));
  c.clearRect(0, 0, w, h);
  // the inside of the pipe, round and dark, with light along its walls
  c.fillStyle = shade(c, p.top, h - p.top, "#4b4f51", "#1d2022", "#0a0c0d", "#040605", "#040605", "#070909", "#0e1011", "#1a1c1d", "#33373a"); c.fillRect(0, p.top, w, p.h);
  // the wall, cut
  for (const y of [p.top - p.t, h - p.top]) { c.fillStyle = shade(c, y, y + p.t, "#eef2f4", "#8b9196", "#4c5155"); c.fillRect(0, y, w, p.t); }
  // the joints of the pipe
  for (const e of d.elements.filter((x) => x.kind === "cavity" || x.kind === "screen")) for (const s of e.kind === "screen" ? [0] : [-1, 1]) {
    const x = px(e.z_m + s * (e.width_m / 2 + 0.05)), a = narrow() ? 2 : 4;
    c.fillStyle = shade(c, p.top - p.t - a, p.top, "#f4f7f8", "#7d8388"); c.fillRect(x - a / 2 - 0.5, p.top - p.t - a, a + 1, p.t + a);
    c.fillStyle = shade(c, h - p.top, h - p.top + p.t + a, "#7d8388", "#3b3f42"); c.fillRect(x - a / 2 - 0.5, h - p.top, a + 1, p.t + a);
    c.strokeStyle = "rgba(190,200,205,.13)"; c.lineWidth = narrow() ? 1 : 2; c.beginPath(); c.ellipse(x, p.y, p.h * 0.055, p.h / 2, 0, 0, 7); c.stroke();
  }
  for (const e of order) {
    if (e.kind === "screen") continue;
    const foot = e.kind === "cavity" ? p.top : p.top - p.t;
    c.save(); c.translate(0, foot); drawHalf(c, e, p.m, 0); c.restore();
    c.save(); c.translate(0, h - foot); c.scale(1, -1); drawHalf(c, e, p.m, 0); c.restore();
    // what cannot be turned here is drawn fainter
    if (!turn.has(e.name) && e.kind !== "cavity") { const m = Math.max(px(e.width_m) - px(0), 10) + 3; c.fillStyle = "rgba(0,0,0,.5)"; c.globalCompositeOperation = "destination-out"; for (const y of [0, h - p.m]) c.fillRect(px(e.z_m) - m / 2, y, m, p.m); c.globalCompositeOperation = "source-over"; }
  }
  // the light comes from above
  c.fillStyle = shade(c, h - p.m, h, "rgba(10,8,6,.1)", css("--dusk")); c.globalCompositeOperation = "source-atop"; c.fillRect(0, h - p.m, w, p.m); c.globalCompositeOperation = "source-over";
}

// --- the light in the pipe

// The way of each of the first macroparticles down the line, as threads: its place in the beam, in rms sizes, goes from
// one screen's to the next's; the beam's size and centre there are the run's own
const flight = { z: null, mid: null, rms: null, lines: null, places: null };

function weave() {
  const n = EACH, at = names().map((s) => d.positions[s]), u = page.now.places[page.plane], was = page.from && page.glide < 1 ? page.from.places[page.plane] : null, p = pipe();
  flight.z ||= Float32Array.from({ length: n }, (_, i) => end() * (i / (n - 1)) ** 1.25);
  const mid = [], rms = [], seg = [], mix = [];
  for (let j = 0; j < n; j++) {
    const z = flight.z[j];
    let i = 0;
    while (i < at.length - 1 && z > at[i + 1]) i++;
    mid.push(drawn(`${page.plane}_mm`, z)); seg.push(i); mix.push(z <= at[0] ? 0 : Math.min(1, (z - at[i]) / ((at[i + 1] ?? end()) - at[i] || 1))); rms.push(drawn(`rms_${page.plane}_mm`, z) / mixed(page.now, page.plane, i, mix[j]));
  }
  const m = Math.min(THREADS, ...u.map((x) => x.length)), o = flight.lines && flight.lines.length === m * n * 4 ? flight.lines : new Float32Array(m * n * 4), last = at.length - 1;
  const place = (k, i) => (was && k < was[i].length ? was[i][k] * (1 - page.glide) + u[i][k] * page.glide : u[i][k]);
  for (let k = 0; k < m; k++) for (let j = 0; j < n; j++) {
    const i = seg[j], f = mix[j], q = (k * n + j) * 4, v = place(k, i) * (1 - f) + place(k, Math.min(i + 1, last)) * f;
    // less light where the beam is wide, as on a screen
    o[q] = px(flight.z[j]); o[q + 1] = p.y - (mid[j] + rms[j] * v) * p.mm; o[q + 2] = flight.z[j]; o[q + 3] = 0.045;
    if (Math.abs(o[q + 1] - p.y) > p.h / 2) o[q + 3] = 0;
  }
  flight.lines = o;
}

// The bunch with its middle at `z0` [m], or none. The macroparticles are in a quasi-random order: the first of them stand
// for all, every n-th of them does not.
function bunch(z0) {
  if (z0 === null) return null;
  const s = names(), at = s.map((n) => d.positions[n]), u = page.now.places[page.plane], p = pipe(), n = Math.min(...u.map((x) => x.length)), small = narrow();
  const o = flight.cloud ||= new Float32Array(d.particles * 2 * 4);
  let q = 0;
  for (let k = 0; k < n; k++) {
    const z = z0 + page.spread[k] * FLIGHT.sigma_m * (small ? 1.6 : 1);
    if (z < 0 || z > end()) continue;
    let i = 0;
    while (i < at.length - 1 && z > at[i + 1]) i++;
    const g = z <= at[0] ? 0 : Math.min(1, (z - at[i]) / ((at[i + 1] ?? end()) - at[i] || 1));
    const y = (drawn(`${page.plane}_mm`, z) + drawn(`rms_${page.plane}_mm`, z) / mixed(page.now, page.plane, i, g) * (u[i][k] * (1 - g) + u[Math.min(i + 1, s.length - 1)][k] * g)) * p.mm;
    if (Math.abs(y) > p.h / 2) continue;
    o[q++] = px(z); o[q++] = p.y - y; o[q++] = small ? 2.2 : 3; o[q++] = small ? 0.2 : 0.3;
    if (k < n / 6) { o[q++] = px(z); o[q++] = p.y - y; o[q++] = small ? 14 : 30; o[q++] = small ? 0.012 : 0.022; }
  }
  return o.subarray(0, q);
}

const place = () => (page.t < FLIGHT.s ? page.t / FLIGHT.s * end() : null);

function drawFlight() {
  const z0 = place();
  // not while it is scrolled out of the window
  if (flight.seen !== false) { threads.draw({ points: bunch(z0), threads: flight.lines, each: EACH, z0: z0 ?? end() + (page.t - FLIGHT.s) * 3, gain: 1 }); drawOver(z0); }
  $("bunch-e").textContent = `${along(page.now, "energy_mev", z0 ?? end()).toFixed(1)} MeV`; $("bunch-z").textContent = `bunch at ${(z0 ?? end()).toFixed(1)} m`;
  // a screen lights up as the bunch goes through it, and fades
  for (const n of names()) {
    const late = z0 === null ? 9 : z0 - d.positions[n], v = late < 0 || late > 2 ? 0 : 1 - late / 2, c = $(`window-${n}`).lastChild;
    if (c.lit !== v) { c.lit = v; c.style.boxShadow = v ? `0 0 ${Math.round(26 * v)}px rgba(150,240,100,${(0.65 * v).toFixed(2)})` : ""; }
    if (n === page.screen && page.hit !== v) { page.hit = v; if (page.playing) big.shine(lit()); }
  }
  $("line").setAttribute("aria-valuenow", (z0 ?? end()).toFixed(1));
}

// Over the light: the start's outline, the screens' plates, the cursor and the energy of the bunch
function drawOver(z0) {
  const { c, w, h } = size($("over")), p = pipe();
  c.clearRect(0, 0, w, h);
  c.save(); c.beginPath(); c.rect(0, p.top, w, p.h); c.clip();
  if (changed()) {
    c.strokeStyle = "rgba(255,255,255,.62)"; c.lineWidth = 1.25; c.setLineDash([5, 5]);
    for (const s of [-1, 1]) { c.beginPath(); for (let i = 0; i <= 200; i++) { const z = end() * i / 200; c.lineTo(px(z), p.y - (along(page.start, `${page.plane}_mm`, z) + 2 * s * along(page.start, `rms_${page.plane}_mm`, z)) * p.mm); } c.stroke(); }
    c.setLineDash([]);
  }
  for (const n of names()) {
    const x = px(d.positions[n]), on = n === page.screen, late = z0 === null ? 9 : z0 - d.positions[n], v = late < 0 || late > 2 ? 0 : 1 - late / 2;
    c.strokeStyle = v ? `rgba(${200 + 40 * v},255,${190},${0.5 + 0.5 * v})` : on ? "#fff" : "rgba(205,215,220,.45)"; c.lineWidth = on ? 2.5 : 1.75;
    c.beginPath(); c.moveTo(x - p.h * 0.045, h - p.top); c.lineTo(x + p.h * 0.045, p.top); c.stroke();
  }
  c.restore();
  if (page.element && page.element.kind !== "screen") {
    // the part under the pointer in its full light, the others a step back
    const e = page.element, m = Math.max(8, px(e.width_m) - px(0)), x = px(e.z_m) - m / 2, foot = e.kind === "cavity" ? p.top : p.top - p.t;
    c.fillStyle = css("--veil"); for (const y of [0, h - p.m]) c.fillRect(0, y, w, p.m);
    c.fillStyle = css("--room"); for (const y of [0, h - p.m]) c.fillRect(x - 3, y, m + 6, p.m);
    c.save(); c.translate(0, foot); drawHalf(c, e, p.m, 0); c.restore();
    c.save(); c.translate(0, h - foot); c.scale(1, -1); drawHalf(c, e, p.m, 0); c.restore();
    c.strokeStyle = css(`--${e.kind}`); c.lineWidth = 2; for (const y of [1, h - p.m]) c.strokeRect(x - 3, y, m + 6, p.m - 1);
  }
  if (page.cursor !== null) { c.fillStyle = css("--ink"); for (const y of [0, h - p.m]) c.fillRect(px(page.cursor) - 0.75, y, 1.5, p.m); c.fillStyle = "#fff"; c.fillRect(px(page.cursor) - 0.75, p.top, 1.5, p.h); }
}

// --- the graph over the machine, on the same axis

function drawGraph() {
  const { c, w, h } = size($("graph")), n = 220, zs = Array.from({ length: n + 1 }, (_, i) => end() * i / n), small = narrow();
  const most = Math.max(...zs.map((z) => Math.max(along(page.now, "rms_x_mm", z), along(page.now, "rms_y_mm", z), along(page.start, "rms_x_mm", z)))), mm = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30].find((v) => v >= most) || 40;
  const top = small ? 42 : 28, foot = h - 4, Y = (v) => foot - v / mm * (foot - top), E = (v) => foot - v / 50 * (foot - top);
  $("scale").textContent = `graph to ${mm} mm`;
  c.clearRect(0, 0, w, h);
  // the stands of the screens' windows go through it
  for (const s of names()) { const on = s === page.screen; c.strokeStyle = css(on ? "--ink" : "--edge"); c.lineWidth = on ? 2.5 : 1.25; c.beginPath(); c.moveTo(px(d.positions[s]), 0); c.lineTo(px(d.positions[s]), h); c.stroke(); }
  c.strokeStyle = css("--edge"); c.lineWidth = 1; c.beginPath(); c.moveTo(px(0), foot + 0.5); c.lineTo(px(end()), foot + 0.5); c.stroke();
  const line = (b, k, f, color, wide, dash = []) => { c.strokeStyle = color; c.lineWidth = wide; c.setLineDash(dash); c.lineJoin = "round"; c.beginPath(); for (const z of zs) c.lineTo(px(z), f(along(b, k, z))); c.stroke(); c.setLineDash([]); };
  line(page.now, "energy_mev", E, css("--copper-lit"), 2);
  if (changed()) line(page.start, "rms_x_mm", Y, css("--ghost"), 1.25, [5, 5]);
  // the area under the width, faint, then width and height
  c.fillStyle = shade(c, top, foot, "rgba(162,236,104,.24)", "rgba(162,236,104,.03)"); c.beginPath(); c.moveTo(px(0), foot); for (const z of zs) c.lineTo(px(z), Y(along(page.now, "rms_x_mm", z))); c.lineTo(px(end()), foot); c.fill();
  line(page.now, "rms_x_mm", Y, css("--glow"), 2.5);
  line(page.now, "rms_y_mm", Y, css("--pale"), 2, [7, 5]);
  if (page.cursor !== null) {
    const q = point(page.cursor), a = px(page.cursor);
    c.fillStyle = css("--ink"); c.fillRect(a - 0.75, top - 4, 1.5, h);
    for (const [y, color] of [[E(q.energy_mev), css("--copper-lit")], [Y(q.rms_y_mm), css("--pale")], [Y(q.rms_x_mm), css("--glow")]]) { c.fillStyle = css("--room"); c.beginPath(); c.arc(a, y, 6, 0, 7); c.fill(); c.fillStyle = color; c.beginPath(); c.arc(a, y, 4, 0, 7); c.fill(); }
  }
}

// The screens' marks at their places, and a cable from each magnet one can turn to its control
function lay() {
  view.w = $("line").clientWidth; view.h = $("machine").clientHeight;
  for (const n of names()) $(`window-${n}`).style.left = `${px(d.positions[n])}px`;
  layStrip();
  const o = $("rig").getBoundingClientRect(), y0 = $("line").getBoundingClientRect().bottom - o.top - 3;
  $("cables").innerHTML = narrow() ? "" : axisKnobs().map((k) => {
    const a = knob(k), side = $(`dial-${k}`).closest("#left") ? 0 : 1, i = [...$(side ? "right" : "left").children].indexOf($(`dial-${k}`).closest(".dial")), b = $(`dial-${k}`).closest(".dial").getBoundingClientRect(), x = Math.max(6, px(a.z)), y = b.top - o.top, r = 9;
    let path;
    if (i === 0) {
      const to = side ? Math.max(b.left - o.left + 8, Math.min(x, b.right - o.left - 8)) : Math.max(b.left - o.left + 5, x), mid = y0 + (y - y0) * 0.62, s = Math.sign(to - x), q = Math.min(r, Math.abs(to - x) / 2);
      path = q < 1 ? `M${x} ${y0}V${y - 4}` : `M${x} ${y0}V${mid - q}Q${x} ${mid} ${x + s * q} ${mid}H${to - s * q}Q${to} ${mid} ${to} ${mid + q}V${y - 4}`;
    } else {
      // the second one: along the outer edge
      const to = side ? b.right - o.left + 14 : b.left - o.left - 14, mid = y0 + (y0 < 0 ? 0 : 0) + 9, s = Math.sign(to - x), foot = y + 10;
      path = `M${x} ${y0}Q${x} ${mid} ${x + s * r} ${mid}H${to - s * r}Q${to} ${mid} ${to} ${mid + r}V${foot - r}Q${to} ${foot} ${to - s * r} ${foot}`;
    }
    return `<path d="${path}" fill="none" stroke="var(--case)" stroke-width="7"/><path d="${path}" fill="none" stroke="var(${a.color})" stroke-width="4" stroke-linecap="round"/>`;
  }).join("");
}

// --- the screens

// The glow's colour from dark to the brightest, as one number a point: worked out once and not for every point
const SHADES = (() => {
  const o = new Uint8ClampedArray(4 * 4096);
  for (let i = 0; i < 4096; i++) { const v = (i / 4095) ** 0.8, q = Math.max(0, v - 0.7) / 0.3; o.set([4 + 122 * v * v + 110 * q, 6 + 225 * v + 24 * q, 5 + 80 * v + 130 * q, 255], 4 * i); }
  return new Uint32Array(o.buffer);
})();

// `b` {x, y} [mm] as a camera sees it on a canvas, `mm` from its middle to its top: smoothed over the macroparticles'
// spacing
function drawGlow(canvas, b, mm, rms) {
  const w = canvas.width, n = canvas.height, h = new Float32Array(w * n), k = n / 2 / mm;
  for (let i = 0; i < b.x.length; i++) {
    const x = Math.floor(b.x[i] * k + w / 2), y = Math.floor(n / 2 - b.y[i] * k);
    if (x >= 0 && x < w && y >= 0 && y < n) h[y * w + x] += 1;
  }
  const s = [0, 1].map((a) => Math.max(0.9, Math.min(n / 12, rms[a] * k * 0.18)));
  const g = blur(blur(h, w, n, s[0], true), w, n, s[1], false);
  let top = 0;
  for (const v of g) top = Math.max(top, v);
  const c = canvas.getContext("2d"), im = c.createImageData(w, n), o = new Uint32Array(im.data.buffer), per = top ? (SHADES.length - 1) / top : 0;
  for (let i = 0; i < g.length; i++) o[i] = SHADES[Math.round(g[i] * per)];
  c.putImageData(im, 0, 0);
}

// `h`, `w` by `n` cells, smoothed along its rows or its columns
function blur(h, w, n, sigma, rows) {
  const r = Math.ceil(3 * sigma), f = Array.from({ length: r + 1 }, (_, i) => Math.exp(-(i * i) / (2 * sigma * sigma))), o = new Float32Array(h.length);
  const [lines, length, step, next] = rows ? [n, w, 1, w] : [w, n, w, 1];
  for (let a = 0; a < lines; a++) {
    for (let i = 0; i < length; i++) {
      const v = h[a * next + i * step];
      if (!v) continue;
      const to = Math.min(length - 1, i + r);
      for (let j = Math.max(0, i - r), q = a * next + j * step; j <= to; j++, q += step) o[q] += v * f[j < i ? i - j : j - i];
    }
  }
  return o;
}

// The macroparticles of `beam` at `z` [m], or the first `most` of them: a screen's own, or between two moved from the
// one's places to the other's, in the size and at the place the run has there
function dotsAt(beam, z, most = Infinity) {
  const s = names(), at = s.map((n) => d.positions[n]), near = at.findIndex((x) => Math.abs(x - z) < 0.004);
  if (near >= 0) { const b = beam.screens[s[near]]; return b.x.length <= most ? b : { x: b.x.subarray(0, most), y: b.y.subarray(0, most) }; }
  let i = 0;
  while (i < at.length - 1 && z > at[i + 1]) i++;
  const g = z <= at[0] ? 0 : Math.min(1, (z - at[i]) / ((at[i + 1] ?? end()) - at[i] || 1)), j = Math.min(i + 1, at.length - 1);
  return Object.fromEntries(["x", "y"].map((a) => {
    const u = beam.places[a][i], v = beam.places[a][j], m = along(beam, `${a}_mm`, z), q = along(beam, `rms_${a}_mm`, z) / mixed(beam, a, i, g);
    const o = new Float32Array(Math.min(u.length, v.length, most));
    for (let k = 0; k < o.length; k++) o[k] = m + q * (u[k] * (1 - g) + v[k] * g);
    return [a, o];
  }));
}

// The rms of the places at screen `i` and the next one mixed by `g`: less than 1 where electrons cross over
function mixed(beam, a, i, g) {
  const p = beam.places[a], j = Math.min(i + 1, p.length - 1), k = `${a}${i}`, t = beam.alike ||= {};
  if (t[k] === undefined) { let c = 0; const n = Math.min(p[i].length, p[j].length); for (let q = 0; q < n; q++) c += p[i][q] * p[j][q]; t[k] = c / (n || 1); }
  return Math.sqrt(Math.max(0.04, (1 - g) ** 2 + g * g + 2 * g * (1 - g) * t[k]));
}

// The numbers there, as `Runs.stats()` has them at a screen
function statsAt(beam, z) {
  const near = screenAt(z);
  if (near) return Runs.stats(beam.at, near);
  const last = names().filter((n) => d.positions[n] < z).pop() || names()[0], s = Runs.stats(beam.at, last);
  return [s[0], s[1], ...["x_mm", "y_mm", "rms_x_mm", "rms_y_mm"].map((k) => along(beam, k, z))];
}

// The screen at `z`, if there is one
const screenAt = (z) => names().find((n) => Math.abs(d.positions[n] - z) < 0.004);
// How far the macroparticles `b` reach from the middle of the pipe, sideways and up [mm]
const reach = (b) => [b.x, b.y].map((v) => { let m = 0; for (const x of v) m = Math.max(m, Math.abs(x)); return m; });

// Where the large picture looks: the chosen screen, or any place
const looks = () => page.peek ?? page.z ?? d.positions[page.screen];

// The macroparticles at `z` while a change glides: the same ones, on their way from one run to the next
function dotsNow(z, most) {
  const b = dotsAt(page.now, z, most), a = page.from && page.glide < 1 ? dotsAt(page.from, z, most) : null;
  if (!a) return b;
  const n = Math.min(a.x.length, b.x.length), g = page.glide, mix = (u, v) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = u[i] * (1 - g) + v[i] * g; return o; };
  return { x: mix(a.x, b.x), y: mix(a.y, b.y) };
}
const onScreen = (n) => dotsNow(d.positions[n]);

const size2 = (s) => [s[4] || 1, s[5] || 1];
const spot = (at, n) => { const s = Runs.stats(at, n); return [s[4] || 1, s[5] || 1]; };

// The film strip: the beam's cross-section at even steps along the line, and at each screen its picture
const strip = { cells: [], size: 0, glow: null };

function layStrip() {
  const span = px(end()) - px(0), n = Math.max(10, Math.min(44, Math.round(span / (narrow() ? 27 : 43)))), step = end() / (n - 1), at = names().map((s) => d.positions[s]);
  // every screen has its picture, and between two of them as many as fit, evenly
  strip.cells = at.flatMap((b, i) => { const a = i ? at[i - 1] : 0, m = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: m }, (_, k) => (k === m - 1 ? b : a + (b - a) * (k + 1) / m)); });
  strip.cells.unshift(0.02);
  strip.size = Math.min($("strip").clientHeight, ...strip.cells.slice(1).map((z, i) => px(z) - px(strip.cells[i]) - 1));
}

function drawStrip() {
  const { c, w, h } = size($("strip")), q = strip.size, g = strip.glow ||= el("canvas", { width: 56, height: 56 }), z0 = looks();
  // on the way from one beam to the next every picture is new only each second time: half the work, and no eye sees it
  const all = !page.from || page.glide === 1, turn = strip.turn = 1 - (strip.turn || 0);
  if (all) c.clearRect(0, 0, w, h);
  let near = null;
  // one scale for all of them, in which the widest beam has room; the first macroparticles stand for all in so small a
  // picture
  const few = strip.cells.map((z) => dotsNow(z, 700));
  strip.mm = Math.max(DISC_MM, ...few.flatMap(reach).map((v) => v * 1.04));
  for (const [i, z] of strip.cells.entries()) {
    const x = px(z) - q / 2;
    if (near === null || Math.abs(z - z0) < Math.abs(near - z0)) near = z;
    if (!all) { if (i % 2 !== turn) continue; c.clearRect(x - 0.5, 0, q + 1, h); }
    drawGlow(g, few[i], strip.mm, size2(statsAt(page.now, z)));
    c.drawImage(g, x, (h - q) / 2, q, q);
  }
  strip.near = near;
  markStrip();
}

// The marks at the place the large picture shows: on the strip, and the handle on the line
function markStrip() {
  $("handle").style.transform = `translateX(${px(looks()).toFixed(1)}px)`;
  const m = $("strip-mark"), q = strip.size; m.style.left = `${px(looks()) - q / 2 - 2}px`; m.style.width = `${q + 4}px`; m.style.height = `${q + 4}px`; m.style.marginTop = `${($("strip").clientHeight - q) / 2 - 2}px`; }

// Before and after a part, beside the large picture: where the beam enters it, and one metre after it or at the next
// screen, because a magnet's push shows only on the way
function drawAround() {
  const z = looks(), e = page.z === null && page.peek === null ? null : partAt(z), box = $("around");
  box.hidden = !e || e.kind === "screen";
  if (box.hidden) return;
  const a = Math.max(0.02, e.z_m - e.width_m / 2), out = e.z_m + e.width_m / 2, next = names().map((n) => d.positions[n]).find((x) => x > out) ?? end(), b = Math.min(next, out + 1);
  const two = [a, b].map(dotsNow), mm = Math.max(BIG_MM, ...two.flatMap(reach).map((v) => v * 1.04));
  for (const [i, [k, at, name]] of [["in", a, `before ${e.name}`], ["out", b, `${(b - out).toFixed(1)} m after`]].entries()) {
    const s = statsAt(page.now, at);
    drawGlow($(`${k}-picture`), two[i], mm, size2(s));
    $(`${k}-text`).replaceChildren(name, el("br"), e.kind === "cavity" ? `${digits(along(page.now, "energy_mev", at), 1)} MeV` : `${digits(s[4], 1)} \u00d7 ${digits(s[5], 1)} mm`);
  }
}

// The large picture's scale: {w, h [CSS px], half [mm], k [px/mm]}. It stays the same, so that a change of the beam is
// seen as one, as long as all of the beam `b` is inside; beyond that it goes with the beam's edge, and zoomed in always.
// It comes closer in its own time and steps back at once where a beam would be cut off.
const lens = { half: null, last: 0, moving: false };
const LENS_MS = 110;
function scale(b = dotsNow(looks())) {
  const w = $("picture").clientWidth, h = $("picture").clientHeight, [x, y] = reach(b), all = Math.max(0.5, 1.06 * y, 1.06 * x * h / w), to = page.zoom ? all : Math.max(BIG_MM, all), now = performance.now();
  lens.half = lens.half === null || calm ? to : Math.max(all, to * (lens.half / to) ** Math.exp(-(now - lens.last) / LENS_MS));
  if (Math.abs(lens.half / to - 1) < 0.004) lens.half = to;
  lens.last = now; lens.moving = lens.half !== to;
  $("zoom").disabled = !page.zoom && all > 0.8 * BIG_MM;
  return { w, h, half: lens.half, k: h / 2 / lens.half };
}

// Brighter for a moment after the bunch has hit
const lit = () => 1 + 0.55 * (page.hit > 1 ? 0 : page.hit);

// The chosen screen: every macroparticle a grain of light, and around it the faint light of its neighbours
function drawBig() {
  const z = looks(), b = dotsNow(z), { w, h, k } = scale(b), m = b.x.length, o = big.cloud ||= new Float32Array(d.particles * 2 * 4), s = size2(statsAt(page.now, z));
  const f = page.from && page.glide < 1 ? size2(statsAt(page.from, z)) : s, sx = (f[0] * (1 - page.glide) + s[0] * page.glide) * k, sy = (f[1] * (1 - page.glide) + s[1] * page.glide) * k;
  // the soft light covers the gaps between the grains; both together keep the core just short of white
  const soft = Math.max(5, Math.min(130, 3.4 * Math.sqrt(Math.max(1, sx) * Math.max(1, sy)) ** 0.62)), grain = 3.2, area = (r) => Math.PI * (r / 2) ** 2 * 0.22;
  const crowd = (r) => m * area(r) / (2 * Math.PI * Math.hypot(Math.max(sx, 0.8), r / 5) * Math.hypot(Math.max(sy, 0.8), r / 5));
  const a = 1.5 / crowd(soft), g = Math.min(0.75, 0.9 / crowd(grain));
  for (let i = 0; i < m; i++) {
    const x = w / 2 + b.x[i] * k, y = h / 2 - b.y[i] * k, q = 8 * i;
    o[q] = x; o[q + 1] = y; o[q + 2] = soft; o[q + 3] = a; o[q + 4] = x; o[q + 5] = y; o[q + 6] = grain; o[q + 7] = g;
  }
  big.draw({ points: o.subarray(0, 8 * m), gain: lit() });
}

// What is written over the picture: the grid, the pipe's middle, the rms ellipse, and the light summed along both edges
function drawMarks() {
  const { c, w, h } = size($("marks")), z = looks(), b = dotsNow(z), { half, k } = scale(b), s = statsAt(page.now, z), o = statsAt(page.start, z), mouse = page.mouse, X = (v) => w / 2 + v * k, Y = (v) => h / 2 - v * k;
  c.clearRect(0, 0, w, h);
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].find((v) => v * k > 42) || 20;
  c.strokeStyle = "rgba(255,255,255,.075)"; c.lineWidth = 1; c.beginPath();
  for (let v = step; v * k < w / 2; v += step) for (const q of [-v, v]) { c.moveTo(X(q), 0); c.lineTo(X(q), h); }
  for (let v = step; v < half; v += step) for (const q of [-v, v]) { c.moveTo(0, Y(q)); c.lineTo(w, Y(q)); }
  c.stroke();
  c.strokeStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.moveTo(X(0) - 9, Y(0)); c.lineTo(X(0) + 9, Y(0)); c.moveTo(X(0), Y(0) - 9); c.lineTo(X(0), Y(0) + 9); c.stroke();
  if (s[0]) {
    const one = (v, length, height) => { const bins = Math.round(length / 7), q = new Array(bins).fill(0); for (const x of v) { const i = Math.floor((x * k / length + 0.5) * bins); if (i >= 0 && i < bins) q[i]++; } const top = Math.max(...q) || 1; return q.map((x, i) => [(i + 0.5) / bins * length, x / top * height]); };
    c.fillStyle = "rgba(162,236,104,.2)"; c.strokeStyle = "rgba(200,250,160,.85)"; c.lineWidth = 1.5;
    const px_ = one(b.x, w, h * 0.17), py_ = one(b.y, h, h * 0.17);
    c.beginPath(); c.moveTo(0, h); for (const [x, v] of px_) c.lineTo(x, h - v); c.lineTo(w, h); c.fill(); c.beginPath(); for (const [x, v] of px_) c.lineTo(x, h - 1 - v); c.stroke();
    c.beginPath(); c.moveTo(w, h); for (const [y, v] of py_) c.lineTo(w - v, h - y); c.lineTo(w, 0); c.fill(); c.beginPath(); for (const [y, v] of py_) c.lineTo(w - 1 - v, h - y); c.stroke();
  }
  const ring = (q, dash) => { c.setLineDash(dash); c.beginPath(); c.ellipse(X(q[2]), Y(q[3]), q[4] * k, q[5] * k, 0, 0, 7); c.stroke(); c.setLineDash([]); };
  if (changed()) { c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 1.25; ring(o, [5, 5]); }
  c.strokeStyle = "rgba(255,255,255,.92)"; c.lineWidth = 1.25; ring(s, []);
  // a bar of a round length
  const bar = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].reduce((a, v) => (v * k < Math.min(170, w * 0.28) ? v : a), 0.1);
  c.fillStyle = "#fff"; c.fillRect(16, h - 18, bar * k, 2.5); c.fillRect(16, h - 23, 2, 12); c.fillRect(14 + bar * k, h - 23, 2, 12);
  c.font = "16px Barlow, sans-serif"; c.shadowColor = "#000"; c.shadowBlur = 5; c.fillText(`${bar} mm`, 16, h - 30); c.shadowBlur = 0;
  $("big").setAttribute("aria-label", `The beam at ${z.toFixed(1)} m: rms x ${digits(s[4])} mm, rms y ${digits(s[5])} mm`);
  const t = $("spot");
  // where a control would bring the beam, before it is moved
  if (page.preview && page.z === null && page.peek === null) { const q = Runs.stats(page.preview.at, page.screen); if (q[0]) { c.strokeStyle = "#fff"; c.lineWidth = 4.5; ring(q, []); c.strokeStyle = css(page.preview.color); c.lineWidth = 2.5; ring(q, []); } }
  t.textContent = "";
  if (!mouse) return;
  const x = (mouse[0] - w / 2) / k, y = (h / 2 - mouse[1]) / k, on = Math.abs(Math.hypot((x - s[2]) / s[4], (y - s[3]) / s[5]) - 1) < Math.max(0.12, 5 / Math.min(s[4] * k, s[5] * k));
  // a small cross at the spot, and marks at both edges
  c.strokeStyle = "#fff"; c.lineWidth = 1.5; c.beginPath();
  for (const [a, b_] of [[-12, -4], [4, 12]]) { c.moveTo(mouse[0] + a, mouse[1]); c.lineTo(mouse[0] + b_, mouse[1]); c.moveTo(mouse[0], mouse[1] + a); c.lineTo(mouse[0], mouse[1] + b_); }
  c.moveTo(mouse[0], h); c.lineTo(mouse[0], h - 14); c.moveTo(w, mouse[1]); c.lineTo(w - 14, mouse[1]); c.stroke();
  t.textContent = on ? `rms ellipse: ${digits(s[4])} \u00d7 ${digits(s[5])} mm` : `x ${digits(x, 1)} mm, y ${digits(y, 1)} mm`;
}

// --- the curve over each fader: the beam at the chosen screen at every setting of it that was run

function drawCurves() {
  const at = page.screen, all = axisKnobs().map((k) => [k, Runs.axes()[k].map((v) => Runs.stats(Runs.find({ ...page.values, [k]: v }), at))]);
  const moves = (k) => k.endsWith("strength_x") || k.endsWith("strength_y");
  for (const [k, s] of all) {
    const g = $(`curve-${k}`), w = g.clientWidth, h = g.clientHeight, cap = narrow() ? 12 : 10, now = Runs.axes()[k].indexOf(page.values[k]), a = knob(k), most = Math.max(...s.flatMap((x) => [x[4], x[5]]));
    const X = (i) => cap + i / (s.length - 1) * (w - 2 * cap), side = Math.max(1, ...s.map((x) => Math.abs(x[2])));
    const Y = moves(k) ? (v) => h / 2 - v / side * (h / 2 - 8) : (v) => h - 5 - v / most * (h - 14);
    const aim = page.preview && page.preview.k === k ? page.preview.i : -1;
    const line = (j, color, dash) => `<polyline points="${s.map((x, i) => `${X(i).toFixed(1)},${Y(x[j]).toFixed(1)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="${dash}"/>` + s.map((x, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(x[j]).toFixed(1)}" r="${i === now ? 6 : 3}" fill="${i === now ? `var(${a.color})` : color}" ${i === now ? "stroke=\"var(--ink)\" stroke-width=\"2\"" : ""}/>`).join("");
    g.innerHTML = s.map((_, i) => `<path d="M${X(i)} 2V${h + 32}" stroke="${i === now ? "var(--ink)" : "var(--edge)"}" stroke-opacity="${i === now ? 0.7 : 0.5}"/>`).join("") + (moves(k) ? `<path d="M0 ${h / 2}H${w}" stroke="var(--edge)" stroke-dasharray="3 4"/>${line(2, "var(--glow)", "")}` : line(5, "var(--pale)", "5 4") + line(4, "var(--glow)", "")) + (aim >= 0 && aim !== now ? (moves(k) ? [2] : [5, 4]).map((j) => `<circle cx="${X(aim)}" cy="${Y(s[aim][j])}" r="7" fill="none" stroke="var(${a.color})" stroke-width="3"/>`).join("") : "");
  }
}

// The setting of a curve under the pointer: its value and the beam it would make stand in the control's head, and its
// ellipse on the picture; null takes them away
function aim(k, ev) {
  const xs = Runs.axes()[k], g = $(`curve-${k}`).getBoundingClientRect(), i = ev && Math.max(0, Math.min(xs.length - 1, Math.round((ev.clientX - g.left - 10) / (g.width - 20) * (xs.length - 1))));
  if (ev ? page.preview && page.preview.k === k && page.preview.i === i : !page.preview) return;
  page.preview = ev ? { k, i, at: Runs.find({ ...page.values, [k]: xs[i] }), color: knob(k).color } : null;
  sync(); drawCurves(); drawMarks();
}

// --- the numbers

// How a number stands against the starting setting's
function change(a, b, more, less) {
  if (!changed()) return "";
  const c = Math.round(100 * (a / b - 1));
  return c === 0 ? "" : c >= 200 ? `${digits(a / b, 1)} times ${more}` : `${Math.abs(c)}% ${c > 0 ? more : less}`;
}

const NUMBER_TERM = { "rms x": "rms", "rms y": "rms", "centroid x": "centroid", "mean energy": "energy", charge: "charge" };

function writeNumbers(quiet) {
  const z = looks(), n = screenAt(z) || page.screen, s = statsAt(page.now, z), o = statsAt(page.start, z), e = along(page.now, "energy_mev", z), e0 = along(page.start, "energy_mev", z);
  const rows = [["rms x", "width", digits(s[4]), "mm", change(s[4], o[4], "wider", "narrower")],
    ["rms y", "height", digits(s[5]), "mm", change(s[5], o[5], "taller", "flatter")],
    ["centroid x", "position", digits(s[2]), "mm", Math.abs(s[2]) < 0.05 ? "" : s[2] < 0 ? "to the left" : "to the right"],
    ["mean energy", "", digits(e), "MeV", change(e, e0, "more", "less")],
    ["charge", "arriving", value(s[1]), "pC", change(s[1], o[1], "more", "less")]];
  $("numbers").replaceChildren(...rows.map(([k, x, v, u, w]) => el("div", { className: "num" }, drawing(k), Terms.mark(NUMBER_TERM[k], x ? `${k}, ${x}` : k), el("b", {}, `${v} `, el("small", {}, Terms.mark(u, u))), el("em", { textContent: w }), el("q", { textContent: WORDS[k][0] }))));
  const free = !screenAt(z), before = names().filter((m) => d.positions[m] < z).pop(), after = names().find((m) => d.positions[m] > z);
  $("sees-title").replaceChildren(...(free ? [`Beam at ${z.toFixed(1)} m`, el("span", { textContent: `, ${before ? `between ${before} and ${after}` : `before ${after}`}` })] : [`Screen ${n}`, el("span", { textContent: `, ${z.toFixed(1)} m from the gun` })]));
  $("reset").style.visibility = changed() ? "visible" : "hidden";
  for (const m of names()) $(`window-${m}`).setAttribute("aria-pressed", String(m === n && !free));
  if (quiet) return;
  $("result").className = "";
  $("result").textContent = `${free ? `At ${z.toFixed(1)} m` : `Screen ${n}`}: ${rows.map((r) => `${r[0]} ${r[2]} ${r[3]}${r[4] ? `, ${r[4]}` : ""}`).join("; ")}.`;
}

// The spot in words, and its place among all the computed ones on this screen
function verdict(s) {
  if (!s[0]) return "No electrons arrive here.";
  const wide = 4 * Math.max(s[4], s[5]), as = [[1.2, "a pinhead"], [3, "a sesame seed"], [6, "a lentil"], [10, "a pea"], [15, "a blueberry"], [23, "a cherry"], [34, "a walnut"], [50, "a golf ball"]].find(([v]) => wide <= v) || [0, "an apple"];
  const q = s[4] / s[5], shape = q > 1.25 ? "flat" : q < 0.8 ? "tall" : "round", size_ = (x) => Math.hypot(x[4], x[5]);
  const all = d.screens.z1.includes(page.screen) ? d.stats1.map((x) => x[d.screens.z1.indexOf(page.screen)]) : d.stats2.flat().map((x) => x[d.screens.z2.indexOf(page.screen)]);
  const better = all.filter((x) => x[0] && size_(x) < size_(s) - 1e-9).length;
  return `A ${shape} spot, as large as ${as[1]}. ${better ? `${better} of ${all.length} settings give a smaller spot.` : `The smallest of all ${all.length} settings.`}`;
}

const drawing = (k) => { const e = el("span", { className: "draw" }); e.innerHTML = WORDS[k] ? WORDS[k][3] : ""; return e; };

function open(tab) { page.tab = tab; sheet(); $("sheet").showModal(); $("sheet-body").scrollTo(0, 0); }

// The one place where things are explained
function tell(...what) { $("hint").replaceChildren(...what); }

// The first words, or the task and how it goes
function begin() {
  const t = TASKS[page.task], s = t && Runs.stats(page.at, page.screen);
  Terms.before = null;
  if (t) tell(el("b", { textContent: t[0] }), s[0] && t[2](s) ? t[3] : t[1]);
  else if (page.z !== null) tell(el("b", { textContent: "Between two screens. " }), "Size and position are computed here; the dots are moved to fit them.");
  else if (changed()) tell(verdict(Runs.stats(page.at, page.screen)));
  else tell(el("b", { textContent: FIRST[0] }), FIRST[1]);
}

function tellPart(e) {
  const off = d.base[`${e.name}_P_actual`] === 0;
  tell(el("b", { textContent: `${called(e)}. ` }), own(e), off ? "Switched off in this state. " : "", `${kind(e)[2]} `, link(source(e.name), `${e.name} in the lattice`));
}

function tellKnob(k) {
  if (page.task) return;
  const e = element(knobElement(k)), t = knob(k).told;
  tell(t ? el("b", { textContent: "Try this. " }) : "", t ? `${t} ` : "", ...(e ? [link(source(e.name), `${e.name} in the lattice`)] : []));
}

// --- the sheet with everything

const HEAD_TERM = { "rms x, width": "rms", "rms y, height": "rms", "centroid x": "centroid", "centroid y": "centroid", Charge: "charge", Energy: "energy", Particles: "macroparticle" };
const head = (...cols) => el("thead", {}, el("tr", {}, ...cols.map(([k, x, c]) => el("th", { scope: "col", className: c || "" }, HEAD_TERM[k] ? Terms.mark(HEAD_TERM[k], k) : k, el("span", { textContent: x || "\u00a0" })))));
const cell = (t, c = "") => el("td", { className: c }, t);
const swatch = (k) => { const s = el("span", { className: "sw" }); s.style.background = `var(--${k === "screen" ? "glow" : k})`; return s; };

const SHEET = {
  screens() {
    const at = names().map((n) => [n, Runs.stats(page.at, n), Runs.stats(page.startAt, n), d.positions[n]]), top = Math.max(...at.map(([, s]) => Math.max(s[4], s[5])));
    const bar = (v) => { const s = el("s"), i = el("i"); i.style.width = `${100 * v / top}%`; s.append(i); return cell(el("div", { className: "cell" }, s, digits(v, 3)), "n"); };
    return [el("table", {}, head(["Screen", ""], ["Place", "m", "n"], ["rms x, width", "mm", "n"], ["at the start", "mm", "n"], ["rms y, height", "mm", "n"], ["at the start", "mm", "n"], ["x / y", "", "n"], ["centroid x", "mm", "n"], ["centroid y", "mm", "n"], ["Charge", "pC", "n"], ["Energy", "MeV", "n"], ["Particles", "simulated", "n"]),
      el("tbody", {}, ...at.map(([n, s, o, z]) => el("tr", { className: n === page.screen ? "on" : "" }, el("th", { scope: "row" }, el("button", { type: "button", textContent: n, title: `Show ${n} on the page`, onclick: () => { choose(n); sheet(); $("sheet-body").querySelector("tr.on button").focus(); } })),
        cell(z.toFixed(3), "n"), bar(s[4]), cell(digits(o[4], 3), "n dim"), bar(s[5]), cell(digits(o[5], 3), "n dim"), cell(digits(s[4] / s[5], 3), "n"), cell(digits(s[2], 3), "n"), cell(digits(s[3], 3), "n"),
        cell(digits(s[1], 1), "n"), cell(digits(along(page.now, "energy_mev", z)), "n"), cell(String(s[0]), "n"))))),
      el("p", { textContent: "rms is the root mean square distance from the beam's own middle, over every macroparticle that arrives. The place is measured from the cathode." })];
  },
  settings() {
    const word = $("sheet-find").value.trim().toLowerCase(), axes = Runs.axes(), all = Object.entries(d.knobs).filter(([k]) => k !== "EEX_D1_P_MeV");
    const rows = all.map(([k, [name, u, note]]) => {
      const e = element(knobElement(k)), v = page.values[k] ?? d.base[k];
      return { k, v, u: unit(u) || "\u2013", name, what: e ? `${kind(e)[0]}, ${kind(e)[1]}` : k.startsWith("laser") ? "laser on the cathode" : k.startsWith("gun") ? "electron source" : k === "charge_pC" ? "electrons in a bunch" : "cathode", turns: k in axes, note: k in axes ? `can be set to ${axes[k].map(value).join(", ")}` : note === "zone 2" ? "" : note };
    }).filter((r) => (!$("used").checked || r.v !== 0 || r.turns) && `${r.what} ${r.name} ${r.k} ${r.note}`.toLowerCase().includes(word)).sort((a, b) => b.turns - a.turns);
    $("count").textContent = `${rows.length} of ${all.length}`;
    return [el("table", {}, head(["Setting", ""], ["What it is", ""], ["Value", "", "n"], ["Unit", ""], ["Name in the twin", ""], ["Note", ""]),
      el("tbody", {}, ...rows.map((r) => el("tr", {}, el("th", { scope: "row", textContent: r.name }), cell(r.what), cell(value(r.v), "n"), cell(r.u), cell(r.k), cell(r.note)))))];
  },
  parts() {
    const word = $("sheet-find").value.trim().toLowerCase(), rows = d.elements.filter((e) => `${e.name} ${kind(e).slice(0, 2).join(" ")}`.toLowerCase().includes(word));
    $("count").textContent = `${rows.length} of ${d.elements.length}`;
    return [el("table", {}, head(["Part", ""], ["Kind", ""], ["What it is", ""], ["Place of its middle", "m", "n"], ["Length drawn", "m", "n"], ["Definition", "on GitHub"]),
      el("tbody", {}, ...rows.map((e) => el("tr", {}, el("th", { scope: "row" }, swatch(e.kind), e.name), cell(Terms.mark(e.name === "Gun" ? "gun" : KIND_TERM[e.kind], kind(e)[0])), cell(kind(e)[1]), cell(e.z_m.toFixed(3), "n"), cell(e.width_m.toFixed(3), "n"), cell(link(source(e.name), `${e.name} in the lattice`))))))];
  },
  about() {
    const runs = Object.values(Runs.axes()).reduce((n, x) => n * x.length, 1), ns = end() / 0.299792458, p = (...t) => el("p", {}, ...t), h = (t) => el("h3", { textContent: t }), li = (href, a, b) => el("li", {}, link(href, a), b);
    return [h("What you see"), p(`This is the Argonne Wakefield Accelerator near Chicago, ${end().toFixed(1)} metres of it. RadiaSoft built a digital twin of it: a simulation that takes the machine's settings and gives the beam. This page shows stored results of that twin.`),
      h("What was run"), p(`RF-Track ${d.rf_track}, ${d.particles} macroparticles, seed ${d.seed}, space charge by particle in cell on a grid of ${d.space_charge.grid.join(" by ")}, at all ${runs} combinations of the four controls. The start is the machine's magnet settings of 19 November 2026. A control stops only at settings that were run, and no number is estimated between two of them.`),
      h("How it is drawn"), p(`The real flight takes ${Math.round(ns)} billionths of a second; the film is ${Math.round(FLIGHT.s / (ns * 1e-9) / 1e6)} million times slower. The pipe is drawn ${2 * PIPE_MM} mm high, far larger than the length beside it, and the bunch is drawn longer than it is. A wide beam leaves the drawing, not the real pipe. Each thread of light is one macroparticle; between two screens it follows the computed size of the beam, and so do the dots of the picture: they are moved from one screen's picture to the next. When a setting changes, the picture moves from one computed beam to the next. A dashed line is always the start. Dark cavities, L4 and L6, are switched off. Each screen is as bright as its own brightest spot.`),
      h("Links"), el("ul", {}, li("https://github.com/personallyvnguyen/inside-an-electron-beamline/tree/web-demo", "Code of this page on GitHub", ""), li(`${DEMO}/runs.py`, "The script that ran the simulations", ""), li(`${DEMO}/README.md`, "How to run it yourself", ""),
        li(REPOSITORY, "Original project by RadiaSoft", ", awa-twin-apps"), li("https://awa-twin-old.funplannrweb.workers.dev", "The original viewer", " with the same stored results"), li("https://www.radiasoft.net", "RadiaSoft", ", who made the twin"),
        li("https://pypi.org/project/RF-Track/", "RF-Track", ", the simulation program, from CERN"), li("https://www.anl.gov/awa", "Argonne Wakefield Accelerator", " at Argonne National Laboratory"), li("../LICENSE.txt", "Apache License 2.0", " of the code"), li("../barlow-OFL.txt", "Open Font License", " of the typeface, Barlow")),
      p("The beams are simulated. The laboratory's own measurements are not public, so none are shown. This is an unofficial demo, not run by RadiaSoft or Argonne.")];
  },
};

function sheet() {
  for (const b of $("tabs").children) { const on = b.id === `tab-${page.tab}`; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; }
  $("filter").hidden = !["settings", "parts"].includes(page.tab);
  $("used-label").hidden = page.tab !== "settings";
  $("sheet-body").className = page.tab === "about" ? "" : "wide";
  $("sheet-body").setAttribute("aria-labelledby", `tab-${page.tab}`);
  $("sheet-hint").textContent = "";
  $("sheet-body").replaceChildren(...SHEET[page.tab]());
}

// --- the cursor along the line, one for the graph and the machine

function cursor(z) {
  page.cursor = z === null ? null : Math.max(0, Math.min(end(), z));
  page.element = z === null ? null : partAt(z) || null;
  drawGraph(); writeReadout();
  if (!page.playing) drawFlight();
}

// The place, the part there and the beam's numbers, always in the same strip: at the cursor, or at the chosen screen
function writeReadout() {
  const free = page.cursor === null && page.z !== null, e = free ? partAt(page.z) : page.cursor === null ? element(page.screen) : page.element, q = point(page.cursor ?? page.z ?? e.z_m);
  $("at-z").textContent = `${(page.cursor === null && !free ? e.z_m : q.z).toFixed(2)} m`;
  $("at-part").textContent = e ? called(e) : "Empty pipe";
  $("at-x").textContent = digits(q.rms_x_mm); $("at-y").textContent = digits(q.rms_y_mm); $("at-e").textContent = digits(q.energy_mev, 1);
}

// Of several parts at one place, the smallest: a trim beside a cavity, the gun inside its coils
function partAt(z) {
  const near = d.elements.filter((a) => Math.abs(px(a.z_m) - px(z)) < Math.max(4, (px(a.width_m) - px(0)) / 2 + 1));
  return near.sort((a, b) => Math.abs(a.z_m - z) / a.width_m - Math.abs(b.z_m - z) / b.width_m)[0];
}

// --- a change

function writeUrl() {
  const q = new URLSearchParams(), s = Runs.start();
  for (const [k, v] of Object.entries(page.values)) if (v !== s[k]) q.set(k, v);
  if (page.screen !== START_SCREEN) q.set("screen", page.screen);
  const z = way.to ?? page.z;
  if (z !== null && !screenAt(z) && !page.follow) q.set("z", z.toFixed(2));
  if (page.plane !== "x") q.set("plane", page.plane);
  if (page.task) q.set("task", page.task);
  if (Theme.asked) q.set("mode", Theme.asked);
  history.replaceState(null, "", String(q) ? `?${q}` : location.pathname);
}

function readUrl() {
  const q = new URLSearchParams(location.search);
  page.values = Runs.start();
  for (const [k, xs] of Object.entries(Runs.axes())) if (xs.includes(Number(q.get(k))) && q.has(k)) page.values[k] = Number(q.get(k));
  if (names().includes(q.get("screen"))) page.screen = q.get("screen");
  if (q.get("plane") === "y") page.plane = "y";
  if (Number(q.get("z")) > 0 && Number(q.get("z")) < end()) { const z = Number(q.get("z")), n = names().find((m) => Math.abs(d.positions[m] - z) < 0.006); if (n) page.screen = n; else page.z = z; }
  if (q.get("task") in TASKS) page.task = q.get("task");
  if (q.get("hold") in Runs.axes()) page.hold = q.get("hold");
  // the first picture goes with the bunch, until something is chosen
  page.follow = !calm && !["z", "screen", "task", "hold"].some((k) => q.has(k)) && "opening";
}

function sync() {
  for (const [k, xs] of Object.entries(Runs.axes())) {
    const i = $(`dial-${k}`), o = $(`out-${k}`), p = page.preview && page.preview.k === k ? page.preview : null, v = p ? xs[p.i] : page.values[k], [a, b] = shown(k, v), s = p && Runs.stats(p.at, page.screen);
    i.value = xs.indexOf(page.values[k]);
    i.setAttribute("aria-valuetext", shown(k, page.values[k]).join(", "));
    o.className = p ? "aim" : "";
    const [number, ...u] = a.split(" ");
    o.replaceChildren(el("b", {}, `${number} `, ...(u.length && TERM[k] ? [Terms.mark(TERM[k][1], u.join(" "))] : u)), el("span", { textContent: !p ? b : k.endsWith("strength_x") ? `lands at ${digits(s[2], 1)} mm` : `${digits(s[4])} \u00d7 ${digits(s[5])} mm` }));
  }
}

async function go() {
  const id = ++page.request, at = Runs.find(page.values);
  writeUrl();
  let b;
  try { b = prepare(await Runs.beam(at)); } catch (e) { if (id === page.request) fail(`The result for this setting did not load. ${e.message}`); return; }
  if (id !== page.request) return;
  b.at = at;
  page.from = page.now; page.now = b; page.at = at;
  page.glide = page.from && page.from !== b && !calm ? 0 : 1; page.glideFrom = performance.now();
  writeAll();
}

function fail(text) { $("result").className = "bad"; $("result").textContent = text; }

function writeAll() { drawAround(); if (page.task || changed()) begin(); writeNumbers(); writeReadout(); drawCurves(); drawMarks(); if (page.glide === 1) redraw(); }

// Everything that follows the beam's shape
function redraw() { weave(); drawGraph(); drawStrip(); drawBig(); drawMarks(); if (!page.playing) drawFlight(); }

// The picture and the numbers at the place `z` [m]. The curves show the nearest screen's, but on the way to a place and
// while the picture follows the bunch (`light`) they stay as they are, and the numbers are written ten times a second
function look(z, light) {
  const at = screenAt(z), n = light ? page.screen : at || names().reduce((a, x) => (Math.abs(d.positions[x] - z) < Math.abs(d.positions[a] - z) ? x : a));
  page.z = at && at === n ? null : Math.max(0.02, z);
  if (n !== page.screen) { page.screen = n; drawCurves(); drawGraph(); }
  drawBig(); drawMarks(); drawAround(); markStrip();
  if (!light || performance.now() - (look.last || 0) > 100) { look.last = performance.now(); writeNumbers(light); writeReadout(); }
}

// The way of the picture to a place, eased: `to` [m], or none
const way = { to: null };
function slide(z, ms) {
  page.follow = false; page.z = looks(); page.peek = null;
  if (calm || Math.abs(px(z) - px(page.z)) < 0.5) { way.to = null; look(z); } else Object.assign(way, { to: z, from: page.z, start: performance.now(), ms });
  views(); writeUrl();
}

// Let go near a screen: on to it
function settle() {
  const z = looks(), n = names().reduce((a, x) => (Math.abs(d.positions[x] - z) < Math.abs(d.positions[a] - z) ? x : a));
  if (Math.abs(px(d.positions[n]) - px(z)) < SNAP.px) slide(d.positions[n], SNAP.ms);
}

function choose(screen) { page.screen = screen; drawCurves(); drawGraph(); slide(d.positions[screen], SNAP.far_ms); }

let last = null;
function frame(now) {
  if (last !== null && (page.playing || page.glide < 1) && Light.pace((now - last) / 1000)) resize();
  if (page.glide < 1) {
    const g = Math.min(1, (now - page.glideFrom) / GLIDE_MS);
    page.glide = g < 1 ? g * g * (3 - 2 * g) : 1;
    redraw();
  }
  if (page.playing) {
    page.t = (page.t + Math.min(0.05, (now - (last ?? now)) / 1000)) % (FLIGHT.s + FLIGHT.rest_s);
    drawFlight();
    if (page.follow && page.peek === null) look(place() ?? end(), true);
  }
  if (way.to !== null) {
    const f = Math.min(1, (now - way.start) / way.ms), z = way.to;
    if (f < 1) look(way.from + (z - way.from) * (1 - (1 - f) ** 3), true);
    else { way.to = null; look(z); begin(); }
  } else if (lens.moving) { drawBig(); drawMarks(); }
  last = now;
  requestAnimationFrame(frame);
}

function play(on) { page.playing = on; views(); if (!on) drawFlight(); }

// --- the page

function build() {
  for (const [i, k] of axisKnobs().entries()) {
    const a = knob(k), xs = Runs.axes()[k], input = el("input", { type: "range", id: `dial-${k}`, min: 0, max: xs.length - 1, step: 1 }), g = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    g.id = `curve-${k}`; g.setAttribute("aria-hidden", "true");
    input.addEventListener("input", () => { if (page.follow === "opening") choose(page.screen); page.values[k] = xs[Number(input.value)]; sync(); go(); Runs.near(k, page.values); });
    for (const t of ["focus", "pointerdown"]) input.addEventListener(t, () => tellKnob(k));
    // a hand on its way to it: the next results are fetched before they are asked for
    for (const t of ["focus", "pointerenter"]) input.addEventListener(t, () => Runs.near(k, page.values));
    input.addEventListener("pointermove", (ev) => { if (ev.pointerType === "mouse" || ev.buttons) aim(k, ev); });
    for (const t of ["pointerleave", "pointerup", "pointercancel"]) input.addEventListener(t, (ev) => { if (t !== "pointerup" || ev.pointerType !== "mouse") aim(k, null); });
    const box = el("div", { className: "dial" }, drawing(k), el("label", { htmlFor: input.id }, (WORDS[k] || [a.meaning])[0], TERM[k] ? Terms.mark(TERM[k][0], a.term) : el("span", { textContent: a.term })), el("output", { id: `out-${k}`, htmlFor: input.id }), el("p", { textContent: (WORDS[k] || ["", d.knobs[k][2]])[1] }), el("div", { className: "pull" }, g, el("div", { className: "track" }), input));
    box.style.setProperty("--c", `var(${a.color})`);
    $(i < 2 ? "left" : "right").append(box);
  }
  $("windows").replaceChildren(...names().map((n) => { const b = el("button", { type: "button", id: `window-${n}`, title: `${n}, ${d.positions[n].toFixed(1)} m from the gun`, onclick: () => { choose(n); tellPart(element(n)); } }, el("span", {}, el("span", { className: "long", textContent: "YAG" }), n.slice(3)), el("i")); return b; }));
  const film = (ev) => { const x = zAt(ev.clientX - $("strip").getBoundingClientRect().left); return strip.cells.reduce((a, z) => (Math.abs(z - x) < Math.abs(a - x) ? z : a)); };
  $("screens").addEventListener("pointermove", (ev) => { if (ev.pointerType === "mouse") { cursor(film(ev)); peek(film(ev)); } });
  $("screens").addEventListener("pointerleave", () => { cursor(null); peek(null); });
  $("strip").addEventListener("click", (ev) => { const z = film(ev), e = partAt(z); slide(z, SNAP.far_ms); if (e) tellPart(e); else begin(); });
  for (const b of document.querySelectorAll("[data-plane]")) b.addEventListener("click", () => { page.plane = b.dataset.plane; views(); writeUrl(); weave(); if (!page.playing) drawFlight(); });
  $("play").addEventListener("click", () => play(!page.playing));
  $("reset").addEventListener("click", () => { page.values = Runs.start(); sync(); go(); begin(); $("open").focus({ preventScroll: true }); });
  $("follow").addEventListener("click", () => { if (page.follow) { choose(page.screen); return; } page.follow = true; way.to = page.peek = null; play(true); writeUrl(); });
  $("zoom").addEventListener("click", () => { page.zoom = !page.zoom; $("zoom").textContent = page.zoom ? "Zoom out" : "Zoom in"; $("zoom").setAttribute("aria-pressed", String(page.zoom)); drawBig(); drawMarks(); });
  $("open").addEventListener("click", () => open("screens"));
  document.addEventListener("mode", resize);
  $("close").addEventListener("click", () => $("sheet").close());
  $("sheet").addEventListener("click", (ev) => { if (ev.target === $("sheet")) $("sheet").close(); });
  const tabs = [...$("tabs").children];
  tabs.forEach((b, i) => {
    b.addEventListener("click", () => { page.tab = b.id.slice(4); $("sheet-find").value = ""; sheet(); $("sheet-body").scrollTo(0, 0); });
    b.addEventListener("keydown", (ev) => { const s = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (s) { const t = tabs[(i + s + tabs.length) % tabs.length]; t.click(); t.focus(); } });
  });
  $("sheet-find").addEventListener("input", sheet); $("used").addEventListener("change", sheet);
  handleLine();
  const over = (ev) => { const r = $("picture").getBoundingClientRect(); page.mouse = [ev.clientX - r.left, ev.clientY - r.top]; drawMarks(); };
  $("picture").addEventListener("pointermove", over); $("picture").addEventListener("pointerdown", over); $("picture").addEventListener("pointerleave", () => { page.mouse = null; drawMarks(); });
  const seen = new ResizeObserver(() => { if (room() !== resize.room) resize(); });
  for (const x of [$("line"), $("picture")]) seen.observe(x);
  new IntersectionObserver((es) => { flight.seen = es[es.length - 1].isIntersecting; if (flight.seen && !page.playing) drawFlight(); }).observe($("machine"));
}

// The sizes all drawings follow
const room = () => `${$("line").clientWidth} ${$("machine").clientHeight} ${$("picture").clientWidth} ${$("picture").clientHeight}`;
function resize() { resize.room = room(); lay(); drawMachine(); drawCurves(); redraw(); }

// Pointing shows the beam there in the large picture; when the pointer leaves, it is again where it was
function peek(z) {
  if (page.follow === true && page.playing) return;
  if (z === null && page.peek === null) return;
  page.peek = z === null ? null : Math.max(0.02, Math.min(end(), z));
  if (peek.asked) return;
  peek.asked = requestAnimationFrame(() => { peek.asked = 0; drawBig(); drawMarks(); drawAround(); markStrip(); writeNumbers(); });
}

// Point at the line to read it; press and drag to carry the bunch along it, to any place. Let go near a screen, it goes on
// to that screen
function handleLine() {
  const c = $("line"), z = (ev) => zAt(ev.clientX - c.getBoundingClientRect().left);
  // `rest`: where it was let go. The picture stays at that place until the pointer goes on from there
  let held = null, rest = null;
  const carry = (at) => { way.to = page.peek = null; if (page.follow) { page.follow = false; views(); } page.t = Math.max(0, Math.min(end(), at)) / end() * FLIGHT.s * 0.9999; if (page.playing) play(false); else drawFlight(); look(Math.max(0, Math.min(end(), at))); };
  c.addEventListener("pointerdown", (ev) => { if (ev.button) return; held = ev.clientX; c.setPointerCapture(ev.pointerId); cursor(z(ev)); });
  c.addEventListener("pointermove", (ev) => { if (held !== null && (held === true || Math.abs(ev.clientX - held) > 4)) { held = true; cursor(z(ev)); carry(z(ev)); } else if (ev.pointerType === "mouse" && held === null && !(rest !== null && Math.abs(ev.clientX - rest) < 2 * SNAP.px)) { rest = null; cursor(z(ev)); peek(z(ev)); } });
  c.addEventListener("pointerup", (ev) => {
    if (held === true) { settle(); writeUrl(); begin(); cursor(null); }
    const still = held !== true && held !== null, e = still ? page.element : null, at = page.cursor;
    held = null; rest = ev.clientX;
    if (still) cursor(null);
    if (!e && still) { page.peek = null; slide(at, SNAP.far_ms); begin(); }
    if (!e) return;
    const k = Object.keys(Runs.axes()).find((x) => knobElement(x) === e.name);
    if (e.kind === "screen") choose(e.name); else { page.peek = null; slide(e.z_m, SNAP.far_ms); }
    if (k) { tellKnob(k); $(`dial-${k}`).focus({ preventScroll: true }); } else tellPart(e);
  });
  c.addEventListener("pointercancel", () => { held = null; cursor(null); });
  c.addEventListener("pointerleave", () => { rest = null; if (held === null) { cursor(null); peek(null); } });
  c.addEventListener("blur", () => { if (held === null) cursor(null); });
  // by keyboard
  c.addEventListener("keydown", (ev) => {
    const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key], all = [...d.elements].sort((a, b) => a.z_m - b.z_m);
    if (ev.key === " ") { ev.preventDefault(); play(!page.playing); }
    if (ev.key === "Enter" && page.element && page.element.kind === "screen") choose(page.element.name);
    if (!s) return;
    ev.preventDefault();
    // the arrows go along the line, with Shift from part to part
    const at = page.cursor ?? looks(), e = ev.shiftKey && (s > 0 ? all.find((a) => a.z_m > at + 0.02) : all.reverse().find((a) => a.z_m < at - 0.02)), z = Math.max(0, Math.min(end(), ev.shiftKey ? (e ? e.z_m : at) : names().map((n) => d.positions[n]).find((x) => (x - at) * s > 0.004 && (x - at) * s < 0.1) ?? at + 0.1 * s));
    cursor(z); carry(z); writeUrl();
    if (e) { page.element = e; writeReadout(); tellPart(e); }
  });
  c.setAttribute("aria-valuemax", end().toFixed(1));
}

function views() {
  for (const b of document.querySelectorAll("[data-plane]")) b.setAttribute("aria-pressed", String(b.dataset.plane === page.plane));
  $("follow").setAttribute("aria-pressed", String(Boolean(page.follow)));
  $("play").setAttribute("aria-label", page.playing ? "Pause the bunch" : "Let the bunch fly");
  $("play").className = page.playing ? "on" : "";
}

async function init() {
  try {
    Runs.root = "../";
    d = await Runs.open();
    // the bunch's length as drawn: a fixed spread, one number a macroparticle
    page.spread = Array.from({ length: d.particles }, (_, i) => Math.sqrt(-2 * Math.log((i + 0.5) / d.particles)) * Math.cos(i * 2.399963));
    threads = new Light($("threads"), false); big = new Light($("big"), true);
    await Terms.open("../", (e) => $(e.closest("dialog") ? "sheet-hint" : "hint"));
    readUrl();
    page.startAt = Runs.find({});
    page.start = page.now = prepare(await Runs.beam(page.startAt));
    page.at = page.now.at = page.startAt;
    if (document.fonts) await Promise.race([Promise.all([document.fonts.load("600 16px Barlow"), document.fonts.load("16px Barlow")]), new Promise((ok) => setTimeout(ok, 1500))]);
    build(); sync(); views(); begin();
    if (calm) page.t = FLIGHT.s;
    // at the start's own settings go() draws the beam, and once is enough
    if (Object.entries(page.values).every(([k, v]) => v === Runs.start()[k])) { resize.room = room(); lay(); drawMachine(); } else resize();
    writeNumbers();
    await go();
    requestAnimationFrame(frame);
    // the film sends people here with a control in hand, `?hold=`
    const held = page.hold;
    if (held) { page.follow = false; choose(page.screen); $(`dial-${held}`).focus(); $(`dial-${held}`).scrollIntoView({ block: "nearest" }); tellKnob(held); }
  } catch (e) {
    fail(`The page could not load its stored results. ${e.message}`);
  }
}

init();
