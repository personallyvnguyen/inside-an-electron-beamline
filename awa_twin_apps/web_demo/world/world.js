"use strict";

// What an accelerator is: small drawings with stage.js's kit, the machine at its true size with a stored run's beam, and
// other machines on a map and at one scale. land.json: Natural Earth's coasts, half degrees.

const SETTING = { SolM_current: 460, charge_pC: 2000 };
// [key, short name, name, place, [latitude, longitude], shape, metres, what for, {fact: words}, [[source, address], ...]]
const MACHINES = [
  ["hospital", "In a hospital", "Treatment machine in a hospital", "in many towns", null, "line", 1.5, "Its X-rays destroy cancer cells.", { Length: "0.5 to 1.5 m of pipe", Energy: "4 to 25 MeV", "Same trick": "microwaves push electrons; then they hit heavy metal and X-rays come out" }, [["RadiologyInfo", "https://www.radiologyinfo.org/en/info/linac"], ["Linear accelerator", "https://en.wikipedia.org/wiki/Linear_particle_accelerator"]]],
  ["here", "This beamline", "Argonne Wakefield Accelerator, this beamline", "Lemont, near Chicago", [41.7, -87.98], "line", 17.8, "A test track for shorter accelerators.", { Length: "17.8 m", Energy: "45 MeV", Source: "a laser flash on a metal plate" }, [["The project's code", "https://github.com/radiasoft/awa-twin-apps"]]],
  ["sns", "SNS", "Spallation Neutron Source", "Oak Ridge, Tennessee, since 2006", [35.95, -84.3], "both", 335, "Protons hit liquid mercury and set neutrons free, which show how materials are built.", { Length: "335 m, then a ring of 248 m", Energy: "1.3 GeV since 2024, 1 GeV before", Source: "hydrogen with one electron too many", "Same trick": "superconducting cavities push, 81 when it was built" }, [["More energy, 2024", "https://www.osti.gov/biblio/2477438"], ["SNS, 2002 paper", "https://proceedings.jacow.org/l02/PAPERS/MO101.PDF"], ["Overview", "https://en.wikipedia.org/wiki/Spallation_Neutron_Source"]]],
  ["lcls", "LCLS", "Linac Coherent Light Source, SLAC", "Menlo Park, California, since 2009", [37.42, -122.2], "line", 1000, "X-ray flashes that catch atoms and molecules at work.", { Length: "the last kilometre of SLAC's 3.2 km", Energy: "3.5 to 15 GeV (2010)", Source: "a laser flash on a copper plate" }, [["LCLS", "https://lcls.slac.stanford.edu/overview"], ["2010 paper", "https://proceedings.jacow.org/IPAC10/papers/moyamh01.pdf"], ["2001 paper", "https://proceedings.jacow.org/p01/PAPERS/TOPA008.PDF"]]],
  ["aps", "APS", "Advanced Photon Source", "Argonne, on the same site; new ring in 2024", [41.7, -87.99], "ring", 1100, "X-rays from electrons in a bend, for research of many kinds.", { Length: "ring of 1.1 km", Energy: "6 GeV", Source: "a heated plate in a gun driven by radio waves (1998 paper)", Magnets: "1,321" }, [["The new ring", "https://engage.aps.org/dpb/resources/newsletters/f8-article"], ["Its gun", "https://www.osti.gov/biblio/11123"]]],
  ["kek", "SuperKEKB", "SuperKEKB", "Tsukuba, Japan, first collisions in 2018", [36.15, 140.07], "ring", 3016, "Electrons meet their opposites, positrons, to look for unknown physics.", { Length: "two rings of 3 km", Energy: "7 GeV and 4 GeV", Source: "a laser flash on a metal plate", "Same trick": "8 four-pole magnets squeeze both beams where they meet" }, [["2018 paper", "https://arxiv.org/abs/1809.01958"], ["Overview", "https://en.wikipedia.org/wiki/SuperKEKB"]]],
  ["xfel", "European XFEL", "European XFEL", "Hamburg and Schenefeld, Germany, since 2017", [53.57, 9.83], "line", 3400, "X-ray flashes short enough to film how molecules form.", { Length: "3.4 km in all", Energy: "17.5 GeV", Source: "a laser flash on a coated metal plate", Magnets: "715, not counting the superconducting ones; 275 of them steer" }, [["Facts and figures", "https://www.xfel.eu/facility/overview/facts_amp_figures/index_eng.html"], ["Its systems", "https://xfel.desy.de/op_structure/accelerator_systems"]]],
  ["lhc", "LHC", "Large Hadron Collider, CERN", "Geneva, on the border of Switzerland and France, since 2008", [46.24, 6.05], "ring", 26659, "Protons collide, to find out what everything is made of.", { Length: "ring of 26.7 km", Energy: "6,800 GeV for each proton", Source: "hydrogen with one electron too many; four smaller machines come first", Magnets: "9,593; 1,232 bend, 392 four-pole magnets focus" }, [["The LHC", "https://home.cern/science/accelerators/large-hadron-collider/"], ["Its first step", "https://home.cern/science/accelerators/linear-accelerator-4/"]]],
];
const lerp = (a, b, f) => a + (b - a) * f, SPREAD = Array.from({ length: 90 }, (_, i) => { const r = Math.sqrt((i + 0.5) / 90), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a)]; });
const cloud = (c, x, y, rx, ry, r = 2.2) => { for (const [u, v] of SPREAD) electron(c, x + u * rx, y + v * ry, r); };

