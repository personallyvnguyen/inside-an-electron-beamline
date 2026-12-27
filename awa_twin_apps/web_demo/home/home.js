"use strict";

// The front page's experiments. Each is a canvas that runs while it is in view and shows itself off until it is
// touched; then it does what the visitor does. A beam on a screen is a stored run's (`runs.js`); what is called a
// sketch is drawn from the plain law it shows.

const $ = (id) => document.getElementById(id);
const TAU = 2 * Math.PI, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, ease = (f) => f * f * (3 - 2 * f);
const FLIGHT_S = 6.5, REST_S = 1.2, C = 299792458, GLOW = "#a2ec68";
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

// --- 1: the machine with its beam, and a bowling lane at the same scale

async function film() {
  const b = await Runs.beam(Runs.find({})), s = await look({}, "YAG7", 9.5, 640), light = new Light($("hall-light"), false);
  let line, threads, hit = -1;
  const a = act($("film"), (t) => {
    if (!line || a.resized) {
      const { c, w, h } = size($("hall-machine")); line = new Line(d, w, h, -0.5, 19.45); line.draw(c); for (const e of document.querySelectorAll("#tags span")) e.style.left = `${line.px(Number(e.dataset.z))}px`; threads = line.threads(b, w < 700 ? 240 : 420); lane(line);
      const e = $("last-spot"), n = Math.round(e.clientWidth * Math.min(2, devicePixelRatio || 1)); e.width = e.height = n; e.getContext("2d").drawImage(s.picture, 0, 0, n, n);
    }
    const u = calm ? 3 : t % (FLIGHT_S + REST_S), z = u / FLIGHT_S * line.end;
    light.draw({ points: line.bunch(b, z), threads, each: EACH, z0: z });
    const v = u >= FLIGHT_S ? 1 - (u - FLIGHT_S) / REST_S : 0, f = Math.round(v * 20) / 20;
    if (f !== hit) { hit = f; $("last-spot").style.filter = `brightness(${1 + 0.45 * f})`; $("last-spot").style.boxShadow = f ? `0 0 ${Math.round(46 * f)}px rgba(150,240,100,${0.6 * f})` : ""; }
  });
}

