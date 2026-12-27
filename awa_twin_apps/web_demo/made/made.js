"use strict";

// How it was made: a stored run on its way from the setting to the light, and the film's scene in layers.
// The drawing kit is stage.js, the scene beam3d/, the camera's flight film.js's own `pose()`.

// --- from a setting to a spot of light

const TOUR = [[460, 2000, 0, 0], [460, 2000, 1, 0], [460, 2000, 0, 0.15], [399.20458984375, 2000, 0, 0], [430, 1000, 0, 0], [460, 500, 0, 0]].map(([SolM_current, charge_pC, DQ4_K1, DT8_strength_x]) => ({ SolM_current, charge_pC, DQ4_K1, DT8_strength_x }));
const run = { i: 0, beam: null, spot: null, at: [0, 0] }, four = [];

async function choose(i) {
  const v = TOUR[i % TOUR.length], at = Runs.find(v), beam = await Runs.beam(at), spot = document.createElement("canvas"), s = Runs.stats(at, "YAG7");
  spot.width = spot.height = 300; drawGlow(spot, beam.screens.YAG7, 9.5, [s[4] || 1, s[5] || 1]);
  Object.assign(run, { i, beam, spot, at });
  $("which").textContent = `SolM ${num(v.SolM_current)} A, ${num(v.charge_pC)} pC, DQ4 ${num(v.DQ4_K1, 1)} /m², DT8 ${num(v.DT8_strength_x, 2)} T·mm`;
  for (const a of four) a.stale = true;
}

const PICTURES = {
  // seven currents times five charges of blocks, each five by five
  grid(c, w) {
    const cell = (w - 24) / 7, gap = cell / 6.4;
    for (let k = 0; k < Runs.index.stats2.length; k++) {
      const x0 = 12 + Math.floor(k / 5) * cell, y0 = (w - 5 * cell) / 2 + (4 - k % 5) * cell;
      for (let j = 0; j < 25; j++) {
        const on = k === run.at[0] && j === run.at[1], x = x0 + cell / 2 + (Math.floor(j / 5) - 2) * gap, y = y0 + cell / 2 + (2 - j % 5) * gap;
        if (on) { electron(c, x, y, 7); dot(c, x, y, 3.4, "#eaffd2"); } else dot(c, x, y, Math.max(0.9, w / 210), k === run.at[0] ? "#9aa39b" : "#586059");
      }
    }
  },
  // twice the rms width on both sides of the middle, along the line
  flight(c, w) {
    Direction.canvas(c, w);
    const X = (z) => 10 + z / 17.8 * (w - 20), Y = (mm) => w / 2 - mm * w / 26, up = [], down = [];
    for (const e of [run.beam.z1, run.beam.z2]) for (let i = 0; i < e.z.length; i++) { up.push([X(e.z[i]), Y(e.x_mm[i] + 2 * e.rms_x_mm[i])]); down.push([X(e.z[i]), Y(e.x_mm[i] - 2 * e.rms_x_mm[i])]); }
    c.fillStyle = "rgba(120,225,70,.22)"; c.beginPath(); [...up, ...down.reverse()].forEach(([x, y]) => c.lineTo(x, y)); c.fill();
    path(c, up, GLOW, 2); path(c, down, GLOW, 2);
    path(c, [[10, w - 28], [w - 10, w - 28]], "#8b9196", 1); text(c, "0", 10, w - 10, { color: "#c3bcb0" }); text(c, "17.8 m", w - 10, w - 10, { color: "#c3bcb0", align: "right" });
  },
  grains(c, w) {
    const s = run.beam.screens.YAG7, k = w / 2 / 9.5; c.fillStyle = "#d5dcd2";
    for (let i = 0; i < s.x.length; i++) c.fillRect(w / 2 + s.x[i] * k - 0.6, w / 2 - s.y[i] * k - 0.6, 1.3, 1.3);
  },
  spot(c, w) { c.drawImage(run.spot, 0, 0, w, w); },
};

// 1.65 degrees on a wave are hardly to be seen, so the piece of the wave is enlarged
function phase(c, w, h) {
  const X = (deg) => w / 2 + deg * w / 11, Y = (deg) => h * 0.62 - Math.sin((deg + 12) * Math.PI / 180) * h * 0.95 + h * 0.2, p = [];
  for (let a = -5.5; a <= 5.5; a += 0.1) p.push([X(a), Y(a)]);
  path(c, p, "#f0ab77", 3); const [a, b] = [-0.825, 0.825];
  for (const [q, s, y] of [[a, "right", -1], [b, "late", 1]]) { electron(c, X(q), Y(q), 9); path(c, [[X(q), Y(q) + y * 12], [X(q), Y(q) + y * 34]], "#c3bcb0", 1.5); text(c, s, X(q), Y(q) + (y < 0 ? -42 : 52), { color: "#f6f2ea", align: "center" }); }
}

// --- the film in layers