// --- five steps

const toy = act($("toy"), (t) => {
  const { c, w, h } = size($("toy")), y = h / 2, S = (i) => (i + 0.5) * w / 5, small = w < 600, r = small ? 13 : 25, tall = h / 2 - r - 8, x0 = S(0) - w * 0.04, x1 = S(4) - w * 0.03;
  const f = moving ? (t / 7) % 1 : 0.42, x = lerp(x0, x1, Math.min(1, Math.max(0, (f - 0.08) / 0.8)));
  tube(c, x0, x1, y, r); const k = small ? 0.8 : 1;
  for (const down of [false, true]) { const at = down ? y + r + 5 : y - r - 5, q = tall * k; for (const m of [-0.052, 0.052]) part(c, "cavity", S(1) + m * w, at, w * 0.088, q, down); part(c, "solenoid", S(2) - w * 0.045, at, w * 0.05, q, down); part(c, "quadrupole", S(2) + w * 0.045, at, w * 0.03, q, down); }
  // the push: an arrow in each chamber, turned round as the wave swings
  const swing = Math.cos((x - S(1)) / w * 34); for (const m of [-0.052, 0.052]) if (Math.abs(x - S(1)) < w * 0.12) { const l = w * 0.026 * swing * (m < 0 ? 1 : 1); arrow(c, S(1) + m * w - l, y - r * 0.62, S(1) + m * w + l, y - r * 0.62, "#ffb06a", 2); }
  c.fillStyle = shade(c, y - r * 1.5, y + r * 1.5, "#f4c39c", "#c36f3a", "#6b3417"); c.fillRect(x0 - 8, y - r * 1.5, 10, r * 3);
  if (f < 0.12) { c.globalAlpha = 1 - Math.abs(f - 0.05) / 0.07 > 0 ? 1 - Math.abs(f - 0.05) / 0.07 : 0; path(c, [[x0 + w * 0.1, y - r - tall * 0.9], [x0 + 3, y]], "#b48cff", small ? 4 : 8); dot(c, x0 + 3, y, r * 0.5, "#d9c6ff"); c.globalAlpha = 1; }
  // the screen, and what the beam is for: a target
  const xs = S(3), hit = clamp((x - xs) / (w * 0.08), 0, 1); path(c, [[xs - r * 0.35, y + r], [xs + r * 0.35, y - r]], "#dfe6ea", 4); if (x > xs) { c.globalAlpha = 1 - hit * 0.7; electron(c, xs, y, r * 0.45); c.globalAlpha = 1; }
  c.fillStyle = shade(c, y - r * 1.4, y + r * 1.4, "#d6dde1", "#7d868c", "#3d4448"); c.fillRect(x1, y - r * 1.4, small ? 7 : 14, r * 2.8);
  if (f > 0.88) for (const a of [-0.35, -0.12, 0.12, 0.35]) { const l = (f - 0.88) / 0.12 * w * 0.085, X = x1 + 18; path(c, [[X, y + a * 12], [X + l * Math.cos(a), y + a * 12 + l * Math.sin(a)]], css("--corrector"), 3); }
  if (f > 0.08 && f < 0.88) { const grow = x < S(2) - w * 0.045 ? 0.25 + 0.5 * (x - x0) / (S(2) - w * 0.045 - x0) : lerp(0.75, 0.3, clamp((x - S(2) + w * 0.045) / (w * 0.22), 0, 1)); cloud(c, x, y, r * 0.5, r * grow, small ? 1.4 : 2.2); }
});

