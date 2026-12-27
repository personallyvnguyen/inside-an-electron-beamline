"use strict";

// The front page's experiments. Each is a canvas that runs while it is in view and shows itself off until it is
// touched; then it does what the visitor does. A beam on a screen is a stored run's (`runs.js`); what is called a
// sketch is drawn from the plain law it shows.

// --- 1: the machine. First a still, at once the film of the scene (index.html), and the scene itself (hero.js) when
// somebody points at it. Where the scene cannot run, or the machine is weak, the film goes on; who wants less motion
// or less data has the still until Play is pressed

const Hero = { it: null, asked: false, film: $("reel") };

function hero() {
  const c = navigator.connection, phone = Math.min(screen.width, screen.height) < 600;
  if (c?.saveData) moving = false; label(); Hold.want = enter; if (Hold.turned || Hold.on) return enter();
  // on a weak telephone or a very slow line only when the picture is pressed
  if (!/2g/.test(c?.effectiveType) && !(phone && (navigator.deviceMemory < 4 || navigator.hardwareConcurrency <= 4)) && moving) soon();
}
// The film is enough until somebody wants to turn it. The scene is made, in pieces, when the pointer moves on the page or the
// visitor has been still for 2 s, once the film is wholly here; at once when the picture is taken hold of (hold.js)
function soon() {
  if (Hero.waits) return; Hero.waits = true;
  const v = Hero.film, EV = ["scroll", "keydown", "pointerdown", "wheel"], begun = performance.now(); let last = begun, over = false;
  const still = () => { last = performance.now(); }, come = (e) => { if (e.pointerType !== "touch") over = true; };
  for (const n of EV) addEventListener(n, still, { passive: true }); addEventListener("pointermove", come, { passive: true });
  const watch = setInterval(() => {
    const now = performance.now(), here = scrollY < innerHeight / 2 && !document.hidden;
    if (!Hero.asked && !(moving && here && document.readyState === "complete" && (over || now - last > 2000) && (v.readyState > 3 || v.paused || v.networkState === 3 || now - begun > 15000))) return;
    clearInterval(watch); for (const n of EV) removeEventListener(n, still); removeEventListener("pointermove", come); enter();
  }, 200);
}
async function enter() {
  if (Hero.asked) return; Hero.asked = true;
  try {
    const { hero } = await import("./hero.js"); await new Promise((ok) => setTimeout(ok, 20));
    const it = Hero.it = await hero($("hall"), Runs), v = Hero.film; it.scene.on("lost", leave).on("weak", () => { if (!Hold.on && !Hold.turned) leave(); }).on("frame", () => { const w = it.scene.turned; $("film").classList.toggle("aside", Math.abs(w.az) + Math.abs(w.el) > 12); });
    it.seek(v.currentTime || 0); it.go(moving); $("film").classList.add("live"); Hold.begin(it);
    // while one fades into the other both show the same moment
    if (!v.paused) it.follow(() => v.currentTime); setTimeout(() => { it.follow(null); if (Hero.it) v.pause(); }, 900);
  } catch (e) { console.warn("the 3D picture:", e.message); leave(); }
}
function leave() { const it = Hero.it, v = Hero.film; if (it) { it.go(false); if (v.currentSrc) v.currentTime = it.t; } Hero.it = null; Hold.end(); $("film").classList.remove("live"); $("hands").classList.add("flat"); if (moving) v.play().catch(() => {}); setTimeout(() => it?.scene.stop(), 900); }
function motion() {
  const v = Hero.film; if (Hero.it) Hero.it.go(moving); else if (!moving) v.pause(); else { (v.currentSrc ? v.play() : reel()).catch(() => {}); if (!Hero.asked) soon(); }
}
function label() { $("film").classList.toggle("stands", !moving); $("still").textContent = moving ? "Pause" : "Play"; }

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
    if (!on) { c.strokeStyle = "rgba(4,6,5,.62)"; c.lineWidth = thick + 1; c.beginPath(); c.arc(X, Y, mid, 0, TAU); c.stroke(); }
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
  return a;
}

// the bar at the top: on the picture, then solid; and the small name once the large one is out of view
function bar() { const c = document.documentElement.classList; c.toggle("scrolled", scrollY > 8); c.toggle("past", $("film-title").getBoundingClientRect().bottom < 50); }

// Who points at "Try the simulator" most likely presses it: its files are fetched ahead
function ahead() {
  const pipe = document.querySelector("#film .pipe"); if (!pipe || navigator.connection?.saveData) return;
  const fetched = (href) => document.head.append(Object.assign(document.createElement("link"), { rel: "prefetch", href }));
  const go = async () => {
    for (const n of EV) pipe.removeEventListener(n, go);
    import("./beam3d/beam3d.js").then(() => import("./beam3d/hall.js")).catch(() => {});
    for (const f of ["line.json", "0.bin.gz", "0-1024.webp", "0-room.webp"]) fetched(new URL(f, new URL("real/line/", location.href)).href);
    // what the page itself names, by the names it has now
    const at = new URL("simulator/", location.href), page = new DOMParser().parseFromString(await (await fetch(at)).text(), "text/html");
    for (const l of page.querySelectorAll('link[rel~="modulepreload"], link[rel~="stylesheet"], link[rel~="preload"]')) fetched(new URL(l.getAttribute("href"), at).href);
  };
  const EV = ["pointerenter", "focus", "touchstart"]; for (const n of EV) pipe.addEventListener(n, go, { passive: true });
}

async function init() {
  ahead();
  bar(); addEventListener("scroll", bar, { passive: true }); addEventListener("resize", bar);
  $("still").addEventListener("click", () => { moving = !moving; motion(); label(); again(); });
  document.addEventListener("mode", () => { if (Hero.film.currentSrc && !Hero.it) reel().then(() => { if (!moving) Hero.film.pause(); }).catch(() => {}); });
  document.addEventListener("mode", again);
  // on a slow line the film goes first
  const v = Hero.film; if (moving && v.currentSrc && v.readyState < 3) await Promise.race([new Promise((ok) => v.addEventListener("playing", ok, { once: true })), new Promise((ok) => setTimeout(ok, 2500))]);
  Runs.root = "./";
  d = await Runs.open();
  hero();
  if (document.fonts) await Promise.race([Promise.all([document.fonts.load("600 16px Barlow"), document.fonts.load("16px Barlow")]), new Promise((ok) => setTimeout(ok, 1500))]);
  push();
  requestAnimationFrame(tick);
}
init().catch((e) => { const p = document.createElement("p"); p.textContent = `The pictures could not load their stored results. ${e.message}`; $("push").querySelector(".say").append(p); });
