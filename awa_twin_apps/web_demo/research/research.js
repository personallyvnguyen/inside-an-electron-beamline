"use strict";
// The charts, drawn from the page's own tables, so that every number stands in one place. A point or bar that is pressed
// says where it comes from in the line below its chart.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const el = (n, a = {}, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t !== undefined) e.textContent = t; return e; };
  // words of a drawing that explain themselves (terms.js): "Charge, [nC]" with the ids of its marked parts
  const told = (a, text, ...ids) => { const e = el("text", a); text.split(/[[\]]/).forEach((t, i) => t && e.append(i % 2 ? el("tspan", { "data-term": ids[(i - 1) / 2], tabindex: 0, role: "button" }, t) : t)); return e; };
  const rows = (id) => [...document.querySelectorAll(`#${id} tbody tr`)].map((r) => ({ d: r.dataset, t: [...r.cells].map((c) => c.textContent), src: r.cells[r.cells.length - 1].querySelector("a") }));
  document.querySelectorAll(".wide table").forEach((t) => { const h = [...t.tHead.rows[0].cells].map((c) => c.textContent); for (const r of t.tBodies[0].rows) [...r.cells].forEach((c, i) => i && (c.dataset.head = h[i])); });

  function press(g, fig, words, src) {
    g.setAttribute("tabindex", 0); g.setAttribute("role", "button"); g.setAttribute("aria-label", words);
    const go = () => {
      fig.querySelectorAll(".on").forEach((x) => x.classList.remove("on")); g.classList.add("on"); fig.said = words;
      const s = fig.querySelector(".say"); s.textContent = words + " ";
      if (src) { const a = document.createElement("a"); a.href = src.getAttribute("href"); a.textContent = `Source ${src.textContent}`; s.append(a); }
    };
    g.addEventListener("click", go); g.addEventListener("focus", go);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    if (fig.said === words) g.classList.add("on");
  }
  const shape = (k, x, y, r = 6) => k === "awa" || k === "other" ? el("path", { class: `mark ${k}`, d: `M${x} ${y - r - 2}l${r + 2} ${r + 2}l${-r - 2} ${r + 2}l${-r - 2} ${-r - 2}z` })
    : k === "best" || k === "start" ? el("rect", { class: `mark ${k}`, x: x - r + 0.5, y: y - r + 0.5, width: 2 * r - 1, height: 2 * r - 1 }) : el("circle", { class: `mark ${k}`, cx: x, cy: y, r });
  const paint = (fig, svg) => { fig.querySelector("svg.plot")?.remove(); svg.classList.add("plot"); fig.insertBefore(svg, fig.querySelector(".say")); };

  function emittance(fig, w) {
    const R = rows("t-emittance"), small = w < 600, h = small ? 420 : 470, L = 46, B = 52, T = 34, E = 14;
    const X = (q) => L + (w - L - E) * (Math.log10(q) + 2.1) / 3.9, Y = (e) => T + (h - T - B) * (2.05 - Math.log10(e)) / 3.1, s = el("svg", { viewBox: `0 0 ${w} ${h}`, role: "group", "aria-label": "Emittance against charge" });
    for (const q of [0.01, 0.1, 1, 10, 50]) s.append(el("line", { class: "grid", x1: X(q), x2: X(q), y1: T, y2: h - B }), el("text", { x: X(q), y: h - B + 19, "text-anchor": "middle" }, q));
    for (const e of [0.1, 1, 10, 100]) s.append(el("line", { class: "grid", x1: L, x2: w - E, y1: Y(e), y2: Y(e) }), el("text", { x: L - 8, y: Y(e) + 5, "text-anchor": "end" }, e));
    s.append(told({ x: (L + w - E) / 2, y: h - 8, "text-anchor": "middle" }, small ? "Charge of one bunch, [nC]" : "Charge of one bunch, [nC] (1 nC is 6.2 billion electrons)", "nC"), told({ x: 0, y: 16 }, "[Emittance], [mm mrad]", "emittance", "mm-mrad"));
    for (const k of ["start", "best"]) s.append(el("path", { class: k, d: "M" + R.filter((r) => r.d.kind === k).map((r) => `${X(+r.d.x)} ${Y(+r.d.y)}`).join("L") }));
    for (const [t, q, e, a] of [["PITZ", 0.02, 0.108, "start"], ["SwissFEL", 0.2, 0.3, "end"], ["LCLS", 0.25, 0.85, "end"], ["Here, not tuned", 1, 70.8, "end"], ["Here, flat beam", 1, 20.3, "end"], ["This website", 0.1, 2.36, "end"], ["Planned gun", 50, 60, "end"]])
      s.append(el("text", { class: "name", x: X(q) + (a === "end" ? -14 : 14), y: Y(e) + 5, "text-anchor": a }, t));
    for (const r of [...R].sort((a, b) => (a.d.kind === "cut") - (b.d.kind === "cut"))) {
      const x = X(+r.d.x), y = Y(+r.d.y), g = el("g"), v = +r.d.err;
      if (v) g.append(el("line", { class: "awa", x1: x, x2: x, y1: Y(+r.d.y + v), y2: Y(+r.d.y - v) }));
      g.append(shape(r.d.kind, x, y), el("circle", { class: "ring", cx: x, cy: y, r: 12 }));
      press(g, fig, `${r.t[0]}: ${r.t[3]} mm mrad at ${r.t[2]} nC, ${r.t[1]}. ${r.t[4]}`.trim(), r.src); s.append(g);
    }
    paint(fig, s);
    if (!fig.querySelector(".key")) {
      const k = document.createElement("p"); k.className = "key";
      for (const [c, t] of [["lab", "measured elsewhere"], ["cut", "measured elsewhere, outer 5 % left out"], ["awa", "measured on this beamline"], ["other", "simulated by the laboratory"], ["start", "this website, start"], ["best", "this website, best focusing"]]) {
        const i = document.createElement("span"), v = el("svg", { viewBox: "0 0 18 18", "aria-hidden": "true" }); v.append(shape(c, 9, 9, 5)); i.append(v, t); k.append(i);
      }
      fig.prepend(k);
    }
  }

  /** Bars, one a row, its name above it. `at` gives a value's place, `ticks` the scale, `parts` the groups with a title */
  function bars(fig, w, name, parts, at, ticks, say, label) {
    const E = 96, step = 46; let y = 4; const s = el("svg", { role: "group", "aria-label": name }), X = (v) => (w - E) * at(v), body = [];
    for (const [title, R] of parts) {
      if (title) { y += 22; body.push(el("text", { class: "strong", x: 0, y }, title)); y += 8; }
      for (const r of R) {
        const g = el("g"), v = r.d.y === "" ? null : +r.d.y, m = r.d.most ? +r.d.most : null, c = +r.d.own ? "best" : "awa";
        g.append(el("text", { class: "name", x: 0, y: y + 17 }, r.t[0]), el("rect", { class: "ring", x: -4, y: y - 1, width: w + 8, height: step - 3 }));
        if (v !== null) g.append(el("rect", { class: c, x: 0, y: y + 24, width: Math.max(2, X(v)), height: 12 }));
        if (m !== null) g.append(el("line", { class: `most ${c}`, x1: v === null ? 0 : X(v), x2: X(m), y1: y + 30, y2: y + 30, "stroke-dasharray": "3 4" }), el("line", { class: `most ${c}`, x1: X(m), x2: X(m), y1: y + 23, y2: y + 37 }));
        g.append(el("text", { x: X(m ?? v) + 8, y: y + 35 }, label(r))); press(g, fig, say(r), r.src); body.push(g); y += step;
      }
    }
    for (const [v, t] of ticks) s.append(el("line", { class: "grid", x1: X(v), x2: X(v), y1: 0, y2: y }), el("text", { x: X(v), y: y + 18, "text-anchor": at(v) ? "middle" : "start" }, t));
    s.append(...body); s.setAttribute("viewBox", `0 0 ${w} ${y + 26}`); paint(fig, s);
  }
  const codes = (fig, w) => bars(fig, w, "Difference between programs", [["", rows("t-codes")]], (v) => v / 30, [0, 10, 20, 30].map((v) => [v, `${v} %`]),
    (r) => `${r.t[0]}: ${r.d.y === "" ? "" : `${r.t[1]} percent apart${r.d.most ? " in the middle case" : ""}`}${r.d.y !== "" && r.d.most ? ", " : ""}${r.d.most ? `${r.t[2]} percent at most` : ""}. ${r.t[3]}`, (r) => r.d.most ? `${r.d.y ? r.d.y + ", " : ""}up to ${r.d.most} %` : `${r.d.y} %`);
  const speed = (fig, w) => { const R = rows("t-speed"), at = (v) => (Math.log10(v) + 4) / 7;
    bars(fig, w, "Seconds for one setting", [["This beamline", R.filter((r) => r.d.line === "this")], ["Another beamline, in one paper", R.filter((r) => r.d.line === "that")]], at, (w < 600 ? [[1e-3, "1 ms"], [1, "1 s"], [100, "100 s"]] : [[1e-3, "1 ms"], [0.01, "10 ms"], [0.1, "0.1 s"], [1, "1 s"], [10, "10 s"], [100, "100 s"]]),
      (r) => `${r.t[0]}: ${r.t[1]} seconds on ${r.t[2]}. ${r.t[3]}`, (r) => +r.d.y < 0.01 ? (r.t[1].startsWith("under") ? "under 1 ms" : "0.8 ms") : `${r.d.y} s`); };
  const draw = { emittance, codes, speed };
  const all = () => document.querySelectorAll("[data-chart]").forEach((f) => { const w = Math.round(f.clientWidth); if (w && f.at !== w) { f.at = w; draw[f.dataset.chart](f, w); } });
  all(); addEventListener("resize", all);
})();
