"use strict";

// The front page's experiments. Each is a canvas that runs while it is in view and shows itself off until it is
// touched; then it does what the visitor does. A beam on a screen is a stored run's (`runs.js`); what is called a
// sketch is drawn from the plain law it shows.

const $ = (id) => document.getElementById(id);
const TAU = 2 * Math.PI, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, ease = (f) => f * f * (3 - 2 * f);
const FLIGHT_S = 6.5, REST_S = 1.2, GLOW = "#a2ec68";
const num = (v, n = 0) => v.toFixed(n).replace("-", "\u2212");
let d, moving = !calm;

// --- the clock: one for the page. {el, draw(t, dt)}, drawn while in view; once more after a change when all stands still
const acts = [];
function act(el, draw) {
  const a = { el, draw, seen: false, stale: true, t: 0 };
  acts.push(a);
  new IntersectionObserver((es) => { a.seen = es[es.length - 1].isIntersecting; }, { rootMargin: "80px" }).observe(el);
  new ResizeObserver(() => { a.stale = true; a.resized = true; }).observe(el);
  return a;
}
let last = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const a of acts) if (a.seen && (moving || a.stale)) { a.stale = false; if (moving) a.t += dt; a.draw(a.t, moving ? dt : 0, a); a.resized = false; }
  requestAnimationFrame(tick);
}
const again = () => { for (const a of acts) { a.stale = true; a.resized = true; } };