// --- straight or round

act($("straight"), (t) => {
  const { c, w, h } = size($("straight")), y = h / 2, r = 18, n = 5, f = moving ? (t / 5) % 1 : 0.6; tube(c, 8, w - 8, y, r);
  for (let i = 0; i < n; i++) for (const down of [false, true]) part(c, "cavity", lerp(50, w - 50, i / (n - 1)), down ? y + r + 5 : y - r - 5, (w - 60) / n * 0.72, 46, down);
  const x = lerp(16, w - 16, f * f * 0.45 + f * 0.55); cloud(c, x, y, 9, 8);
  for (let i = 0; i < n; i++) { const X = lerp(50, w - 50, i / (n - 1)); if (x > X) { c.fillStyle = css("--glow"); c.fillRect(X - 9, h - 18 - i * 0, 18, 6); } else { c.fillStyle = css("--raised"); c.fillRect(X - 9, h - 18, 18, 6); } }
  const times = Array.from({ length: n }, (_, i) => lerp(50, w - 50, i / (n - 1))).filter((X) => x > X).length;
  text(c, times === 1 ? "pushed once" : times ? `pushed ${times} times, once by each` : "not pushed yet", w / 2, 22, { align: "center" });
});
act($("round"), (t) => {
  const { c, w, h } = size($("round")), R = Math.min(w, h) * 0.37, x0 = w / 2, y0 = h / 2 + 8, turn = moving ? t / 2.6 : 2.4, a = -Math.PI / 2 + (turn % 1) * TAU;
  c.strokeStyle = "#4c5155"; c.lineWidth = 24; c.beginPath(); c.arc(x0, y0, R, 0, TAU); c.stroke(); c.strokeStyle = "#0a0c0d"; c.lineWidth = 16; c.beginPath(); c.arc(x0, y0, R, 0, TAU); c.stroke();
  for (let i = 0; i < 12; i++) { const b = i * TAU / 12; if (i === 9) continue; c.save(); c.translate(x0 + R * Math.cos(b), y0 + R * Math.sin(b)); c.rotate(b); c.fillStyle = css("--corrector"); c.fillRect(-19, -9, 7, 18); c.fillRect(12, -9, 7, 18); c.restore(); }
  for (const down of [false, true]) part(c, "cavity", x0, down ? y0 - R + 13 : y0 - R - 13, 40, 26, down);
  // light leaves along the way it flies
  for (let i = 1; i < 8; i++) { const b = a - i * 0.12, l = 14 * i; if (Math.abs(((b + Math.PI / 2) % TAU + TAU) % TAU - 0) < 0.3) continue; c.globalAlpha = 0.75 - i * 0.09; const X = x0 + R * Math.cos(b) - l * Math.sin(b), Y = y0 + R * Math.sin(b) + l * Math.cos(b); path(c, [[X, Y], [X - 10 * Math.sin(b), Y + 10 * Math.cos(b)]], css("--corrector"), 2.5); } c.globalAlpha = 1;
  cloud(c, x0 + R * Math.cos(a), y0 + R * Math.sin(a), 7, 7); text(c, "the same", x0, y0 - 2, { align: "center" }); text(c, "chamber again", x0, y0 + 20, { align: "center" });
});

// --- the true size

