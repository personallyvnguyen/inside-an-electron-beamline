import { open, possible } from "../real/real.js";
const $ = (id) => document.getElementById(id), stage = $("stage"), canvas = $("scene"), split = $("split"), state = $("state"), PICTURES = { photo: ["data/photo.jpg", "Photograph, 2012"], old: ["data/old.jpg", "3D view until now"] };
let s = null, size = 0, want = new URLSearchParams(location.search).get("detail") || "auto", took = 0;
const weak = () => matchMedia("(pointer: coarse)").matches || innerWidth < 700 || (navigator.deviceMemory || 8) < 4;
const say = (t) => { state.textContent = t; };

async function start(n) {
  size = n; if (!n || !possible()) { size = 0; say("You see a still picture. This device draws no 3D here, or you chose it so."); return; }
  try { const t = performance.now(); s = await open(canvas, { size: n }); took = performance.now() - t; canvas.classList.add("on"); say(""); window.real = { scene: s, size: n, took }; if (want === "auto") watch(); } catch (e) { console.error(e); size = 0; say("The 3D view did not load, so you see a still picture of it."); }
}
// If moving is not smooth here, first fewer points, then the light version
let slow = 0, last = 0; function watch() { const f = (t) => { if (s?.goal && last && t - last < 400 && moving) { slow += t - last > 25 ? 1 : -0.5; if (slow > 25) { slow = 0; s.density(1); if (size === 4096 && devicePixelRatio <= 1) { location.search = "detail=2048"; return; } } slow = Math.max(0, slow); } last = moving ? t : 0; requestAnimationFrame(f); }; requestAnimationFrame(f); }

const ends = () => { $("fly").textContent = s.busy ? "Stop the bunch" : "Let the bunch fly to the screen"; };
function where(z) { const q = s.numbers(Math.min(z, s.end)); $("z").value = Math.round(q.z * 1000); $("nums").textContent = `${q.z.toFixed(2)} m from the cathode, ${q.energy_mev.toFixed(1)} MeV, ${q.rms_x_mm.toFixed(1)} mm wide (rms)`; }
async function inside(on) {
  if (!s) { say("The look inside needs the 3D view."); return; }
  if (on && !inside.ready) { inside.ready = 1; s.show(await (await fetch("../real/data/bunch.json")).json()); s.ended = ends; }
  if (on) { compare(null); if (s.z === null) s.at(1.9); where(s.z); } else s.pause();
  s.inside(on ? 1 : 0); $("inside").setAttribute("aria-pressed", String(on)); for (const n of ["fly", "along", "nums"]) $(n).hidden = !on;
}
$("inside").addEventListener("click", () => inside($("inside").getAttribute("aria-pressed") !== "true"));
$("fly").addEventListener("click", () => { if (s.busy) s.pause(); else { s.play(matchMedia("(prefers-reduced-motion: reduce)").matches ? 99 : 0.75, where); ends(); } });
$("z").addEventListener("input", () => { s.pause(); s.at($("z").value / 1000); where(s.z); });

let moving = false; const fingers = new Map(); let gap = 0;
canvas.addEventListener("pointerdown", (e) => { if (!s) return; canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); moving = true; });
canvas.addEventListener("pointermove", (e) => {
  const p = fingers.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]); const k = 60 / canvas.clientWidth, g = s.goal;
  if (fingers.size > 1) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) s.to(g.az, g.el, g.near * gap / d); gap = d; } else s.to(g.az - dx * k, g.el + (e.pointerType === "touch" ? 0 : dy * k * 0.7), g.near);
});
for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, (e) => { fingers.delete(e.pointerId); gap = 0; moving = fingers.size > 0; });
canvas.addEventListener("wheel", (e) => { if (!s) return; const g = s.goal, n = g.near * Math.exp(e.deltaY * 0.0012); if ((n < 0.5 && g.near <= 0.5) || (n > 1.12 && g.near >= 1.12)) return; e.preventDefault(); s.to(g.az, g.el, n); }, { passive: false });
canvas.addEventListener("keydown", (e) => { const m = { ArrowLeft: [-4, 0, 1], ArrowRight: [4, 0, 1], ArrowUp: [0, -2, 1], ArrowDown: [0, 2, 1], "+": [0, 0, 0.92], "-": [0, 0, 1.08] }[e.key]; if (!s) return; if (e.key === "0") s.home(); else if (m) s.to(s.goal.az + m[0], s.goal.el + m[1], s.goal.near * m[2]); else return; e.preventDefault(); });

const place = (v) => { stage.style.setProperty("--at", `${v / 10}%`); split.value = v; };
function compare(k) {
  for (const b of document.querySelectorAll("[data-with]")) b.setAttribute("aria-pressed", String(b.dataset.with === k));
  const on = Boolean(k); for (const e of [$("other"), split, $("left"), $("right")]) e.hidden = !on; stage.classList.toggle("two", on); if (!on) return;
  if ($("inside").getAttribute("aria-pressed") === "true") inside(false);
  const [src, name] = PICTURES[k]; $("other").firstElementChild.src = src; $("left").textContent = name; s?.home(); place(500); say("Move the line to the left or right. Press the same button again to look round freely.");
}
split.addEventListener("input", () => place(Number(split.value)));
for (const b of document.querySelectorAll("[data-with]")) b.addEventListener("click", () => { const off = b.getAttribute("aria-pressed") === "true"; compare(off ? null : b.dataset.with); if (off) say(""); });
$("home").addEventListener("click", () => s?.home());
$("size").value = want; $("size").addEventListener("change", (e) => { location.search = e.target.value === "auto" ? "" : `detail=${e.target.value}`; });
const begin = () => start(want === "auto" ? (weak() ? 2048 : 4096) : Number(want)); if ($("still").complete) begin(); else $("still").addEventListener("load", begin, { once: true });
