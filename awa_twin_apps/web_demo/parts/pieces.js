// The page's drawings: each piece on its stage with its names and a ruler beside it, what a wrong setting does to the
// stored beam, the three magnets under one handle, and the shelf.
import * as T from "../beam3d/three.js";
import { Stage, possible } from "./stage.js";
import { piece } from "../models/models.js";
import { machineView, which } from "../machine-view.js";

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// A steel ruler 20 cm long standing upright, its lower end's middle at (x, y) [px], `k` pixels for a metre: a line each
// centimetre, a number at 10 and 20
export function ruler(g, x, y, k) {
  const l = 0.2 * k, w = Math.max(9, 0.03 * k), n = Math.max(1, Math.ceil(3 / (0.01 * k))), f = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  f.addColorStop(0, "#aab2b8"); f.addColorStop(0.4, "#e9edef"); f.addColorStop(1, "#8f989e");
  g.save(); g.fillStyle = f; g.fillRect(x - w / 2, y - l, w, l); g.fillStyle = "#15181a";
  for (let i = n; i < 20; i += n) g.fillRect(x - w / 2, y - i * 0.01 * k - 0.5, w * (i % 10 === 0 ? 0.75 : i % 5 === 0 ? 0.55 : 0.32), 1);
  g.restore();
}

// Names with a line to the place they mean: [text, node, x, y, z (m, in the model), side, "cut": only when open, height\n// of the name as a part of the picture]
const NAMES = {
  "steering-magnet": [["iron bar", "iron_top", -0.02, 0.079, -0.03, -1], ["copper wire", "coil_front", 0.02, 0.03, 0.09, 1], ["beam pipe", null, 0.18, 0.02, 0.01, 1]],
  quadrupole: [["iron frame, in two halves", "frame_top", -0.05, 0.13, 0.06, -1], ["pole with a curved face", "pole_top_front", 0.084, 0.05, 0.05, 1], ["copper wire", "coil_bottom_front", 0.09, -0.06, 0.07, 1]],
  solenoid: [["cooling water", "fittings", -0.055, 0.2, -0.1, -1], ["iron drum", "shell_whole", -0.05, 0.13, 0.05, -1], ["beam pipe", null, 0.2, 0.02, 0.01, 1], ["hollow copper", "coils_cut", 0.03, 0.08, 0.04, 1, "cut"]],
  gun: [["copper body", "body_whole", -0.06, 0.11, 0.06, -1], ["cathode", "cathode", -0.105, 0.012, 0, -1, "cut"], ["radio wave comes in", "feed", 0.022, 0.05, -0.236, 1], ["beam and laser light", null, 0.155, 0, 0, 1]],
  cavity: [["cover", "cover", -0.05, 0.158, 0, -1], ["cooling water", "feed_and_feet", -0.22, -0.28, -0.165, -1], ["tuning stud", "body_whole", 0.231, -0.062, 0.117, 1], ["cell", "body_cut", 0, 0.05, 0.03, 1, "cut"]],
  screen: [["moves the plate", "mover", -0.03, 0.3, 0, -1], ["glowing plate", "plate", 0, 0.01, 0.01, -1, "cut"], ["mirror", "plate", 0.032, -0.02, 0.01, 1, "cut"], ["camera", "camera", 0.05, 0.02, 0.33, 1]],
  pump: [["empty pipe", "pipe", -0.1, 0.15, 0.015, -1, "", 0.12], ["magnet", "magnet_front", -0.1, -0.16, 0.09, -1, "", 0.66], ["titanium plate", "plate_front", 0.1, -0.05, 0.03, 1, "cut", 0.5], ["short tubes", "comb", 0.093, -0.074, 0.015, 1, "cut", 0.34]],
  klystron: [["catches the electrons", "fins", -0.1, 0.8, 0.07, -1, "", 0.1], ["coil", "coil_whole", -0.2, 0, 0.09, -1, "", 0.47], ["wave goes out", "wave_out", 0.52, 0.32, 0.05, 1, "", 0.24], ["even stream", "beam", 0, -0.36, 0.01, -1, "cut", 0.64], ["bunches", "beam", 0, 0.05, 0.01, 1, "cut", 0.56], ["cavity", "tube_cut", 0.05, 0.16, -0.02, 1, "cut", 0.45], ["start", "tank", 0.2, -0.75, 0.15, 1, "", 0.82]],
  "gun-solenoids": [["pushes back", "bucking_whole", -0.065, 0.26, 0.05, -1], ["the gun sits in here", null, 0.11, 0.05, -0.08, 1], ["focuses", "focusing_whole", 0.111, 0.05, 0.19, 1], ["aluminium cradle", "cradle", -0.08, -0.22, 0.2, -1]],
};

