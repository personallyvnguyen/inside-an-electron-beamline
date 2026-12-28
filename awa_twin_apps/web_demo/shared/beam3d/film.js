// The film of one bunch's flight, from the laser's flash to the glowing screen, in the 3D scene: `mount()` puts it in any
// element, on /story/ and on the front page. Every picture of it depends only on the time, so it can be moved about in.
import * as Scene from "./beam3d.js";
import { Clock } from "../clock.js";
import { machineView, over, which } from "../machine-view.js";

export const SETTING = { SolM_current: 460, charge_pC: 2000, DQ4_K1: 1, DT8_strength_x: 0.15 }, LENGTH = 96;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, during = (a, b, t, f = 0.8) => step(a, a + f, t) * (1 - step(b - f, b, t));

// [starts at, its name in the bar, the caption, the line under it, the control it is about, its lesson, the time of its still picture]
export const CHAPTERS = [
  [0, "The machine", "This machine is 18 metres long. Electrons fly through it in 59 billionths of a second.", "The beamline of the Argonne Wakefield Accelerator near Chicago, cut open and slowed down about a billion times", null, null, 5.5],
  [9, "The flash", "A flash of laser light knocks 12.5 billion electrons out of a metal plate.", "Photocathode gun: its electric field pulls them away at once, to nearly the speed of light", "charge_pC", "gun-and-laser", 14.6],
  [18.5, "Apart", "All of them carry the same charge, so they push each other away. The bunch swells.", "Space charge: 1.9 mm (rms) at the plate, 3.1 mm after 40 centimetres", "charge_pC", "electron-bunch", 23.5],
  [27, "The lens", "Ring-shaped coils make the electrons circle and squeeze them together. A lens for electrons.", "Focusing solenoid SolM, 460 amperes", "SolM_current", "solenoid", 31],
  [37, "The push", "Copper chambers full of radio waves push the bunch at the right moment, like a swing.", "Accelerating cavities: from 9 to 45 million electronvolts. Two of the six are switched off in this run", null, "cavity", 42.4],
  [51, "Steering", "A small magnet pushes the whole bunch aside. That is how it is aimed.", "Corrector DT8: the bunch leaves the middle of the pipe", "DT8_strength_x", "steering-magnet", 55],
  [60, "Four poles", "Four magnet poles press the bunch narrow one way, and stretch it the other way.", "Quadrupole DQ4: round before it, a standing line after it", "DQ4_K1", "quadrupole", 64],
  [69, "The screen", "At the end the electrons hit a crystal plate. Where they hit, it glows.", "YAG screen: a camera looks at this spot, and that is how the beam is seen", null, "yag-screen", 75.6],
  [77.5, "What for", "Here people test a way to much shorter accelerators. Accelerators treat cancer and take X-ray pictures of proteins.", "Wakefield research: one bunch leaves a wave behind it, and the next one rides on it", null, null, 81.5],
  [84.5, "The copy", "None of this was filmed. A computer worked out the path of every glowing point.", "A digital twin by RadiaSoft: the same magnets, set in software first", null, null, 87.5],
  [90, "Now you", "The spot is 4.3 mm left of the middle. Bring it back.", "Same bunch, same settings, now in your hands", "DT8_strength_x", null, 95.5],
];
// [time, the bunch's place on the line [m]]
const FLIGHT = [[0, -0.2], [12.6, -0.2], [13.0, -0.06], [16, 0.03], [18.5, 0.1], [23, 0.2], [27, 0.262], [31, 0.36], [34, 0.62], [37, 1.0], [40, 2.2], [44, 5.2], [47.5, 9.0], [51, 11.55], [54.5, 12.02], [57.5, 12.6], [60, 13.2], [63.5, 13.56], [66, 14.5], [69, 16.0], [72, 17.2], [73.6, 17.74], [74.2, 17.95], [75, 18.6], [82.8, 18.6]];
// [time, 1: x is from the bunch, 0: on the line, x, y, from which side [degrees], how high, how far, opening]
const CAMERA = [
  [0, 0, 1.1, 0.02, -60, 7, 3.096, 38], [5, 0, 1.9, -0.02, -48, 7, 3.6, 38], [9.5, 0, 0.5, 0.01, -8, 18, 1.568, 36], [12.6, 0, 0.13, 0, 30, 20, 0.549, 34], [18.5, 0, 0.16, 0, 38, 17, 0.403, 34],
  [23, 0, 0.23, 0, 22, 15, 0.347, 34], [27, 0, 0.3, 0.01, 24, 20, 0.644, 34], [31, 0, 0.36, 0.015, 34, 20, 0.812, 34], [34.5, 1, 0.05, 0, 40, 15, 0.616, 36], [38, 1, 0.22, 0, 14, 14, 0.756, 38],
  [41, 1, 0.1, 0, -30, 17, 0.98, 44], [45, 1, 0.2, 0, 20, 15, 0.952, 46], [48.5, 1, 0.1, 0, 42, 17, 0.952, 42], [52, 1, 0.16, 0, 34, 17, 0.588, 36], [56, 1, 0, -0.005, 52, 22, 0.532, 36], [60, 1, 0.2, 0, 26, 15, 0.549, 36],
  [64, 1, 0.02, 0, 46, 15, 0.515, 36], [67.5, 1, 0.1, 0, 60, 14, 0.56, 38], [70.5, 0, 17.55, 0, 66, 12, 0.56, 36], [73, 0, 17.78, 0, 82, 4, 0.347, 36], [76.5, 0, 17.79, 0, 86, 2, 0.314, 36],
  [80.5, 0, 13.2, -0.3, 56, 6, 6.12, 42], [85, 0, 9.3, -0.45, 24, 6, 10.71, 40], [88.4, 0, 11.4, -0.3, 42, 6, 8.16, 40], [92.4, 0, 17.6, 0, 80, 5, 0.5, 35], [94.5, 0, 17.7927, 0, 90, 0, 0.18, 34], [96, 0, 17.7927, 0, 90, 0, 0.18, 34],
];
// [from, to, the name, what kind of part it is, its place]
const LABELS = [[14, 18.2, "Gun", "", 0.17, 0.13], [28, 34, "SolM", "focusing solenoid", 0.3017, 0.15], [38.2, 40.6, "L1", "cavity", 1.1875, 0.145], [51.8, 57, "DT8", "corrector", 12.0142, 0.1], [61, 66, "DQ4", "quadrupole", 13.5923, 0.17], [70, 73.6, "YAG7", "screen", 17.7927, 0.09]];