function size(canvas) {
  const r = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight, W = Math.round(w * r), H = Math.round(h * r);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const c = canvas.getContext("2d");
  c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = "round"; c.lineJoin = "round";
  return { c, w, h };
}
function text(c, s, x, y, { px = 16, color = css("--ink"), align = "left", bold = false } = {}) { c.font = `${bold ? 600 : 400} ${px}px Barlow, sans-serif`; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); }
function path(c, pts, color, width = 2, dash = []) { c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.setLineDash([]); }
function dot(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function arrow(c, x0, y0, x1, y1, color, width = 3) {
  const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0), k = Math.min(9 + width, l * 0.6);
  if (l < 3) return;
  path(c, [[x0, y0], [x1, y1]], color, width); path(c, [[x1 - k * Math.cos(a - 0.5), y1 - k * Math.sin(a - 0.5)], [x1, y1], [x1 - k * Math.cos(a + 0.5), y1 - k * Math.sin(a + 0.5)]], color, width);
}
// an electron: a grain of light with its glow
const sprite = (() => { const s = document.createElement("canvas"); s.width = s.height = 64; const c = s.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fbffe8"); g.addColorStop(0.16, "#c8fb95"); g.addColorStop(0.32, "rgba(120,225,70,.5)"); g.addColorStop(1, "rgba(60,180,40,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return s; })();
const electron = (c, x, y, r) => c.drawImage(sprite, x - r * 3, y - r * 3, r * 6, r * 6);

// --- the stored runs' pictures: a round window, `mm` from its middle to its edge
const START = {}, windows = new Map();
async function look(values, screen, mm = 9.5, px = 300) {
  const at = Runs.find(values), k = `${at} ${screen} ${mm} ${px}`;
  if (!windows.has(k)) windows.set(k, Runs.beam(at).then((b) => { const e = document.createElement("canvas"); e.width = e.height = px; const s = Runs.stats(at, screen); drawGlow(e, b.screens[screen], mm, [s[4] || 1, s[5] || 1]); return { picture: e, stats: s }; }));
  return windows.get(k);
}
// the same, for a drawing that cannot wait: the last one until the asked one is there
function shelf(a) { let shown = null, asked = ""; return (values, screen, mm) => { const k = JSON.stringify([values, screen, mm]); if (k !== asked) { asked = k; look(values, screen, mm).then((v) => { if (asked === k) { shown = v; a().stale = true; } }).catch(() => {}); } return shown; }; }
function plate(c, spot, x, y, r, flash = 0) {
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.fillStyle = "#040605"; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  if (spot) { if (flash) c.filter = `brightness(${1 + 0.5 * flash})`; c.drawImage(spot.picture, x - r, y - r, 2 * r, 2 * r); c.filter = "none"; }
  c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 5, y); c.moveTo(x, y - 5); c.lineTo(x, y + 5); c.stroke();
  c.restore(); c.strokeStyle = css("--steel"); c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
}

// a control: it plays by itself until a hand is on it
function control(id, say) {
  const input = $(id), out = $(id.startsWith("turn-") ? `now-${id.slice(5)}` : `${id}-now`), k = { input, free: !calm, touch: () => {}, get v() { return Number(input.value); }, set(v) { v = Math.round(v); if (v !== k.v) { input.value = v; k.write(); } }, write() { out.textContent = say(k.v); input.setAttribute("aria-valuetext", out.textContent); } };
  for (const e of ["pointerdown", "keydown", "input"]) input.addEventListener(e, (ev) => { if (ev.key === "Tab") return; k.free = false; k.write(); again(); k.touch(); });
  k.write();
  return k;
}

// --- 1: the machine with its beam, on its stands, with a metre scale

async function film() {
  const b = await Runs.beam(Runs.find({})), s = await look({}, "YAG7", 9.5, 640), light = new Light($("hall-light"), false);
  let line, threads, hit = -1;
  const a = act($("film"), (t) => {
    if (!line || a.resized) {
      line = hall(); for (const e of document.querySelectorAll("#tags span")) e.style.left = `${line.px(Number(e.dataset.z))}px`; threads = line.threads(b, line.small ? 240 : 420);
      const e = $("last-spot"), n = Math.round(e.clientWidth * Math.min(2, devicePixelRatio || 1)); e.width = e.height = n; e.getContext("2d").drawImage(s.picture, 0, 0, n, n);
    }
    const u = calm ? 3 : t % (FLIGHT_S + REST_S), z = u / FLIGHT_S * line.end;
    light.draw({ points: line.bunch(b, z), threads, each: EACH, z0: z });
    const v = u >= FLIGHT_S ? 1 - (u - FLIGHT_S) / REST_S : 0, f = Math.round(v * 20) / 20;
    if (f !== hit) { hit = f; $("last-spot").style.filter = `brightness(${1 + 0.45 * f})`; $("last-spot").style.boxShadow = f ? `0 0 ${Math.round(46 * f)}px rgba(150,240,100,${0.6 * f})` : ""; }
  });
}

// The machine as an object: closed at both ends, on a rail with legs, a person beside it. Lengths and the person are true to
// the scale; the pipe is drawn wider than it is
const FLOOR = () => ($("hall").clientWidth < 700 ? 58 : 92);
function hall() {
  const { c, w, h } = size($("hall-machine")), small = w < 700, H = h - FLOOR(), l = new Line(d, w, H, small ? -0.7 : -0.95, small ? 19.9 : 20.1), a = l.px(-0.36), b = l.px(17.98), floor = h - (small ? 22 : 34), m = l.px(1) - l.px(0);
  // the rail and its legs, behind
  const rail = H + 3, legs = [0.75, 3.35, 6.45, 9.68, 12.1, 14.9, 17.4];
  for (const z of legs) { const x = l.px(z), k = small ? 3 : 7; c.fillStyle = shade(c, rail, floor, "#6d757b", "#454b50"); c.fillRect(x - k / 2, rail, k, floor - rail); c.fillStyle = shade(c, floor - 4, floor, "#a9b1b6", "#5a6166"); c.fillRect(x - k * 1.4, floor - (small ? 2 : 4), k * 2.8, small ? 2 : 4); c.fillStyle = "#7d858b"; c.fillRect(x - k * 0.9, H - 2, k * 1.8, 6); }
  c.fillStyle = shade(c, rail, rail + (small ? 4 : 9), "#cfd6da", "#7c848a", "#474d52"); c.fillRect(a + 4, rail, b - a - 8, small ? 4 : 9);
  c.save(); c.beginPath(); c.rect(a, 0, b - a, H); c.clip(); l.draw(c); c.restore();
  for (const x of [a, b]) { const k = small ? 4 : 9, o = small ? 3 : 7; c.fillStyle = shade(c, l.top - l.t - o, H - l.top + l.t + o, "#f4f7f8", "#8b9196", "#6b7176", "#3b3f42"); c.beginPath(); c.roundRect(x - k / 2, l.top - l.t - o, k, l.ph + 2 * l.t + 2 * o, 2); c.fill(); }
  person(c, l.px(small ? 19 : 18.95), floor, 1.75 * m);
  // the floor is the scale: a tick a metre
  const ink = css("--ink-2"); c.fillStyle = css("--edge"); c.fillRect(0, floor, w, 1.5);
  for (let i = 0; i <= 18; i++) { const x = l.px(i), long = i % 3 === 0; c.fillStyle = ink; c.fillRect(x - 0.75, floor, 1.5, long ? 9 : 5); if (i % (small ? 6 : 3) === 0) text(c, i ? `${i} m` : "0", x, floor + (small ? 20 : 27), { px: small ? 14 : 15, color: ink, align: "center" }); }
  return l;
}

// Somebody of the laboratory in a coat, seen from the side, looking at a tablet: `H` high, feet at (x, y)
function person(c, x, y, H) {
  const at = (px, py) => [x + px * H, y + py * H], poly = (fill, ...p) => { c.fillStyle = fill; c.beginPath(); c.moveTo(...at(...p[0])); for (const q of p.slice(1)) if (q.length === 2) c.lineTo(...at(...q)); else c.bezierCurveTo(...at(q[0], q[1]), ...at(q[2], q[3]), ...at(q[4], q[5])); c.closePath(); c.fill(); }, g = (y0, y1, ...k) => shade(c, y + y0 * H, y + y1 * H, ...k);
  const coat = c.createLinearGradient(x - 0.09 * H, 0, x + 0.09 * H, 0); coat.addColorStop(0, "#ffffff"); coat.addColorStop(0.45, "#dfe5e8"); coat.addColorStop(1, "#98a2a9");
  // the far leg, the near leg, shoes
  poly(g(-0.45, 0, "#2e3a4a", "#1b232d"), [-0.055, -0.42], [0.01, -0.42], [-0.012, -0.03], [-0.055, -0.03]);
  poly(g(-0.45, 0, "#435469", "#273240"), [-0.012, -0.42], [0.062, -0.42], [0.058, -0.25, 0.05, -0.15, 0.052, -0.03], [0.006, -0.03], [0.004, -0.16, -0.004, -0.25, -0.012, -0.42]);
  poly("#14181c", [-0.054, -0.034], [-0.014, -0.034], [-0.012, 0], [-0.1, 0], [-0.1, -0.022, -0.07, -0.02, -0.054, -0.034]); poly("#1d2328", [0.006, -0.034], [0.054, -0.034], [0.058, 0], [-0.042, 0], [-0.042, -0.022, -0.01, -0.02, 0.006, -0.034]);
  // the coat, open at the front, to the knee
  poly(coat, [-0.022, -0.835], [-0.07, -0.81, -0.082, -0.76, -0.08, -0.69], [-0.078, -0.6, -0.072, -0.56, -0.078, -0.48], [-0.082, -0.42, -0.088, -0.37, -0.09, -0.315], [-0.03, -0.3, 0.04, -0.3, 0.083, -0.318], [0.078, -0.42, 0.07, -0.5, 0.072, -0.58], [0.078, -0.68, 0.084, -0.79, 0.03, -0.835]);
  poly("rgba(70,84,94,.28)", [0.03, -0.54], [0.074, -0.56], [0.083, -0.318], [0.052, -0.31]); 
  // neck, head with its profile, hair
  poly("#c98f6c", [-0.03, -0.875], [0.02, -0.875], [0.03, -0.825], [-0.026, -0.82]);
  poly(g(-1, -0.86, "#ecb994", "#d79b77"), [-0.05, -0.965], [-0.056, -0.945, -0.054, -0.94, -0.055, -0.93], [-0.066, -0.918], [-0.056, -0.91], [-0.056, -0.89, -0.05, -0.868, -0.025, -0.866], [0.012, -0.866, 0.03, -0.89, 0.034, -0.92], [0.034, -0.98, -0.03, -0.995, -0.05, -0.965]);
  poly(g(-1, -0.84, "#4a382c", "#241a13"), [-0.056, -0.955], [-0.06, -0.995, -0.02, -1.012, 0.012, -1.0], [0.052, -0.985, 0.056, -0.935, 0.046, -0.895], [0.042, -0.87, 0.03, -0.858, 0.014, -0.862], [0.012, -0.89, 0.006, -0.92, -0.004, -0.935], [-0.02, -0.952, -0.04, -0.952, -0.056, -0.955]);
  // the tablet, then the near arm that holds it
  c.save(); c.translate(...at(-0.135, -0.615)); c.rotate(-0.5); c.fillStyle = "#101417"; c.beginPath(); c.roundRect(-0.008 * H, -0.055 * H, 0.016 * H, 0.11 * H, 0.004 * H); c.fill(); c.fillStyle = "#a2ec68"; c.fillRect(0.004 * H, -0.045 * H, 0.005 * H, 0.09 * H); c.restore();
  poly(g(-0.82, -0.56, "#f6f9fa", "#b4bdc3"), [-0.012, -0.8], [0.03, -0.822, 0.056, -0.79, 0.052, -0.74], [0.05, -0.68, 0.044, -0.64, 0.03, -0.602], [0.012, -0.582, -0.02, -0.584, -0.082, -0.592], [-0.086, -0.628], [-0.05, -0.63, -0.02, -0.636, -0.006, -0.646], [0, -0.69, -0.01, -0.74, -0.012, -0.8]);
  poly("#dca07c", [-0.08, -0.625], [-0.112, -0.63, -0.124, -0.612, -0.12, -0.596], [-0.108, -0.588, -0.094, -0.59, -0.08, -0.595]);
}

// A part of the machine, drawn as in the machine, on the wall of a pipe at `y`: above it, or below it (`down`)
function part(c, kind, x, y, w, h, down = false, name = "") {
  const l = Object.create(Line.prototype); Object.assign(l, { d: { base: {} }, small: false, m: h, t: 6, px: (z) => z });
  c.save(); c.translate(0, y); if (down) c.scale(1, -1); l.half(c, { kind, name, z_m: x, width_m: w }); c.restore();
}

// --- 2: electrons in the pipe, seen along it. Every pair pushes with 1/r; the coil pulls each to the middle with k r and
// turns the swarm at sqrt(k), as a solenoid does

function push() {
  const PUSH = 0.0013, dish = $("dish"), many = control("many", (v) => String(v)), ring = control("ring", (v) => (v ? `${v}%` : "off")), k = () => 1.15 * (ring.v / 100) ** 2;
  let ps = [], turn = 0, u = 0, lost = 0, seed = 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const born = () => { const r = 0.13 * Math.sqrt(rnd()), a = TAU * rnd(); return { x: r * Math.cos(a), y: r * Math.sin(a), vx: 0, vy: 0, gone: 0 }; };
  const start = () => { ps = Array.from({ length: many.v }, born); turn = 0; u = 0; lost = 0; };
  const step = (h) => {
    const f = k();
    for (const p of ps) if (!p.gone) { let ax = -f * p.x, ay = -f * p.y; for (const q of ps) if (q !== p && !q.gone) { const x = p.x - q.x, y = p.y - q.y, r = x * x + y * y + 4e-4; ax += PUSH * x / r; ay += PUSH * y / r; } p.ax = ax; p.ay = ay; }
    for (const p of ps) if (!p.gone) { p.vx += p.ax * h; p.vy += p.ay * h; p.x += p.vx * h; p.y += p.vy * h; if (Math.hypot(p.x, p.y) > 0.97) { p.gone = 1e-3; lost++; } }
    turn += Math.sqrt(f) * h;
  };
  many.touch = ring.touch = () => { many.free = ring.free = false; if (lost || u > 5) start(); while (ps.filter((p) => !p.gone).length < many.v) ps.push(born()); while (ps.length > many.v && ps.some((p) => !p.gone)) ps.splice(ps.findIndex((p) => !p.gone), 1); if (!moving) for (let i = 0; i < 150; i++) step(0.016); };
  start(); if (calm) for (let i = 0; i < 150; i++) step(0.016);
  dish.addEventListener("pointerdown", (ev) => {
    const b = dish.getBoundingClientRect(), R = Math.min(b.width, b.height) * 0.36, x = (ev.clientX - b.left - b.width / 2) / R, y = (ev.clientY - b.top - b.height / 2) / R;
    if (Math.hypot(x, y) > 0.95) return;
    many.free = ring.free = false; const s = Math.sin(-turn), c = Math.cos(-turn); ps.push({ ...born(), x: x * c - y * s, y: x * s + y * c }); many.set(Math.min(80, many.v + 1)); again();
  });
  const a = act($("push"), (t, dt) => {
    u += dt;
    if (ring.free) { const c = u; if (c < 3.6) ring.set(0); else if (c < 4 && ring.v < 1) { start(); u = 3.6; ring.set(60); } else if (c > 10) { start(); ring.set(0); } } else if (u > 9) start();
    if (dt) { step(dt / 2); step(dt / 2); }
    const { c, w, h } = size(dish), X = w / 2, Y = h / 2, R = Math.min(w, h) * 0.36, on = ring.v / 100, T = R * 1.045, coil = R * 1.33;
    // the coil: windings around the pipe
    const mid = (T + 8 + coil) / 2, thick = coil - T - 8, steel = c.createRadialGradient(X, Y, T + 8, X, Y, coil); steel.addColorStop(0, "#14264f"); steel.addColorStop(0.3, "#3f78dc"); steel.addColorStop(0.52, "#8ab6ff"); steel.addColorStop(0.75, "#2f62c4"); steel.addColorStop(1, "#122a5c");
    c.strokeStyle = steel; c.lineWidth = thick; c.beginPath(); c.arc(X, Y, mid, 0, TAU); c.stroke();
    c.strokeStyle = "rgba(8,20,48,.5)"; c.lineWidth = 1.5; c.beginPath(); for (let i = 1; i < 7; i++) { const r = T + 8 + i * thick / 7; c.moveTo(X + r, Y); c.arc(X, Y, r, 0, TAU); } c.stroke();
    // iron clamps, and the shade of the lower half
    for (let i = 0; i < 6; i++) { c.save(); c.translate(X, Y); c.rotate(i * TAU / 6 + 0.26); c.fillStyle = shade(c, -9, 9, "#d9dfe2", "#8b9196", "#4c5155"); c.beginPath(); c.roundRect(T + 4, -9, thick + 8, 18, 3); c.fill(); dot(c, mid, 0, 3, "#2a2e31"); c.restore(); }
    c.strokeStyle = shade(c, Y - coil, Y + coil, "rgba(255,255,255,.1)", "rgba(0,0,0,0)", "rgba(0,0,0,.42)"); c.lineWidth = thick; c.beginPath(); c.arc(X, Y, mid, 0, TAU); c.stroke();
    if (!on) { c.strokeStyle = css("--veil"); c.lineWidth = thick + 1; c.beginPath(); c.arc(X, Y, mid, 0, TAU); c.stroke(); }
    if (on) for (let i = 0; i < 3; i++) { const q = turn * 0 + t * (0.4 + on) + i * TAU / 3, r = mix(T + 8, coil, 0.5); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 3; c.beginPath(); c.arc(X, Y, r, q, q + 0.35); c.stroke(); const e = [X + r * Math.cos(q + 0.35), Y + r * Math.sin(q + 0.35)], g = q + 0.35 + Math.PI / 2; arrow(c, e[0] - 12 * Math.cos(g), e[1] - 12 * Math.sin(g), e[0], e[1], "rgba(255,255,255,.85)"); }
    // the pipe
    c.strokeStyle = shade(c, Y - T, Y + T, "#eef2f4", "#8b9196", "#4c5155"); c.lineWidth = R * 0.07; c.beginPath(); c.arc(X, Y, T, 0, TAU); c.stroke();
    const g = c.createRadialGradient(X, Y, 0, X, Y, R * 1.01); g.addColorStop(0, "#030504"); g.addColorStop(0.8, "#0a0c0d"); g.addColorStop(1, "#25292b"); c.fillStyle = g; c.beginPath(); c.arc(X, Y, R * 1.012, 0, TAU); c.fill();
    const s = Math.sin(turn), o = Math.cos(turn), at = (x, y) => [X + R * (x * o - y * s), Y + R * (x * s + y * o)];
    c.globalCompositeOperation = "lighter";
    for (const p of ps) {
      const [x, y] = at(p.x, p.y);
      if (p.gone) { p.gone += dt; const v = 1 - p.gone / 0.7; if (v > 0) { c.globalAlpha = v; c.strokeStyle = "#e9ffd2"; c.lineWidth = 2; const l = Math.hypot(p.x, p.y); for (const q of [-0.5, 0, 0.5]) { const b = Math.atan2(y - Y, x - X) + Math.PI + q; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26 * p.gone / l * Math.cos(b) * 1.6, y + 26 * p.gone * Math.sin(b) * 1.6); c.stroke(); } c.globalAlpha = 1; } continue; }
      const [x1, y1] = at(p.x - p.vx * 0.28, p.y - p.vy * 0.28); c.strokeStyle = "rgba(140,230,90,.4)"; c.lineWidth = 2; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x, y); c.stroke();
      electron(c, x, y, Math.max(4, R * 0.021));
    }
    c.globalCompositeOperation = "source-over";
    const m = lost ? `${lost} of ${ps.length} hit the wall.` : ring.v ? "The magnet holds them." : "No magnet: they drift apart.";
    if ($("lost").textContent !== m) { if (!many.free) $("lost").setAttribute("aria-live", "polite"); else $("lost").setAttribute("aria-live", "off"); $("lost").textContent = m; }
  });
  for (const [id, q] of [["few", 100], ["lots", 3000]]) look({ SolM_current: 280, charge_pC: q }, "YAG1", 22, 236).then((v) => { const e = $(id); e.width = e.height = 236; e.getContext("2d").drawImage(v.picture, 0, 0); });
  return a;
}

