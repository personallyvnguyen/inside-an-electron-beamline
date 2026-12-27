// What the report's figures share: elements, a chart's frame, dots one can press, and rows of choices.

const NS = "http://www.w3.org/2000/svg";
/** An SVG element with its attributes and text */
export const svg = (name, a = {}, text) => { const e = document.createElementNS(NS, name); for (const k in a) e.setAttribute(k, a[k]); if (text !== undefined) e.textContent = text; return e; };
/** An HTML element with its properties and children */
export const el = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
/** A number for reading: three digits, a real minus */
export const show = (v, digits = 3) => { const a = Math.abs(v); return (a >= 100 ? v.toFixed(0) : a === 0 ? "0" : v.toFixed(Math.max(0, digits - 1 - Math.floor(Math.log10(a))))).replace("-", "\u2212"); };
export const signed = (v, digits = 1) => `${v > 0 ? "+" : ""}${v.toFixed(digits)}`.replace("-", "\u2212").replace(/^\+(0\.?0*)$/, "$1");
export const median = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };

/** A frame `w` by `h` with axes. `x`, `y`: {from, to, ticks: [value or [value, words]], name, log}. Returns {svg, X, Y}: the drawing,
 * and where a value stands in it. */
export function frame(w, h, x, y, says) {
  const L = 50, R = 14, T = 30, B = 50, to = (v, a) => (a.log ? Math.log(v / a.from) / Math.log(a.to / a.from) : (v - a.from) / (a.to - a.from));
  const X = (v) => L + (w - L - R) * to(v, x), Y = (v) => h - B - (h - T - B) * to(v, y), s = svg("svg", { viewBox: `0 0 ${w} ${h}`, class: "plot", role: "group", "aria-label": says });
  const words = (t) => (Array.isArray(t) ? t : [t, String(t).replace("-", "\u2212")]);
  for (const t of x.ticks) { const [v, n] = words(t); s.append(svg("line", { class: "grid", x1: X(v), x2: X(v), y1: T, y2: h - B }), svg("text", { x: X(v), y: h - B + 20, "text-anchor": "middle" }, n)); }
  for (const t of y.ticks) { const [v, n] = words(t); s.append(svg("line", { class: "grid", x1: L, x2: w - R, y1: Y(v), y2: Y(v) }), svg("text", { x: L - 8, y: Y(v) + 5, "text-anchor": "end" }, n)); }
  s.append(svg("text", { x: (L + w - R) / 2, y: h - 7, "text-anchor": "middle" }, x.name), svg("text", { class: "name", x: 0, y: 16 }, y.name));
  return { svg: s, X, Y };
}
export const line = (points, kind) => svg("path", { class: `line ${kind}`, d: `M${points.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}` });
/** A dot at `x`, `y`: round, or square for `kind` "two" and a triangle for "three", so that a colour is never alone */
export function dot(x, y, kind, r = 6) {
  return kind.startsWith("two") ? svg("rect", { class: `dot ${kind}`, x: x - r + 0.5, y: y - r + 0.5, width: 2 * r - 1, height: 2 * r - 1 })
    : kind.startsWith("three") ? svg("path", { class: `dot ${kind}`, d: `M${x} ${y - r - 1}l${r + 1} ${2 * r}h${-2 * r - 2}z` }) : svg("circle", { class: `dot ${kind}`, cx: x, cy: y, r });
}
/** `marks` can be pressed, and gone through with the arrow keys, one stop of the Tab key in all; `chosen(i)` is told which */
export function pressable(s, marks, now, chosen, names) {
  const go = (i, focus) => { marks.forEach((m, j) => { m.classList.toggle("on", i === j); m.setAttribute("tabindex", i === j || (i < 0 && !j) ? 0 : -1); m.setAttribute("aria-pressed", i === j); }); if (i >= 0) { s.append(marks[i]); if (focus) marks[i].focus({ preventScroll: true }); chosen(i); } };
  marks.forEach((m, i) => {
    m.setAttribute("role", "button"); m.setAttribute("aria-label", names(i)); m.addEventListener("click", () => go(i));
    m.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) go((i + d + marks.length) % marks.length, true); else if (e.key === "Enter" || e.key === " ") go(i); else return; e.preventDefault(); });
  });
  go(now);
}
/** The mark nearest to a press anywhere in the drawing `s`: small dots need no exact finger. `places` [[x, y], ...] in its units */
export function nearest(s, places, chosen) {
  s.addEventListener("click", (e) => {
    const b = s.getBoundingClientRect(), k = s.viewBox.baseVal.width / b.width, x = (e.clientX - b.left) * k, y = (e.clientY - b.top) * k; let i = -1, d = 30 * k;
    places.forEach(([a, c], j) => { const q = Math.hypot(a - x, c - y); if (q < d) { d = q; i = j; } }); if (i >= 0) chosen(i);
  });
}
/** A row of buttons, one of them on: `options` [[value, words], ...]. `row.set(value)` marks another. */
export function choices(label, options, now, chosen) {
  const row = el("div", { className: "choices" }, el("span", { textContent: label })), group = el("div"); group.setAttribute("role", "group"); group.setAttribute("aria-label", label); row.append(group);
  const all = options.map(([v, t]) => { const b = el("button", { type: "button", textContent: t }); b.addEventListener("click", () => chosen(v)); group.append(b); return [v, b]; });
  row.set = (x) => all.forEach(([v, b]) => b.setAttribute("aria-pressed", String(v === x))); row.set(now); return row;
}
/** Draws again with the figure's width, now and whenever it changes */
export function wide(stage, draw) {
  let w = 0; const go = () => { const n = Math.round(stage.clientWidth); if (n && n !== w) { w = n; draw(n); } };
  new ResizeObserver(go).observe(stage); go(); return () => draw(w);
}
/** The simulator at a setting {knob: value}, the knob `hold` in hand */
export const simulator = (knobs, hold) => { const q = new URLSearchParams(knobs); q.set("screen", "YAG7"); if (hold) q.set("hold", hold); return `../simulator/?${q}`; };