// The same for the real pieces: [text, x along the beam from the piece's middle, y, z towards the viewer from the beam (m), side, "cut" or "shut": only then]
const REAL = {
  "steering-magnet": [["iron frame", -0.03, 0.078, -0.03, -1], ["copper wire", 0.03, -0.045, 0.02, 1], ["beam pipe", 0.13, 0.015, 0.02, 1]],
  quadrupole: [["iron ring", -0.04, 0.17, -0.03, -1], ["coil around a pole", 0.09, 0.075, 0.075, 1], ["beam pipe", 0.19, 0.01, 0.02, 1]],
  solenoid: [["iron drum", -0.05, 0.19, -0.03, -1], ["cooling water", 0.09, 0.1, 0.1, 1], ["beam pipe", 0.19, 0.03, 0.04, 1], ["hollow copper", -0.02, 0.13, 0, -1, "cut"]],
  "gun-solenoids": [["pushes back", -0.17, 0.27, 0.05, -1], ["focuses", 0.0, 0.29, 0.03, 1], ["SolM, one more lens", 0.22, 0.15, 0.03, 1], ["aluminium cradle", -0.08, -0.2, 0.27, -1]],
  gun: [["copper body", 0.0, 0.11, 0.05, 1], ["cathode", -0.105, 0, 0, -1, "cut"], ["cell", -0.02, 0.05, -0.03, 1, "cut"]],
  cavity: [["cover", -0.1, 0.165, -0.03, -1], ["copper body", 0.42, 0.1, 0.07, 1], ["cell", 0, 0.03, -0.03, -1, "cut"]],
  screen: [["moves the plate", 0, 0.5, 0, 1], ["glass window", -0.01, 0, 0.13, -1, "shut"], ["steel cross", 0.06, 0, 0.05, 1]],
};

function names(stage, g, k) {
  const c = stage.canvas, w = c.clientWidth, h = c.clientHeight, v = stage.view, a = v.az * Math.PI / 180, b = v.el * Math.PI / 180, d = stage.size() / 2 / Math.tan(12 * Math.PI / 180), q = stage.scale();
  g.save(); g.scale(k, k);
  if (stage.home.ruler && !window.bare) { const [x, y] = stage.home.ruler; ruler(g, w * x, h * y, q); g.fillStyle = css("--ink-2"); g.font = "400 16px Barlow, sans-serif"; g.textAlign = "center"; g.fillText("20 cm", w * x, h * y + 19); }
  g.font = `600 ${w < 500 ? 14 : 17}px Barlow, sans-serif`; g.lineWidth = 1.5; const row = { "-1": 26, 1: 26 };
  const turn = Direction.say(-1, 1); // the picture is turned with the machine (../direction.js), and the names stand on the other side
  const real = Boolean(stage.real), list = real ? (REAL[stage.name] || []).map(([t, x, y, z, side, only]) => [t, null, x, y - stage.real.mid.y, z, side, only]) : NAMES[stage.name] || [], cut = real ? stage.sawn > 0.5 : stage.cut;
  for (const [text, node, x, y, z, way, only, at] of list) {
    const side = way * turn;
    if (window.bare || (only && (only === "cut") !== cut)) continue;
    const e = node && stage.model.children.find((n) => n.name === node), p = e ? [x + e.position.x, y + e.position.y, z + e.position.z] : [x, y, z];
    const sx = p[0] * Math.cos(a) - p[2] * Math.sin(a), f = p[0] * Math.sin(a) + p[2] * Math.cos(a), sy = p[1] * Math.cos(b) - f * Math.sin(b), near = d / (d - (p[1] * Math.sin(b) + f * Math.cos(b)));
    const px = w / 2 + turn * sx * q * near, py = h / 2 - sy * q * near, tx = side < 0 ? 4 : w - 4, ty = at ? h * at : row[side]; if (!at) row[side] += 30;
    const t = g.measureText(text).width; g.strokeStyle = g.fillStyle = css("--ink"); g.textAlign = side < 0 ? "left" : "right"; g.fillText(text, tx, ty);
    const sxt = side < 0 ? tx + t + 7 : tx - t - 7; g.beginPath(); g.moveTo(sxt, ty - 5); g.lineTo(px, py); g.stroke(); g.beginPath(); g.arc(px, py, 3.5, 0, 7); g.fill();
  }
  g.restore();
}