const HALF = { cavity: 0.14, solenoid: 0.24, quadrupole: 0.2, corrector: 0.09, screen: 0 }, AXIS = 1.15;
// The line with `k` pixels a metre, x = 0 at `x0`, the floor at `y`
function line(c, x0, y, k) {
  const a = y - AXIS * k, r = Math.max(1.2, PIPE_MM / 1000 * k); c.strokeStyle = css("--steel"); c.lineWidth = Math.max(1, 0.05 * k);
  for (let z = 0.6; z < 18; z += 1.7) { const X = x0 + z * k; c.beginPath(); c.moveTo(X, a); c.lineTo(X, y); c.stroke(); }
  c.fillStyle = "#8b9196"; c.fillRect(x0 - 0.1 * k, a - r - 1, 18 * k, 2 * r + 2); c.fillStyle = "#060807"; c.fillRect(x0 - 0.1 * k, a - r, 18 * k, 2 * r);
  for (const e of [...d.elements].sort((p, q) => (p.kind === "cavity") - (q.kind === "cavity"))) { const m = HALF[e.kind] * k * (e.name === "SolM" || e.name === "SolBF" ? 1.4 : 1), W = Math.max(1.5, e.width_m * k); if (m) for (const down of [false, true]) part(c, e.kind, x0 + e.z_m * k, down ? a + r + 1 : a - r - 1, W, m, down, e.name); }
  return a;
}
function ground(c, w, y) { path(c, [[0, y], [w, y]], css("--edge"), 2); }
function car(c, x, y, k) { const X = (m) => x + m * k, Y = (m) => y - m * k; c.fillStyle = css("--steel"); c.beginPath(); c.moveTo(X(0), Y(0.3)); c.lineTo(X(0.05), Y(0.85)); c.quadraticCurveTo(X(0.6), Y(0.98), X(1.2), Y(1.0)); c.quadraticCurveTo(X(1.7), Y(1.45), X(2.4), Y(1.46)); c.quadraticCurveTo(X(3.3), Y(1.46), X(3.9), Y(1.02)); c.lineTo(X(4.42), Y(0.92)); c.lineTo(X(4.5), Y(0.3)); c.closePath(); c.fill(); c.fillStyle = css("--room"); c.beginPath(); c.moveTo(X(1.45), Y(1.02)); c.quadraticCurveTo(X(1.85), Y(1.36), X(2.35), Y(1.36)); c.lineTo(X(2.4), Y(1.02)); c.closePath(); c.fill(); c.beginPath(); c.moveTo(X(2.5), Y(1.36)); c.quadraticCurveTo(X(3.1), Y(1.36), X(3.55), Y(1.02)); c.lineTo(X(2.5), Y(1.02)); c.closePath(); c.fill(); for (const m of [0.85, 3.6]) { dot(c, X(m), Y(0.32), 0.34 * k, css("--room")); dot(c, X(m), Y(0.32), 0.28 * k, css("--ink-2")); } }
function bus(c, x, y, k) { c.fillStyle = css("--steel"); c.beginPath(); c.roundRect(x, y - 3.05 * k, 12 * k, 2.75 * k, 0.18 * k); c.fill(); c.fillStyle = css("--room"); for (let i = 0; i < 7; i++) c.fillRect(x + (0.35 + i * 1.62) * k, y - 2.6 * k, 1.42 * k, 0.95 * k); for (const m of [2.4, 8.7]) { dot(c, x + m * k, y - 0.48 * k, 0.56 * k, css("--room")); dot(c, x + m * k, y - 0.48 * k, 0.48 * k, css("--ink-2")); } }