// Smooth through every key, never past it where the keys rise or stand
function curve(keys, c) {
  const n = keys.length, h = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { h[i] = keys[i + 1][0] - keys[i][0]; d[i] = (keys[i + 1][c] - keys[i][c]) / h[i]; }
  m[0] = m[n - 1] = 0; for (let i = 1; i < n - 1; i++) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = d[i - 1] * d[i] <= 0 ? 0 : (a + b) / (a / d[i - 1] + b / d[i]); }
  return (t) => { if (t <= keys[0][0]) return keys[0][c]; let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++; if (t >= keys[n - 1][0]) return keys[n - 1][c]; const u = (t - keys[i][0]) / h[i], v = u * u, w = v * u; return keys[i][c] * (2 * w - 3 * v + 1) + h[i] * m[i] * (w - 2 * v + u) + keys[i + 1][c] * (3 * v - 2 * w) + h[i] * m[i + 1] * (w - v); };
}
const flight = curve(FLIGHT, 1), again = curve([[83.6, -0.1], [93.9, 17.7], [94.4, 18.2], [96, 18.9]], 1), eye = [1, 2, 3, 4, 5, 6, 7].map((c) => curve(CAMERA, c));
export const place = (t) => t < 83.6 ? flight(t) : again(t);

// The scene as it is at the time `t` [s]
export function pose(s, t) {
  const z = place(t), [f, x, y, az, el, d, fov] = eye.map((g) => g(t)), q = s.numbers(clamp(z, 0, 17.79)), k = s.wide / 1000;
  s.light = t < 83.6 ? 1 : 1.15; s.at(z);
  s.look({ x: x + f * z, y: y + f * q.y_mm * k, z: -f * q.x_mm * k * (s.hand || 1), az, el, d, fov });
  const dusk = during(84.2, 91.8, t, 1.6), dawn = step(0.2, 4.5, t);
  s.power = (0.10 + 0.90 * dawn) * (1 - (s.mode === "dark" ? 0.84 : 0.55) * dusk); s.black = 1 - step(0, 1.2, t);
  s.sweep.position.x = -0.6 + 19 * step(0.4, 6.4, t); s.sweep.intensity = 5 * during(0.1, 6.6, t, 1.2);
  s.flash.intensity = 0.22 * Math.exp(-Math.abs(t - 13.05) * 2.6) * step(12.5, 13.0, t);
  s.flow = t * 0.09; s.field(null);
  s.field("laser", 1.7 * step(12.35, 12.8, t) * Math.exp(-Math.max(0, t - 12.95) * 1.9));
  s.field("Gun", 0.85 * during(13.2, 22, t, 1.5)); s.field("SolM", during(27.6, 36, t, 1.4)); s.field("SolM current", 0.95 * during(27.2, 35, t, 1.2));
  s.field("DT8", during(51.6, 57.6, t, 1)); s.field("DQ4", 1.1 * during(60.4, 66.6, t, 1));
  if (t < 83.6) for (const e of s.index.elements) if (e.kind === "cavity" && e.name !== "Gun" && e.name !== "L4" && e.name !== "L6") { const a = Math.abs(z - e.z_m); if (a < 1.3) { s.field(e.name, 0.95 * (1 - step(0.42, 1.0, a))); } }
  // the last screen is seen from behind: the housing of the real machine that stands before it is taken away, as by a saw
  if (s.baked) s.machine.shared.end.value = 18.12 - 0.325 * Math.max(step(69.4, 71.6, t) * (1 - step(77.6, 79.4, t)), step(89.6, 91.8, t));
  const u = s.tube.material.uniforms; u.k.value = 0.5 * step(30, 36, t) * (1 - step(73.5, 76, t)) + 1.5 * during(80, 93.5, t, 3); u.all.value = during(80, 93.5, t, 3);
}

