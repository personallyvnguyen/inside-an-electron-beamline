// The figures on what was found: magnets with errors, the gun's phase, every knob alone.
import { choices, dot, el, frame, line, median, nearest, show, simulator, svg, wide } from "./chart.js";

/** Fig. 7: 64 runs with random errors on the four magnets */
export function errors(box, { errors: E, exact }) {
  const levels = Object.keys(E); let level = "1.0%", now = null; const words = (l) => `${parseFloat(l)} %`;
  const stage = el("div"), out = el("div", { className: "readout" }); out.setAttribute("aria-live", "polite");
  const head = choices("Error of each magnet, rms", levels.map((l) => [l, words(l)]), level, (l) => { level = l; now = null; again(); }); box.append(head, out, stage);
  function draw(w) {
    const f = frame(w, 380, { from: -0.5, to: 3.5, ticks: levels.map((l, i) => [i, words(l)]), name: "Error of each of the four magnets, rms" }, { from: 0, to: 0.65, ticks: [0, 0.2, 0.4, 0.6], name: "Spot at YAG7, mm" }, "Spot against the error of the magnets"), at = [];
    const slot = Math.min(170, f.X(1) - f.X(0)) * 0.7;
    levels.forEach((l, i) => { const m = median(E[l]); E[l].forEach((v, j) => { const x = f.X(i) + (j / 15 - 0.5) * slot, y = f.Y(v), d = dot(x, y, `one${l === level ? "" : " faint"}`, 5); if (l === level && j === now) d.classList.add("on"); f.svg.append(d); at.push([l, j, [x, y]]); }); f.svg.append(svg("line", { class: "middle", x1: f.X(i) - slot * 0.62, x2: f.X(i) + slot * 0.62, y1: f.Y(m), y2: f.Y(m) })); });
    f.svg.append(svg("line", { class: "line guide", x1: f.X(-0.5), x2: f.X(3.5), y1: f.Y(exact), y2: f.Y(exact) }), svg("text", { x: f.X(-0.5) + 6, y: f.Y(exact) + 20 }, "without errors"));
    nearest(f.svg, at.map((a) => a[2]), (i) => { [level, now] = at[i]; again(); }); stage.replaceChildren(f.svg);
  }
  const redraw = wide(stage, draw);
  function again() {
    head.set(level); const v = E[level], cell = (n, x, more) => el("div", {}, el("span", { textContent: n }), el("b", { textContent: `${show(x, 2)} mm` }), el("small", { textContent: more }));
    out.replaceChildren(cell("Middle of 16 runs", median(v), `${show(median(v) / exact, 2)} times the spot without errors`), cell("Worst of 16 runs", Math.max(...v), `${show(Math.max(...v) / exact, 2)} times`), cell("The run you pressed", v[now ?? 0], now === null ? "the smallest; press another dot" : `number ${now + 1} of 16 by size`)); redraw();
  }
  again();
}

const FIELDS = [[0.9, "three", "0.9 of the usual field"], [1, "one", "the usual field"], [1.17, "two", "1.17 of the usual field"]];
/** Fig. 8: the shift by a fixed kick and the size, at every computed phase of the gun */
export function phase(box, { phase: P, candidates }) {
  const of = (g) => P.filter((r) => r[0] === 100 && r[1] === g && r[2] >= -40 && r[2] <= 35), places = [...new Set(of(1).map((r) => r[2]))]; let g = 1, i = places.indexOf(0);
  const head = choices("Field of the gun", FIELDS.map((f) => [f[0], f[2]]), g, (v) => { g = v; head.set(v); redraw(); }), slide = el("input", { type: "range", min: 0, max: places.length - 1, step: 1, value: i }), out = el("div", { className: "readout" }), stage = el("div", { className: "pair" });
  slide.setAttribute("aria-label", "Gun phase from the energy crest"); slide.addEventListener("input", () => { i = +slide.value; redraw(); }); out.setAttribute("aria-live", "polite");
  const at = el("output"); box.append(head, el("label", { className: "slide" }, el("span", {}, "Gun phase from the energy crest: ", at), slide), out, stage);
  function one(w, k, name, from, to, ticks) {
    const f = frame(w, 330, { from: -42, to: 37, ticks: [-40, -20, 0, 20], name: "Gun phase from the energy crest, degrees" }, { from, to, ticks, name }, name), spots = [];
    f.svg.append(svg("line", { class: "zero", x1: f.X(places[i]), x2: f.X(places[i]), y1: f.Y(from), y2: f.Y(to) }));
    for (const c of candidates) f.svg.append(svg("line", { class: "line guide", x1: f.X(c), x2: f.X(c), y1: f.Y(from), y2: f.Y(to) }));
    for (const [v, kind] of FIELDS) { const r = of(v), p = r.map((x) => [f.X(x[2]), f.Y(x[k])]), faint = v === g ? "" : " faint"; f.svg.append(line(p, kind + faint)); r.forEach((x, j) => { const d = dot(...p[j], kind + faint, 4); if (v === g && x[2] === places[i]) d.classList.add("on"); f.svg.append(d); spots.push([v, x[2], p[j]]); }); }
    nearest(f.svg, spots.map((s) => s[2]), (j) => { g = spots[j][0]; i = Math.max(0, places.indexOf(spots[j][1])); slide.value = i; head.set(g); redraw(); }); return f.svg;
  }
  function draw(w) {
    const half = w < 760 ? w : (w - 36) / 2, r = of(g).find((x) => x[2] === places[i]), all = of(g), least = (k) => all.reduce((a, b) => (b[k] < a[k] ? b : a))[2], deg = (v) => `${show(v)}\u00b0`;
    stage.replaceChildren(one(half, 3, "Shift at YAG1 by a fixed kick, mm", 6, 10.2, [6, 7, 8, 9, 10]), one(half, 4, "Size at YAG1, rms, mm", 0, 10.2, [0, 2, 4, 6, 8, 10])); at.textContent = deg(places[i]); slide.setAttribute("aria-valuetext", deg(places[i]));
    const cell = (n, v, m) => el("div", {}, el("span", { textContent: n }), el("b", { textContent: v }), el("small", { textContent: m }));
    out.replaceChildren(cell("Shift by the kick", r ? `${show(r[3])} mm` : "not computed", `least at ${deg(least(3))}, near the crest`), cell("Size", r ? `${show(r[4])} mm` : "not computed", `smallest at ${deg(least(4))} with this field`));
  }
  const redraw = wide(stage, draw);
}

