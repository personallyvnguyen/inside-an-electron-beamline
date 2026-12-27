/* The results page: a chooser of charge and goal, the beam to scale, and the tables, all from data.json (made by make_results.py) */
const $ = (i) => document.getElementById(i);
const el = (t, a = {}, ...c) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k in e && k !== "list" ? (e[k] = v) : e.setAttribute(k, v); e.append(...c.filter((x) => x != null)); return e; };
const num = (v) => v == null || !isFinite(v) ? "not known" : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
const shift = (v) => (Math.abs(v) < .005 ? 0 : v).toFixed(2);
const times = (a, b) => { const f = a / b; return f >= 1 ? `${f >= 10 ? f.toFixed(0) : f.toFixed(1)} times smaller` : `${(1 / f).toFixed(1)} times larger`; };
const pct = (v) => v == null ? "not run" : `${(v * 100).toFixed(1)} percent`;
const pc = (q) => `${q.toLocaleString("en-US")} pC`;
let D, page = { goal: "structure", q: 2000 }, order = { by: "goal", up: true };
const find = (g, q) => D.cases.find((c) => c.goal === g && c.q === q);
const NUMBERS = [["r95", "Radius of the tube that 95 of 100 electrons pass", "mm"], ["spot7", "Spot on the last screen, YAG7, rms", "mm"], ["emit", "Emittance at YAG4, normalized rms", "mm mrad"], ["length", "Length of the bunch, rms", "ps"], ["spread", "Energy spread, rms", "keV"], ["energy", "Energy", "MeV"]];

fetch("data.json").then((r) => r.json()).then((d) => {
  D = d;
  const u = new URLSearchParams(location.search);
  if (d.goals[u.get("goal")]) page.goal = u.get("goal");
  if (d.charges.includes(Number(u.get("charge_pC")))) page.q = Number(u.get("charge_pC"));
  if (!find(page.goal, page.q)) { const c = d.cases.find((x) => x.goal === page.goal) || d.cases[0]; page.goal = c.goal; page.q = c.q; }
  $("lead").textContent = d.lead;
  for (const [k, g] of Object.entries(d.goals)) $("goals").append(el("button", { type: "button", textContent: g.want, onclick: () => pick(k, find(k, page.q) ? page.q : (d.cases.find((c) => c.goal === k) || {}).q), disabled: !d.cases.some((c) => c.goal === k) }));
  for (const q of d.charges) $("charges").append(el("button", { type: "button", textContent: pc(q), onclick: () => pick(page.goal, q) }));
  short(); attack(); tries(); wants(); fights(); trust(); draw(); curves(); words();
  addEventListener("resize", picture); document.addEventListener("mode", picture);
});
function pick(goal, q, d) { if (!q) return; Object.assign(page, { goal, q }); history.replaceState(null, "", `?goal=${goal}&charge_pC=${q}`); draw(); curves(); }

