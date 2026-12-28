/* The results page: a chooser of charge and goal, the beam to scale, and the tables, all from data.json (made by make_results.py) */
const $ = (i) => document.getElementById(i);
const el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k in e && k !== "list" ? (e[k] = v) : e.setAttribute(k, v); e.append(...c.filter((x) => x != null)); return e; };
const num = (v) => v == null || !isFinite(v) ? "not known" : !v ? "0" : Math.abs(v) < .02 ? v.toFixed(4) : Math.abs(v) < .1 ? v.toFixed(3) : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
const shift = (v) => v == null ? "not known" : (Math.abs(v) < .005 ? 0 : v).toFixed(2);
const pct = (v) => v == null ? "not run" : `${(v * 100).toFixed(1)} percent`;
const pc = (q) => `${q.toLocaleString("en-US")} pC`;
let D, page = { goal: "structure", q: 2000 }, order = { by: "goal", up: true };
const find = (g, q) => D.cases.find((c) => c.goal === g && c.q === q);
/* A drawing in pixels, as wide as its box, drawn again when that changes: `paint(width)` gives its height and its parts */
const NS = "http://www.w3.org/2000/svg", sv = (t, a, ...c) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) if (v != null) e.setAttribute(k, v); e.append(...c); return e; };
function drawn(box, label, paint) {
  let w0 = 0; const go = () => { const w = Math.floor(box.clientWidth); if (!w || w === w0) return; w0 = w; const [h, parts] = paint(w); box.querySelector(":scope > svg")?.remove(); box.prepend(sv("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h, role: "group", "aria-label": label }, ...parts)); };
  new ResizeObserver(go).observe(box); go();
}
const write = (x, y, t, a = {}) => sv("text", { x, y, ...a }, t);
const NUMBERS = [["r95", "Radius of the tube that 95 of 100 electrons pass", "mm"], ["spot7", "Spot on the last screen, YAG7, rms", "mm"], ["emit", "Emittance at YAG4, normalized rms", "mm mrad"], ["length", "Length of the bunch, rms", "ps"], ["spread", "Energy spread, rms", "keV"], ["energy", "Energy", "MeV"]];

fetch("data.json").then((r) => r.json()).then((d) => {
  D = d;
  const u = new URLSearchParams(location.search);
  if (d.goals[u.get("goal")]) page.goal = u.get("goal");
  if (d.charges.includes(Number(u.get("charge_pC")))) page.q = Number(u.get("charge_pC"));
  if (!find(page.goal, page.q)) { const c = d.cases.find((x) => x.goal === page.goal) || d.cases[0]; page.goal = c.goal; page.q = c.q; }
  const tube = find("structure", 2000), at = $("tube-beam"); for (const [x, y] of tube.pts.best) if (Math.hypot(x, y) < .29) at.append(sv("circle", { cx: x, cy: -y, r: .005 }));
  for (const [k, g] of Object.entries(d.goals)) $("goals").append(el("button", { type: "button", textContent: g.want, onclick: () => pick(k, find(k, page.q) ? page.q : (d.cases.find((c) => c.goal === k) || {}).q), disabled: !d.cases.some((c) => c.goal === k) }));
  for (const q of d.charges) $("charges").append(el("button", { type: "button", textContent: pc(q), onclick: () => pick(page.goal, q) }));
  short(); gainsChart(); attack(); tries(); wants(); fights(); trust(); draw(); curves();
  addEventListener("resize", picture); document.addEventListener("mode", picture);
});
function pick(goal, q, d) { if (!q) return; Object.assign(page, { goal, q }); history.replaceState(null, "", `?goal=${goal}&charge_pC=${q}`); draw(); curves(); }

function draw() {
  const c = find(page.goal, page.q), g = D.goals[page.goal];
  [...$("goals").children].forEach((b, i) => b.setAttribute("aria-pressed", Object.keys(D.goals)[i] === page.goal));
  [...$("charges").children].forEach((b, i) => { b.setAttribute("aria-pressed", D.charges[i] === page.q); b.disabled = !find(page.goal, D.charges[i]); });
  $("verdict").textContent = `${g.what} is ${num(c.best[g.key])} ${g.unit}, the smallest we found.`;
  $("status").textContent = c.status === "confirmed"
    ? `Simulated, not measured. ${c.how ? c.how : c.fine ? `RF-Track computed it with ${c.n.toLocaleString("en-US")} particles, on a finer grid than the project's twin, with a 1,000 times smaller error allowed in each step and with 300 instead of 10 steps at the cathode.` : `RF-Track gave this with ${c.n.toLocaleString("en-US")} particles, but the run is being repeated: with only 10 steps at the cathode it may count lost electrons wrongly. So this number may still change.`} ${pct(c.kept)} of the electrons arrive. Our own program gives ${num(c.fast)} ${g.unit} for the same setting.${c.dropped ? ` Another setting gave ${num(c.dropped)} ${g.unit}, but it lost more than 3 percent of the electrons at the start${c.fine ? ", so it does not count" : ". That may come from the calculation alone, and it is being repeated"}.` : ""}`
    : "Simulated, not measured. Our own program found it; RF-Track has not run it.";
  if (c.quads) $("status").textContent += ` Changing only the magnets DQ4 to DQ7 gives ${num(c.quads)} ${g.unit}${c.quadsok ? "" : " in our fast program, which RF-Track has not run"}.${c.quads < c.best[g.key] * 1.05 ? " So the simpler change may do the same." : ""}`;
  $("gains").replaceChildren(el("table", {}, el("tbody", {}, ...NUMBERS.filter(([k]) => c.best[k] != null).map(([k, t, u]) => el("tr", {}, el("td", { textContent: t }), el("td", { className: "n" }, el("b", { textContent: num(c.best[k]) }), ` ${u}`))))));
  $("acts").replaceChildren(el("a", { href: link(c), textContent: "Open this setting with all its knobs" }), el("button", { type: "button", textContent: "Copy this setting as text", onclick: (e) => navigator.clipboard.writeText(text(c)).then(() => { e.target.textContent = "The setting is copied"; }) }));
  const ch = Object.entries(c.k).filter(([k, v]) => k !== "charge_pC" && Math.abs(v - D.knobs[k].today) > 1e-3);
  $("knobs").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...["Knob", "Start setting, 19 November 2026", "This setting", "Unit"].map((t, i) => el("th", { textContent: t, className: i === 1 || i === 2 ? "n" : "" })))),
    el("tbody", {}, ...ch.map(([k, v]) => { const o = D.knobs[k]; return el("tr", {}, el("td", {}, o.plain, el("small", { textContent: k })), el("td", { className: "n", textContent: num(o.today) }), el("td", { className: "n" }, el("b", { textContent: num(v) })), el("td", { textContent: o.unit })); }))), el("p", { textContent: "Every knob that is not in this table stays at the start setting." }));
  $("exact").replaceChildren(...(c.sens ? [el("p", { textContent: `Our fast program turned every knob by 1 percent, and every phase by 1 degree. It gives ${num(c.sens.base)} ${g.unit} without a change. ${c.sens.worst.map(([k, v]) => `With ${k === "charge_pC" ? "the charge" : D.knobs[k].plain} off, it gives ${num(v)} ${g.unit}.`).join(" ")} All other knobs matter less.` })] : []));
  picture(); table();
}
function link(c) { const p = new URLSearchParams(); for (const [k, v] of Object.entries(c.k)) p.set(k, +v.toFixed(3)); p.set("screen", D.goals[c.goal].screen); p.set("push", "all"); return `../data/?${p}`; }
function text(c) { return `# ${D.goals[c.goal].want}, ${c.q} pC. Simulated, not measured. ${c.status === "confirmed" ? "Computed with RF-Track" + (c.fine ? "" : ", being repeated more exactly") : "Our own program only"}\n# Knobs of awa-twin-apps; every other knob as in lattices/state_2026-11-19.yaml\n` + Object.entries(c.k).map(([k, v]) => `${k}: ${+v.toFixed(3)}  # ${D.knobs[k].unit || "pC"}, start setting ${k === "charge_pC" ? 2000 : +D.knobs[k].today.toFixed(3)}`).join("\n") + "\n"; }

