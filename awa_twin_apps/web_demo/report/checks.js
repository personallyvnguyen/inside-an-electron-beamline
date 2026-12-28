// The figures on how far the numbers can be trusted: a ball's field, where RF-Track settles, two programs at 155 settings.
import { choices, dot, el, frame, line, nearest, pressable, show, signed, simulator, svg, wide } from "./chart.js";

/** Fig. 3: the error of a charged ball's field on finer and finer grids */
export function ball(box, { ball: B }) {
  const stage = el("div"), say = el("p", { className: "say" }); say.setAttribute("aria-live", "polite"); box.append(stage, say); let now = 1;
  const draw = (full) => {
    const w = Math.min(full, 820), f = frame(w, 360, { from: 7, to: 74, log: true, ticks: B.map((b) => b[0]), name: "Grid nodes across the bunch" }, { from: 0.02, to: 40, log: true, ticks: [0.1, 1, 10], name: "Error of the field, percent" }, "Error of the field against the grid");
    const at = B.map(([n, e]) => [f.X(n), f.Y(e)]);
    f.svg.append(line(B.map(([n]) => [f.X(n), f.Y(B[1][1] * (B[1][0] / n) ** 2)]), "guide"), line(at, "one"));
    const marks = at.map(([x, y]) => dot(x, y, "one", 8)); f.svg.append(...marks);
    pressable(f.svg, marks, now, (i) => { now = i; const [n, e] = B[i]; say.replaceChildren(el("b", { textContent: `${show(e, 2)} percent ` }), `off with ${n} by ${n} by ${2 * n} nodes${n === 16 ? ", the usual grid" : ""}. ${i ? `The error is ${show(B[i - 1][1] / e, 2)} times smaller than with half as many nodes across.` : "The dashed line is what a second-order method would give."}`); }, (i) => `${B[i][0]} nodes: ${show(B[i][1], 2)} percent`);
    stage.replaceChildren(f.svg); f.svg.style.maxWidth = `${w}px`;
  };
  wide(stage, draw);
}

const CASES = { nom: "2 nC, start settings", foc: "2 nC, SolM at 460 A", low: "0.1 nC", nosc: "No push between electrons" };
const SMALL = { "1e-8": "10\u207b\u2078", "1e-9": "10\u207b\u2079", "1e-10": "10\u207b\u00b9\u2070" };
const caseOf = (r) => (r.id.includes("nosc") ? "nosc" : r.case);
// How the steps of a run were chosen, in words
function steps(r) {
  const v = r.volume; if (v.odeint_algorithm) return `Fixed steps, ${v.dt_mm} mm/c`;
  if (v.odeint_epsabs) return `Tolerance ${SMALL[v.odeint_epsabs.toExponential().replace("e-0", "e-")]}`;
  if (v.dt_mm) return `Written out every ${v.dt_mm} mm/c`;
  return r.push?.dt_mm ? `Push every ${r.push.dt_mm} mm/c` : "Tolerance 10\u207b\u2076, usual";
}
const CHOICES = [["Macroparticles", (r) => r.n, (v) => v.toLocaleString("en")], ["Grid", (r) => r.grid.join(" \u00d7 "), String], ["Steps", steps, String]];

/** Fig. 4: only computed runs can be chosen; what does not exist together moves to the nearest run that does */
export function settling(box, { settling: all }) {
  const runs = all.filter((r) => CASES[caseOf(r)]); let kind = "nom", now = runs.find((r) => r.id === "nom.n10000");
  const rows = el("div", { className: "rows" }), out = el("div", { className: "readout" }), stage = el("div"), note = el("p", { className: "say" }); out.setAttribute("aria-live", "polite");
  const head = choices("Case", Object.entries(CASES), kind, (k) => { kind = k; now = mine().find((r) => r.id === `${k}.n10000`) || mine().find((r) => r.id.endsWith("usual")); again(); });
  box.append(head, rows, out, stage, note);
  const mine = () => runs.filter((r) => caseOf(r) === kind), reference = () => mine().find((r) => r.id === `${kind}.n10000` || r.id === "nom.nosc_usual");
  function pick(which, value) {
    const like = mine().filter((r) => CHOICES[which][1](r) === value), same = (r) => CHOICES.reduce((n, c, i) => n + (i !== which && c[1](r) === c[1](now)), 0);
    now = like.sort((a, b) => same(b) - same(a))[0]; again();
  }
  function controls() {
    rows.replaceChildren(...CHOICES.map(([label, of, words], i) => { const v = [...new Set(mine().map(of))].sort((a, b) => (typeof a === "number" ? a - b : b.endsWith("usual") - a.endsWith("usual") || a.localeCompare(b))); return choices(label, v.map((x) => [x, words(x)]), of(now), (x) => pick(i, x)); }));
  }
  function read() {
    const ref = reference();
    out.replaceChildren(...["YAG1", "YAG4"].flatMap((y) => [["Size", "mm"], ["Emittance", "mm mrad"]].map(([n, u], i) => el("div", {}, el("span", { textContent: `${n} at ${y}` }), el("b", { textContent: `${show(now.at[y][i])} ${u}` }), el("small", { textContent: now === ref ? "the usual run" : `${signed(100 * (now.at[y][i] / ref.at[y][i] - 1))} % against the usual run` })))));
    note.textContent = "Each dot is one run of RF-Track. Press one, or choose above. Only what was computed can be chosen; nothing is guessed between.";
  }
  function draw(w) {
    const list = mine(), v = list.flatMap((r) => [r.at.YAG1[1], r.at.YAG4[1]]), lo = Math.min(...v), hi = Math.max(...v), pad = (hi - lo) * 0.1, tick = [0.05, 0.1, 0.2, 0.5].find((t) => (hi - lo + 2 * pad) / t < (w < 600 ? 6 : 10)) || 1;
    const ticks = []; for (let t = Math.ceil((lo - pad) / tick); t * tick <= hi + pad; t++) ticks.push([t * tick, (t * tick).toFixed(tick < 0.1 ? 2 : 1)]);
    const f = frame(w, 220, { from: lo - pad, to: hi + pad, ticks, name: "Emittance, mm mrad" }, { from: 0, to: 2, ticks: [[1.45, "YAG1"], [0.55, "YAG4"]], name: "" }, "Emittance of every run");
    const place = (r, k) => [f.X(r.at[k ? "YAG4" : "YAG1"][1]), f.Y(k ? 0.55 : 1.45)], both = [0, 1].flatMap((k) => list.map((r) => ({ r, k, p: place(r, k) })));
    f.svg.append(...both.map((d) => { const m = dot(...d.p, d.k ? "two" : "one", d.r === now ? 10 : 6); if (d.r === now) m.classList.add("on"); else m.classList.add("faint"); return m; }));
    for (const k of [0, 1]) { const [x, y] = place(now, k); f.svg.append(svg("text", { class: "name", x, y: y - 17, "text-anchor": x > w - 70 ? "end" : "middle" }, show(now.at[k ? "YAG4" : "YAG1"][1]))); }
    nearest(f.svg, both.map((d) => d.p), (i) => { now = both[i].r; again(); }); stage.replaceChildren(f.svg);
  }
  const redraw = wide(stage, draw);
  function again() { head.set(kind); controls(); read(); redraw(); }
  again();
}

