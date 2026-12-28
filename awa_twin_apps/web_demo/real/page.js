// The whole room: the scene of ../beam3d/ with the photorealistic machine (`real`), a stored run's bunch flying through it, and
// the photograph of 2012 to lay over it from the place where it was taken.
import { open, possible } from "../beam3d/beam3d.js";
import { ride } from "../beam3d/ride.js";
import { views } from "../views.js";
import { names, switcher } from "../real/names.js";
import { inventory } from "../real/inventory.js";
import { measures } from "../real/measures.js";
const $ = (id) => document.getElementById(id), stage = $("stage"), ASPECT = 1549 / 1155, RAD = Math.PI / 180, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, q = new URLSearchParams(location.search);
let s, trip, called, naming, list, lengths, part = null, comparing = false, followed = false;
const say = (t) => { $("state").textContent = t; }, press = (b, v) => b.setAttribute("aria-pressed", String(v));

// The photographer's place, found by laying the 2012 picture over the scene. In a narrow window the view is as wide as the picture
function photographer() {
  const a = s.cssw / s.cssh, k = a < ASPECT ? ASPECT / a : 1, tall = Math.min(1.9, Math.max(1, 1.25 / a)), d = 2.05 / (1 + (tall - 1) * 0.62);
  s.shift = 192 / 1155 / k; return { x: 2.174, y: 0.098, z: 0.067, az: 40.7, el: 6.48, d, fov: 2 * Math.atan(577.5 / 1105 * k) / RAD };
}
const PLACES = { gun: { x: 0.35, y: 0.02, z: 0, az: 46, el: 14, d: 1.35, fov: 44 }, tank: { x: 5.35, y: 0.0, z: 0, az: 38, el: 13, d: 1.7, fov: 44 }, quads: { x: 13.75, y: -0.02, z: 0, az: 52, el: 14, d: 1.6, fov: 44 }, end: { x: 16.6, y: -0.12, z: 0.05, az: 62, el: 8, d: 3.1, fov: 52 } };
function stand(name, seconds = calm ? 0 : 1.8) {
  $("place").value = name; trip.look("still"); if (name === "ride") { trip.look("side"); trip.play(); fly(true, true); return; }
  if (name !== "photo") s.shift = 0; s.camera(name === "photo" ? photographer() : PLACES[name], seconds); s.start();
}
// The measures lie on the floor of the aisle; where little of them is in view, one goes to where the whole line is
function measure(yes) {
  lengths.show(yes); called.few(yes); press($("measures"), yes); if (!yes || lengths.inView > 4) return;
  const tall = Math.min(1.9, Math.max(1, 1.25 * s.cssh / s.cssw)); if (flying) fly(false); $("place").value = "end"; trip.look("still"); s.shift = 0; s.camera({ x: 14.6, y: -0.62, z: -0.5, az: 70, el: 13, d: 3.9 / (1 + (tall - 1) * 0.62), fov: 52 }, calm ? 0 : 1.8); s.start();
}
let flying = false;
function fly(yes, riding) { flying = yes; $("play").textContent = yes ? "Stop the bunch" : "Let the bunch fly"; if (riding) return; if (yes) s.play(1.1); else { s.pause(); trip.stop(); } }

function line(v) { const w = Math.min(s?.cssw || stage.clientWidth, stage.clientHeight * ASPECT), x = (stage.clientWidth - w) / 2 + w * v / 1000; stage.style.setProperty("--at", `${v / 10}%`); stage.style.setProperty("--line", `${x - 1}px`); }
function compare(yes) {
  comparing = yes; $("place").disabled = yes; $("where").classList.toggle("off", yes); $("where").title = yes ? "The photograph was taken from one place only. End the comparison to stand elsewhere." : ""; s.theme(yes ? "light" : document.documentElement.dataset.mode); press($("compare"), yes); stage.classList.toggle("two", yes); for (const n of ["photo", "split", "left", "right"]) $(n).hidden = !yes; called.mode(yes ? "off" : naming.now); lengths.show(!yes && $("measures").getAttribute("aria-pressed") === "true"); if (yes) { called.close(); list?.show(false); } if (!yes) { say(""); return; }
  const i = $("photo").firstElementChild; if (!i.src) i.src = "data/photo.jpg"; details(false); s.cut(0); $("open").value = 0; stand("photo", 0); $("split").value = 500; line(500);
  say("Move the line. In 2012 the beamline ended here; the rest was built later.");
}
function details(yes) { $("more").hidden = !yes; $("details").setAttribute("aria-expanded", String(yes)); if (s) { const w = yes ? $("more").offsetWidth : 0; s.side = w < s.cssw / 2 ? w / 2 / s.cssw : 0; s.dirty = true; } called?.again(); } // the picture's middle is that of what the details leave free
function choose(p, open = true) {
  part = p; if (followed) { followed = false; s.wires(null); } press($("follow"), false); $("follow").hidden = !s.machine.wires?.has(p.name);
  const { title, text } = called.words(p), h = document.createElement("h2"), t = document.createElement("p");
  h.textContent = `${title}, at ${p.z_m.toFixed(2)} m`; t.textContent = text; $("part").replaceChildren(h, t); if (open) { called.close(); details(true); }
}

