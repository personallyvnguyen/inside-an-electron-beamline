// The figures one can use. Each takes the place of its still when it comes near; without this script, or if something
// fails, the still stays. The numbers are in figures.json, written by docs/report/make_web.py from the paper's own data.
import { el } from "./chart.js";

const FIGURES = {
  ball: () => import("./checks.js"),
  settling: () => import("./checks.js"),
  comparison: () => import("./checks.js"),
  spot: () => import("./magnets.js"),
  errors: () => import("./results.js"),
  phase: () => import("./results.js"),
  knobs: () => import("./results.js"),
};
// What stands below a figure whose printed form shows the same numbers in another way
const CAPTIONS = {
  spot: "Turn DQ4 to DQ7 and see the simulated spot at YAG7 shrink and grow. Left, the start settings, right, yours; both computed here with 2,000 macroparticles (800 on a phone). The printed figure shows 2,000 of the 10,000 macroparticles of the strict RF-Track runs, and so does the CSV file.",
  settling: "How RF-Track's result moves when only the way of computing changes. Blue dots are the emittance at YAG1, copper squares at YAG4. The printed figure shows the same runs as lines.",
  comparison: "Each dot is one setting, computed by both programs: right of the middle, Pocketbeam's beam is wider; below it, its emittance is lower. The printed figure shows how many settings stay below a difference.",
  phase: "A fixed kick shows the gun's phase; the beam's size does not. RF-Track, 0.1 nC, L1 and L2 off, 2,000 macroparticles; every dot is a computed run. The dashed upright lines are the two candidate phases.",
};
let numbers;
const read = () => (numbers ??= fetch("figures.json").then((r) => { if (!r.ok) throw new Error(`the figures' numbers did not load (${r.status})`); return r.json(); }));

async function live(figure) {
  const name = figure.dataset.figure, stage = figure.querySelector(".stage"), still = [...stage.children];
  try {
    const [module, data] = await Promise.all([FIGURES[name](), read()]), box = el("div", { className: "live" });
    stage.append(box); still.forEach((x) => { x.hidden = true; });
    try { module[name](box, data, figure); if (CAPTIONS[name]) { const c = figure.querySelector("figcaption"); c.replaceChildren(c.querySelector("b"), ` ${CAPTIONS[name]}`); } } catch (e) { box.remove(); still.forEach((x) => { x.hidden = false; }); throw e; }
  } catch (e) { console.warn(`Figure ${name} stays a picture: ${e.message}`); }
}

const near = new IntersectionObserver((seen) => { for (const s of seen) if (s.isIntersecting) { near.unobserve(s.target); live(s.target); } }, { rootMargin: "900px" });
for (const f of document.querySelectorAll("[data-figure]")) if (FIGURES[f.dataset.figure]) near.observe(f);
// the machine in 3D when the page is quiet: its first place is in view at once, but the words come first
const later = globalThis.requestIdleCallback || ((f) => setTimeout(f, 400));
if (!navigator.connection?.saveData) later(() => import("./scene.js").catch((e) => console.warn(e.message)));