/* The beam in the whole tube or on the whole screen, and the same electrons enlarged, each with its scale */
function picture() {
  const c = find(page.goal, page.q), g = D.goals[page.goal], v = $("picture"), w = v.clientWidth, h = v.clientHeight, r = devicePixelRatio || 1; if (w < 100) return;
  v.width = w * r; v.height = h * r; const x = v.getContext("2d"), small = w < 460; x.scale(r, r); x.textAlign = "center"; x.font = `${small ? 14 : 17}px Barlow, sans-serif`;
  const R = Math.min(w / 4, h / 2) - (small ? 12 : 26), cy = h / 2, P = c.pts.best, far = P.map(([a, b]) => Math.hypot(a, b)).sort((a, b) => a - b), near = [.02, .05, .1, .2, .5, 1, 2, 5, 10].find((m) => m >= (far[Math.floor(far.length * .95)] || 0) * 1.3);
  [[g.view, w / 4], [Math.min(near, g.view), 3 * w / 4]].forEach(([view, cx]) => {
    const mm = R / view; x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fillStyle = "#000"; x.fill(); x.strokeStyle = "#8b9196"; x.lineWidth = 2; x.stroke(); x.clip();
    x.globalCompositeOperation = "lighter"; x.fillStyle = "rgba(162,236,104,.55)";
    for (const [a, b] of P) { x.beginPath(); x.arc(cx + a * mm, cy - b * mm, 1.2, 0, 7); x.fill(); } x.restore();
    x.fillStyle = "#e9e4d8"; x.fillText(P.length ? `${+(2 * view).toPrecision(3)} mm wide` : "Picture still being computed", cx, P.length ? h - 6 : cy);
  });
  $("scale").textContent = `Left: ${g.scale} Right: the same electrons, enlarged.`; v.setAttribute("aria-label", $("scale").textContent);
}