// --- 3: the parts. Left of the plate a sketch of the part at work, on the plate the computed beam for this setting

function tube(c, x0, x1, y, r) { c.fillStyle = shade(c, y - r, y + r, "#4b4f51", "#15181a", "#050706", "#050706", "#121415", "#33373a"); c.fillRect(x0, y - r, x1 - x0, 2 * r); for (const q of [y - r - 6, y + r]) { c.fillStyle = shade(c, q, q + 6, "#eef2f4", "#8b9196", "#4c5155"); c.fillRect(x0, q, x1 - x0, 6); } }

const axis = (k) => Runs.axes()[k];
const PARTS = {
  gun: { color: "--glow", stops: () => axis("charge_pC"), start: 3, say: (v) => `${num(v)} pC`, over: 3, spot: (v) => [{ SolM_current: 280, charge_pC: v }, "YAG1", 19], caption: "first screen, weak lens",
    toy(c, g, v, t) {
      const { x0, x1, y, r } = g, n = Math.round(3 + v / 60), u = (t % 2.6) / 2.6, X = x0 + 26;
      for (const q of [0, 1]) part(c, "cavity", x0 + 12 + (x1 - x0) * 0.21, q ? y + r : y - r, (x1 - x0) * 0.42, 70, !!q, "Gun");
      c.fillStyle = shade(c, y - r, y + r, "#eef2f4", "#8b9196", "#4c5155"); c.fillRect(x0, y - r, 16, 2 * r);
      // the flash of light, from the right, slanted, then what it knocks out
      if (u < 0.22) { const f = u / 0.22, a = [mix(x1, X, f), mix(y - r * 0.9, y, f)], b = [mix(x1, X, clamp(f - 0.18, 0, 1)), mix(y - r * 0.9, y, clamp(f - 0.18, 0, 1))]; path(c, [a, b], `rgba(190,170,255,${0.45 + v / 6000})`, 3 + v / 300); } else {
        const f = (u - 0.22) / 0.78, z = X + (x1 - X) * f ** 1.35 * 1.08, grow = 9 + (0.12 + 0.88 * v / 3000) * r * 0.72 * f;
        c.save(); c.beginPath(); c.rect(x0, y - r, x1 - x0, 2 * r); c.clip(); c.globalCompositeOperation = "lighter";
        for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / n); electron(c, z + 10 * Math.cos(i * 1.7) * q, y + q * grow * Math.sin(a), 4.5); }
        c.restore();
      }
      text(c, "metal plate", x0, y + r + 72, { px: 16 }); text(c, "laser flash", x1, y - r - 16, { px: 16, align: "right" });
    } },
  "focusing-magnet": { color: "--solenoid", stops: () => axis("SolM_current"), start: 3, say: (v) => `${num(v)} A`, over: 6, spot: (v) => [{ SolM_current: v }, "YAG7", 23],
    toy(c, g, v, t) {
      // a thin lens: 1/f grows with the current squared, and at 460 A the rays meet on the plate
      const { x0, x1, y, r } = g, L = x1 - x0, lens = x0 + 0.29 * L, s = 0.25, f = (1 / s + 1 / 0.71) * (v / 460) ** 2 - 1 / s;
      const w = 66; part(c, "solenoid", lens, y - r - 6, w, 62); part(c, "solenoid", lens, y + r + 6, w, 62, true);
      c.save(); c.beginPath(); c.rect(x0, y - r, L, 2 * r); c.clip();
      const at = (k, x) => { const a = k * r * 0.62; return x < lens ? y + a * (0.02 + 0.98 * (x - (lens - s * L)) / (s * L)) : y + a * (1 - f * (x - lens) / L); };
      for (let i = -4; i <= 4; i++) { const k = i / 4; path(c, [[Math.max(x0, lens - s * L), at(k, Math.max(x0, lens - s * L))], [lens, at(k, lens)], [x1, at(k, x1)]], "rgba(120,220,80,.55)", 2); }
      c.globalCompositeOperation = "lighter"; const x = x0 + ((t * 0.42) % 1.1) * L; for (let i = 0; i < 34; i++) { const q = x + 13 * Math.cos(i * 2.4) * Math.sqrt(i / 34); if (q > x0 + 0.05 * L) electron(c, q, at(((i * 0.618) % 1) * 2 - 1, q), 4.5); }
      c.restore(); text(c, "ring of wire, cut open", lens - w / 2, y - r - 76, { px: 16 });
    } },
  cavity: { color: "--copper", stops: () => Array.from({ length: 9 }, (_, i) => (i - 4) * 45), start: 4, say: (v) => (v === 0 ? "right on time" : Math.abs(v) === 180 ? "half a wave off" : `${num(Math.abs(v) / 3.6)}% of a wave ${v < 0 ? "early" : "late"}`), over: -1,
    toy(c, g, v, t) {
      // neighbouring cells push opposite ways and swap in the time the bunch needs for one cell
      const { x0, x1, y, r } = g, n = 5, a = x0 + 0.1 * (x1 - x0), cell = 0.8 * (x1 - x0) / n, u = (t % 5) / 5 * 1.12, x = x0 + (x1 - x0) * u, p = (x - a) / cell - 0.5, h = r * 0.56;
      for (const q of [0, 1]) for (let i = 0; i < n; i++) { const x = a + i * cell, k = q ? 1 : -1, Y = y + k * r; c.fillStyle = q ? shade(c, Y, Y + 46, "#6b3417", "#a55a2c", "#6b3417") : shade(c, Y - 46, Y, "#f3b283", "#c36f3a", "#6b3417"); c.beginPath(); c.roundRect(x - 1, q ? Y - 5 : Y - 46, cell + 2, 51, 4); c.fill(); c.fillStyle = q ? shade(c, Y - 6, Y + 36, "#120804", "#3a1a0a", "#7a3d1c") : shade(c, Y - 38, Y + 6, "#7a3d1c", "#3a1a0a", "#120804"); c.beginPath(); c.roundRect(x + 5, q ? Y - 7 : Y - 37, cell - 10, 44, q ? [0, 0, 9, 9] : [9, 9, 0, 0]); c.fill(); }
      for (let i = 0; i < n; i++) { const E = Math.cos(Math.PI * (p - i) + v * Math.PI / 180), m = a + (i + 0.5) * cell, l = E * cell * 0.36; for (const q of [-0.62, 0.62]) arrow(c, m - l, y + q * r, m + l, y + q * r, E > 0 ? "#f0ab77" : "#8fa3b5", 3 + 2 * Math.abs(E)); }
      c.globalCompositeOperation = "lighter"; for (let i = 0; i < 16; i++) electron(c, x + 9 * Math.cos(i * 2.4) * Math.sqrt(i / 16), y + 13 * Math.sin(i * 2.4) * Math.sqrt(i / 16), 5); c.globalCompositeOperation = "source-over";
      text(c, "arrows: the wave's push, swinging", a, y - r - 58, { px: 16 });
      const got = Math.cos(v * Math.PI / 180), done = clamp((x - a) / (n * cell), 0, 1), R = g.R, X = g.X, w = R * 0.72, top = g.y - R * 1.0, H = R * 2, e = (E) => top + H * (1 - E / 30);
      c.strokeStyle = css("--edge"); c.lineWidth = 1.5; c.strokeRect(X - w / 2, top, w, H); c.fillStyle = "#cf7b43"; const E = 17.7 + 8.97 * got * done; c.fillRect(X - w / 2 + 3, e(E), w - 6, top + H - e(E) - 3);
      path(c, [[X - w / 2 - 8, e(17.7)], [X + w / 2 + 8, e(17.7)]], css("--ink"), 2, [5, 5]);
      return [`${num(E, 1)} MeV`, `${got * done >= 0 ? "+" : "\u2212"}${Math.abs(got * done * 8.97).toFixed(1)} in this cavity`];
    } },
  "steering-magnet": { color: "--corrector", stops: () => axis("DT8_strength_x"), start: 2, say: (v) => (v === 0 ? "0, off" : `${v > 0 ? "+" : "\u2212"}${Math.abs(v)} T\u00b7mm`), over: -2, spot: (v) => [{ DT8_strength_x: v }, "YAG7", 17],
    toy(c, g, v, t) {
      const { x0, x1, y, r } = g, L = x1 - x0, m = x0 + 0.3 * L, k = v / 0.3 * 0.62;
      part(c, "corrector", m, y - r - 6, 46, 72); part(c, "corrector", m, y + r + 6, 46, 72, true);
      const at = (x) => y + (x > m ? k * r * (x - m) / (x1 - m) : 0);
      path(c, [[x0, y], [x1, y]], "rgba(255,255,255,.35)", 1.5, [5, 6]);
      c.save(); c.beginPath(); c.rect(x0, y - r, L, 2 * r); c.clip(); for (let i = -3; i <= 3; i++) path(c, [[x0, y + i * 5], [m, y + i * 5], [x1, at(x1) + i * 5]], "rgba(120,220,80,.5)", 2);
      c.globalCompositeOperation = "lighter"; const x = x0 + ((t * 0.42) % 1.1) * L; for (let i = 0; i < 24; i++) { const q = x + 13 * Math.cos(i * 2.4) * Math.sqrt(i / 24); electron(c, q, at(q) + 17 * Math.sin(i * 2.4) * Math.sqrt(i / 24), 4.5); }
      c.restore(); if (v) arrow(c, m, y, m, y + Math.sign(v) * r * 0.62, "#ffe07a", 4); text(c, "seen from above", x0, y - r - 48, { px: 16 });
    } },
  "four-pole-magnet": { color: "--quadrupole", stops: () => axis("DQ4_K1"), start: 2, say: (v) => (v === 0 ? "0, off" : `${v > 0 ? "+" : "\u2212"}${Math.abs(v)} 1/m\u00b2`), over: -2, spot: (v) => [{ DQ4_K1: v }, "YAG7", 15],
    toy(c, g, v, t) {
      // seen along the pipe: four poles at 45 degrees; the push grows with the distance from the middle
      const { x0, x1, y } = g, X = (x0 + x1) / 2, R = Math.min(y - 4, (x1 - x0) / 2), r = R * 0.47, u = (t % 3) / 3, f = v * ease(clamp(u * 1.5, 0, 1)), a = r * 0.42;
      c.strokeStyle = "#5e2019"; c.lineWidth = R * 0.13; c.beginPath(); c.arc(X, y, R * 0.93, 0, TAU); c.stroke();
      for (let i = 0; i < 4; i++) { c.save(); c.translate(X, y); c.rotate(Math.PI / 4 + i * Math.PI / 2); c.fillStyle = shade(c, -r, r, "#ff8d7c", "#dd4b3a", "#7d1f15"); c.beginPath(); c.moveTo(R * 0.92, -r * 0.42); c.lineTo(r * 1.5, -r * 0.42); c.quadraticCurveTo(r * 0.72, 0, r * 1.5, r * 0.42); c.lineTo(R * 0.92, r * 0.42); c.fill(); c.globalAlpha = 1; c.fillStyle = "#c97a42"; for (const s of [-1, 1]) c.fillRect(r * 1.42, s > 0 ? r * 0.45 : -r * 0.62, R * 0.86 - r * 1.42, r * 0.17); c.restore(); }
      c.fillStyle = "#050706"; c.beginPath(); c.arc(X, y, r * 1.02, 0, TAU); c.fill(); c.strokeStyle = "#8b9196"; c.lineWidth = 5; c.stroke();
      if (v) for (const s of [-1, 1]) { const q = Math.abs(v), i = v > 0 ? 0.9 : 0.5, o = v > 0 ? 0.5 : 0.9; arrow(c, X + s * r * i, y, X + s * r * (v > 0 ? 0.9 - 0.32 * q : 0.5 + 0.38 * q), y, "#ff9d8e", 4); arrow(c, X, y + s * r * o, X, y + s * r * (v > 0 ? 0.5 + 0.38 * q : 0.9 - 0.32 * q), "#ff9d8e", 4); }
      c.globalCompositeOperation = "lighter"; for (let i = 0; i < 90; i++) { const q = Math.sqrt((i + 0.5) / 90), b = i * 2.39996; electron(c, X + a * q * Math.cos(b) * (1 - 0.85 * f), y + a * q * Math.sin(b) * (1 + 0.85 * f), 4); } c.globalCompositeOperation = "source-over";
      text(c, "seen along the pipe", x0, g.top + 16, { px: 16 });
    } },
  screen: { color: "--steel", stops: () => [...d.screens.z1, ...d.screens.z2], start: 5, say: (v) => `${v}, ${num(d.positions[v], 1)} m`, over: -1, spot: (v) => [{}, v, 13],
    toy(c, g, v, t) {
      const { x0, x1, y, r } = g, L = x1 - x0, x = x0 + L * (0.14 + 0.72 * d.positions[v] / d.positions.YAG7), u = (t % 2.8) / 2.8, z = x0 + L * u * 1.15, lit = z > x ? clamp(1 - (z - x) / (0.3 * L), 0, 1) : 0;
      c.save(); c.beginPath(); c.rect(x0, y - r, L, 2 * r); c.clip(); for (let i = -4; i <= 4; i++) path(c, [[x0, y + i * 6], [x, y + i * 6]], "rgba(120,220,80,.4)", 2);
      c.globalCompositeOperation = "lighter"; if (z < x) for (let i = 0; i < 26; i++) electron(c, z + 13 * Math.cos(i * 2.4) * Math.sqrt(i / 26), y + 25 * Math.sin(i * 2.4) * Math.sqrt(i / 26), 4.5);
      c.restore(); path(c, [[x - 18, y + r], [x + 18, y - r]], `rgba(220,235,225,${0.65 + 0.35 * lit})`, 5);
      if (lit) { c.save(); c.globalAlpha = lit; c.globalCompositeOperation = "lighter"; c.translate(x, y); c.rotate(-0.24); c.scale(0.4, 1); electron(c, 0, 0, 30); c.restore(); }
      // the camera under it
      c.fillStyle = css("--steel"); c.beginPath(); c.roundRect(x - 26, y + r + 34, 52, 32, 5); c.fill(); c.fillRect(x - 9, y + r + 22, 18, 14); dot(c, x, y + r + 50, 8, "#101213"); text(c, "camera", x + 36, y + r + 56, { px: 16 }); text(c, "crystal plate", x + 26, y - r - 16, { px: 16, align: x > x0 + 0.7 * L ? "right" : "left" });
      for (const q of [-7, 7]) path(c, [[x + q, y + r + 20], [x + q * 1.6, y + r * 0.4]], `rgba(150,240,100,${0.2 + 0.6 * lit})`, 2);
    } },
};