function stages() {
  for (const f of $$(".stage")) {
    const c = $("canvas", f), s = new Stage(c, f.dataset.model, JSON.parse(f.dataset.view), names); f.stage = s;
    // a piece that is not on view has no width yet
    if (innerWidth <= 860) { s.view.size *= 1.12; s.home.size = s.view.size; }
    // the real piece is the standard; one that is not on the line, or that is just taken apart, is the drawing
    const button = $("[data-do]", f), row = document.createElement("div"), can = f.dataset.model !== "pump" && f.dataset.model !== "klystron";
    row.className = "acts"; f.append(row); if (button) row.append(button);
    let real = null, view = null, sawn = null, shows = can ? which() : "simple";
    const dress = () => { const r = shows === "real"; f.classList.toggle("is-real", r); if (button) { button.hidden = r && !can; if (r) { button.textContent = "Take it apart as a drawing"; button.className = "btn plain"; } else { button.className = "btn main"; button.textContent = button.getAttribute("aria-pressed") === "true" ? button.dataset.on : button.dataset.off; } } if (sawn) sawn.hidden = !r; };
    const draw = async (id) => {
      await new Promise((ok) => setTimeout(ok)); // the button first says what it is now
      if (id === "real") { real ||= await (await import("./real.js")).real(f.dataset.model); s.show(real); } else { await s.load(); s.show(null); }
      shows = id; dress(); f.classList.add("ready");
    };
    if (can) {
      sawn = Object.assign(document.createElement("button"), { type: "button", className: "btn main", textContent: "Cut it open" }); sawn.setAttribute("aria-pressed", "false"); row.prepend(sawn);
      sawn.addEventListener("click", () => { const on = sawn.getAttribute("aria-pressed") !== "true"; sawn.setAttribute("aria-pressed", String(on)); sawn.textContent = on ? "Close it" : "Cut it open"; s.saw(on ? 1 : 0); });
      // taken apart there is only the drawing: this one picture changes over, and back when it is put together
      button?.addEventListener("click", async () => {
        const on = button.getAttribute("aria-pressed") !== "true";
        if (on && shows === "real") { s.back = true; await draw("simple"); } else if (!on && s.back) { s.back = false; await draw(which()); }
      });
    } else row.append(Object.assign(document.createElement("p"), { textContent: "Of this piece there is only our drawing." }));
    dress();
    // a piece is fetched when the visitor comes near it
    s.near.then(async () => {
      try { await draw(shows); } catch (x) { console.warn(x.message); if (shows === "real") await draw("simple").catch((y) => console.warn(y.message)); }
      if (can) { view = machineView(row, { shows, change: (id) => { s.back = false; if (button) { button.setAttribute("aria-pressed", "false"); s.open(false); s.apart(0); } return draw(id); } }); void view; }
    });
    const r = $("input", f); r?.addEventListener("input", () => { if (f.dataset.how === "cut") s.open(r.value > 50); else s.apart(r.value / 100); });
    for (const b of $$("[data-do]", f)) b.addEventListener("click", () => {
      const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on);
      if (b.dataset.do !== "apart") s.open(on); if (b.dataset.do !== "cut") s.apart(on ? 1 : 0);
      b.textContent = on ? b.dataset.on : b.dataset.off;
    });
  }
}