act($("whole"), () => {
  if (!d) return; const { c, w, h } = size($("whole")), k = (w - 20) / 19.2, x0 = 10 + 0.5 * k, y1 = 1.85 * k + 4, y2 = h - 30; ground(c, w, y1); line(c, x0, y1, k); person(c, x0 + 18.3 * k, y1, 1.75 * k);
  ground(c, w, y2); bus(c, x0, y2, k); car(c, x0 + 12.6 * k, y2, k); person(c, x0 + 17.8 * k, y2, 1.75 * k);
  const o = { color: css("--ink-2"), align: "center" }; text(c, "bus, 12 m", x0 + 6 * k, h - 8, o); text(c, w < 500 ? "car" : "car, 4.5 m", x0 + 14.8 * k, h - 8, o);
});
let beam = null, spots = null; const walk = $("walk"); let still = calm;
const near = act($("near"), (t, dt) => {
  if (!beam) return; const { c, w, h } = size($("near"));
  if (!still && dt) { walk.value = Math.round((1 - Math.cos(t / 9)) / 2 * 1779); say(); }
  const z = walk.value / 100, k = (h - 34) / 2.75, y = h - 12, at = spots(z), X = w * (w < 600 ? 0.4 : 0.36), x0 = X - z * k; ground(c, w, y);
  c.save(); const a = line(c, x0, y, k); c.restore();
  // the beam, twice its rms size to both sides, as wide as it is
  c.fillStyle = GLOW; c.beginPath(); const up = [], down = []; for (let q = Math.max(0, z - w / k); q <= Math.min(17.79, z + w / k); q += 0.02) { const v = spots(q); up.push([x0 + q * k, a - (v.x + 2 * v.sx) / 1000 * k]); down.push([x0 + q * k, a - (v.x - 2 * v.sx) / 1000 * k]); } [...up, ...down.reverse()].forEach(([p, q]) => c.lineTo(p, q)); c.fill();
  person(c, X - (w < 600 ? 0.8 : 0.9) * k, y, 1.75 * k);
  // the magnifying glass: 40 mm across
  const R = Math.min(w * 0.23, (a - 0.34 * k - 44) / 2), gx = w - R - 14, gy = R + 14, mm = R / 20; path(c, [[X, a], [gx - R * 0.72, gy + R * 0.72]], css("--ink"), 2); c.strokeStyle = css("--ink"); c.lineWidth = 2; c.beginPath(); c.arc(X, a, Math.max(4, 0.02 * k), 0, TAU); c.stroke();
  c.save(); c.beginPath(); c.arc(gx, gy, R, 0, TAU); c.clip(); c.fillStyle = "#050706"; c.fillRect(gx - R, gy - R, 2 * R, 2 * R); for (const q of [-1, 1]) { c.fillStyle = "#8b9196"; c.fillRect(gx - R, q < 0 ? gy - PIPE_MM * mm - 7 : gy + PIPE_MM * mm, 2 * R, 7); }
  c.fillStyle = "rgba(120,225,70,.28)"; c.fillRect(gx - R, gy - (at.x + 2 * at.sx) * mm, 2 * R, 4 * at.sx * mm); c.fillStyle = "rgba(170,240,110,.6)"; c.fillRect(gx - R, gy - (at.x + at.sx) * mm, 2 * R, 2 * at.sx * mm); c.restore();
  c.strokeStyle = css("--ink"); c.lineWidth = 4; c.beginPath(); c.arc(gx, gy, R, 0, TAU); c.stroke(); text(c, `${num(mm * 1000 / k)} times larger`, gx, gy + R + 24, { align: "center", bold: true });
});
function say() { const z = walk.value / 100, s = spots ? spots(z) : null; $("walk-now").textContent = s ? `${num(z, 1)} m, beam ${num(4 * s.sx, 1)} mm wide` : `${num(z, 1)} m`; walk.setAttribute("aria-valuetext", $("walk-now").textContent); }
for (const e of ["pointerdown", "keydown", "input"]) walk.addEventListener(e, (ev) => { if (ev.key === "Tab") return; still = true; say(); near.stale = true; });

// --- around the world