const COLUMNS = [["goal", "Case", (c) => D.goals[c.goal].want], ["q", "Charge, pC", (c) => c.q], ["now", "Start setting", (c) => c.now[D.goals[c.goal].key]], ["best", "RF-Track", (c) => c.rft], ["fast", "Our program, same setting", (c) => c.fast], ["kept", "Electrons that arrive, this and start setting", (c) => c.kept], ["spread", "Other settings found", (c) => c.others[0]], ["status", "Computed with", (c) => c.status]];
function table() {
  const f = COLUMNS.find((c) => c[0] === order.by)[2], s = [...D.cases].sort((a, b) => { const p = f(a), q = f(b); return (p === q ? a.q - b.q : (p ?? 1e9) > (q ?? 1e9) ? 1 : -1) * (order.up ? 1 : -1); });
  const N = ["q", "now", "best", "fast", "kept", "spread"];
  $("cases").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...COLUMNS.map(([k, t]) => el("th", { className: N.includes(k) ? "n" : "" }, el("button", { type: "button", textContent: t, onclick: () => { order = { by: k, up: order.by === k ? !order.up : true }; table(); } }))))),
    el("tbody", {}, ...s.map((c) => { const g = D.goals[c.goal], u = (v) => v == null ? "not run" : `${num(v)} ${g.unit}`; const r = el("tr", {}, ...COLUMNS.map(([k, t]) => el("td", { className: N.includes(k) ? "n" : "", "data-h": k === "goal" ? "" : t },
      k === "goal" ? el("button", { type: "button", textContent: g.want, onclick: () => { pick(c.goal, c.q); $("choose").scrollIntoView(); } }) : k === "q" ? c.q.toLocaleString("en-US") : k === "now" ? u(c.now[g.key]) : k === "best" ? u(c.rft) : k === "fast" ? u(c.fast) : k === "kept" ? (c.kept == null ? "not run" : `${(c.kept * 100).toFixed(1)} and ${(c.nowkept * 100).toFixed(1)} %`) : k === "spread" ? c.others.map(num).join(", ") : c.status === "confirmed" ? (c.fine ? "RF-Track" : "RF-Track, being repeated more exactly") : "Our own program only"))); r.querySelector("td").removeAttribute("data-h"); if (c.goal === page.goal && c.q === page.q) r.setAttribute("aria-current", "true"); if (c.status !== "confirmed") r.className = "no"; return r; }))));
}
function tries() {
  const S = ["YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"], name = (k) => D.knobs[k]?.unit ?? (k.includes("_P_") ? "of its power" : k.includes("strength") ? "T·mm" : "pC");
  const most = Math.max(...D.tries.flatMap((t) => S.map((x) => t.at[x]?.sx || 0)));
  const line = (at, c) => sv("path", { class: c, d: "M" + S.map((x, i) => at[x] && `${6 + i * 33.6} ${38 - at[x].sx / most * 32}`).filter(Boolean).join("L") });
  const see = (t) => sv("svg", { "data-along": "", viewBox: "0 0 180 42", width: 180, height: 42, role: "img", "aria-label": `Width of the beam on the screens, in mm: ${S.filter((x) => t.at[x]).map((x) => `${x} ${num(t.at[x].sx)}`).join(", ")}` }, sv("path", { class: "axis", d: "M0 39.5H180" }), line(t.at, "is"));
  const last = (t) => { const x = S.filter((x) => t.at[x]).pop(); return el("span", { className: "last" }, `${num(t.size ?? t.at[x].sx)} mm`, el("small", { textContent: `on ${x}` })); };
  $("tries").replaceChildren(...D.tries.map((t) => { const p = new URLSearchParams({ ...t.k, push: "all" }), y = Object.entries(t.k).map(([k, v]) => `${k}: ${v}`).join("\n");
    const ch = Object.entries(t.k).filter(([k, v]) => k !== "charge_pC" || v !== 2000);
    return el("details", {}, el("summary", {}, el("b", { textContent: t.name }), see(t), last(t), el("span", { className: "ease", textContent: t.ease.split(/[:,]/)[0] })),
      el("p", { textContent: `${t.goal} ${t.ease}.` }),
      el("p", {}, el("b", { textContent: "Change: " }), ch.length ? ch.map(([k, v]) => `${k} = ${+v.toFixed(3)} ${name(k)}`).join(", ") : "nothing"),
      el("table", {}, el("thead", {}, el("tr", {}, ...["Screen", "Width σx, mm", "Height σy, mm", "Shift x, mm", "Shift y, mm", "Emittance x, mm mrad", "Energy, MeV"].map((h, i) => el("th", { textContent: h, className: i ? "n" : "" })))), el("tbody", {}, ...S.filter((s) => t.at[s]).map((s) => { const a = t.at[s]; return el("tr", {}, ...[s, num(a.sx), num(a.sy), shift(a.x), shift(a.y), num(a.ex), num(a.K)].map((v, i) => el("td", { textContent: v, className: i ? "n" : "" }))); }))),
      el("p", {}, el("b", { textContent: "The simulation is wrong if: " }), t.wrong), el("p", { className: "quiet", textContent: t.how ? t.how : t.status === "RF-Track" ? "Computed with RF-Track, 10,000 particles and 300 steps at the cathode." : t.status !== "fast program only" ? "Computed with RF-Track, 10,000 particles. It is being repeated with 300 instead of 10 steps at the cathode." : "Computed with our fast program, 10,000 particles; RF-Track has not checked it yet." }),
      el("p", { className: "files" }, el("a", { href: `../data/?${p}`, textContent: "Open this setting with all its knobs" }), el("button", { type: "button", textContent: "Copy this setting as text", onclick: (e) => navigator.clipboard.writeText(`# ${t.name}. Simulated, not measured\n${y}\n`).then(() => { e.target.textContent = "The setting is copied"; }) }))); }));
}
function wants() { $("wants").replaceChildren(el("dl", {}, ...D.wants.map((w) => el("div", {}, el("dt", { textContent: w[0] }), el("dd", { textContent: w[1] }), el("dd", { className: "f", textContent: w[2] }))))); }
/* The four trade-offs as pairs of small drawings, in the order of data.json; they show the kind of change, not its size */
const PAIRS = [
  [() => cloud(210, 30, 13), () => cloud(210, 68, 38)],
  [() => waist(3, 26, 34), () => waist(3, 48, 48, true)],
  [() => cloud(120, 14, 13), () => cloud(120, 14, 30, true)],
  [() => valley(100), () => valley(126)],
];
const W = 200, H = 120;
function cloud(n, a, b, arrows) {   // electrons spread evenly by the golden angle, so that the drawing is always the same
  const g = sv("g", { class: "beam" }); for (let i = 0; i < n; i++) { const r = Math.sqrt((i + .5) / n), t = i * 2.39996; g.append(sv("circle", { cx: W / 2 + a * r * Math.cos(t), cy: H / 2 + b * r * Math.sin(t), r: 2 })); }
  if (arrows) g.append(sv("path", { class: "push", d: `M${W / 2} 24V8m-5 6 5-6 5 6M${W / 2} ${H - 24}V${H - 8}m-5-6 5 6 5-6` })); return g;
}
function waist(small, wide, end, after) {   // the beam's outline: narrow at the screen, wide before it and after it
  const x0 = after ? 60 : 130, half = (x) => Math.hypot(small, (x - x0) * (after ? end / 130 : wide / 120)), P = Array.from({ length: 41 }, (_, i) => i * 5).filter((x) => after || x <= x0);
  return sv("g", { class: "waist" }, sv("path", { class: "fill", d: "M" + P.map((x) => `${x} ${H / 2 - half(x)}`).join("L") + "L" + P.toReversed().map((x) => `${x} ${H / 2 + half(x)}`).join("L") + "Z" }), sv("path", { class: "screen", d: `M${x0} 14V${H - 14}` }));
}
function valley(at) {   // the spot against the magnet's strength, and a mark at the strength `at`: 100 is the best one
  const low = 26, f = (x) => Math.max(14, H - low - ((x - 100) / 24) ** 2 * 40), P = Array.from({ length: 101 }, (_, i) => i * 2).filter((x) => f(x) > 14);
  return sv("g", {}, sv("path", { class: "curve", d: "M" + P.map((x) => `${x} ${f(x)}`).join("L") }), sv("path", { class: "axis", d: `M4 ${H - 12}H196` }), sv("path", { class: "off", d: `M100 ${H - 12}V${H - low}M${at} ${H - 12}V${f(at)}` }), sv("circle", { class: "mark", cx: at, cy: f(at), r: 5 }));
}
// the beam's outline is turned with the machine (../direction.js), the other small drawings stay
const along = (g) => sv("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true", "data-along": g.classList.contains("waist") ? "" : null }, g);
function fights() {
  $("fights").replaceChildren(...D.fights.map(([want, price, why], i) => el("figure", {}, ...[["You want ", want, 0], ["You pay with ", price, 1]].map(([a, t, n]) => el("div", { className: n ? "price" : "" }, PAIRS[i] ? along(PAIRS[i][n]()) : "", el("p", {}, el("small", { textContent: a }), t))), el("figcaption", { textContent: `The reason: ${why}.` }))));
}
function trust() { $("trust").replaceChildren(el("ul", {}, ...D.trust.map((t) => el("li", { innerHTML: t })))); }