// --- the stored beam on a screen: how many electrons at each place, as light

function spot(c, x, y, half) {
  const n = 110, a = new Float32Array(n * n), s = 1.5 * Math.max(1, 2.2 / half), r = Math.ceil(s * 2.6);
  for (let i = 0; i < x.length; i++) { const u = (x[i] / half + 1) * n / 2, v = (1 - y[i] / half) * n / 2; for (let p = Math.floor(v) - r; p <= v + r; p++) for (let q = Math.floor(u) - r; q <= u + r; q++) if (p >= 0 && q >= 0 && p < n && q < n) a[p * n + q] += Math.exp(-((p + 0.5 - v) ** 2 + (q + 0.5 - u) ** 2) / 2 / s / s); }
  const top = a.reduce((m, v) => Math.max(m, v), 1e-9), g0 = document.createElement("canvas"); g0.width = g0.height = n;
  const g = g0.getContext("2d"), d = g.createImageData(n, n);
  a.forEach((v, i) => { const t = (v / top) ** 0.6; d.data.set([255 * Math.min(1, 0.02 + 0.95 * t ** 3), 255 * (0.025 + 0.95 * t ** 1.05), 255 * (0.02 + 0.85 * t ** 3.4), 255], i * 4); });
  g.putImageData(d, 0, 0); const k = Math.min(2, devicePixelRatio || 1), w = c.clientWidth; c.width = c.height = Math.round(w * k); const h = c.getContext("2d"); h.scale(k, k); h.imageSmoothingQuality = "high"; h.drawImage(g0, 0, 0, w, w);
  h.strokeStyle = "rgba(255,255,255,.55)"; h.lineWidth = 1; h.beginPath(); h.moveTo(w / 2 - 7, w / 2); h.lineTo(w / 2 + 7, w / 2); h.moveTo(w / 2, w / 2 - 7); h.lineTo(w / 2, w / 2 + 7); h.stroke();
}

async function off() {
  await Runs.open(); const v = Runs.axes(), exact = (q) => Object.fromEntries(Object.entries(q).map(([k, x]) => [k, v[k].reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a))]));
  const see = new IntersectionObserver((es) => es.filter((e) => e.isIntersecting).forEach(async ({ target: c }) => { see.unobserve(c); const at = Runs.find(exact(JSON.parse(c.dataset.run))), b = await Runs.beam(at), p = b.screens[c.dataset.screen]; const d = () => spot(c, p.x, p.y, Number(c.dataset.half)); d(); new ResizeObserver(d).observe(c); }), { rootMargin: "300px" });
  $$("canvas[data-run]").forEach((c) => see.observe(c));
}

// --- three magnets, one handle. mm; the electrons fly out of the picture towards the viewer: x right, y up.
// Steering: DT8, 0.3 T mm at full, seen at YAG7. Quadrupole: DQ4, K1 = 1 at full, at YAG7. Solenoid: SolM at 490 A, 8.7 MeV.
// K1 is counted for 60 MeV/c, as zone2_source.py does: 1 per m2 is 0.20014 T/m, and the beam of 45.1 MeV/c feels 1.33.
const BR = 0.15046, KINDS = {
  steering: { path: (x, y, s, t) => [x - 0.3 * s / BR * 5.8 * t, y], field: (x, y, s) => [0, -3.49 * s], says: (s) => (s ? "The whole beam moves over. Its shape stays." : "No current: the beam goes straight on.") },
  quadrupole: { path: (x, y, s, t) => [x * (1 - 0.94 * s * t), y * (1 + 0.94 * s * t)], field: (x, y, s) => [-0.20014 * s * y, -0.20014 * s * x], says: (s) => (s ? `The middle stays. The beam gets ${s > 0 ? "narrow and tall" : "wide and flat"}.` : "No current: the beam goes straight on.") },
  solenoid: { path: (x, y, s, t) => { const r = 1 - 0.72 * s * s * t, a = 0.64 * s * t; return [r * (x * Math.cos(a) - y * Math.sin(a)), r * (x * Math.sin(a) + y * Math.cos(a))]; }, field: (x, y, s) => [0, 0, 319 * s], says: (s) => (s ? "It turns, and closes in from all sides." : "No current: the beam goes straight on.") },
};
const HALF = 40, dots = []; { let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647; while (dots.length < 130) { const a = Math.sqrt(-2 * Math.log(r())) * 3.6, b = r() * 6.2832; if (a < 11) dots.push([a * Math.cos(b), a * Math.sin(b)]); } }