const ASKED = { alone_size_YAG7_x: "Size at YAG7", alone_size_YAG4_x: "Size at YAG4", alone_size_YAG1_x: "Size at YAG1", alone_emittance_YAG4_x: "Emittance at YAG4", alone_emittance_YAG7_x: "Emittance at YAG7", alone_spread_YAG7_x: "Energy spread at YAG7" };
const PLAIN = { charge_pC: "Bunch charge", laser_length_ps: "Pulse length", laser_rise_ps: "Pulse edge", work_function_eV: "Work function", laser_thin: "Laser thinned", laser_thin_deg: "Direction of the thinning", gun_pitch_mrad: "Gun pitch", gun_yaw_mrad: "Gun yaw", laser_scale_x: "Laser spot, x", laser_scale_y: "Laser spot, y", laser_x_mm: "Laser place, x", laser_y_mm: "Laser place, y" };
const nameOf = (k) => PLAIN[k] || k.replace("_current", "").replace("_K1", "").replace("_P_actual", " power").replace("_phid", " phase").replace(/_strength_(.)/, ", $1");
/** Fig. 9: how much each knob alone changes the chosen quantity */
export function knobs(box, { knobs: K }) {
  let asked = "alone_size_YAG7_x", charge = "2000", now = null; const stage = el("div"), say = el("p", { className: "say" }); say.setAttribute("aria-live", "polite");
  const first = choices("What changes", Object.entries(ASKED), asked, (a) => { asked = a; first.set(a); redraw(); }), second = choices("Bunch charge", [["2000", "2 nC"], ["1000", "1 nC"]], charge, (c) => { charge = c; second.set(c); redraw(); });
  box.append(first, second, stage, say);
  function draw(w) {
    const list = K.filter((r) => r.charge_pC === charge && r[asked]).sort((a, b) => b[asked] - a[asked]).slice(0, 10), top = +list[0][asked], step = 34, L = w < 600 ? 122 : 170, to = (v) => L + (w - L - 60) * Math.log(v) / Math.log(top * 1.05), h = step * list.length + 46;
    const s = svg("svg", { viewBox: `0 0 ${w} ${h}`, class: "plot", role: "group", "aria-label": ASKED[asked] }); now = list.find((r) => r.knob === now?.knob) || list[0];
    for (const t of (top > 4 ? [1, 2, 5, 10, 20, 50] : [1, 1.5, 2, 3]).filter((t) => t <= top)) s.append(svg("line", { class: "grid", x1: to(t), x2: to(t), y1: 0, y2: h - 44 }), svg("text", { x: to(t), y: h - 26, "text-anchor": "middle" }, t));
    s.append(svg("text", { x: L + (w - L - 60) / 2, y: h - 5, "text-anchor": "middle" }, "Largest over smallest value"));
    list.forEach((r, i) => {
      const y = step * i + step / 2, skew = /^DQ[123]_/.test(r.knob), row = svg("g", { role: "button", tabindex: 0, class: `bar${r === now ? " on" : ""}`, "aria-label": `${nameOf(r.knob)}: ${r[asked]} times` });
      row.append(svg("rect", { class: "back", x: 0, y: step * i + 1, width: w, height: step - 2 }), svg("text", { class: "name", x: 6, y: y + 5 }, nameOf(r.knob)), svg("line", { class: "stick", x1: to(1), x2: to(+r[asked]), y1: y, y2: y }), dot(to(+r[asked]), y, skew ? "one open" : "one", 6), svg("text", { x: to(+r[asked]) + 12, y: y + 5 }, r[asked]));
      const go = () => { now = r; redraw(); }; row.addEventListener("click", go); row.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); stage.querySelector(".on").focus(); } }); s.append(row);
    });
    stage.replaceChildren(s); const share = now.knob === "charge_pC", skew = /^DQ[123]_/.test(now.knob);
    say.replaceChildren(el("b", { textContent: `${nameOf(now.knob)}: ` }), `turned from ${share ? `${now.low} to ${now.high} times the charge` : `${now.low} to ${now.high}`.replaceAll("-", "\u2212")}, the largest value is ${now[asked]} times the smallest.${skew ? " Open circle: a paper describes this magnet as turned by 45\u00b0, the model has it upright." : ""} `, el("a", { href: simulator({ charge_pC: charge }, now.knob), textContent: "Turn it in the simulator" }));
  }
  const redraw = wide(stage, draw);
}