const film = { t: 31, on: false, layers: { places: true, shapes: true, lines: true, bunch: true, light: true }, real: false, touched: false };
const clock = $("time"), buttons = [...document.querySelectorAll("#layers button")];
const NAMES = ["Gun", "SolM", "L1", "L2", "L3", "L4", "L5", "L6", "YAG1", "YAG2", "YAG3", "YAG4", "DT8", "DQ4", "YAG5", "YAG7"];

function press(name, on) {
  film.layers[name] = on; for (const b of buttons) b.setAttribute("aria-pressed", film.layers[b.dataset.layer]);
  if (film.scene) { film.scene.renderer.shadowMap.needsUpdate = true; tone(); show(); }
}
// The lamps, the shadows, the glow and the blur, or one even light
function tone() {
  const s = film.scene; s.theme(document.documentElement.dataset.mode || "dark");
  if (!film.layers.light) s.tone = { ...s.tone, key: 0, fill: s.mode === "dark" ? 1.5 : 2.4, env: 0.35, bloom: 0 };
  s.blur = film.layers.light && film.blur;
}
function show() {
  const s = film.scene, f = film.film, l = film.layers; clock.value = film.t;
  const i = f.CHAPTERS.findLastIndex((c) => film.t >= c[0]); $("now").textContent = `${num(film.t)} s: ${f.CHAPTERS[i][1]}`;
  clock.setAttribute("aria-valuetext", $("now").textContent); above.stale = true;
  if (!s) return;
  const inserted = film.t > 60 ? "YAG7" : null; if (inserted !== s.inserted) s.screen(inserted);
  f.pose(s, film.t); if (!l.light) { s.power = 1; s.black = 0; s.sweep.intensity = s.flash.intensity = 0; }
  s.machine.all.visible = l.shapes; s.rule.visible = l.places;
  if (!l.bunch) for (const o of [s.halo, s.points, s.spots, s.tube, s.glow]) o.visible = false;
  else { s.points.visible = s.tube.visible = true; s.spots.visible = Boolean(s.inserted); }
  if (!l.lines) for (const o of s.lines.values()) o.visible = false;
  s.dirty = true; s.start(); names();
}
// A cross at each part's place, as long as the part
function names() {
  const { c, w, h } = size($("marks")), s = film.scene; if (!film.layers.places) return;
  const ink = css("--ink"), taken = [];
  for (const e of s.index.elements) {
    if (e.z_m < s.view.x - s.view.d * 2.2 || e.z_m > s.view.x + s.view.d * 2.2) continue;
    const at = s.project(e.z_m, 0, 0), a = s.project(e.z_m - e.width_m / 2, 0, 0), b = s.project(e.z_m + e.width_m / 2, 0, 0); if (!at || !a || !b) continue;
    path(c, [a, b], ink, 2); path(c, [[at[0], at[1] - 7], [at[0], at[1] + 7]], ink, 2);
    if (NAMES.includes(e.name) && at[0] > 24 && at[0] < w - 24 && at[1] > 30 && at[1] < h && !taken.some((x) => Math.abs(x - at[0]) < 52)) { taken.push(at[0]); c.lineWidth = 4; c.strokeStyle = css("--room"); c.font = "600 16px Barlow, sans-serif"; c.textAlign = "center"; c.strokeText(e.name, at[0], at[1] - 14); text(c, e.name, at[0], at[1] - 14, { align: "center", bold: true }); }
  }
}