function compare() {
  const root = $("#compare"), range = $("#strength"), cs = $$("canvas[data-kind]", root), e = { x: 9, y: 6 }; let run = false, t0 = 0;
  const draw = (now) => {
    const s = range.value / 100, t = calm.matches ? 1 : Math.min(1, ((now - t0) % 3600) / 2300), soft = t * t * (3 - 2 * t), K = devicePixelRatio > 1 ? 2 : 1;
    const C = Object.fromEntries(["ink", "ink-2", "edge", "glow", "field", "iron", "slot", "copper", "room"].map((n) => [n, css(`--${n}`)]));
    for (const c of cs) {
      const kind = KINDS[c.dataset.kind], w = c.clientWidth, k = w / 2 / HALF, g = c.getContext("2d"); if (c.width !== w * K) c.width = c.height = w * K;
      g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, w, w); g.translate(w / 2, w / 2); g.scale(k, -k); g.lineCap = "round";
      shade[c.dataset.kind](g, C, Math.abs(s)); IRON[c.dataset.kind](g, C, s); lines[c.dataset.kind](g, C, s);
      // the pipe's edge, then the push at each place
      g.lineWidth = 0.7; g.strokeStyle = C.edge; g.beginPath(); g.arc(0, 0, 21.5, 0, 7); g.stroke();
      for (let r = 0; r <= 17; r += 8.5) for (let a = 0; a < (r ? r * 0.94 : 1); a++) { const b = r ? a * 2 * Math.PI / Math.round(r * 0.94) : 0, x = r * Math.cos(b), y = r * Math.sin(b), q = kind.path(x, y, s, c.dataset.kind === "solenoid" ? 0.3 : 0.5); arrow(g, x, y, q[0] - x, q[1] - y, C.ink, 0.55); }
      g.globalAlpha = 0.9; g.fillStyle = C.glow; for (const [x, y] of dots) { const p = kind.path(x, y, s, soft); if (Math.hypot(...p) > 21) continue; g.beginPath(); g.arc(p[0], p[1], 0.62, 0, 7); g.fill(); } g.globalAlpha = 1;
      // the electron of the visitor's own: where it was put, its way, where it ends
      g.strokeStyle = C.ink; g.lineWidth = 0.9; g.beginPath(); for (let i = 0; i <= 24; i++) { const p = kind.path(e.x, e.y, s, i / 24); i ? g.lineTo(...p) : g.moveTo(...p); } g.stroke();
      const p = kind.path(e.x, e.y, s, soft); g.fillStyle = C.room; g.lineWidth = 0.7; g.beginPath(); g.arc(e.x, e.y, 1.7, 0, 7); g.fill(); g.stroke(); g.fillStyle = C.ink; g.beginPath(); g.arc(p[0], p[1], 1.8, 0, 7); g.fill();
      const f = c.closest("figure"), b = Math.hypot(...kind.field(e.x, e.y, s)), says = kind.says(s), num = `Field at your electron: ${b < 0.005 ? "none" : b > 20 ? `${Math.round(b)} mT` : `${b.toFixed(b < 1 ? 2 : 1)} mT`}${b > 0.05 ? `, ${Number((b / 0.05).toPrecision(2)).toLocaleString("en")} times the Earth's` : ""}`;
      if ($(".says", f).textContent !== says) $(".says", f).textContent = says; if ($(".num", f).textContent !== num) $(".num", f).textContent = num;
    }
    $("#strength-now").textContent = `${range.value > 0 ? "+" : range.value < 0 ? "−" : ""}${Math.abs(range.value)} %`;
    if (run && !calm.matches) requestAnimationFrame(draw);
  };
  const again = () => { if (!run || calm.matches) requestAnimationFrame(draw); };
  range.addEventListener("input", again); document.addEventListener("mode", again);
  for (const c of cs) {
    const put = (ev) => { const b = c.getBoundingClientRect(); let x = ((ev.clientX - b.left) / b.width * 2 - 1) * HALF, y = (1 - (ev.clientY - b.top) / b.height * 2) * HALF; const r = Math.hypot(x, y); if (r > 15) { x *= 15 / r; y *= 15 / r; } e.x = x; e.y = y; again(); };
    c.addEventListener("pointerdown", (ev) => { c.setPointerCapture(ev.pointerId); put(ev); }); c.addEventListener("pointermove", (ev) => { if (c.hasPointerCapture(ev.pointerId)) put(ev); });
    c.addEventListener("keydown", (ev) => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key]; if (!m || Math.hypot(e.x + m[0], e.y + m[1]) > 15) return; ev.preventDefault(); e.x += m[0]; e.y += m[1]; again(); });
  }
  new IntersectionObserver((es) => { run = es[es.length - 1].isIntersecting; if (run) { t0 = performance.now(); requestAnimationFrame(draw); } }).observe(root);
}