function parts() {
  const tabs = [...document.querySelectorAll("#names button")], names = tabs.map((b) => b.dataset.part), order = [0, 1, 2, 3, 2, 1, 0];
  let on = "gun", since = 0, free = !calm, over = false;
  const knobs = {};
  for (const n of names) {
    const p = PARTS[n], xs = p.xs = p.stops(), i = $(`turn-${n}`); i.max = xs.length - 1; i.value = p.start; i.closest(".turn").style.setProperty("--c", `var(${p.color})`);
    knobs[n] = control(`turn-${n}`, (v) => p.say(xs[v])); knobs[n].touch = () => { free = false; mark(); };
  }
  for (const b of tabs) b.style.setProperty("--c", `var(${PARTS[b.dataset.part].color})`);
  const mark = () => { const p = PARTS[on], v = knobs[on].v, far = p.over === -1 ? null : p.over === -2 ? Math.abs(v - 2) === 2 : v > p.over || (p.over === 6 && v === 6); const e = $(`part-${on}`); e.querySelector(".over").classList.toggle("now", far === true); e.querySelector(".up").classList.toggle("now", far === false && v !== p.start); };
  const choose = (n, focus) => { on = n; since = 0; for (const b of tabs) { const y = b.dataset.part === n; b.setAttribute("aria-selected", String(y)); b.tabIndex = y ? 0 : -1; if (y && focus) b.focus(); } for (const e of document.querySelectorAll("#cards article")) e.classList.toggle("on", e.dataset.part === n); mark(); again(); };
  tabs.forEach((b, i) => { b.addEventListener("click", () => { free = false; choose(b.dataset.part); }); b.addEventListener("keydown", (ev) => { const s = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (s) { ev.preventDefault(); free = false; choose(names[(i + s + names.length) % names.length], true); } }); });
  $("bench").addEventListener("pointerenter", () => { over = true; }); $("bench").addEventListener("pointerleave", () => { over = false; });
  const at = shelf(() => a);
  // the machine at the top, and a line from each name to its part
  act($("strip"), (t, dt, me) => {
    if (!me.resized && me.on === on) return; me.on = on;
    const m = size($("strip-machine")), l = new Line(d, m.w, m.h, -0.3, 18.1, 0.24), e = PARTS[on]; l.draw(m.c);
    const q = size($("strip-lead")); if (!q.w) return;
    tabs.forEach((b, i) => { const x = l.px(d.positions[b.dataset.at]), X = (i + 0.5) * q.w / 6, y = b.dataset.part === on, k = i < 1 ? 16 : i === 1 ? 26 : 20; path(q.c, [[x, 2], [x, k], [X, k], [X, q.h - 4]], y ? css(e.color) : css("--edge"), y ? 4 : 1.5); });
  });
  const a = act($("bench"), (t, dt) => {
    const p = PARTS[on], k = knobs[on], n = p.xs.length;
    since += dt;
    if (free && !over) { if (since > 9.5) { k.set(p.start); choose(names[(names.indexOf(on) + 1) % names.length]); return; } }
    if (free) { const s = clamp(Math.floor((since - 1.2) / 1.05), 0, 99), up = n - 1 - p.start, seq = [...Array.from({ length: up + 1 }, (_, i) => p.start + i), ...Array.from({ length: n + 3 }, (_, i) => Math.max(0, n - 1 - i))]; const was = k.v; k.set(seq[Math.min(s, seq.length - 1)]); if (was !== k.v) mark(); }
    const { c, w, h } = size($("toy")), small = w < 560, R = small ? Math.min(w * 0.19, 74) : Math.min(h * 0.33, w * 0.17), X = w - R - 6, y = h * (small ? 0.46 : 0.47), x1 = X - R - (small ? 14 : 34), r = small ? 52 : h * 0.2, g = { x0: 2, x1, y, r, R, X, h, top: 0 }, v = p.xs[k.v];
    if (on !== "four-pole-magnet") tube(c, g.x0, x1, y, r);
    const own = p.toy(c, g, v, t);
    if (own) { text(c, own[0], X, y + R + 28, { px: small ? 18 : 22, bold: true, align: "center" }); text(c, own[1], Math.min(X, w - 4 - (small ? 62 : 80)), y + R + 50, { px: small ? 14 : 16, color: css("--ink-2"), align: "center" }); } else {
      const s = at(...p.spot(v)); plate(c, s, X, y, R);
      if (s) { const [, , , , sx, sy] = s.stats, one = Math.abs(sx / sy - 1) < 0.03; text(c, one ? `${num(sx, 2)} mm` : `${num(sx, 1)} by ${num(sy, 1)} mm`, X, y + R + 28, { px: small ? 17 : 22, bold: true, align: "center" }); text(c, small ? "rms size" : "rms size, computed", X, y + R + 50, { px: small ? 14 : 16, color: css("--ink-2"), align: "center" }); }
    }
    const says = on === "cavity" ? "Left: a sketch. Right: how much energy the electrons have." : `Left: a sketch. In the round window: the real computed beam on the ${p.caption || (on === "screen" ? "chosen screen" : "last screen")}.`;
    if ($("toy-says").textContent !== says) $("toy-says").textContent = says;
  });
  choose("gun");
}