function draw() {
  const c = find(page.goal, page.q), g = D.goals[page.goal];
  [...$("goals").children].forEach((b, i) => b.setAttribute("aria-pressed", Object.keys(D.goals)[i] === page.goal));
  [...$("charges").children].forEach((b, i) => { b.setAttribute("aria-pressed", D.charges[i] === page.q); b.disabled = !find(page.goal, D.charges[i]); });
  $("verdict").textContent = `${g.what} is ${num(c.best[g.key])} ${g.unit} with the best setting found, and ${num(c.now[g.key])} ${g.unit} with today's.`;
  $("status").textContent = c.status === "confirmed"
    ? `That is ${times(c.now[g.key], c.best[g.key])}. RF-Track confirmed it with ${c.n.toLocaleString("en-US")} particles, ${c.tight ? "computed 1,000 times more exactly than the project's twin does and on a finer grid" : "at the exactness of the project's twin; the more exact run is still to come"}. ${pct(c.kept)} of the electrons arrive, and ${pct(c.nowkept)} with today's setting.${c.dropped ? ` Another setting gave ${num(c.dropped)} ${g.unit}, but it lost more than 3 percent of the electrons at the start, so it does not count.` : ""}`
    : `That is ${times(c.now[g.key], c.best[g.key])}. Our fast program found it; RF-Track has not confirmed it yet.`;
  if (c.quads) $("status").textContent += ` Switching on only the four-pole magnets, with the rest as today, gives ${num(c.quads)} ${g.unit}${c.quadsok ? "" : " in our fast program, which RF-Track has not confirmed yet"}.${c.quads < c.best[g.key] * 1.05 ? " So the simpler change may be just as good." : ""}`;
  $("gains").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, el("th", { textContent: "At this setting" }), ...["Today", "Best", ""].map((t, i) => el("th", { textContent: t, className: i < 2 ? "n" : "" })))),
    el("tbody", {}, ...NUMBERS.map(([k, t, u]) => { const a = c.now[k], b = c.best[k], r = b / a; return el("tr", {}, el("td", { textContent: `${t}, ${u}` }), el("td", { className: "n", textContent: num(a) }), el("td", { className: "n", textContent: num(b) }), el("td", { textContent: k === "energy" ? "" : r < .97 ? "better" : r > 1.03 ? "worse" : "same" })); }))));
  $("acts").replaceChildren(el("a", { href: link(c), textContent: "Open this setting with all its knobs" }), el("button", { type: "button", textContent: "Copy this setting as text", onclick: (e) => navigator.clipboard.writeText(text(c)).then(() => { e.target.textContent = "The setting is copied"; }) }));
  const ch = Object.entries(c.k).filter(([k, v]) => k !== "charge_pC" && Math.abs(v - D.knobs[k].today) > 1e-3);
  $("knobs").replaceChildren(el("h2", { textContent: "What to change from today's setting" }), el("ul", {}, ...ch.map(([k, v]) => el("li", {}, el("span", {}, D.knobs[k].plain, el("small", { textContent: k })), el("span", { className: "was", textContent: num(D.knobs[k].today) }), el("span", { className: "was", textContent: "to" }), el("b", { textContent: num(v) }), el("span", { className: "u", textContent: D.knobs[k].unit })))));
  if (c.sens) $("knobs").append(el("h2", { textContent: "How exact it must be", style: "margin-top:26px" }), el("p", { textContent: `Our fast program turned every knob by 1 percent, and every phase by 1 degree. It gives ${num(c.sens.base)} ${g.unit} without a change. ${c.sens.worst.map(([k, v]) => `With ${k === "charge_pC" ? "the charge" : D.knobs[k].plain} off, it gives ${num(v)} ${g.unit}.`).join(" ")} All other knobs matter less.` }));
  picture(); table();
}
function link(c) { const p = new URLSearchParams(); for (const [k, v] of Object.entries(c.k)) p.set(k, +v.toFixed(3)); p.set("screen", D.goals[c.goal].screen); p.set("push", "all"); return `../data/?${p}`; }
function text(c) { return `# ${D.goals[c.goal].want}, ${c.q} pC. Simulated, not measured. ${c.status === "confirmed" ? "Confirmed in RF-Track" : "Not yet confirmed in RF-Track"}\n# Knobs of awa-twin-apps; every other knob as in lattices/state_2026-11-19.yaml\n` + Object.entries(c.k).map(([k, v]) => `${k}: ${+v.toFixed(3)}  # ${D.knobs[k].unit || "pC"}, today ${k === "charge_pC" ? 2000 : +D.knobs[k].today.toFixed(3)}`).join("\n") + "\n"; }

