// The right edge of the panel behind the doors: drag it, or the arrow keys on it, to make the panel wider; a double click
// puts it back. The width is kept in this browser. Without a choice it is a third of the window (flight.css, --panel-w).
const KEPT = "flight-panel", LEAST = 420;
// what the machine and the console keep beside it [px]
const most = () => Math.max(LEAST, innerWidth - Math.max(480, innerWidth * 0.36));

export function edge(box, panel, changed) {
  const e = Object.assign(document.createElement("div"), { id: "edge", tabIndex: 0, title: "Drag to make the panel wider or narrower" });
  for (const [k, v] of Object.entries({ role: "separator", "aria-orientation": "vertical", "aria-label": "Width of the panel" })) e.setAttribute(k, v);
  let wish = null, held = false;
  try { wish = Number(localStorage.getItem(KEPT)) || null; } catch { /* a browser that keeps nothing */ }
  const put = () => {
    if (wish) box.style.setProperty("--panel-w", `${Math.round(Math.min(most(), Math.max(LEAST, wish)))}px`); else box.style.removeProperty("--panel-w");
    e.setAttribute("aria-valuenow", panel.offsetWidth);
    changed();
  };
  const keep = () => { try { if (wish) localStorage.setItem(KEPT, Math.round(wish)); else localStorage.removeItem(KEPT); } catch { /* the same */ } };
  const to = (px) => { wish = Math.min(most(), Math.max(LEAST, px)); put(); };
  e.addEventListener("pointerdown", (ev) => { held = true; e.setPointerCapture(ev.pointerId); ev.preventDefault(); });
  e.addEventListener("pointermove", (ev) => { if (held) to(ev.clientX - box.getBoundingClientRect().left); });
  for (const name of ["pointerup", "pointercancel"]) e.addEventListener(name, () => { if (held) { held = false; keep(); } });
  e.addEventListener("dblclick", () => { wish = null; put(); keep(); });
  e.addEventListener("keydown", (ev) => {
    const step = { ArrowLeft: -40, ArrowRight: 40 }[ev.key];
    if (!step) return;
    ev.preventDefault();
    ev.stopPropagation();
    to(panel.offsetWidth + step);
    keep();
  });
  addEventListener("resize", put);
  panel.after(e);
  put();
}
