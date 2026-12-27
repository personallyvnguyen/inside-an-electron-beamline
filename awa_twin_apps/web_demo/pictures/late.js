// Step 2, second part: three of ten pictures show the setting before. Made up; the project's report has the real ones.
import { $ } from "./draw.js";

const SET = [-1, -0.75, -0.3, -0.55, 0.1, 0.35, 0.85, 0.6, 0, 1.1], LATE = [3, 6, 8], JITTER = [0.3, -0.4, 0.2, 0.3, -0.3, 0.4, -0.2, 0.3, -0.3, 0.2];

export function late() {
  const svg = $("late-chart"), narrow = matchMedia("(max-width: 700px)"), NS = "http://www.w3.org/2000/svg"; const right = new Set();
  function draw() {
    const W = narrow.matches ? 358 : 760, H = 300, X = (a) => 52 + ((a + 1.15) / 2.4) * (W - 66), Y = (mm) => 130 - mm * 5.4; svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.replaceChildren();
    const put = (name, at, text) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; svg.append(e); return e; };
    for (const mm of [-20, -10, 0, 10, 20]) { put("line", { x1: 48, x2: W - 8, y1: Y(mm), y2: Y(mm), class: "grid" }); put("text", { x: 42, y: Y(mm) + 5, "text-anchor": "end" }, mm); }
    for (const a of [-1, -0.5, 0, 0.5, 1]) put("text", { x: X(a), y: H - 28, "text-anchor": "middle" }, a);
    put("text", { x: (W + 40) / 2, y: H - 6, "text-anchor": "middle" }, "Current of the steering magnet, amperes"); put("text", { x: 48, y: 14 }, "Place of the spot, mm");
    SET.forEach((a, i) => {
      const was = LATE.includes(i) ? SET[i - 1] : a, y = Y(-17 * was + JITTER[i]), fixed = right.has(i);
      if (fixed) { put("circle", { cx: X(a), cy: y, r: 7, class: "ghost" }); put("line", { x1: X(a), x2: X(was), y1: y, y2: y, class: "way" }); }
      const g = put("g", { role: "button", tabindex: 0, "aria-label": `Picture ${i + 1}, ${a} amperes, ${(-17 * was + JITTER[i]).toFixed(0)} millimetres${fixed ? ", put back" : ""}`, class: `shot${fixed ? " fixed" : ""}` });
      for (const [r, k] of [[17, "touch"], [7.5, "dot"]]) { const e = document.createElementNS(NS, "circle"); e.setAttribute("cx", X(fixed ? was : a)); e.setAttribute("cy", y); e.setAttribute("r", r); e.setAttribute("class", k); g.append(e); }
      const press = () => {
        if (LATE.includes(i)) right.add(i); $("late-say").textContent = !LATE.includes(i) ? "This one lies on the line. Look for a dot beside it." : right.size < 3 ? `Right: it shows the setting before, ${SET[i - 1]} A. It goes back there. ${right.size} of 3 found.` : "All three are back on the line. That is what the project's repair program does with every file of that day."; draw();
        svg.querySelectorAll(".shot")[i]?.focus({ preventScroll: true });
      };
      g.addEventListener("click", press); g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(); } });
    });
  }
  narrow.addEventListener("change", draw); draw();
}