// --- 4: sizes true to scale, the wave, the hundred

function sizes() {
  const wide = (v) => 22 * (16000 / 22) ** (v / 1000), out = control("out", (v) => { const m = wide(v); return m < 1000 ? `${num(m)} m across` : `${num(m / 1000, 1)} km across`; });
  act($("size"), (t) => {
    if (out.free) { const u = t % 18; out.set(1000 * (u < 1.6 ? 0 : u < 9 ? ease((u - 1.6) / 7.4) : u < 13 ? 1 : 1 - ease(Math.min(1, (u - 13) / 5)))); }
    const { c, w, h } = size($("zoom")), m = wide(out.v), k = w / m, f = out.v / 1000, small = w < 500, fs = small ? 15 : 17, x0 = 0.07 * w, base = mix(h * 0.6, h * 0.86, ease(f)), light = document.documentElement.dataset.mode === "light", ink = css("--ink"), dim = css("--ink-2"), X = (v) => x0 + v * k;
    c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 6); c.clip(); c.fillStyle = light ? "#d5dbdf" : "#1b1a18"; c.fillRect(0, 0, w, h);
    // the paper: squares of 1, 10, 100 m, 1 km
    for (const q of [1, 10, 100, 1000]) { const p = q * k, a = clamp((p - 9) / 24, 0, 1) * clamp((w * 1.2 - p) / w, 0, 1); if (!a) continue; c.globalAlpha = a * (light ? 0.75 : 0.5); c.strokeStyle = light ? "#b3bcc2" : "#3b3834"; c.lineWidth = 1; c.beginPath(); for (let x = x0 % p; x < w; x += p) { c.moveTo(x, 0); c.lineTo(x, h); } for (let y = base % p; y < h; y += p) { c.moveTo(0, y); c.lineTo(w, y); } c.stroke(); }
    const seen = (n) => clamp((n * k / w - 0.04) / 0.06, 0, 1) * clamp((w * 1.7 - n * k) / (w * 0.6), 0, 1), say = (s, x, y, o = {}) => text(c, s, x, y, { px: fs, bold: true, ...o });
    // the ring near Geneva, its tunnel as a tube
    if ((c.globalAlpha = seen(8594))) { const R = 4297 * k, cx = X(3500) + R, cy = base + 26 - R; for (const [q, col] of [[9, "#4c5155"], [6, "#8b9196"], [2, "#eef2f4"]]) { c.strokeStyle = col; c.lineWidth = q; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke(); } c.globalAlpha *= clamp((m - 9000) / 3000, 0, 1); say("the largest: a ring at CERN", cx, cy - 4, { align: "center" }); text(c, "27 km round", cx, cy + 20, { px: fs, color: dim, align: "center" }); }
    // the straight one in California, copper
    if ((c.globalAlpha = seen(3200))) { const W = 3200 * k, y = base + 16; c.fillStyle = shade(c, y, y + 9, "#f3b283", "#c36f3a", "#6b3417"); c.beginPath(); c.roundRect(x0, y, W, 9, 2); c.fill(); if (m > 2300) { say(small ? "SLAC, 3.2 km" : "a straight one at SLAC, 3.2 km", x0, y + 30); } }
    if ((c.globalAlpha = seen(105))) { const W = 105 * k, H = 68 * k, y = base - 34 - H; c.fillStyle = light ? "#a9c0ac" : "#223026"; c.fillRect(x0, y, W, H); for (let i = 1; i < 12; i += 2) { c.fillStyle = light ? "rgba(255,255,255,.14)" : "rgba(255,255,255,.035)"; c.fillRect(x0 + i * W / 12, y, W / 12, H); } c.strokeStyle = light ? "#fff" : "#b9c4bb"; c.lineWidth = Math.max(1, 0.25 * k); c.beginPath(); c.rect(x0, y, W, H); c.moveTo(x0 + W / 2, y); c.lineTo(x0 + W / 2, y + H); c.moveTo(x0 + W / 2 + 9.15 * k, y + H / 2); c.arc(x0 + W / 2, y + H / 2, 9.15 * k, 0, TAU); for (const q of [0, 1]) c.rect(x0 + q * (W - 16.5 * k), y + H / 2 - 20.15 * k, 16.5 * k, 40.3 * k); c.stroke(); c.globalAlpha *= clamp((1500 - m) / 600, 0, 1); say("a football pitch, 105 m", x0, y - 10); }
    c.globalAlpha = 1;
    // this line: the machine itself, then a line of its length, never thinner than one can see
    const L = 17.8 * k, H = clamp(3.6 * k, 0, 104), near = clamp((90 - m) / 45, 0, 1);
    if (near) { c.globalAlpha = near; const l = new Line(d, L, Math.max(H, 10), 0, 17.8, 0.21); c.save(); c.translate(x0, base - 14 - H); c.beginPath(); c.rect(0, 0, L, H); c.clip(); l.draw(c); const g = c.createLinearGradient(0, l.y - 0.2 * l.ph, 0, l.y + 0.2 * l.ph); g.addColorStop(0, "rgba(120,220,80,0)"); g.addColorStop(0.5, "rgba(190,250,140,.95)"); g.addColorStop(1, "rgba(120,220,80,0)"); c.fillStyle = g; c.fillRect(0, l.y - 0.2 * l.ph, L, 0.4 * l.ph); c.restore(); person(c, X(18.75), base - 14, 1.75 * k); c.globalAlpha = 1; }
    c.fillStyle = light ? "#1c7427" : GLOW; c.fillRect(x0, base - 8, Math.max(4, L), 6); if (L < 12) { c.strokeStyle = light ? "#1c7427" : GLOW; c.lineWidth = 2; c.beginPath(); c.arc(x0 + 2, base - 5, 11, 0, TAU); c.stroke(); }
    say(m < 1500 ? "this beamline, 18 m" : "this beamline", L < 12 ? x0 + 20 : x0, m < 900 ? base + 22 : base - 14);
    c.restore();
  });
}