/* What was reached at each charge, from zero on one scale of millimetres: RF-Track's number and our fast program's */
function gainsChart() {
  const goals = [["structure", "The narrowest 30 cm tube that 95 of 100 electrons pass, radius"], ["spot7", "The smallest spot on the last screen, YAG7, rms"], ["spotq", "The spot with only the four magnets set, YAG7, rms"]], all = D.cases.filter((c) => c.status === "confirmed" && goals.some(([k]) => k === c.goal));
  const top = Math.ceil(Math.max(...all.flatMap((c) => [c.rft, c.fast || 0])) * 10 + .4) / 10, both = all.filter((c) => c.fast), off = both.toSorted((a, b) => Math.abs(Math.log(b.fast / b.rft)) - Math.abs(Math.log(a.fast / a.rft)))[0], u = (v) => `${num(v)} mm`;
  $("gains-say").textContent = `Two programs computed these beams; they are not measurements. They differ most for ${off.goal === "structure" ? "the tube" : "the spot"} at ${pc(off.q)}: ${u(off.rft)} in RF-Track, ${u(off.fast)} in our fast program.`;
  $("gains-chart").replaceChildren(el("p", { className: "key" }, el("span", {}, el("i", { className: "dot" }), "RF-Track"), el("span", {}, el("i", { className: "ring" }), "our fast program"), el("span", { textContent: "Press a line to see that beam below." })), ...goals.map(([k, title]) => {
    const C = all.filter((c) => c.goal === k), box = el("div", {}), f = el("div", { className: "panel" }, el("h3", { textContent: title }), box);
    requestAnimationFrame(() => drawn(box, title, (w) => {
      const L = 78, step = 46, x = (v) => L + v / top * (w - L - 56), bottom = C.length * step + 6, P = [];
      for (let v = 0; v <= top + 1e-9; v += .2) P.push(sv("path", { class: "grid", d: `M${x(v)} 4V${bottom}` }), write(x(v), bottom + 20, v ? v.toFixed(1) : "0 mm", { "text-anchor": "middle" }));
      C.forEach((c, i) => { const y = i * step + 26, end = Math.max(c.rft, c.fast || 0), t = `${pc(c.q)}: ${u(c.rft)} in RF-Track${c.fast ? `, ${u(c.fast)} in our fast program` : ""}`;
        const g = sv("g", { class: "go", role: "button", tabindex: 0, "aria-label": t }, sv("rect", { class: "hit", x: 0, y: y - 22, width: w, height: step - 2 }), write(0, y + 5, pc(c.q), { class: "name" }), sv("path", { class: "way", d: `M${x(0)} ${y}H${x(c.rft)}` }), sv("circle", { class: "best", cx: x(c.rft), cy: y, r: 7 }), c.fast ? sv("circle", { class: "now", cx: x(c.fast), cy: y, r: 8 }) : "", ...(x(c.fast || 0) - x(c.rft) > 60 ? [write(x(c.rft) + 13, y + 5, num(c.rft), { class: "name" }), write(x(c.fast) + 15, y + 5, num(c.fast))] : [write(x(end) + 15, y + 5, num(c.rft), { class: "name" })]));
        const go = () => { pick(c.goal, c.q); $("choose").scrollIntoView(); }; g.addEventListener("click", go); g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }); P.push(g); });
      return [bottom + 26, P]; }));
    return f; }));
}

