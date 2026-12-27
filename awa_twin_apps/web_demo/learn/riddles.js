// "Read a beam like an expert": three riddles on graphs of stored runs (riddles.json: 500 macroparticles each, {name: [across, up]})
import { marks } from "../marks.js";
const PLANE = { x: ["x, mm", "x\u2032, mrad"], y: ["y, mm", "y\u2032, mrad"], energy: ["t, ps", "\u0394E, keV"] };
// [the kind of graph, how far it reaches]; the two of a pair have one scale
const GRAPHS = { wide: ["x", [5, 3]], narrow: ["x", [5, 3]], minus_x: ["x", [14, 2]], minus_y: ["y", [14, 2]], s: ["x", [4, 0.7]], line: ["x", [15, 1.2]], chirp: ["energy", [5, 600]], little: ["energy", [5, 600]] };
let clouds;

function draw() {
  if (!clouds) return;
  for (const [name, [kind, half]] of Object.entries(GRAPHS)) {
    const canvas = document.getElementById(`riddle-${name}`), [x, y] = clouds[name], solved = canvas.closest(".riddle")?.classList.contains("solved"), keys = kind === "energy" ? ["dt", "dk"] : [kind, `${kind}p`]; if (!canvas.clientWidth) continue;
    // the widening and narrowing halves are part of the answer
    Spot.draw(canvas, { x, y, how: "dots", mid: [0, 0], half, labels: PLANE[kind], over: solved && kind !== "energy" ? marks(kind, { [keys[0]]: x, [keys[1]]: y, ...(kind === "x" ? { y: x, yp: y } : { x: y, xp: x }) }, { halves: true, arrows: true }) : null });
  }
}
for (const riddle of document.querySelectorAll(".riddle")) riddle.addEventListener("click", (e) => {
  const b = e.target.closest(".choose button"); if (!b) return; const right = "right" in b.dataset;
  for (const o of riddle.querySelectorAll(".choose button")) o.setAttribute("aria-pressed", String(o === b));
  riddle.querySelector(".verdict").textContent = right ? "Yes, that is right." : riddle.classList.contains("solved") ? "No. The answer is below." : "No, look again.";
  if (right) riddle.classList.add("solved"); draw();
});
async function load() { if (clouds) return; clouds = await (await fetch("riddles.json")).json(); if (document.fonts) await document.fonts.ready; }
// each riddle is a view of its own (sheets.js): its graphs are drawn when it comes up
function shown() {
  const view = document.querySelector("[data-sheet].on");
  if (!view?.querySelector(".clouds")) return;
  load().then(draw).catch(() => { view.append("The graphs did not load. Please load the page again."); });
}
document.addEventListener("view", shown); shown();
addEventListener("resize", draw); document.addEventListener("mode", draw);