function arrow(g, x, y, dx, dy, color, w) {
  const l = Math.hypot(dx, dy); if (l < 0.5) return; const u = dx / l, v = dy / l, h = Math.min(2.2, l * 0.6); g.strokeStyle = g.fillStyle = color; g.lineWidth = w; g.globalAlpha = 0.85;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx - u * h * 0.7, y + dy - v * h * 0.7); g.stroke(); g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx - u * h - v * h * 0.5, y + dy - v * h + u * h * 0.5); g.lineTo(x + dx - u * h + v * h * 0.5, y + dy - v * h - u * h * 0.5); g.fill(); g.globalAlpha = 1;
}
// Iron and wire in the cut (drawn closer to the pipe than they are). The current comes out where there is a dot, goes in at a cross
const wire = (g, C, x, y, sign) => { g.fillStyle = C.copper; g.beginPath(); g.arc(x, y, 1.7, 0, 7); g.fill(); g.strokeStyle = g.fillStyle = C.room; g.lineWidth = 0.55; g.beginPath(); if (sign > 0) { g.arc(x, y, 0.6, 0, 7); g.fill(); } else if (sign < 0) { g.moveTo(x - 0.8, y - 0.8); g.lineTo(x + 0.8, y + 0.8); g.moveTo(x - 0.8, y + 0.8); g.lineTo(x + 0.8, y - 0.8); g.stroke(); } };
const IRON = {
  steering(g, C, s) {
    g.fillStyle = C.iron; g.beginPath(); g.rect(-39, -39, 78, 78); g.rect(-32, 32, 64, -64); g.fill("evenodd");
    // the bars at the sides carry the wire that pushes left and right: field up in the bar is down in the gap
    for (const q of [-1, 1]) for (let i = -5; i <= 5; i++) wire(g, C, q * 29.6, i * 4.1, q * Math.sign(s));
  },
  quadrupole(g, C, s) {
    g.fillStyle = C.iron; g.beginPath(); g.rect(-39.5, -39.5, 79, 79); g.rect(-35, 35, 70, -70); g.fill("evenodd");
    for (let i = 0; i < 4; i++) {
      g.save(); g.rotate(Math.PI / 4 + i * Math.PI / 2); g.fillStyle = C.iron; g.beginPath(); for (let p = -11; p <= 11; p++) { const x = Math.sqrt(23 * 23 + p * p); p > -11 ? g.lineTo(x, p) : g.moveTo(x, p); } g.lineTo(31, 6.5); g.lineTo(52, 6.5); g.lineTo(52, -6.5); g.lineTo(31, -6.5); g.fill();
      for (const q of [-1, 1]) for (let j = 0; j < 3; j++) wire(g, C, 32.6 + j * 4, q * 8.8, q * (i % 2 ? 1 : -1) * Math.sign(s)); g.restore();
    }
  },
  solenoid(g, C) { for (const [r, w, c] of [[37.5, 3, C.iron], [31, 9.5, C.copper]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.strokeStyle = C.room; g.lineWidth = 0.35; for (const r of [27.9, 29.5, 31, 32.6, 34.2]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } },
};
// The stronger the field, the deeper its colour
const shade = {
  steering(g, C, a) { g.fillStyle = C.field; g.globalAlpha = 0.3 * a; g.fillRect(-28, -32, 56, 64); g.globalAlpha = 1; },
  quadrupole(g, C, a) { const r = g.createRadialGradient(0, 0, 0, 0, 0, 34); r.addColorStop(0, "transparent"); r.addColorStop(1, C.field); g.fillStyle = r; g.globalAlpha = 0.42 * a; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); g.globalAlpha = 1; },
  solenoid(g, C, a) { g.fillStyle = C.field; g.globalAlpha = 0.3 * a; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill(); g.globalAlpha = 1; },
};
const lines = {
  steering(g, C, s) { const n = Math.round(Math.abs(s) * 5); for (let i = -n; i <= n; i++) if (s) { const x = i * 25 / Math.max(1, n + 0.5); field(g, C, [[x, 32], [x, -32]], s); } },
  quadrupole(g, C, s) { const n = Math.round(Math.abs(s) * 6); for (let q = 0; q < 4; q++) for (let i = 1; i <= n; i++) { const c = 25 * Math.sqrt((i - 0.4) / n), p = []; for (let y = -30; y <= 30; y++) { const x = Math.hypot(c, y), u = Math.PI / 2 * q; if (Math.abs(x * x - y * y) && x * Math.abs(y) < 23 * 23 / 2) p.push([x * Math.cos(u) - y * Math.sin(u), x * Math.sin(u) + y * Math.cos(u)]); } field(g, C, p, q % 2 ? -s : -s, q % 2); } },
  solenoid(g, C, s) { const a = Math.abs(s); if (!a) return; g.strokeStyle = g.fillStyle = C.field; g.lineWidth = 0.55; const r = 0.6 + 1.2 * a; for (let x = -20; x <= 20; x += 8) for (let y = -20; y <= 20; y += 8) if (Math.hypot(x, y) < 25) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); if (s > 0) { g.arc(x, y, r * 0.35, 0, 7); g.fill(); } else { const q = r * 0.7; g.moveTo(x - q, y - q); g.lineTo(x + q, y + q); g.moveTo(x - q, y + q); g.lineTo(x + q, y - q); g.stroke(); } } },
};
// A field line through `p`; its arrow says which way, for the sign `s`
function field(g, C, p, s, back) {
  g.strokeStyle = C.field; g.lineWidth = 0.75; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke();
  const m = Math.floor(p.length / 2), a = p[Math.max(0, m - 1)], b = p[m], d = ((s < 0) !== Boolean(back)) ? -1 : 1, u = (b[0] - a[0]), v = (b[1] - a[1]), l = Math.hypot(u, v) || 1, x = p.length === 2 ? a[0] : b[0], y = p.length === 2 ? (d < 0 ? 24 : 21) * 1 : b[1], ux = u / l * d, uy = v / l * d;
  g.fillStyle = C.field; g.beginPath(); g.moveTo(x + ux * 1.6, y + uy * 1.6); g.lineTo(x - ux * 1.3 - uy * 1.3, y - uy * 1.3 + ux * 1.3); g.lineTo(x - ux * 1.3 + uy * 1.3, y - uy * 1.3 - ux * 1.3); g.fill();
}