function short() {
  const C = { "Two programs": "yes", "One program only": "one", Open: "open" };
  const kinds = [...new Set(D.found.map((f) => f[2]))];
  $("results-table").replaceChildren(...kinds.map((t) => { const F = D.found.filter((f) => f[2] === t); return el("div", { className: "sure" }, el("h3", { className: C[t] }, t === "Open" ? "Still open" : C[t] === "yes" ? "Two programs agree" : t, el("span", { className: "many", ariaHidden: "true" }, ...F.map(() => el("i")))), el("div", {}, ...F.map(([a, b, , w, u]) => el("details", {}, el("summary", { textContent: a }), el("p", {}, `${b} ${w} `, el("a", { href: u, textContent: "Read the details" })))))); }));
  $("honest").textContent = D.honest; $("reason").textContent = D.reason;
  const open = (i) => i > 7 ? "open" : "";
  $("steps").replaceChildren(...D.steps.map(([t, , u], i) => el("li", { className: open(i) }, u ? el("a", { href: u, textContent: t }) : t)));
  $("steps-words").replaceChildren(...D.steps.map(([t, w]) => el("li", {}, el("b", { textContent: `${t}. ` }), w)));
}

/* The attempts whose result is a spot, by their place in data.json's `attack`: what was made worse, and the numbers in mm as
   that row says them. A number that the row does not say any more is not drawn, and the console names it. */