function picture() {
  const c = find(page.goal, page.q), g = D.goals[page.goal], v = $("picture"), w = v.clientWidth, h = v.clientHeight, r = devicePixelRatio || 1;
  v.width = w * r; v.height = h * r; const x = v.getContext("2d"); x.scale(r, r); x.textAlign = "center"; x.font = `${w < 460 ? 14 : 17}px Barlow, sans-serif`;
  const R = Math.min(w / 4, h / 2) - (w < 460 ? 12 : 22), mm = R / g.view, cy = h / 2 + 8;
  [["Today", c.pts.now, w / 4], ["Best found", c.pts.best, 3 * w / 4]].forEach(([t, p, cx], i) => {
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fillStyle = "#000"; x.fill(); x.strokeStyle = "#8b9196"; x.lineWidth = 2; x.stroke(); x.clip();
    x.globalCompositeOperation = "lighter"; x.fillStyle = "rgba(162,236,104,.55)";
    for (const [a, b] of p) { x.beginPath(); x.arc(cx + a * mm, cy - b * mm, 1.1, 0, 7); x.fill(); } x.restore();
    x.fillStyle = "#e9e4d8"; x.fillText(t, cx, 18);
    if (!p.length) x.fillText("Picture still being computed", cx, cy);
    else if (i && c.best[g.key] * mm < R / 5) {   // too small to see: the same electrons through a magnifier
      const z = Math.min(20, Math.max(5, Math.round(R * .3 / (3 * c.best[g.key] * mm) * (g.key === "r95" ? 2 : 1) / 5) * 5)), s = R * .42, mx = cx + R * .5, my = cy + R * .5;
      x.strokeStyle = "#e9e4d8"; x.lineWidth = 1; x.beginPath(); x.moveTo(cx + 3, cy + 3); x.lineTo(mx - s * .7, my - s * .7); x.stroke();
      x.save(); x.beginPath(); x.arc(mx, my, s, 0, 7); x.fillStyle = "#101512"; x.fill(); x.stroke(); x.clip(); x.fillStyle = "rgba(162,236,104,.6)";
      for (const [a, b] of p) { x.beginPath(); x.arc(mx + a * mm * z, my - b * mm * z, 1.1, 0, 7); x.fill(); } x.restore();
      x.fillStyle = "#e9e4d8"; x.fillText(`${z} times larger`, mx, my + s - 8);
    }
  });
  $("scale").textContent = g.scale; v.setAttribute("aria-label", `The electrons with today's setting and with the best one. ${g.scale}`);
}