// Two bunches in a narrow tube, the camera flying along: the first leaves a field behind it, the second sits where that
// field pushes. Below: the length each way needs for the same energy, 30 MeV: 300 MeV a metre here, 9.7 in this line's
// cavities (8.97 MeV in 0.923 m)
function wake() {
  const GAIN = 30, fly = control("ride", (v) => `${num(v)} cm`);
  act($("wake"), (t) => {
    if (fly.free) { const u = t % 13; fly.set(u < 3 ? 0 : Math.min(10, (u - 3) * 1.25)); }
    const { c, w, h } = size($("water")), light = document.documentElement.dataset.mode === "light", small = w < 500, ink = css("--ink"), dim = css("--ink-2"), v = fly.free ? clamp(((t % 13) - 3) * 1.25, 0, 10) : fly.v, got = v / 10, fs = small ? 14.5 : 17, first = fly.free ? ease(clamp((t % 13) / 0.9, 0, 1)) : 1, trail = fly.free ? ease(clamp(((t % 13) - 0.7) / 1.1, 0, 1)) : 1, second = fly.free ? ease(clamp(((t % 13) - 1.7) / 1.2, 0, 1)) : 1;
    // the tube: a narrow copper one with fine ribs, cut open; the ribs run past
    const y = h * 0.165, r = h * 0.105, wall = h * 0.058, a = w * 0.745, b = a - w * 0.31, run = (t * 260) % 22;
    c.save(); c.beginPath(); c.roundRect(0, y - r - wall, w, 2 * (r + wall), 5); c.clip();
    c.fillStyle = shade(c, y - r - wall, y + r + wall, "#f3b283", "#a55a2c", "#4a210d", "#8a4823", "#6b3417"); c.fillRect(0, y - r - wall, w, 2 * (r + wall));
    c.fillStyle = "#050706"; c.fillRect(0, y - r, w, 2 * r); c.fillStyle = "#1c0c05"; for (let x = -22 + 22 - run; x < w + 22; x += 22) for (const q of [y - r - wall * 0.5, y + r - 1]) { c.beginPath(); c.roundRect(x, q, 14, wall * 0.5 + 1, 3); c.fill(); }
    // the push behind the first bunch: a glow that begins behind it, is strongest where the second flies, and fades
    if (trail) { const l = a - w * 0.62 * trail, f = c.createLinearGradient(l, 0, a, 0); f.addColorStop(0, "rgba(255,170,90,0)"); f.addColorStop(clamp((b - l) / (a - l), 0.02, 0.98), "rgba(255,170,90,.8)"); f.addColorStop(1, "rgba(255,170,90,.04)"); c.fillStyle = f; c.fillRect(l, y - r, a - l, 2 * r); for (let i = 0; i < 9; i++) { const x = a - w * 0.62 + i * w * 0.066, k = Math.exp(-(((x - b) / (w * 0.15)) ** 2)) * trail; if (k > 0.12 && x > l) for (const o of [-0.62, 0.62]) { c.globalAlpha = k; arrow(c, x - 15, y + o * r, x + 15, y + o * r, "#fff1df", 3); c.globalAlpha = 1; } } }
    c.globalCompositeOperation = "lighter"; const swarm = (x, n, rx, ry, e) => { for (let i = 0; i < n; i++) { const f = Math.sqrt((i + 0.5) / n), q = i * 2.39996; electron(c, x + rx * f * Math.cos(q), y + ry * f * Math.sin(q), e); } };
    swarm(mix(-60, a, first), small ? 40 : 64, w * 0.028, r * 0.62, small ? 3 : 4.2); if (second) swarm(mix(-60, b, second), 7, w * 0.012, r * 0.2, small ? 3 : 4); c.restore();
    // what each electron has: the first pays, the second collects
    const Y = y + r + wall + (small ? 26 : 32), W = w * 0.25, bar = (x, name, e, max, col, alpha, sign) => { c.globalAlpha = alpha; text(c, name, x, Y, { px: fs, bold: true, align: "center" }); c.fillStyle = css("--slot"); c.fillRect(x - W / 2, Y + 10, W, 14); c.fillStyle = col; c.fillRect(x - W / 2, Y + 10, W * e / max, 14); text(c, sign, x, Y + 45, { px: fs, color: dim, align: "center" }); c.globalAlpha = 1; };
    bar(a, "first bunch, dense", 1 - 0.3 * got, 1, css("--steel"), first, got > 0.02 ? "loses energy" : "full of energy"); bar(b, "second, small", 0.12 + 0.88 * got, 1, css("--glow"), second, got > 0.02 ? "gains energy" : "just beginning");
    // the same gain, two lengths, one scale
    const y1 = h * 0.64, y2 = h * 0.88, L = 3.09, k = (w - 4) / L, cm = v / 100, E = cm * 300;
    text(c, small ? "10 cm behind a dense bunch" : "In the wake of a dense bunch: 10 cm", 0, y1 - 14, { px: fs, bold: true }); text(c, small ? "3 m in this line's cavities" : "In cavities like this line's: 3 metres, for the same energy", 0, y2 - 31, { px: fs, bold: true });
    c.fillStyle = shade(c, y1 - 5, y1 + 17, "#f3b283", "#a55a2c", "#6b3417"); c.fillRect(0, y1 - 5, 0.1 * k, 22); c.fillStyle = "#050706"; c.fillRect(0, y1 + 2, 0.1 * k, 8); c.fillStyle = GLOW; c.fillRect(0, y1 + 3, cm * k, 6);
    for (let i = 0; i < 3; i++) { const x = i * L / 3 * k + 2, q = L / 3 * k - 5; for (const dn of [0, 1]) part(c, "cavity", x + q / 2, dn ? y2 + 17 : y2 + 1, q, 22, !!dn); }
    c.fillStyle = "#050706"; c.fillRect(0, y2 + 1, w, 16); c.fillStyle = GLOW; c.fillRect(0, y2 + 6, E / 9.72 * k, 6);
    text(c, `+${num(E)} MeV`, w, y1 + 11, { px: small ? 18 : 22, bold: true, align: "right" });
  });
}

