// The machine in 3D beside the text: one scene (../beam3d/) that goes from place to place with the reader and shows there
// the part that is spoken of. Each place has a still below it, for a browser without WebGL and until the scene is there.
// Nothing moves by itself: the picture changes when one scrolls to the next place, drags it or presses a part.
import { open, possible } from "../beam3d/beam3d.js";
import { el } from "./chart.js";

// Along the line from the gun's side: the whole of it, 18 m long and thin, would be a thread
const MACHINE = { x: 4.2, y: 0, z: 0, az: 58, el: 13, d: 6.5, fov: 32 };
// {place: what is shown}: camera, where the bunch is [m], the part whose field is drawn and how strong, the screen in the beam
const VIEWS = {
  machine: { camera: MACHINE, z: 3 },
  gun: { camera: "gun", z: 0.12, field: ["Gun", 1] },
  screen: { camera: "YAG1", z: 2.93, screen: "YAG1" },
  magnets: { camera: "DQ5", z: 14, field: ["DQ5", 1] },
  kick: { camera: "DT1", z: 0.7, field: ["DT1", 1] },
};
const PARTS = [["machine", "The whole machine"], ["Gun", "Gun"], ["SolM", "SolM"], ["L1", "L1"], ["YAG1", "YAG1"], ["YAG4", "YAG4"], ["DQ4", "DQ4"], ["DQ7", "DQ7"], ["YAG7", "YAG7"]];
const KINDS = { cavity: "a cavity: radio waves in it push the bunch on", solenoid: "a solenoid: a coil that focuses the beam", quadrupole: "a quadrupole: it squeezes the beam one way and stretches it the other", corrector: "a steering magnet: it pushes the whole beam aside", screen: "a screen: it glows where the electrons hit it" };

const places = [...document.querySelectorAll("[data-view]")];
let scene = null, opening = null, wrap = null, now = null, gone = false;

async function begin() {
  Runs.root = "../"; if (!Runs.index) await Runs.open();
  wrap = el("div", { className: "scene" }); const canvas = el("canvas"); canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "The beamline in 3D, cut open. Drag to turn it."); wrap.append(canvas); places[0].append(wrap);
  const s = await open(canvas, { index: Runs.index, mode: document.documentElement.dataset.mode, scrolls: true });
  s.show(await Runs.beam(Runs.find({}))); s.on("lost", stay);
  s.on("press", (part) => part && now?.dataset.view === "machine" && showPart(part.name)); document.addEventListener("mode", () => s.theme(document.documentElement.dataset.mode));
  return s;
}
const calm = matchMedia("(prefers-reduced-motion: reduce)");
function showPart(name) {
  const e = scene.index.elements.find((x) => x.name === name), say = document.getElementById("part-says");
  scene.field(null); scene.screen(null); if (e) { scene.at(e.z_m - (e.kind === "screen" ? 0.12 : 0)); if (e.kind === "screen") scene.screen(name); }
  scene.camera(name === "machine" ? MACHINE : name, calm.matches ? 0 : 0.8); scene.start();
  document.querySelectorAll("#parts button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.name === name)));
  say.textContent = e ? `${name}, at ${e.z_m.toFixed(2)} m, is ${e.name === "Gun" ? "where the electrons start" : KINDS[e.kind] || "a part of the line"}.` : "Drag to turn it, or press a part. The outsides are drawn by us after photographs; the bunch is drawn 4 times wider and 30 times longer than it is.";
}
/** The scene is taken away for good, and the stills below it are seen: the graphics chip gave up, or it did not load */
function stay() { gone = true; scene?.stop(); wrap?.remove(); document.getElementById("parts").hidden = true; document.getElementById("part-says").textContent = ""; }
async function move(place) {
  if (gone || place === now) return; now = place;
  try { scene ??= await (opening ??= begin()); } catch (e) { console.warn(`The pictures stay still: ${e.message}`); stay(); return; }
  if (gone || now !== place) return;
  const v = VIEWS[place.dataset.view]; place.append(wrap); wrap.hidden = false; scene.size?.();
  scene.field(null); scene.screen(v.screen || null); if (v.field) scene.field(...v.field); scene.at(v.z); scene.camera(v.camera, 0); scene.start();
  if (place.dataset.view === "machine" && place.id === "stage-machine") showPart("machine");
}

if (possible()) {
  const parts = document.getElementById("parts"); parts.hidden = false;
  parts.append(...PARTS.map(([n, t]) => { const b = el("button", { type: "button", textContent: t }); b.dataset.name = n; b.setAttribute("aria-pressed", String(n === "machine")); b.addEventListener("click", async () => { await move(document.getElementById("stage-machine")); showPart(n); }); return b; }));
  // the place that is seen most of gets the scene; out of sight, it draws nothing
  const seen = new Map();
  const watch = new IntersectionObserver((all) => {
    for (const x of all) seen.set(x.target, x.isIntersecting ? x.intersectionRect.height : 0);
    const best = places.reduce((a, b) => ((seen.get(b) || 0) > (seen.get(a) || 0) ? b : a), places[0]);
    if (best && seen.get(best) > 40) { if (best === now) { if (!gone) scene?.start(); } else move(best); } else scene?.stop();
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
  places.forEach((p) => watch.observe(p));
}