// how far the machine is, while the still picture stands there
function far(k) { const n = Math.round(10 + 85 * k); say(`Loading the machine, ${n} %`); $("load").firstElementChild.style.width = `${n}%`; }

async function begin() {
  stage.style.setProperty("--h", `${stage.clientHeight}px`);
  if (!possible()) { $("load").hidden = true; say("This browser cannot draw in 3D, so you see a still picture of the room."); $("bar").hidden = true; return; }
  Runs.root = "../"; await Runs.open(); const want = q.get("detail"), z = q.has("z") && Number.isFinite(Number(q.get("z"))) ? Math.min(17.79, Math.max(0, Number(q.get("z")))) : null;
  // the setting that the visitor brought from another view, and its stored run, if there is one
  Setting.open({}); Setting.read(q); views($("ways"), { here: "room", place: () => (s ? Math.min(17.79, Math.max(0, s.z)) : z) }); const mine = Setting.stored(), changed = Setting.changes().length > 0;
  $("whose").textContent = !changed ? "The bunch: the start setting, a stored run of RF-Track." : mine ? "The bunch: your setting, a stored run of RF-Track." : "The bunch: the stored start setting. Yours has not been computed for this room.";
  const [scene, beam] = await Promise.all([open($("scene"), { index: Runs.index, mode: document.documentElement.dataset.mode, real: { full: "full", light: "light" }[want] || true, first: z ?? 1.5, progress: far }), Runs.beam(mine || Runs.find({}))]);
  s = window.scene3d = scene; s.show(beam); s.tube.material.uniforms.k.value = 0.35; s.at(1.0); trip = ride(s, { calm, strength: () => 1 });
  lengths = measures(s, stage, { again: () => called?.redraw() });
  called = await names(s, stage, { root: "../", taken: () => lengths.taken, free: () => [$("more"), $("ways"), $("whose"), $("recenter")], cut: (k) => { s.cut(k); $("open").value = k; }, fly: (to) => { if (flying) fly(false); trip.look("still"); s.shift = 0; s.camera(to, calm ? 0 : 1.6); $("recenter").hidden = false; s.start(); }, onopen: (p) => { $("whose").hidden = !document.querySelector(".name-card").hidden; if (p) choose(p, false); } });
  naming = switcher((m) => { if (comparing) compare(false); called.mode(m); }); $("names").replaceWith(naming.element); const asked = { 0: "off", off: "off", all: "all", hover: "hover" }[q.get("names")]; if (asked) naming.set(asked); called.mode(naming.now);
  list = inventory(called, stage, { button: $("inventory"), space: (px) => { stage.style.setProperty("--card-left", `${px + 14}px`); if (px) $("whose").style.left = `${px + 14}px`; else $("whose").style.left = ""; if (px) details(false); s.side = -px / 2 / s.cssw; s.dirty = true; } });
  $("inventory").addEventListener("click", () => { if (comparing) compare(false); list.show(!list.on); });
  if (q.has("open")) { s.cut(Number(q.get("open")) || 0); $("open").value = s.opened; }
  if (z !== null) { PLACES.brought = { x: z, y: 0, z: 0, az: 44, el: 13, d: 1.7, fov: 44 }; $("place").add(new Option(`at the place you came from, ${z.toFixed(2)} m`, "brought"), 0); }
  const first = q.get("at") || (z !== null ? "brought" : ""); stand(first === "photo" || PLACES[first] || first === "ride" ? first : "photo", 0); if (first === "brought") { fly(false); s.at(z); } else if (first !== "ride") fly(!calm); await s.seen(); s.render(); await new Promise((ok) => setTimeout(ok, 30)); $("still").classList.add("gone"); $("load").hidden = true; if ($("state").textContent.startsWith("Loading")) say(""); s.start(); window.room = { names: called, list, measure, stand, compare, details, choose }; if (q.has("compare")) compare(true);
  new ResizeObserver(() => { stage.style.setProperty("--h", `${stage.clientHeight}px`); s.size(); if (comparing) { s.camera(photographer(), 0); line(Number($("split").value)); } }).observe(stage);
  s.on("press", (p, at) => { if (naming.now !== "off" && !comparing && at) called.touch(...at); else if (p) choose(p); }).on("turn", () => { if (comparing) compare(false); }).on("lost", () => { $("still").classList.remove("gone"); say("The graphics stopped. Load the page again."); });
  document.addEventListener("mode", () => s.theme(document.documentElement.dataset.mode));
  // moved by hand: one press leads back to the chosen place
  const moved = () => { if (!comparing) $("recenter").hidden = false; }, back = () => { if ($("recenter").hidden) return; $("recenter").hidden = true; stand($("place").value); };
  $("scene").addEventListener("wheel", moved, { passive: true }); $("scene").addEventListener("keydown", (e) => { if (/^(Arrow|[+-])/.test(e.key)) moved(); }); s.on("turn", moved);
  $("recenter").addEventListener("click", back); $("place").addEventListener("change", () => { $("recenter").hidden = true; }); document.addEventListener("keydown", (e) => { if (e.key === "0" && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) back(); });
  Direction.buttons($("way-round")); $("play").addEventListener("click", () => fly(!flying)); $("open").addEventListener("input", () => { if (comparing) compare(false); s.cut(Number($("open").value)); called.again(); });
  $("measures").addEventListener("click", () => { if (comparing) compare(false); measure(!lengths.on); }); if (q.has("measures")) measure(true); if (q.has("inventory")) list.show(true);
  $("place").addEventListener("change", () => { if (comparing) compare(false); stand($("place").value); }); $("compare").addEventListener("click", () => compare(!comparing)); $("split").addEventListener("input", () => line(Number($("split").value)));
  $("details").addEventListener("click", () => { called.close(); if (list.on) list.show(false); details($("more").hidden); }); $("less").addEventListener("click", () => details(false));
  $("wiring").addEventListener("click", () => { const on = $("wiring").getAttribute("aria-pressed") !== "true"; press($("wiring"), on); s.wiring(on); });
  $("follow").addEventListener("click", () => { followed = !followed; press($("follow"), followed); const w = s.wires(followed ? part.name : null); if (w) { const far = w.way.at(-1)[0]; s.shift = 0; s.camera({ x: part.z_m + 0.3 * (far - part.z_m), y: 0.42, z: -0.5, az: far > part.z_m ? -54 : 54, el: 3, d: Math.min(3.4, 2 + Math.abs(far - part.z_m) * 0.3), fov: 62 }, calm ? 0 : 1.8); } });
  $("size").value = want || "auto"; $("size").addEventListener("change", () => { const v = $("size").value; v === "auto" ? q.delete("detail") : q.set("detail", v); location.search = q; });
  $("scene").addEventListener("keydown", (e) => { const a = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]; if (a) e.shiftKey ? s.slide(-a[0] * 8, a[1] * 9) : s.turn(...a); else if ("+=".includes(e.key)) s.nearer(0.9); else if (e.key === "-") s.nearer(1.1); else return; e.preventDefault(); s.start(); });
}
// In the first seconds after a release a file may not have reached every server yet: once more after a moment, but only once
const again = () => { try { const last = Number(sessionStorage.getItem("room-again")); if (Date.now() - last < 60000) return false; sessionStorage.setItem("room-again", Date.now()); } catch { return false; } say("A file was missing. The room loads once more."); setTimeout(() => location.reload(), 6000); return true; };
begin().catch((e) => { console.error(e); if (again()) return; $("load").hidden = true; say("The 3D room did not load, so you see a still picture of it."); });