const ICON = (go, stop) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${go}</g>${stop || ""}</svg>`;
const el = (tag, more = {}, ...inside) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(more)) k in e && k !== "list" ? e[k] = v : e.setAttribute(k, v); e.append(...inside); return e; };
export const seen = () => { try { return Boolean(localStorage.getItem("film-seen")); } catch { return false; } };

// Puts the film in `box`. options: root (where data/ and simulator/ are, "../"), embed (the front page's: it does not
// catch the wheel, and "Skip" is there), start [s], still (no smooth motion: pictures only), onend, onskip
export async function mount(box, options = {}) {
  const root = options.root ?? "../", calm = options.still ?? matchMedia("(prefers-reduced-motion: reduce)").matches, film = { t: options.start || 0, on: false, speed: 1, free: false, back: false, ended: false };
  const q = new URLSearchParams(Object.entries(SETTING).filter(([k]) => k !== "charge_pC")), lessons = Boolean(document.querySelector('a[href*="how-it-works"]'));
  const sim = (hold) => `${root}simulator/?${q}&screen=YAG7${hold ? `&hold=${hold}` : ""}`;
  box.classList.add("film"); if (options.embed) box.classList.add("embed");
  let canvas = el("canvas", { tabIndex: 0, role: "img", ariaLabel: "The beamline in 3D. Drag, or use the arrow keys, to turn it" }), tag = el("p", { className: "film-tag", ariaHidden: "true" }, el("b"), el("span")), head = el("h2"), sub = el("p"), links = el("p", { className: "film-links" }), words = el("div", { className: "film-words" }, head, sub, links);
  const live = el("p", { className: "film-live", ariaHidden: "true" }), button = (label, icon, f) => { const b = el("button", { type: "button", innerHTML: icon, title: "" }); b.setAttribute("aria-label", label); b.removeAttribute("title"); b.addEventListener("click", f); return b; };
  const play = button("Play", '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path class="go" fill="currentColor" d="M8 4.5v15l12-7.5z"/><path class="stop" fill="currentColor" d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>', () => film.on ? pause() : run()); play.className = "film-play";
  const bar = el("div", { className: "film-bar", role: "group", ariaLabel: "Chapters" }), parts = CHAPTERS.map((c, i) => { const b = el("button", { type: "button" }, el("i"), el("span", { textContent: c[1] })); b.setAttribute("aria-label", `Chapter ${i + 1}: ${c[1]}`); b.addEventListener("click", () => seek(calm ? c[6] : c[0] + (i ? 0.02 : 0))); bar.append(b); return b; });
  const slower = button("Slower", ICON('<path d="M5 12h14"/>'), () => pace(-1)), faster = button("Faster", ICON('<path d="M5 12h14M12 5v14"/>'), () => pace(1)), rate = el("output", { textContent: "1×", ariaLabel: "Speed" }), again2 = button("From the beginning", ICON('<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5"/>'), () => { seek(0); run(); }), full = button("Full screen", ICON('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'), () => document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen?.());
  const go = el("button", { type: "button", className: "film-go", textContent: "Go on with the story", hidden: true }); go.addEventListener("click", () => run());
  const top = el("div", { className: "film-top" }, el("a", { className: "film-straight", href: sim(), textContent: "Straight to the simulator" })); if (options.embed) { const b = el("button", { type: "button", textContent: "Skip the film" }); b.addEventListener("click", () => { leave(); options.onskip?.(); }); top.append(b); }
  const desk = el("div", { className: "film-desk" }, play, bar, el("div", { className: "film-more" }, slower, rate, faster, again2, box.requestFullscreen ? full : "")), foot = el("div", { className: "film-foot" }, el("div", { className: "film-row" }, words, live), desk);
  // the still picture stands there until the scene does (film.css), and a thin line says how far that is
  const load = el("p", { className: "film-load", role: "status" }, el("i", {}, el("b")), el("span")), loaded = (k) => { const n = Math.round(100 * k); load.lastChild.textContent = `Loading the machine, ${n} %`; load.querySelector("b").style.width = `${n}%`; };
  box.append(canvas, tag, load, top, go, foot);
  let scene, ns = () => 0, now = -1, view = null, slow = 0; const PACES = [0.5, 1, 1.5, 2];

  function chapter() { let i = CHAPTERS.length - 1; while (i && film.t < CHAPTERS[i][0]) i--; return i; }
  function show() {
    const i = chapter(), c = CHAPTERS[i], to = CHAPTERS[i + 1]?.[0] ?? LENGTH;
    if (i !== now) {
      now = i; head.textContent = c[2]; sub.textContent = c[3]; links.replaceChildren();
      if (i === CHAPTERS.length - 1) links.append(el("a", { className: "film-take", href: sim("DT8_strength_x"), textContent: "Take the controls" }));
      else { if (c[4]) links.append(el("a", { href: sim(c[4]), textContent: "Try this part" })); if (c[5] && lessons) links.append(el("a", { href: `${root}how-it-works/#${c[5]}`, textContent: "How it works" })); }
      parts.forEach((b, k) => { b.className = k < i ? "past" : ""; k === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); b.firstChild.style.transform = ""; });
    }
    parts[i].firstChild.style.transform = `scaleX(${clamp((film.t - c[0]) / (to - c[0]), 0, 1)})`;
    words.style.opacity = calm || film.free ? 1 : i === CHAPTERS.length - 1 ? step(c[0], c[0] + 0.7, film.t) : Math.min(i ? step(c[0], c[0] + 0.6, film.t) : 1, 1 - step(to - 0.45, to, film.t));
    if (!scene) return;
    const z = clamp(place(film.t), 0, 17.79), n = scene.numbers(z), far = film.t > 77.5 && film.t < 90; live.style.visibility = film.t < 13 || far ? "hidden" : "";
    live.innerHTML = `<span><b>${z.toFixed(2)}</b> m</span><span title="after the laser flash"><b>${ns(z).toFixed(1)}</b> ns</span><span><b>${n.energy_mev.toFixed(1)}</b> MeV</span><span><b>${n.rms_x_mm.toFixed(2)} × ${n.rms_y_mm.toFixed(2)}</b> mm rms</span>`;
    const l = LABELS.find((x) => film.t > x[0] && film.t < x[1]), at = l && scene.project(l[4], l[5], 0);
    if (at && at[1] > (scene.cssw <= 700 ? 146 : at[0] < 330 || at[0] > scene.cssw - 400 ? 100 : 34) && at[0] > 30 && at[0] < scene.cssw - 90) { tag.style.opacity = film.free ? 1 : during(l[0], l[1], film.t, 0.6); tag.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`; tag.firstChild.textContent = l[2]; tag.lastChild.textContent = l[3]; } else tag.style.opacity = 0;
  }
  function draw() { if (scene) { scene.screen(film.t > 60 ? "YAG7" : null); pose(scene, film.t); if (film.t < 6) { scene.black = 0; scene.power = 1; } } show(); } // it begins lit, as the still picture before it
  function mark() { play.classList.toggle("on", film.on); play.setAttribute("aria-label", film.on ? "Pause" : "Play"); go.hidden = !(film.free && !film.on); box.classList.toggle("free", film.free); }
  function run() { if (film.ended) { film.t = 0; film.ended = false; } film.on = true; film.back = film.free; film.free = false; scene?.start(); mark(); }
  function pause() { film.on = false; mark(); }
  function seek(t) { film.t = clamp(t, 0, LENGTH); film.ended = false; if (film.free) { film.free = false; film.back = true; } draw(); mark(); scene?.start(); }
  function pace(d) { film.speed = PACES[clamp(PACES.indexOf(film.speed) + d, 0, PACES.length - 1)]; rate.textContent = `${film.speed}×`; }
  function leave() { pause(); scene?.stop(); try { localStorage.setItem("film-seen", "1"); } catch { /* shown again then */ } }
  function turned() { if (!film.free) { film.free = true; film.back = false; pause(); show(); } }
  const next = (d) => { const i = clamp(chapter() + d, 0, CHAPTERS.length - 1); seek(calm ? CHAPTERS[i][6] : CHAPTERS[i][0] + 0.02); };
  (options.embed ? box : document).addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; const k = e.key, on = e.target === canvas, a = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[k];
    if (on && a && scene) { turned(); e.shiftKey ? scene.slide(-a[0] * 8, a[1] * 9) : scene.turn(...a); scene.start(); } else if (on && scene && "+=-".includes(k)) { turned(); scene.nearer(k === "-" ? 1.1 : 0.9); scene.start(); }
    else if ((k === " " && e.target.tagName !== "BUTTON" && e.target.tagName !== "A") || k === "k") film.on ? pause() : run();
    else if (!on && k === "ArrowLeft") next(-1); else if (!on && k === "ArrowRight") next(1); else if (k === "f" && box.requestFullscreen) full.click(); else return;
    e.preventDefault();
  });

  film.t = calm && !film.t ? CHAPTERS[0][6] : film.t; show(); mark(); if (calm) box.classList.add("calm");
  Object.assign(film, { run, pause, seek, leave, canvas });
  const instead = (why) => { box.classList.add("flat"); delete box.dataset.ground; const v = el("video", { src: new URL("story.mp4", import.meta.url).href, poster: new URL("story.jpg", import.meta.url).href, controls: true, muted: true, playsInline: true, autoplay: !calm }); v.setAttribute("aria-label", "The film of the bunch's flight"); canvas.replaceWith(v); view?.element.remove(); for (const e of [load, tag, live, desk, go]) e.remove(); head.textContent = "One bunch of electrons, from the flash to the screen"; sub.textContent = `This browser cannot draw the scene in 3D (${why}), so here it is as a film.`; if (Direction.rtl) sub.append(" In it the beam flies from left to right."); words.style.opacity = 1; links.replaceChildren(el("a", { className: "film-take", href: sim("DT8_strength_x"), textContent: "Take the controls" })); film.flat = true; };
  if (!Scene.possible()) { instead("no WebGL 2"); return film; }
  try {
    const { Runs } = options; loaded(0.02); if (!Runs.index) await Runs.open();
    const beam = Runs.beam(Runs.find(SETTING)), wide = () => { scene.shift = scene.cssw < scene.cssh ? 0.13 : 0.075; };
    // the real machine (the standard) or the simple drawing (../machine-view.js): the same flight at the same time
    const stand = async (c, real) => {
      const s = await Scene.open(c, { index: Runs.index, mode: document.documentElement.dataset.mode || "dark", scrolls: options.embed, real, first: clamp(place(film.t), 1, 17), progress: (k) => loaded(0.1 + 0.85 * k), ...options.scene });
      s.show(await beam);
      s.on("turn", turned).on("lost", () => { if (s === scene) instead("the graphics stopped"); });
      s.on("frame", (dt) => {
        if (s !== scene) return;
        // too slow for five seconds, although it already draws as little as it can: the simple drawing
        slow = real && s.took > 0.11 && !document.hidden ? slow + dt : 0; if (slow > 5) { slow = 0; view?.weak(); }
        if (film.back && s.settle(1 - Math.exp(-dt * 3.4))) film.back = false;
        if (film.on) { film.t += dt * film.speed; if (film.t >= LENGTH) { film.t = LENGTH; film.ended = true; film.on = false; mark(); try { localStorage.setItem("film-seen", "1"); } catch { /* shown again then */ } options.onend?.(); } }
        if (film.on || film.back) draw(); else if (film.free && s.dirty) show();
      });
      s.deep = -2.25; const was = scene; scene = film.scene = s; // the camera stays before the cabinets on the other side of the aisle
      if (was) s.turned = { ...was.turned }; wide(); draw(); await s.seen(); s.render();
      return s;
    };
    const shows = which(), s = await stand(canvas, shows === "real"), clock = new Clock({ z: s.way.z, energy_mev: s.way.energy_mev }); ns = (z) => clock.at(z); load.remove();
    addEventListener("resize", () => { wide(); draw(); });
    view = film.view = machineView(box, { shows, change: async (id) => { const was = scene; await over(canvas, (c) => stand(c, id === "real")); canvas = film.canvas = scene.canvas; if (was.running) scene.start(); was.end(); was.renderer.forceContextLoss(); } });
    document.addEventListener("mode", () => { scene.theme(document.documentElement.dataset.mode); draw(); });
    new IntersectionObserver(([e]) => { if (!e.isIntersecting) { film.held = film.on; pause(); scene.stop(); } else { scene.start(); if (film.held) run(); film.held = false; } }).observe(box);
    draw(); s.render(); s.start(); if (!calm && options.play !== false) run(); box.classList.add("ready");
  } catch (e) { console.error(e); instead("it did not load"); }
  return film;
}