// The machine from above and where the camera goes: x along the beam, down is towards the viewer
const none = { wide: 8, mode: "dark", index: { elements: [] }, sweep: { position: {} }, flash: {}, tube: { material: { uniforms: { k: {}, all: {} } } }, numbers: () => ({ x_mm: 0, y_mm: 0 }), at() {}, field() {}, look(v) { this.view = v; } };
function eye(t) { film.film.pose(none, t); const v = none.view, a = v.az * Math.PI / 180, r = v.d * Math.cos(v.el * Math.PI / 180); return [v.x + r * Math.sin(a), v.z + r * Math.cos(a), v.x, v.z]; }
function drawPath() {
  if (!film.film || !d) return;
  const { c, w, h } = size($("path")); Direction.canvas(c, w); const k = w / 24, X = (x) => (x + 3.6) * k, Y = (z) => 1.1 * k + z * k, ink = css("--ink"), soft = css("--ink-2");
  film.way ||= Array.from({ length: 481 }, (_, i) => eye(i / 5));
  for (const e of d.elements) { c.fillStyle = css({ cavity: "--copper", solenoid: "--solenoid", quadrupole: "--quadrupole", corrector: "--corrector", screen: "--steel" }[e.kind] || "--steel"); const q = Math.max(2, e.width_m * k), y = e.kind === "cavity" ? 0.3 * k : 0.4 * k; c.fillRect(X(e.z_m) - q / 2, Y(0) - y, q, 2 * y); }
  path(c, [[X(0), Y(0)], [X(17.8), Y(0)]], ink, 1.5);
  path(c, film.way.map(([x, y]) => [X(x), Y(y)]), css("--edge"), 2);
  const n = Math.floor(film.t * 5); path(c, film.way.slice(0, n + 1).map(([x, y]) => [X(x), Y(y)]), ink, 3);
  const [x, y, tx, tz] = eye(film.t), a = Math.atan2(tz - y, tx - x), r = Math.hypot(tz - y, tx - x) * k;
  c.fillStyle = css("--veil"); c.strokeStyle = soft; c.lineWidth = 1; c.beginPath(); c.moveTo(X(x), Y(y)); for (const q of [-0.36, 0.36]) c.lineTo(X(x) + Math.cos(a + q) * r / Math.cos(q), Y(y) + Math.sin(a + q) * r / Math.cos(q)); c.closePath(); c.fill(); c.stroke();
  const z = film.film.place(film.t); if (z > -0.1 && z < 17.9) { dot(c, X(z), Y(0), 5, css("--room")); dot(c, X(z), Y(0), 4, css("--glow")); }
  dot(c, X(x), Y(y), 6, ink); text(c, "camera", X(x) + (X(x) > w * 0.8 ? -12 : 12), Y(y) + (Y(y) < 2 * k ? 25 : 6), { bold: true, align: X(x) > w * 0.8 ? "right" : "left" });
  text(c, "gun", X(-0.4), Y(0) + 6, { color: soft, align: "right" }); path(c, [[w - 5 * k - 12, h - 12], [w - 12, h - 12]], soft, 2); text(c, "5 m", w - 12, h - 20, { color: soft, align: "right" });
}

async function openFilm() {
  if (film.film) return; film.film = await import("../beam3d/film.js"); const S = await import("../beam3d/beam3d.js");
  if (!S.possible()) { $("wait").textContent = "This browser cannot draw the scene in 3D. The camera's path still works."; $("true").disabled = true; show(); return; }
  const [s, beam] = await Promise.all([S.open($("scene"), { index: Runs.index, mode: document.documentElement.dataset.mode || "dark", scrolls: true }), Runs.beam(Runs.find(film.film.SETTING))]);
  film.scene = s; film.blur = s.blur; s.show(beam); s.shift = 0; tone(); $("wait").remove(); show();
  s.on("frame", (dt) => { if (!film.on) return; film.t += dt; if (film.t >= film.film.LENGTH) { film.t = film.film.LENGTH; go(false); } show(); });
  s.on("turn", () => { film.touched = true; go(false); requestAnimationFrame(names); }); $("scene").addEventListener("pointermove", (e) => { if (e.buttons) names(); });
  s.on("lost", () => { $("scene").hidden = $("marks").hidden = true; });
  new ResizeObserver(() => requestAnimationFrame(show)).observe($("stage"));
  new IntersectionObserver(([e]) => { if (e.isIntersecting) { s.start(); s.last = performance.now(); } else { go(false); s.stop(); } }).observe($("stage"));
  document.addEventListener("mode", () => { tone(); show(); });
  // one layer after the other, until a hand is on it
  if (calm || film.touched) return;
  const order = Object.keys(film.layers); for (const n of order.slice(1)) press(n, false);
  for (const n of order.slice(1)) { await new Promise((ok) => setTimeout(ok, 1300)); if (film.touched) return; press(n, true); }
}
function go(on) { film.on = on; $("play").textContent = on ? "Pause" : "Play"; }

for (const b of buttons) b.addEventListener("click", () => { film.touched = true; press(b.dataset.layer, !film.layers[b.dataset.layer]); });
$("play").addEventListener("click", () => {
  if (!film.scene) return; film.touched = true;
  if (film.t >= film.film.LENGTH) film.t = 0; film.scene.settle(1); go(!film.on); show();
});
clock.addEventListener("input", () => { film.touched = true; film.t = Number(clock.value); go(false); film.scene?.settle(1); if (film.film) show(); });
$("true").addEventListener("click", () => { film.touched = true; film.real = !film.real; $("true").setAttribute("aria-pressed", film.real); film.scene?.real(film.real); if (film.scene) show(); });

const above = act($("path"), drawPath);
new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); ready.then(openFilm).catch((e) => { console.error(e); $("wait").textContent = "The scene did not load."; }); } }, { rootMargin: "300px" }).observe($("stage"));

const ready = (async () => {
  Runs.root = "../"; d = await Runs.open();
  for (const [n, f] of Object.entries(PICTURES)) four.push(act($(n), () => { if (run.beam) { const { c, w } = size($(n)); f(c, w); } }));
  act($("phase"), () => { const { c, w, h } = size($("phase")); phase(c, w, h); });
  await choose(0);
  if (moving) setInterval(() => { if (four[0].seen && !document.hidden) choose(run.i + 1).catch(() => {}); }, 3200);
  document.addEventListener("mode", again); document.fonts.ready.then(again); requestAnimationFrame(tick);
})();