function hundred() { for (const f of document.querySelectorAll("#hundred figure")) { const n = Number(f.style.getPropertyValue("--n")), e = f.querySelector(".dots"); for (let i = 0; i < n; i++) { const o = document.createElement("i"); if (n === 15 && i === n - 1) o.className = "giant"; e.append(o); } } }

// --- 5: one setting, two machines: above the real one, below it the same line as numbers, place under place

function twin() {
  const xs = axis("SolM_current"), feed = control("feed", (v) => `${num(xs[v])} A`), at = shelf(() => a); let beam = null, asked = null;
  const a = act($("twin"), (t) => {
    if (feed.free) { const o = [3, 4, 5, 6, 5, 4, 3, 2, 1, 2]; feed.set(o[Math.floor(t / 1.6) % o.length]); }
    const { c, w, h } = size($("both")), small = w < 700, ink = css("--ink"), dim = css("--ink-2"), blue = css("--solenoid"), s = at({ SolM_current: xs[feed.v] }, "YAG7", 13), light = document.documentElement.dataset.mode === "light";
    if (asked !== feed.v) { const k = asked = feed.v; Runs.beam(Runs.find({ SolM_current: xs[k] })).then((b) => { if (asked === k) { beam = b; a.stale = true; } }); }
    const R = small ? 46 : Math.min(74, h * 0.18), x0 = small ? 0 : w * 0.31, x1 = w - 2 * R - (small ? 16 : 44), W = x1 - x0, H = small ? 96 : h * 0.36, y1 = small ? 28 : 34, y2 = h - H - (small ? 46 : 12), q = w - R - 4;
    text(c, "The real machine", x0, y1 - 12, { px: small ? 18 : 20, bold: true }); text(c, "Its computer copy", x0, y2 - 12, { px: small ? 18 : 20, bold: true });
    if (!small) {
      // one cable, two ends; what is sent runs along it
      const m = [w * 0.235, h / 2 + 10], e = [[x0 - 6, y1 + H / 2], [x0 - 6, y2 + H / 2]], k = [w * 0.275, 0];
      for (const p of e) { path(c, [m, [k[0], m[1]], [k[0], p[1]], p], light ? "#123a80" : "#1b3c80", 8); path(c, [m, [k[0], m[1]], [k[0], p[1]], p], blue, 4); const l = [k[0] - m[0], Math.abs(p[1] - m[1]), p[0] - k[0]], f = (t * 0.75 % 1) * (l[0] + l[1] + l[2]); dot(c, f < l[0] ? m[0] + f : f < l[0] + l[1] ? k[0] : k[0] + f - l[0] - l[1], f < l[0] ? m[1] : f < l[0] + l[1] ? m[1] + Math.sign(p[1] - m[1]) * (f - l[0]) : p[1], 6, light ? "#fff" : "#dce9ff"); }
    }
    const l = new Line(d, W, H, -0.4, 18.1, 0.22);
    c.save(); c.translate(x0, y1); c.beginPath(); c.rect(0, 0, W, H); c.clip(); l.draw(c); const g = c.createLinearGradient(0, l.y - 9, 0, l.y + 9); g.addColorStop(0, "rgba(120,220,80,0)"); g.addColorStop(0.5, "rgba(170,245,120,.6)"); g.addColorStop(1, "rgba(120,220,80,0)"); c.fillStyle = g; c.fillRect(l.px(0), l.y - 9, l.px(17.79) - l.px(0), 18); c.restore();
    plate(c, null, q, y1 + H / 2, R); for (const [i, v] of ["its pictures", "stay with the", "laboratory"].entries()) text(c, v, q, y1 + H / 2 - 13 + i * (small ? 16 : 20), { px: small ? 12.5 : 16, color: "#cdd4d0", align: "center" });
    // the copy: every part as an outline at its place, and the computed size of the beam
    c.save(); c.translate(x0, y2); c.fillStyle = "#060b0a"; c.beginPath(); c.roundRect(-1, -4, W + 2, H + 8, 5); c.fill(); c.strokeStyle = css("--steel"); c.lineWidth = 2; c.stroke(); c.beginPath(); c.rect(0, -3, W, H + 6); c.clip();
    c.strokeStyle = "rgba(130,180,160,.16)"; c.lineWidth = 1; c.beginPath(); for (let i = 0; i <= 18; i++) { c.moveTo(l.px(i), -4); c.lineTo(l.px(i), H + 4); } for (let i = 0; i <= 6; i++) { c.moveTo(0, i * H / 6); c.lineTo(W, i * H / 6); } c.stroke();
    c.strokeStyle = "rgba(200,225,215,.75)"; c.lineWidth = 1.5; c.beginPath(); for (const y of [l.top, H - l.top]) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke();
    const COL = { cavity: "#e39a63", solenoid: "#7fb0ff", quadrupole: "#ff8d7c", corrector: "#ffd65c" };
    for (const e of d.elements) { const x = l.px(e.z_m), b = Math.max(l.px(e.width_m) - l.px(0), small ? 3 : 6), k = l.m * { cavity: 0.74, solenoid: 0.94, quadrupole: 0.94, corrector: 0.42 }[e.kind]; c.lineWidth = 1.5; if (e.kind === "screen") { c.strokeStyle = "rgba(200,225,215,.4)"; c.beginPath(); c.moveTo(x, l.top); c.lineTo(x, H - l.top); c.stroke(); continue; } c.strokeStyle = COL[e.kind]; for (const y of [l.top - k, H - l.top]) c.strokeRect(x - b / 2, y, b, k); }
    if (beam) { const p = []; for (const z of [beam.z1, beam.z2]) for (let i = 0; i < z.z.length; i += 2) p.push([l.px(z.z[i]), Math.min(2 * z.rms_x_mm[i] * l.mm, l.ph / 2)]); c.beginPath(); p.forEach(([x, r], i) => (i ? c.lineTo(x, l.y - r) : c.moveTo(x, l.y - r))); for (const [x, r] of [...p].reverse()) c.lineTo(x, l.y + r); c.closePath(); c.fillStyle = "rgba(140,230,90,.22)"; c.fill(); c.strokeStyle = GLOW; c.lineWidth = 2; c.stroke(); }
    c.restore();
    plate(c, s, q, y2 + H / 2, R); if (s) { if (small) text(c, `computed: ${num(s.stats[4], 2)} mm`, w, y2 + H / 2 + R + 20, { px: 15, bold: true, align: "right" }); else text(c, `computed spot, ${num(s.stats[4], 2)} mm`, q + R, y2 - 12, { px: 18, color: dim, align: "right" }); }
  });
}