const COLUMNS = [["goal", "Case", (c) => D.goals[c.goal].want], ["q", "Charge, pC", (c) => c.q], ["now", "Today", (c) => c.now[D.goals[c.goal].key]], ["best", "Best, RF-Track", (c) => c.rft], ["fast", "Our fast program", (c) => c.fast], ["kept", "Electrons kept, best and today", (c) => c.kept], ["spread", "Other searches", (c) => c.others[0]], ["status", "Checked", (c) => c.status]];
function table() {
  const f = COLUMNS.find((c) => c[0] === order.by)[2], s = [...D.cases].sort((a, b) => { const p = f(a), q = f(b); return (p === q ? a.q - b.q : (p ?? 1e9) > (q ?? 1e9) ? 1 : -1) * (order.up ? 1 : -1); });
  const N = ["q", "now", "best", "fast", "kept", "spread"];
  $("cases").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...COLUMNS.map(([k, t]) => el("th", { className: N.includes(k) ? "n" : "" }, el("button", { type: "button", textContent: t, onclick: () => { order = { by: k, up: order.by === k ? !order.up : true }; table(); } }))))),
    el("tbody", {}, ...s.map((c) => { const g = D.goals[c.goal], u = (v) => v == null ? "not run" : `${num(v)} ${g.unit}`; const r = el("tr", {}, ...COLUMNS.map(([k, t]) => el("td", { className: N.includes(k) ? "n" : "", "data-h": k === "goal" ? "" : t },
      k === "goal" ? el("button", { type: "button", textContent: g.want, onclick: () => { pick(c.goal, c.q); $("choose").scrollIntoView(); } }) : k === "q" ? c.q.toLocaleString("en-US") : k === "now" ? u(c.now[g.key]) : k === "best" ? u(c.rft) : k === "fast" ? u(c.fast) : k === "kept" ? (c.kept == null ? "not run" : `${(c.kept * 100).toFixed(1)} and ${(c.nowkept * 100).toFixed(1)} %`) : k === "spread" ? c.others.map(num).join(", ") : c.status === "confirmed" ? (c.tight ? "Confirmed by RF-Track" : "RF-Track, exact run still to come") : "Found by the fast program, not yet confirmed"))); r.querySelector("td").removeAttribute("data-h"); if (c.goal === page.goal && c.q === page.q) r.setAttribute("aria-current", "true"); if (c.status !== "confirmed") r.className = "no"; return r; }))));
}
function tries() {
  const S = ["YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"], name = (k) => D.knobs[k]?.unit ?? (k.includes("_P_") ? "of its power" : k.includes("strength") ? "T·mm" : "pC");
  $("tries").replaceChildren(...D.tries.map((t) => { const p = new URLSearchParams({ ...t.k, push: "all" }), y = Object.entries(t.k).map(([k, v]) => `${k}: ${v}`).join("\n");
    const ch = Object.entries(t.k).filter(([k, v]) => k !== "charge_pC" || v !== 2000);
    return el("details", {}, el("summary", {}, el("b", { textContent: t.name }), el("span", { textContent: `${t.goal} ${t.ease}.` })),
      el("p", {}, el("b", { textContent: "Change: " }), ch.length ? ch.map(([k, v]) => `${k} = ${+v.toFixed(3)} ${name(k)}`).join(", ") : "nothing"),
      el("table", {}, el("thead", {}, el("tr", {}, ...["Screen", "Width σx, mm", "Height σy, mm", "Shift x, mm", "Shift y, mm", "Emittance x, mm mrad", "Energy, MeV"].map((h, i) => el("th", { textContent: h, className: i ? "n" : "" })))), el("tbody", {}, ...S.filter((s) => t.at[s]).map((s) => { const a = t.at[s]; return el("tr", {}, ...[s, num(a.sx), num(a.sy), shift(a.x), shift(a.y), num(a.ex), num(a.K)].map((v, i) => el("td", { textContent: v, className: i ? "n" : "" }))); }))),
      el("p", {}, el("b", { textContent: "The simulation is wrong if: " }), t.wrong), el("p", { className: "quiet", textContent: t.status === "RF-Track" ? "Computed with RF-Track, 10,000 particles." : "Computed with our fast program, 10,000 particles; RF-Track has not checked it yet." }),
      el("p", { className: "files" }, el("a", { href: `../data/?${p}`, textContent: "Open this setting with all its knobs" }), el("button", { type: "button", textContent: "Copy this setting as text", onclick: (e) => navigator.clipboard.writeText(`# ${t.name}. Simulated, not measured\n${y}\n`).then(() => { e.target.textContent = "The setting is copied"; }) }))); }));
}
function wants() { $("wants").replaceChildren(el("dl", {}, ...D.wants.map((w) => el("div", {}, el("dt", { textContent: w[0] }), el("dd", { textContent: w[1] }), el("dd", { className: "f", textContent: w[2] }))))); }
function fights() { $("fights").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...["If you want", "you pay with", "because"].map((t) => el("th", { textContent: t })))), el("tbody", {}, ...D.fights.map((f) => el("tr", {}, ...f.map((t) => el("td", { textContent: t }))))))); }
function trust() { $("trust").replaceChildren(el("ul", {}, ...D.trust.map((t) => el("li", { innerHTML: t })))); }

function short() {
  const C = { "Confirmed by a second program": "yes", "Found by one program only": "one", Open: "open" };
  $("results-table").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...["What we found", "What it means and what it is good for", "Can you trust it?"].map((t) => el("th", { textContent: t })))), el("tbody", {}, ...D.found.map(([a, b, t, w, u]) => el("tr", {}, el("td", { textContent: a }), el("td", {}, `${b} `, el("a", { href: u, textContent: "Read the details" })), el("td", {}, el("b", { textContent: t, className: C[t] }), w))))));
  $("honest").textContent = D.honest; $("reason").textContent = D.reason;
  $("steps").replaceChildren(...D.steps.map(([t, w, u], i) => el("li", { className: i > 7 ? "open" : "" }, el("b", {}, u ? el("a", { href: u, textContent: t }) : t), w)));
}