/** Fig. 5: each dot is one setting, computed by both programs */
export function comparison(box, { comparison: R }) {
  let screen = "YAG4", now = R.find((r) => r.id === "base"); const stage = el("div"), say = el("p", { className: "say" }); say.setAttribute("aria-live", "polite");
  const head = choices("Screen", ["YAG1", "YAG4", "YAG7"].map((y) => [y, y]), screen, (y) => { screen = y; head.set(y); redraw(); }); head.lastChild.dataset.along = ""; // the screens as they stand (../direction.js)
  const key = el("p", { className: "key", innerHTML: '<span><i class="one"></i>one knob changed, both computed finely</span><span><i class="two"></i>many knobs changed, both coarsely</span>' });
  box.append(head, key, stage, say); const off = (r, i) => 100 * (r.at[screen][i][1] / r.at[screen][i][0] - 1);
  const named = (r) => { const k = Object.entries(r.knobs); return !k.length ? (r.id === "base" ? "The start settings" : "A setting with parts moved out of line") : k.length === 1 ? `${k[0][0]} at ${show(k[0][1])}` : `A setting with ${k.length} knobs changed`; };
  function tell() {
    if (!now.at[screen]) { say.textContent = `${named(now)}: too few electrons reach ${screen}.`; return; }
    const [s, e] = now.at[screen];
    say.replaceChildren(el("b", { textContent: `${named(now)}. ` }), `Size: RF-Track ${show(s[0])}, Pocketbeam ${show(s[1])} mm (${signed(off(now, 0))} %). Emittance: ${show(e[0])} and ${show(e[1])} mm mrad (${signed(off(now, 1))} %). `);
    if (Object.keys(now.knobs).length && !now.id.startsWith("mis")) say.append(el("a", { href: simulator(now.knobs), textContent: "Open this setting in the simulator" }));
  }
  function draw(w) {
    const list = R.filter((r) => r.at[screen]), x = list.map((r) => off(r, 0)), y = list.map((r) => off(r, 1)), round = (v, up) => (up ? Math.ceil : Math.floor)(v / 5) * 5, a = Math.min(-5, round(Math.min(...x))), b = Math.max(5, round(Math.max(...x), 1)), c = Math.min(-5, round(Math.min(...y))), d = Math.max(5, round(Math.max(...y), 1));
    const five = (p, q) => Array.from({ length: (q - p) / 5 + 1 }, (_, i) => [p + 5 * i, signed(p + 5 * i, 0)]);
    const f = frame(w, w < 600 ? 380 : 480, { from: a, to: b, ticks: five(a, b), name: "Size: Pocketbeam against RF-Track, percent" }, { from: c, to: d, ticks: five(c, d), name: "Emittance, the same" }, "Differences of two programs");
    f.svg.append(svg("line", { class: "zero", x1: f.X(0), x2: f.X(0), y1: f.Y(d), y2: f.Y(c) }), svg("line", { class: "zero", x1: f.X(a), x2: f.X(b), y1: f.Y(0), y2: f.Y(0) }));
    const at = list.map((r) => [f.X(off(r, 0)), f.Y(off(r, 1))]), marks = list.map((r, i) => dot(...at[i], r.kind === "off" ? "two" : "one", 5));
    f.svg.append(...marks); const go = (i) => { now = list[i]; tell(); };
    pressable(f.svg, marks, list.indexOf(now), go, (i) => named(list[i])); nearest(f.svg, at, (i) => { marks.forEach((m) => m.classList.remove("on")); marks[i].classList.add("on"); f.svg.append(marks[i]); go(i); });
    stage.replaceChildren(f.svg); tell();
  }
  const redraw = wide(stage, draw);
}