const TRIED = [
  [0, "RF-Track computed far more finely", ["0.080"]], [2, "Finer grids and shorter steps", ["0.076", "0.078"]], [3, "Other random electrons", ["0.085"]], [6, "Only the magnets DQ4 to DQ7", ["0.077"]],
  [8, "The whole beam 3 mm off the middle", ["0.082"]], [7, "Magnets off by 0.3 percent", ["0.082"]], [7, "Magnets off by 1 percent", ["0.129"]], [7, "Magnets off by 3 percent", ["0.25"]], [9, "Emittance twice as large", ["0.15"]], [9, "Emittance five times as large", ["0.36"]],
];
function attack() { const A = D.attack; $("attack").hidden = !A; if (!A) return;
  $("attack-lead").textContent = A.lead;
  const R = TRIED.map(([i, t, v]) => [t, v.filter((n) => (A.rows[i] || []).join(" ").includes(n) || console.warn(`results.js: data.json's attempt ${i} no longer says ${n}`))]).filter(([, v]) => v.length);
  drawn($("attack-chart"), "The spot on YAG7 after each attempt", (w) => {
    const thin = w < 620, L = thin ? 0 : 300, step = thin ? 50 : 34, x = (v) => L + 4 + v / .4 * (w - L - 96), bottom = R.length * step + 6, P = [];
    for (const v of [0, .1, .2, .3, .4]) P.push(sv("path", { class: "grid", d: `M${x(v)} 0V${bottom}` }), write(x(v), bottom + 20, v ? String(v) : "0 mm", { "text-anchor": v || !thin ? "middle" : "start" }));
    R.forEach(([t, v], i) => { const y = step * (i + .5) + (thin ? 12 : 0), end = v.at(-1); P.push(write(0, thin ? y - 16 : y + 5, t, { class: "name" }), sv("path", { class: "way", d: `M${x(0)} ${y}H${x(end)}` }), ...v.map((n) => sv("circle", { class: "best", cx: x(n), cy: y, r: 6.5 })), write(x(end) + 14, y + 5, v.join(" to ") + " mm")); });
    return [bottom + 26, P]; });
  $("attack-table").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...["What could be wrong", "What we did", "What came out"].map((t) => el("th", { textContent: t })))), el("tbody", {}, ...A.rows.map((x) => el("tr", {}, ...x.map((t) => el("td", { innerHTML: t })))))));
}