function attack() { const A = D.attack; $("attack").hidden = !A; if (!A) return;
  $("attack-lead").textContent = A.lead;
  $("attack-table").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...["What could be wrong", "What we did", "What came out"].map((t) => el("th", { textContent: t })))), el("tbody", {}, ...A.rows.map((x) => el("tr", {}, ...x.map((t) => el("td", { innerHTML: t })))))));
}

/* The trade-off curves at the chosen charge: each dot is a setting computed with 10,000 particles */
const CURVES = { emittance_length: ["A shorter bunch costs order", "L", "Length of the bunch, ps", "emit", "Emittance, mm mrad"], emittance_spread: ["An even energy costs order", "dK", "Energy spread, keV", "emit", "Emittance, mm mrad"], spot4_emittance: ["A small spot on YAG4 costs order", "emit", "Emittance, mm mrad", "spot4", "Spot on YAG4, mm"] };
function curves() {
  const f = (D.fronts || {})[page.q]; $("curves").hidden = !f; if (!f) return;
  $("curves-lead").textContent = `Each dot is the best of ${f.tries.toLocaleString("en-US")} settings that our fast program tried at ${pc(page.q)}: nothing found is better in both directions. The dots were computed again with 10,000 particles; RF-Track has not checked them.`;
  const NS = "http://www.w3.org/2000/svg", sv = (t, a, ...c) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...c); return e; };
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

/* The first time a term stands in a section, it explains itself */
const TERMS = [["rms", /\brms\b/], ["pC", /\bpC\b/], ["emittance", /\bemittance\b/i], ["K1", /1\/m²/], ["YAG", /\bYAG\d/], ["quadrupole", /\bfour-pole magnets?\b/i], ["solenoid", /\bsolenoids?\b/i], ["corrector", /\bsteering magnet\b/i], ["cavity", /\bcavit(y|ies)\b/i], ["spread", /\benergy spread\b/i], ["MeV", /\bMeV\b/], ["macroparticle", /\b10,000 particles\b/]];
function words() {
  const card = $("term-card");
  Terms.open("../", (e) => { const r = e.getBoundingClientRect(); card.hidden = false; const w = card.offsetWidth; card.style.left = `${Math.max(16, Math.min(r.left, innerWidth - w - 16)) + scrollX}px`; card.style.top = `${r.bottom + 8 + scrollY}px`; requestAnimationFrame(() => { if (r.bottom + 8 + card.offsetHeight > innerHeight && r.top > card.offsetHeight + 8) card.style.top = `${r.top - 8 - card.offsetHeight + scrollY}px`; }); return card; });
  const shut = () => { card.hidden = true; };
  addEventListener("keydown", (e) => { if (e.key === "Escape") shut(); });
  document.addEventListener("pointerout", (e) => { if (e.pointerType === "mouse" && e.target.closest?.("[data-term]")) shut(); });
  document.addEventListener("focusout", (e) => { if (e.target.closest?.("[data-term]")) shut(); });
  document.addEventListener("click", (e) => { if (!e.target.closest?.("[data-term], #term-card")) shut(); });
  const mark = () => { for (const s of document.querySelectorAll("main section")) for (const [id, re] of TERMS) {
    if (s.querySelector(`[data-term="${id}"]`)) continue;
    const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const m = !n.parentElement.closest("button, a, summary, svg, [data-term], #term-card, h1, h2, #point") && re.exec(n.data); if (m) { const t = n.splitText(m.index); t.splitText(m[0].length); t.replaceWith(Terms.mark(id, m[0])); break; } }
  } };
  mark(); let due; new MutationObserver(() => { clearTimeout(due); due = setTimeout(mark, 60); }).observe($("choose"), { childList: true, subtree: true });
}