function lane(line) {
  const { c, w, h } = size($("lane")), m = line.px(1) - line.px(0), x = (z) => line.px(z), small = w < 700, ink = css("--ink"), dim = css("--ink-2"), y = h - (small ? 26 : 34);
  // the lane, seen from its side: boards, foul line, person 1.75 m, ball 21.6 cm, pins 38 cm
  c.fillStyle = shade(c, y, y + 9, "#d9a566", "#a8713a"); c.fillRect(x(0), y, x(18.29) - x(0) + 1, 9);
  c.fillStyle = css("--edge"); c.fillRect(0, y + 1, x(0) - 3, 8); c.fillRect(x(18.29) + 0.9 * m, y + 1, w, 8);
  c.fillStyle = "#a8713a"; c.fillRect(x(18.29), y + 1, 0.9 * m, 8);
  const H = 1.75 * m, px_ = x(0) + 0.35 * m;
  c.strokeStyle = ink; c.lineWidth = Math.max(2.5, 0.15 * m); c.lineCap = "round"; c.lineJoin = "round";
  dot(c, px_, y - H + 0.12 * m, 0.125 * m, ink);
  c.beginPath(); c.moveTo(px_, y - H + 0.38 * m); c.lineTo(px_ - 0.04 * m, y - 0.85 * m); c.stroke();
  c.lineWidth = Math.max(2, 0.12 * m); c.beginPath(); c.moveTo(px_ - 0.26 * m, y - 1); c.lineTo(px_ - 0.04 * m, y - 0.85 * m); c.lineTo(px_ + 0.24 * m, y - 0.46 * m); c.lineTo(px_ + 0.2 * m, y - 1); c.stroke();
  c.lineWidth = Math.max(1.6, 0.085 * m); c.beginPath(); c.moveTo(px_, y - H + 0.42 * m); c.lineTo(px_ + 0.3 * m, y - 1.05 * m); c.lineTo(px_ + 0.52 * m, y - 0.85 * m); c.stroke();
  dot(c, x(2.2), y - 0.108 * m, Math.max(2.5, 0.108 * m), css("--solenoid"));
  for (const k of [0, 0.26, 0.53, 0.79]) { const q = x(18.29 + k), p = 0.38 * m; c.fillStyle = "#f4f1ea"; c.strokeStyle = "#5b5f63"; c.lineWidth = 0.75; c.beginPath(); c.moveTo(q - 0.12 * p, y); c.bezierCurveTo(q - 0.27 * p, y - 0.5 * p, q - 0.02 * p, y - 0.6 * p, q - 0.12 * p, y - 0.88 * p); c.arc(q, y - 0.88 * p, 0.12 * p, Math.PI, 0); c.bezierCurveTo(q + 0.02 * p, y - 0.6 * p, q + 0.27 * p, y - 0.5 * p, q + 0.12 * p, y); c.closePath(); c.fill(); c.stroke(); if (!small) { c.strokeStyle = "#c22f22"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(q - 0.09 * p, y - 0.72 * p); c.lineTo(q + 0.09 * p, y - 0.72 * p); c.stroke(); } }
  for (let i = 0; i <= 18; i += small ? 6 : 3) text(c, i ? `${i} m` : "0", x(i), h - 6, { px: small ? 14 : 15, color: dim, align: "center" });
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
    for (let i = 0; i < 5; i++) { const r = mix(T + 8, coil, (i + 0.5) / 5); c.strokeStyle = shade(c, Y - r, Y + r, "#7fb0ff", "#2f62c4", "#1b3c80"); c.globalAlpha = 0.35 + 0.65 * on; c.lineWidth = (coil - T - 8) / 5 - 2.5; c.beginPath(); c.arc(X, Y, r, 0, TAU); c.stroke(); c.strokeStyle = "rgba(210,228,255,.4)"; c.lineWidth = 1.5; c.beginPath(); c.arc(X, Y, r + (coil - T - 8) / 10 - 4, -2.7, -0.45); c.stroke(); }
    c.globalAlpha = 1;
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

const PIPE = { solenoid: ["#7fb0ff", "#2f62c4", "#1b3c80"], corrector: ["#ffe07a", "#e0ab1d", "#7e5c08"], cavity: ["#f3b283", "#c36f3a", "#6b3417"] };
function tube(c, x0, x1, y, r) { c.fillStyle = shade(c, y - r, y + r, "#4b4f51", "#15181a", "#050706", "#050706", "#121415", "#33373a"); c.fillRect(x0, y - r, x1 - x0, 2 * r); for (const q of [y - r - 6, y + r]) { c.fillStyle = shade(c, q, q + 6, "#eef2f4", "#8b9196", "#4c5155"); c.fillRect(x0, q, x1 - x0, 6); } }
function block(c, kind, x, y, w, h) { c.fillStyle = shade(c, y, y + h, ...PIPE[kind]); c.beginPath(); c.roundRect(x, y, w, h, 4); c.fill(); }

const axis = (k) => Runs.axes()[k];
const PARTS = {
  gun: { color: "--glow", stops: () => axis("charge_pC"), start: 3, say: (v) => `${num(v)} pC`, over: 3, spot: (v) => [{ SolM_current: 280, charge_pC: v }, "YAG1", 19], caption: "first screen, weak lens",
    toy(c, g, v, t) {
      const { x0, x1, y, r } = g, n = Math.round(3 + v / 60), u = (t % 2.6) / 2.6, X = x0 + 26;
      block(c, "cavity", x0 + 10, y - r - 34, (x1 - x0) * 0.42, 34); block(c, "cavity", x0 + 10, y + r, (x1 - x0) * 0.42, 34);
      c.fillStyle = shade(c, y - r, y + r, "#eef2f4", "#8b9196", "#4c5155"); c.fillRect(x0, y - r, 16, 2 * r);
      // the flash of light, from the right, slanted, then what it knocks out
      if (u < 0.22) { const f = u / 0.22, a = [mix(x1, X, f), mix(y - r * 0.9, y, f)], b = [mix(x1, X, clamp(f - 0.18, 0, 1)), mix(y - r * 0.9, y, clamp(f - 0.18, 0, 1))]; path(c, [a, b], `rgba(190,170,255,${0.45 + v / 6000})`, 3 + v / 300); } else {
        const f = (u - 0.22) / 0.78, z = X + (x1 - X) * f ** 1.35 * 1.08, grow = 9 + (0.12 + 0.88 * v / 3000) * r * 0.72 * f;
        c.save(); c.beginPath(); c.rect(x0, y - r, x1 - x0, 2 * r); c.clip(); c.globalCompositeOperation = "lighter";
        for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / n); electron(c, z + 10 * Math.cos(i * 1.7) * q, y + q * grow * Math.sin(a), 4.5); }
        c.restore();
      }
      text(c, "metal plate", x0, y + r + 58, { px: 16 }); text(c, "laser flash", x1, y - r - 16, { px: 16, align: "right" });
    } },
  "focusing-magnet": { color: "--solenoid", stops: () => axis("SolM_current"), start: 3, say: (v) => `${num(v)} A`, over: 6, spot: (v) => [{ SolM_current: v }, "YAG7", 23],
    toy(c, g, v, t) {
      // a thin lens: 1/f grows with the current squared, and at 460 A the rays meet on the plate
      const { x0, x1, y, r } = g, L = x1 - x0, lens = x0 + 0.29 * L, s = 0.25, f = (1 / s + 1 / 0.71) * (v / 460) ** 2 - 1 / s;
      const w = 64, wind = (q) => { block(c, "solenoid", lens - w / 2, q, w, 44); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) dot(c, lens + (i - 2) * 12, q + 10 + j * 12, 3.6, i % 2 ? "#a9c8ff" : "#6f9ff2"); };
      wind(y - r - 48); wind(y + r + 6);
      c.save(); c.beginPath(); c.rect(x0, y - r, L, 2 * r); c.clip();
      const at = (k, x) => { const a = k * r * 0.62; return x < lens ? y + a * (0.02 + 0.98 * (x - (lens - s * L)) / (s * L)) : y + a * (1 - f * (x - lens) / L); };
      for (let i = -4; i <= 4; i++) { const k = i / 4; path(c, [[Math.max(x0, lens - s * L), at(k, Math.max(x0, lens - s * L))], [lens, at(k, lens)], [x1, at(k, x1)]], "rgba(120,220,80,.55)", 2); }
      c.globalCompositeOperation = "lighter"; const x = x0 + ((t * 0.42) % 1.1) * L; for (let i = 0; i < 34; i++) { const q = x + 13 * Math.cos(i * 2.4) * Math.sqrt(i / 34); if (q > x0 + 0.05 * L) electron(c, q, at(((i * 0.618) % 1) * 2 - 1, q), 4.5); }
      c.restore(); text(c, "ring of wire, cut open", lens - w / 2 - 6, y - r - 60, { px: 16 });
    } },
  cavity: { color: "--copper", stops: () => Array.from({ length: 9 }, (_, i) => (i - 4) * 45), start: 4, say: (v) => (v === 0 ? "right on time" : Math.abs(v) === 180 ? "half a wave off" : `${num(Math.abs(v) / 3.6)}% of a wave ${v < 0 ? "early" : "late"}`), over: -1,
    toy(c, g, v, t) {
      // neighbouring cells push opposite ways and swap in the time the bunch needs for one cell
      const { x0, x1, y, r } = g, n = 5, a = x0 + 0.1 * (x1 - x0), cell = 0.8 * (x1 - x0) / n, u = (t % 5) / 5 * 1.12, x = x0 + (x1 - x0) * u, p = (x - a) / cell - 0.5, h = r * 0.56;
      block(c, "cavity", a - 6, y - r - 44, n * cell + 12, 44); block(c, "cavity", a - 6, y + r, n * cell + 12, 44);
      for (let i = 0; i < n; i++) for (const s of [-1, 1]) { c.fillStyle = "#170a04"; c.beginPath(); const q = s < 0 ? y - r - 34 : y + r - 2; c.roundRect(a + i * cell + 7, q, cell - 14, 36, 8); c.fill(); }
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
      block(c, "corrector", m - 22, y - r - 30, 44, 24); block(c, "corrector", m - 22, y + r + 6, 44, 24); for (let i = 0; i < 5; i++) for (const q of [y - r - 28, y + r + 8]) { c.fillStyle = "rgba(60,40,0,.45)"; c.fillRect(m - 17 + i * 8, q, 2, 20); }
      const at = (x) => y + (x > m ? k * r * (x - m) / (x1 - m) : 0);
      path(c, [[x0, y], [x1, y]], "rgba(255,255,255,.35)", 1.5, [5, 6]);
      c.save(); c.beginPath(); c.rect(x0, y - r, L, 2 * r); c.clip(); for (let i = -3; i <= 3; i++) path(c, [[x0, y + i * 5], [m, y + i * 5], [x1, at(x1) + i * 5]], "rgba(120,220,80,.5)", 2);
      c.globalCompositeOperation = "lighter"; const x = x0 + ((t * 0.42) % 1.1) * L; for (let i = 0; i < 24; i++) { const q = x + 13 * Math.cos(i * 2.4) * Math.sqrt(i / 24); electron(c, q, at(q) + 17 * Math.sin(i * 2.4) * Math.sqrt(i / 24), 4.5); }
      c.restore(); if (v) arrow(c, m, y, m, y + Math.sign(v) * r * 0.62, "#ffe07a", 4); text(c, "seen from above", x0, y - r - 16, { px: 16 });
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
  const wide = (v) => 21 * (16000 / 21) ** (v / 1000), say = (v) => { const m = wide(v); return m < 1000 ? `${num(m)} m across` : `${num(m / 1000, 1)} km across`; }, out = control("out", say);
  const THINGS = [["This beamline", 17.8, "18 m"], ["A football pitch", 105, "105 m"], ["Straight accelerator, SLAC, California", 3200, "3.2 km"], ["Ring at CERN, Geneva", 8594, "27 km round"]];
  act($("size"), (t) => {
    if (out.free) { const u = t % 17; out.set(1000 * (u < 1 ? 0 : u < 8 ? ease((u - 1) / 7) : u < 11.5 ? 1 : 1 - ease(Math.min(1, (u - 11.5) / 4.5)))); }
    const { c, w, h } = size($("zoom")), m = wide(out.v), k = (w - 8) / m, ink = css("--ink"), dim = css("--ink-2"), base = h - 40, show = (n) => clamp((n * k / w - 0.035) / 0.05, 0, 1), small = w < 500, fs = small ? 15 : 17;
    // the map: everything starts at the same place
    const x0 = 4;
    const near = (n) => clamp((m - n * 0.34) / (n * 0.22), 0, 1);
    c.globalAlpha = show(8594) * near(8594) * 0.9; if (c.globalAlpha) { const R = 8594 / 2 * k, x0 = 4 + 3500 * k; c.strokeStyle = css("--steel"); c.lineWidth = 7; c.beginPath(); c.arc(x0 + R + 3, base - 12 - R, R, 0, TAU); c.stroke(); c.globalAlpha *= clamp((m - 9000) / 3000, 0, 1); text(c, THINGS[3][0], x0 + R + 3, base - 20 - R, { px: fs + 2, bold: true, align: "center" }); text(c, small ? "27 km round" : "27 km round, 100 m under ground", x0 + R + 3, base + 2 - R, { px: fs, color: dim, align: "center" }); }
    c.globalAlpha = show(3200) * near(3200) * 1; if (c.globalAlpha) { c.fillStyle = css("--copper"); c.fillRect(x0, base - 18, 3200 * k, 8); if (3200 * k < w * 1.2) { text(c, small ? "SLAC, 3.2 km" : "SLAC, California, 3.2 km", x0, base - 28, { px: fs, bold: true }); } }
    c.globalAlpha = show(105) * near(105) * clamp((3400 - m) / 1200, 0, 1); if (c.globalAlpha) { const W = 105 * k, H = 68 * k; c.fillStyle = document.documentElement.dataset.mode === "light" ? "#b9c4bb" : "#262c28"; c.fillRect(x0, base - 24 - H, W, H); c.strokeStyle = dim; c.lineWidth = 2; c.strokeRect(x0, base - 24 - H, W, H); c.beginPath(); c.moveTo(x0 + W / 2, base - 24 - H); c.lineTo(x0 + W / 2, base - 24); c.moveTo(x0 + W / 2 + 9.15 * k, base - 24 - H / 2); c.arc(x0 + W / 2, base - 24 - H / 2, 9.15 * k, 0, TAU); for (const s of [0, 1]) c.rect(x0 + s * (W - 16.5 * k), base - 24 - H / 2 - 20 * k, 16.5 * k, 40 * k); c.stroke(); if (W < w * 2.4) text(c, "football pitch, 105 m", x0 + W + 10 < w - 170 ? x0 + W + 10 : x0 + 10, x0 + W + 10 < w - 170 ? base - 34 : base - 34, { px: fs, bold: true }); }
    c.globalAlpha = 1;
    const L = Math.max(3, 17.8 * k), y = base - 12; if (m < 60) { c.globalAlpha = clamp((60 - m) / 25, 0, 1); person(c, x0 + 19 * k, y, k, ink); const l = new Line(d, 17.8 * k, Math.max(8, 1.1 * k * 1.6), 0, 17.8, 0.24); c.save(); c.translate(x0, y - 2.1 * k); c.beginPath(); c.rect(0, 0, 17.8 * k, l.h); c.clip(); l.draw(c); c.fillStyle = "rgba(162,236,104,.85)"; c.fillRect(0, l.y - 2, 17.8 * k, 4); c.restore(); c.globalAlpha = 1; }
    c.fillStyle = document.documentElement.dataset.mode === "light" ? "#1c7427" : GLOW; c.fillRect(x0, y, L, 7);
    text(c, m < 300 ? "this beamline, 18 m" : m < 1500 ? "this beamline" : "this beamline: the green speck", x0, base + 24, { px: fs, bold: true });
  });
}
function person(c, x, y, m, ink) { const H = 1.75 * m; dot(c, x, y - H + 0.12 * m, 0.125 * m, ink); c.strokeStyle = ink; c.lineWidth = Math.max(1, 0.17 * m); c.beginPath(); c.moveTo(x, y - H + 0.42 * m); c.lineTo(x, y - 0.85 * m); c.lineTo(x - 0.16 * m, y); c.moveTo(x, y - 0.85 * m); c.lineTo(x + 0.16 * m, y); c.stroke(); }

function wake() {
  // the wave behind the boat stands still beside it: y = cos(k s) at the distance s behind; who sits where it falls
  // towards the boat is pushed on. The same drawing below is the field behind the first bunch
  const push_ = (s) => Math.sin(TAU * s), where = (v) => 0.35 + v / 100 * 1.25, ride = control("ride", (v) => { const p = push_(where(v)); return p > 0.35 ? "pushed forward" : p < -0.35 ? "held back" : "hardly any push"; });
  let got = 0.5;
  act($("wake"), (t, dt) => {
    if (ride.free) ride.set(50 - 50 * Math.cos(t * 0.45));
    const { c, w, h } = size($("water")), light = document.documentElement.dataset.mode === "light", small = w < 500, s = where(ride.v), p = push_(s), lam = w * 0.36, boat = w * 0.8, y0 = h * 0.33, A = h * 0.085, ink = css("--ink"), X = boat - 10 - s * lam;
    got = clamp(got + p * dt * 0.35, 0.04, 1);
    const wave = (x) => { const q = (boat - 10 - x) / lam; return q < 0 ? y0 : y0 + A * Math.cos(TAU * q) * (1 - Math.exp(-q * 6)) * Math.exp(-q * 0.12); };
    c.beginPath(); c.moveTo(0, h * 0.5); for (let x = 0; x <= w; x += 4) c.lineTo(x, wave(x)); c.lineTo(w, h * 0.5); c.closePath(); c.fillStyle = shade(c, y0 - A, h * 0.5, light ? "#6d93ad" : "#35556a", light ? "#9db4c3" : "#17242d"); c.fill();
    c.strokeStyle = light ? "#fff" : "#a9c4d4"; c.lineWidth = 2.5; c.beginPath(); for (let x = 0; x <= w; x += 4) c.lineTo(x, wave(x)); c.stroke();
    for (let i = 0; i < 14; i++) { const x = ((i * 97 - t * 85) % w + w) % w, q = h * (0.42 + 0.055 * (i % 2)) ; path(c, [[x, q], [x + 26, q]], light ? "rgba(255,255,255,.7)" : "rgba(170,200,215,.3)", 2); }
    // the boat
    const by = y0 + 3 + 2 * Math.sin(t * 3), u = small ? 0.75 : 1; c.save(); c.translate(boat, by); c.scale(u, u); c.fillStyle = ink; c.beginPath(); c.moveTo(-26, -20); c.lineTo(104, -30); c.quadraticCurveTo(84, 6, 58, 8); c.lineTo(-20, 8); c.closePath(); c.fill(); c.strokeStyle = ink; c.lineWidth = 4; c.beginPath(); c.moveTo(24, -24); c.lineTo(38, -46); c.stroke(); dot(c, 6, -46, 8, ink); c.lineWidth = 10; c.beginPath(); c.moveTo(4, -34); c.lineTo(4, -24); c.stroke(); c.restore();
    // the surfer, on the slope
    const sl = Math.atan2(wave(X + 8) - wave(X - 8), 16), sy = wave(X), q = small ? 0.8 : 1.1; c.save(); c.translate(X, sy); c.rotate(sl); c.scale(q, q); c.strokeStyle = css("--copper-lit"); c.lineWidth = 6; c.beginPath(); c.moveTo(-26, -4); c.lineTo(28, -5); c.stroke(); c.strokeStyle = ink; c.lineWidth = 6; c.beginPath(); c.moveTo(-10, -9); c.lineTo(-7, -21); c.lineTo(0, -29); c.lineTo(11, -20); c.lineTo(12, -9); c.moveTo(0, -29); c.lineTo(4, -48); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(-15, -40); c.lineTo(3, -44); c.lineTo(21, -38); c.stroke(); dot(c, 7, -57, 6.5, ink); c.restore();
    const tell = (y, col) => { if (Math.abs(p) > 0.1) arrow(c, X, y, X + p * w * 0.12, y, col, 5); };
    tell(y0 - A - 62 * q, ink);
    // the pipe: the first bunch, its wake, the second bunch
    const Y = h * 0.76, r = h * 0.13; tube(c, 0, w, Y, r);
    for (let i = 0; i < 46; i++) { const z = boat - 26 - i * w / 58, k = (boat - 10 - z) / lam, E = push_(k) * (1 - Math.exp(-k * 6)); if (z < 6) break; for (const o of [-0.58, 0.58]) if (i % 2 === (o > 0 ? 1 : 0)) { const l = E * w * 0.021; if (Math.abs(l) > 2) arrow(c, z - l, Y + o * r, z + l, Y + o * r, E > 0 ? "#f0ab77" : "#7d8f9f", 2.5); } }
    c.globalCompositeOperation = "lighter"; for (let i = 0; i < 70; i++) { const f = Math.sqrt((i + 0.5) / 70), b = i * 2.39996; electron(c, boat + 12 + 22 * f * Math.cos(b), Y + r * 0.62 * f * Math.sin(b), 4.5); } for (let i = 0; i < 9; i++) { const f = Math.sqrt((i + 0.5) / 9), b = i * 2.39996; electron(c, X + 9 * f * Math.cos(b), Y + 9 * f * Math.sin(b), 4.5); } c.globalCompositeOperation = "source-over";
    path(c, [[X, sy + 8], [X, Y - r - 8]], css("--edge"), 1.5, [3, 6]);
    text(c, "first bunch", clamp(boat + 12, 0, w - 44), Y + r + 28, { px: small ? 15 : 17, bold: true, align: "center" }); text(c, "second bunch", clamp(X, 52, boat - 90), Y + r + 28, { px: small ? 15 : 17, bold: true, align: "center" });
  });
}

function hundred() { for (const f of document.querySelectorAll("#hundred figure")) { const n = Number(f.style.getPropertyValue("--n")), e = f.querySelector(".dots"); for (let i = 0; i < n; i++) { const o = document.createElement("i"); if (n === 15 && i === n - 1) o.className = "giant"; e.append(o); } } }

// --- 5: one setting, two machines

function twin() {
  const xs = axis("SolM_current"), feed = control("feed", (v) => `${num(xs[v])} A`), at = shelf(() => a);
  const a = act($("twin"), (t) => {
    if (feed.free) { const o = [3, 4, 5, 6, 5, 4, 3, 2, 1, 2]; feed.set(o[Math.floor(t / 1.5) % o.length]); }
    const { c, w, h } = size($("both")), small = w < 700, ink = css("--ink"), dim = css("--ink-2"), blue = css("--solenoid"), s = at({ SolM_current: xs[feed.v] }, "YAG7", 13);
    const box = small ? [[0, 26, w, 170], [0, 262, w, 170]] : [[0, 40, w * 0.36, h - 80], [w * 0.64, 40, w * 0.36, h - 80]], mid = [w / 2, h - 62];
    const [L, R] = box;
    text(c, "The real machine", L[0], L[1] - 12, { px: small ? 19 : 23, bold: true }); text(c, "The computer copy", R[0], R[1] - 12, { px: small ? 19 : 23, bold: true });
    // the settings go to both
    if (!small) { const y = h * 0.5; for (const [x, k] of [[L[0] + L[2], -1], [R[0], 1]]) { const p = [[mid[0], h - 112], [mid[0], y], [x, y]]; path(c, p, blue, 5); const f = (t * 0.7) % 1, l1 = h - 112 - y, l2 = Math.abs(x - mid[0]), q = f * (l1 + l2); dot(c, q < l1 ? mid[0] : mid[0] + k * (q - l1), q < l1 ? h - 112 - q : y, 7, ink); } text(c, "same setting", mid[0], y - 14, { px: 18, bold: true, align: "center" }); }
    // left: the line in its hall, and a camera picture we do not have
    const pr = Math.min(L[3] * 0.34, 78), lw = L[2] - 2 * pr - 26, l = new Line(d, lw, small ? 84 : 128, -0.3, 18.1, 0.24); c.save(); c.translate(L[0], L[1] + L[3] / 2 - l.h / 2); c.beginPath(); c.rect(0, 0, lw, l.h); c.clip(); l.draw(c); c.fillStyle = "rgba(140,230,90,.8)"; c.fillRect(0, l.y - 3, lw, 6); c.restore();
    c.fillStyle = css("--steel"); c.fillRect(L[0], L[1] + L[3] / 2 + l.h / 2 + 12, lw, 5); for (let i = 0; i < 4; i++) c.fillRect(L[0] + 14 + i * (lw - 34) / 3, L[1] + L[3] / 2 + l.h / 2 + 2, 6, small ? 20 : 34);
    const lx = L[0] + L[2] - pr - 4, ly = L[1] + L[3] / 2; plate(c, null, lx, ly, pr); text(c, "its pictures", lx, ly - 12, { px: small ? 14 : 16, color: "#d5dad5", align: "center" }); text(c, "stay with the", lx, ly + 7, { px: small ? 14 : 16, color: "#d5dad5", align: "center" }); text(c, "laboratory", lx, ly + 26, { px: small ? 14 : 16, color: "#d5dad5", align: "center" });
    // right: a screen with the same line as numbers, and the picture it works out
    const qx = R[0] + pr + 4, x0 = R[0] + 2 * pr + 28, sw = R[0] + R[2] - x0, sh = Math.min(R[3] * 0.72, sw * 0.66), sy = R[1] + R[3] / 2 - sh / 2 - 8; plate(c, s, qx, ly - L[1] + R[1], pr);
    c.fillStyle = css("--steel"); c.beginPath(); c.roundRect(x0, sy, sw, sh, 8); c.fill(); c.fillRect(x0 + sw / 2 - 22, sy + sh, 44, 18); c.fillRect(x0 + sw / 2 - 56, sy + sh + 16, 112, 7); c.fillStyle = "#060908"; c.fillRect(x0 + 8, sy + 8, sw - 16, sh - 16);
    const m = [x0 + 18, sy + sh / 2, sw - 36, sh / 2 - 22]; c.strokeStyle = "rgba(160,190,170,.35)"; c.lineWidth = 1; for (let i = 0; i <= 8; i++) { c.beginPath(); c.moveTo(m[0] + i * m[2] / 8, m[1] - m[3]); c.lineTo(m[0] + i * m[2] / 8, m[1] + m[3]); c.stroke(); } for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(m[0], m[1] + i * m[3] / 2); c.lineTo(m[0] + m[2], m[1] + i * m[3] / 2); c.stroke(); }
    const b = a.beam && a.beam.k === feed.v ? a.beam.b : null; if (!b) { const k = feed.v; Runs.beam(Runs.find({ SolM_current: xs[k] })).then((v) => { a.beam = { k, b: v }; a.stale = true; }); }
    const show = a.beam && a.beam.b; if (show) for (const g of [-2, 2]) { c.strokeStyle = GLOW; c.lineWidth = 2.5; c.beginPath(); for (const z of [show.z1, show.z2]) for (let i = 0; i < z.z.length; i += 2) c.lineTo(m[0] + z.z[i] / 17.8 * m[2], m[1] - clamp(g * z.rms_x_mm[i] / 24, -1, 1) * m[3]); c.stroke(); }
    if (s) text(c, `${num(s.stats[4], 2)} mm`, qx, ly - L[1] + R[1] + pr + 26, { px: small ? 18 : 21, bold: true, align: "center" }); text(c, "computed", qx, ly - L[1] + R[1] + pr + 46, { px: 16, color: dim, align: "center" });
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
  $("still").addEventListener("click", () => { moving = !moving; $("still").textContent = moving ? "Pause all motion" : "Let everything move"; again(); });
  if (calm) $("still").textContent = "Let everything move";
  document.addEventListener("mode", again);
  Runs.root = "./";
  d = await Runs.open();
  if (document.fonts) await Promise.race([Promise.all([document.fonts.load("600 16px Barlow"), document.fonts.load("16px Barlow")]), new Promise((ok) => setTimeout(ok, 1500))]);
  for (const f of [film, push, parts, sizes, wake, twin, door]) try { await f(); } catch (e) { console.error(f.name, e); }
  requestAnimationFrame(tick);
}
init().catch((e) => { const p = document.createElement("p"); p.textContent = `The pictures could not load their stored results. ${e.message}`; $("film").querySelector(".say").append(p); });