// --- the shelf: everything at one scale, from a ruler to the longest magnet of the LHC
const SHELF = [
  ["steering magnet", 0.086, "steering-magnet"], ["four-pole magnet", 0.168, "quadrupole"], ["focusing coil", 0.2, "solenoid"], ["measuring staff", 0.3, null], ["cavity", 0.923, "cavity"],
  ["hospital linac's tube", 0.32, 0.05, "away"], ["light source's quadrupole", 0.484, 0.1, "away"], ["LHC dipole", 15, 0.3, "away"],
];
async function shelf() {
  const c = $("#shelf canvas"), range = $("#back"); if (!c) return;
  const s = new Stage(c, "shelf", { az: 0, el: 7, size: 1 }, (st, g, k) => {
    const w = c.clientWidth, q = st.scale(); g.save(); g.scale(k, k); g.textAlign = "center"; const last = [-1e9, -1e9];
    for (const [name, l, , , x] of SHELF) { const px = w / 2 + (x - st.cx) * q; if (px < 10 || px > w - 10) continue; const small = Math.max(name.length * 8.2, 96); const low = last.findIndex((e) => px - small / 2 > e); if (low < 0 || px - small / 2 < 0) continue; last[low] = px + small / 2 + 10; const y = c.clientHeight * 0.8 + 26 + low * 44; if (small > l * q + 120 && px > w - small / 2) continue; g.fillStyle = css("--ink"); g.font = "600 17px Barlow, sans-serif"; g.fillText(name, px, y); g.fillStyle = css("--ink-2"); g.font = "400 16px Barlow, sans-serif"; g.fillText(name === "measuring staff" ? "2 m tall" : name === "solenoid" ? "130 mm of field" : l < 1 ? `${Math.round(l * 1000)} mm long` : `${l} m long`, px, y + 19); }
    if (q > 260) { ruler(g, w / 2 + (0.02 - st.cx) * q, c.clientHeight * 0.8, q); }
    g.restore();
  });
  s.group = new T.Group(); s.turn = []; let x = 0.22;
  const mat = (color, metalness, roughness, more) => new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide, ...more });
  for (const it of SHELF) {
    const [name, l, m, look] = it, wide = Math.max(l, 0.3); x += wide / 2; it[4] = x; const h = new T.Group(); h.position.x = x; s.group.add(h);
    if (typeof m === "string") { const p = await piece(T, m, "../models/"); p.position.y = { "steering-magnet": 0.085, quadrupole: 0.165, solenoid: 0.19, cavity: 0.27 }[m]; p.rotation.y = m === "cavity" ? 0.12 : 0.75; h.add(p); s.turn.push(p); }
    else if (name === "measuring staff") for (let i = 0; i < 20; i++) { const p = new T.Mesh(new T.BoxGeometry(0.06, 0.1, 0.02), mat(i % 2 ? 0xf1f1ee : 0xb8322a, 0, 0.7)); p.position.y = 0.05 + i * 0.1; p.castShadow = true; h.add(p); }
    else { const p = new T.Mesh(new T.CylinderGeometry(m, m, l, 48), look === "away" ? mat(0x9aa0a5, 0, 0.9, { transparent: true, opacity: 0.45 }) : mat(0xd98d5f, 1, 0.35)); p.rotation.z = Math.PI / 2; p.position.y = m; p.castShadow = true; h.add(p); s.turn.push(h); }
    x += wide / 2 + (l > 1 ? 0.3 : 0.24);
  }
  const look = () => { const t = range.value / 100, a = c.clientWidth / c.clientHeight; s.view.size = Math.max(0.62 * Math.pow(24 / a / 0.62, t), 0.62); const half = s.view.size * a / 2; s.cx = half - 0.12; s.group.position.set(-s.cx, -s.view.size * 0.3, 0); s.view.el = 6; s.view.az = 0; };
  const draw = s.draw.bind(s); s.draw = (...a) => { if (!c.clientWidth) return; const d = s.view.az; if (d) for (const p of s.turn) p.rotation.y += d * Math.PI / -180; look(); draw(...a); };
  range.addEventListener("input", () => s.ask());
  // only now is it ready to be drawn
  s.model = { children: [] }; s.ask();
}

if (possible()) { stages(); shelf().catch((e) => console.warn(e.message)); } else document.documentElement.classList.add("flat");
compare(); off().catch((e) => console.warn(e.message));
document.documentElement.classList.add("live");