let land = [], chosen = "aps", shown = null; const pick = (k) => MACHINES.find((m) => m[0] === k);
const map = act($("map"), () => {
  const { c, w } = size($("map")), k = w / 360, X = (lon) => (lon + 180) * k, Y = (lat) => (78 - lat) * k; c.fillStyle = css("--raised"); c.strokeStyle = css("--edge"); c.lineWidth = 1;
  for (const l of land) { c.beginPath(); for (let i = 0; i < l.length; i += 2) c.lineTo(X(l[i] / 2), Y(l[i + 1] / 2)); c.closePath(); c.fill(); c.stroke(); }
  for (const m of MACHINES) if (m[4]) dot(c, X(m[4][1]), Y(m[4][0]), 4, css("--ink"));
  const m = pick(chosen); if (!m[4]) { text(c, "Not one place: in hospitals of many countries", w / 2, w * 0.36, { align: "center" }); return; }
  const x = X(m[4][1]), y = Y(m[4][0]); dot(c, x, y, 7, css("--copper-lit")); c.strokeStyle = css("--copper-lit"); c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, 14, 0, TAU); c.stroke(); const right = x > w * 0.7; text(c, m[1], x + (right ? -21 : 21), y + 6, { bold: true, align: right ? "right" : "left" });
});
const sizes = act($("sizes"), (t, dt) => {
  const { c, w, h } = size($("sizes")), m = pick(chosen), across = (q) => q[5] === "ring" ? q[6] / Math.PI : q[6], tall = (q) => q[5] === "ring" ? q[6] / Math.PI : 0;
  const want = Math.max(across(m) / (w - 130), tall(m) / (h - 66)); shown = !shown || !moving ? want : Math.exp(lerp(Math.log(shown), Math.log(want), 1 - Math.exp(-dt * 4)));
  const y = h - 40, x0 = 12; c.save(); c.beginPath(); c.rect(0, 0, w, h - 34); c.clip();
  for (const q of [...MACHINES].sort((a, b) => (a === m) - (b === m))) {
    const on = q === m, L = across(q) / shown; if (!on && (L > w * 3 || L < 2)) continue; const col = on ? css("--copper-lit") : css("--edge"), wide = on ? 5 : 2; c.strokeStyle = col; c.lineWidth = wide;
    if (q[5] === "ring") { c.beginPath(); c.arc(x0 + L / 2, y - 3 - L / 2, L / 2, 0, TAU); c.stroke(); } else { path(c, [[x0, y], [x0 + L, y]], col, wide); if (q[5] === "both") { const r = 248 / TAU / shown; c.beginPath(); c.arc(x0 + L, y - r, r, 0, TAU); c.stroke(); } }
  }
  const L = across(m) / shown; if (L < w * 1.5) text(c, m[1], m[5] === "ring" ? x0 + L / 2 : x0 + 4, m[5] === "ring" ? y - L / 2 : y - 14, { bold: true, align: m[5] === "ring" ? "center" : "left" });
  // something known at the same scale, on the right, where it is large enough to see
  c.restore(); if (1.75 / shown > 12) { person(c, w - 60, y, 1.75 / shown); }
  const unit = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].findLast((u) => u / shown < w * 0.32) || 0.5, l = unit / shown; path(c, [[x0, h - 14], [x0 + l, h - 14]], css("--ink-2"), 3); text(c, unit >= 1000 ? `${unit / 1000} km` : `${unit} m`, x0 + l + 10, h - 8, { color: css("--ink-2") });
});
function choose(k) {
  chosen = k; const m = pick(k); for (const b of $("names").children) b.setAttribute("aria-pressed", b.dataset.k === k);
  const e = (n, s, ...x) => { const o = document.createElement(n); if (s) o.textContent = s; o.append(...x); return o; };
  const src = e("dd"); m[9].forEach(([n, u], i) => { const a = e("a", n); a.href = u; src.append(i ? ", " : "", a); });
  $("about").replaceChildren(e("h3", m[2]), e("p", m[7]), e("dl", "", e("dt", "Where"), e("dd", m[3]), ...Object.entries(m[8]).flatMap(([a, b]) => [e("dt", a), e("dd", b)]), e("dt", "Read at"), src));
  for (const a of [map, sizes]) a.stale = true;
}
for (const m of MACHINES) { const b = document.createElement("button"); b.type = "button"; b.dataset.k = m[0]; b.textContent = m[1]; b.addEventListener("click", () => choose(m[0])); $("names").append(b); }
choose(chosen);

(async () => {
  requestAnimationFrame(tick); document.addEventListener("mode", again); document.fonts.ready.then(again);
  fetch("land.json").then((r) => r.json()).then((l) => { land = l; map.stale = true; }).catch(() => {});
  Runs.root = "../"; d = await Runs.open(); again(); beam = await Runs.beam(Runs.find(SETTING));
  const z = [...beam.z1.z, ...beam.z2.z], sx = [...beam.z1.rms_x_mm, ...beam.z2.rms_x_mm], x = [...beam.z1.x_mm, ...beam.z2.x_mm];
  spots = (q) => { let i = 0; while (i < z.length - 2 && q > z[i + 1]) i++; const f = clamp((q - z[i]) / (z[i + 1] - z[i] || 1), 0, 1); return { sx: lerp(sx[i], sx[i + 1], f), x: lerp(x[i], x[i + 1], f) }; };
  say(); again();
})();