// --- 6: the door

function door() {
  const at = shelf(() => a), xs = axis("SolM_current");
  const a = act($("try"), (t) => {
    const { c, w } = size($("door")), u = Math.floor(t / 1.3) % 8, k = calm ? 3 : [3, 3, 4, 5, 5, 6, 5, 4][u], s = at({ SolM_current: xs[k] }, "YAG7", 9.5), R = w / 2, mm = R / 9.5;
    c.save(); c.beginPath(); c.arc(R, R, R, 0, TAU); c.clip(); c.fillStyle = "#040605"; c.fillRect(0, 0, w, w); if (s) c.drawImage(s.picture, 0, 0, w, w);
    // the mark to get under: 1 mm rms, drawn as twice that, where a round even spot ends
    c.strokeStyle = "#fff"; c.lineWidth = 2; c.setLineDash([7, 7]); c.beginPath(); c.arc(R, R, 2 * mm, 0, TAU); c.stroke(); c.setLineDash([]); text(c, "get inside this ring", R, R + 6.6 * mm, { px: 17, bold: true, align: "center", color: "#fff" });
    c.restore();
  });
}

async function init() {
  hundred();
  $("still").addEventListener("click", () => { moving = !moving; $("still").textContent = moving ? "Pause all motion" : "Start the motion"; again(); });
  if (calm) $("still").textContent = "Start the motion";
  document.addEventListener("mode", again);
  Runs.root = "./";
  d = await Runs.open();
  if (document.fonts) await Promise.race([Promise.all([document.fonts.load("600 16px Barlow"), document.fonts.load("16px Barlow")]), new Promise((ok) => setTimeout(ok, 1500))]);
  for (const f of [film, push, parts, sizes, wake, twin, door]) try { await f(); } catch (e) { console.error(f.name, e); }
  requestAnimationFrame(tick);
}
init().catch((e) => { const p = document.createElement("p"); p.textContent = `The pictures could not load their stored results. ${e.message}`; $("film").querySelector(".say").append(p); });
