// Step 3: the machine from its drawings: fields above, the beam below, and what happens without one part.
import { $, C, between, few, mix, spot, stage, trace, word } from "./draw.js";

const LENGTH = 17.8, PIPE = 20; // m, mm
const SAYS = {
  all: "With everything in place the beam stays a few millimetres wide over 18 metres.",
  magnet: "Without the main magnet nothing holds the bunch together at the start, and it swells to between three and six times the width.",
  linacs: "Without the cavities the electrons stay slow. Slow electrons push each other apart for longer, and many hit the pipe.",
  push: "Electrons that did not push each other would make a far thinner beam. That push is the hard part to compute.",
};
const FIELD = { SolBF: "SolBF", SolM: "SolM", SolL1: "SolL", SolL2: "SolL", SolL4: "SolL", Gun: "Gun" };

export function building(data) {
  const canvas = $("line"), buttons = [...document.querySelectorAll("#without button")]; let part = "all", from = data.parts.all.w, since = 0, held = null, last = 0;
  const now = () => performance.now() / 1000, widths = () => { const f = Math.min(1, (now() - since) / 0.7); return data.parts[part].w.map((v, i) => mix(from[i] ?? 30, v ?? 30, f)); };
  const again = stage(canvas, (c, w, h, t) => {
    Direction.canvas(c, w);
    const X = (z) => 10 + (z / LENGTH) * (w - 20), top = 0.2 * h, y = 0.645 * h, k = (0.24 * h) / PIPE, tall = 0.1 * h, out = (n, kind) => (part === "magnet" && n === "SolM") || (part === "linacs" && /^L\d/.test(n)), rms = widths();
    word(c, "fields from the tables", w, 16, C.dim, "right", w);
    for (const [n, kind, z, wide] of data.elements) {
      const f = data.fields[FIELD[n] || (/^L\d/.test(n) ? "L" : "")], gone = out(n, kind);
      if (f) { const start = n === "Gun" ? 0 : z, points = f.v.map((v, i) => [X(start + mix(f.from, f.to, i / (f.v.length - 1))), top - v * tall * (n.startsWith("SolL") ? 0.35 : 1)]); c.setLineDash(gone ? [2, 5] : []); if (n.startsWith("SolL") && n !== "SolM") c.globalAlpha = 0.45; trace(c, points, kind === "cavity" ? C.copper : C.solenoid, gone ? 1 : 2); c.setLineDash([]); c.globalAlpha = 1; }
      c.fillStyle = kind === "cavity" ? C.copper : kind === "screen" ? C.crystal : C[kind]; c.globalAlpha = gone ? 0.18 : 1; const n2 = Math.max(kind === "screen" ? 2 : 3, X(wide) - 10);
      if (kind === "screen") c.fillRect(X(z) - 1, y - 0.24 * h, 2, 0.48 * h); else for (const s of [-1, 1]) c.fillRect(X(z) - n2 / 2, y + s * 0.265 * h - 0.02 * h, n2, 0.04 * h); c.globalAlpha = 1;
    }
    c.fillStyle = C.steel; for (const s of [-1, 1]) c.fillRect(0, y + s * 0.24 * h, w, 1.5);
    c.save(); c.beginPath(); c.rect(0, y - 0.24 * h, w, 0.48 * h); c.clip();
    if (part !== "all") { c.setLineDash([4, 5]); for (const s of [-1, 1]) trace(c, data.z.map((z, i) => [X(z), y + s * 2 * k * data.parts.all.w[i]]), C.dim, 1.5); c.setLineDash([]); }
    c.fillStyle = "rgba(162,236,104,.4)"; c.beginPath(); data.z.forEach((z, i) => c.lineTo(X(z), y - 2 * k * rms[i])); for (let i = rms.length - 1; i >= 0; i--) c.lineTo(X(data.z[i]), y + 2 * k * rms[i]); c.fill();
    const z = held ?? (t === null ? 9.5 : LENGTH * ((t / 7) % 1)), r = between(data.z, rms, z); c.save(); c.translate(X(z), y); c.scale(0.5, 1); spot(c, 0, 0, k * r + 2, 1); c.restore(); c.restore();
    c.fillStyle = "rgba(246,242,234,.5)"; c.fillRect(X(z), 0.08 * h, 1, 0.85 * h);
    word(c, "gun", 10, h - 4, C.dim); word(c, "last screen, 17.8 m", w, h - 4, C.dim, "right", w);
    if (now() - last > 0.2 || held !== null) { last = now(); $("line-say").innerHTML = `<b>${SAYS[part]}</b> <span>At ${few(z)} m: ${r > PIPE ? "wider than the pipe" : `rms width ${few(r)} mm`}, ${few(between(data.z, data.parts[part].e, z), 0)} MeV. The green band shows two rms widths.</span>`; }
  });
  buttons.forEach((b) => b.addEventListener("click", () => { from = widths(); since = now(); part = b.dataset.part; buttons.forEach((q) => q.setAttribute("aria-pressed", q === b)); if (!b.matches(":focus-visible")) held = null; again(); setTimeout(again, 720); }));
  canvas.addEventListener("pointermove", (e) => { const b = canvas.getBoundingClientRect(); held = Math.min(LENGTH, Math.max(0, ((Direction.place((e.clientX - b.left) / b.width) * b.width - 10) / (b.width - 20)) * LENGTH)); again(); });
  canvas.addEventListener("pointerleave", () => { held = null; });
}