/* The trade-off curves at the chosen charge: each dot is a setting computed with 10,000 particles */
const CURVES = { emittance_length: ["A shorter bunch costs order", "L", "Length of the bunch, ps", "emit", "Emittance, mm mrad"], emittance_spread: ["An even energy costs order", "dK", "Energy spread, keV", "emit", "Emittance, mm mrad"], spot4_emittance: ["A small spot on YAG4 costs order", "emit", "Emittance, mm mrad", "spot4", "Spot on YAG4, mm"] };
function curves() {
  const f = (D.fronts || {})[page.q]; $("curves").hidden = !f; if (!f) return;
  $("curves-lead").textContent = `Each dot is the lowest of ${f.tries.toLocaleString("en-US")} settings that our fast program tried at ${pc(page.q)}: nothing found is better in both directions. The dots were computed again with 10,000 particles; RF-Track has not checked them.`;
  $("charts").replaceChildren(...Object.entries(CURVES).filter(([k]) => (f.curves[k] || []).length > 2).map(([k, [title, xk, xt, yk, yt]]) => {
    const P = f.curves[k], W = 340, H = 250, L = 44, B = 40, top = (v) => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((m) => m >= v * 1.02); };
    const X = top(Math.max(...P.map((p) => p[xk]))), Y = top(Math.max(...P.map((p) => p[yk]))), x = (v) => L + v / X * (W - L - 12), y = (v) => H - B - v / Y * (H - B - 26);
    const g = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": title });
    g.append(sv("path", { class: "axis", d: `M${L} 20V${H - B}H${W - 8}`, fill: "none" }), sv("text", { x: 0, y: 12 }, yt), sv("text", { x: W - 8, y: H - 4, "text-anchor": "end" }, xt));
    for (const i of [0, .5, 1]) g.append(sv("text", { x: x(X * i), y: H - B + 17, "text-anchor": "middle" }, String(+(X * i).toPrecision(3))), sv("text", { x: L - 6, y: y(Y * i) + 4, "text-anchor": "end" }, String(+(Y * i).toPrecision(3))));
    g.append(sv("path", { class: "line", d: "M" + P.map((p) => `${x(p[xk])} ${y(p[yk])}`).join("L") }));
    for (const p of P) { const t = `${title}: ${xt} ${num(p[xk])}, ${yt} ${num(p[yk])}.`, a = sv("a", { href: `../data/?${new URLSearchParams(Object.entries(p.k).map(([k, v]) => [k, +v.toFixed(3)]).concat([["push", "all"]]))}`, "aria-label": t }, sv("circle", { class: "hit", cx: x(p[xk]), cy: y(p[yk]), r: 13 }), sv("circle", { cx: x(p[xk]), cy: y(p[yk]), r: 4.5 })); for (const ev of ["pointerenter", "focus"]) a.addEventListener(ev, () => { $("point").textContent = t; }); g.append(a); }
    return el("div", {}, el("h3", { textContent: title }), g);
  }));
}
