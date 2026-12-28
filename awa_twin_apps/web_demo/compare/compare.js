// The page on which a researcher's own measurement stands beside the simulation. What is loaded stays in this page's memory
// and is gone when it is closed: nothing is stored, sent or put into the address.

import { SCREENS, PIXEL_MM, screenIn, readTable, decode, turned, measure } from "./read.js";
import { beams, warm, sizeOf, options } from "./sim.js";

const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
export const num = (v, n = 2) => (v === null || v === undefined || !Number.isFinite(v) ? "none" : (Math.abs(v) < 0.5 * 10 ** -n ? 0 : v).toFixed(n).replace("-", "\u2212"));
const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const say = (text, bad) => { $("say").textContent = text; $("say").classList.toggle("bad", !!bad); };
const field = (id, or) => { const v = Number($(id).value.trim().replace(",", ".")); return Number.isFinite(v) && v >= 0 ? v : or; };
const zOf = (s) => Runs.index.positions[s];

// `rows`: of the table; `pics`: [{name, raw, screen, mm, turn, mirror, middle, at, m}]; `groups`: the settings, each {name,
// state, obs: {screen: {...}}}; `now` and `after`: their simulated beams, as they are and with the adjusted values
export const page = { rows: [], left: [], pics: [], groups: [], now: null, after: null, base: null, at: 0, example: null, turnOf: 0, listeners: [] };

// --- what was brought

const known = (k) => Setting.known(k) && !k.endsWith(".steering");

function takeTable(text) {
  const t = readTable(text, known);
  for (const r of t.rows) if (r.knobs.charge_pC !== undefined) { r.charge = r.knobs.charge_pC; delete r.knobs.charge_pC; }
  for (const r of t.rows) for (const [k, v] of Object.entries(r.knobs)) { const no = Setting.refused(k, v); if (no) throw new Error(`${k} in row ${r.line - 1}: ${no}`); }
  page.rows = t.rows; page.left = t.left;
}

async function takeFiles(files) {
  const told = [];
  let any = false;
  for (const f of files) {
    try {
      if (f.size > 2e8) throw new Error("the file is larger than 200 MB.");
      if (/\.(png|tiff?|jpe?g|webp|bmp|gif)$/i.test(f.name) || /^image\//.test(f.type)) {
        const raw = await decode(await f.arrayBuffer(), f.name), screen = screenIn(f.name) || SCREENS.find((s) => !page.pics.some((p) => p.screen === s)) || "YAG1";
        page.pics.push({ name: f.name, raw, screen, sure: !!screenIn(f.name), mm: PIXEL_MM[screen], turn: 0, mirror: false, middle: null, at: 0 });
      } else if (/\.(h5|hdf5|npy|mat)$/i.test(f.name)) throw new Error("this page does not read that kind of file. Save the picture as PNG or TIFF, or the sizes as a CSV table. For the project's own files see \u201cAt the laboratory\u201d.");
      else {
        const text = await f.text(), head = text.split(/\r?\n/).find((l) => l.trim() && l[0] !== "#") || "";
        if (/\.(ya?ml|json)$/i.test(f.name) || /(^|[,;\t"])knob([,;\t"]|$)/i.test(head)) takeSetting(text, f.name); else takeTable(text);
      }
      any = true;
    } catch (e) { told.push(`${f.name}: ${e.message}`); }
  }
  if (any) { page.example = null; brought(); }
  told.push(...page.left.slice(0, 4)); say(told.join(" "), told.length);
}

function takeSetting(text, name) {
  const r = Files.read(text);
  page.base = { name, state: Object.fromEntries(Object.entries(r.values).filter(([k]) => !k.endsWith(".steering"))), left: r.left };
  for (const [k, v] of Object.entries(r.values)) if (k.endsWith(".steering")) { const n = k.slice(0, -9); page.base.state[n] = (page.base.state[n] ?? Setting.start(n)) + v; }
}

// The settings that the rows and pictures belong to: rows with the same values of all settings are one, and a charge that
// was read a little differently for each row does not part them
function group() {
  const names = [...new Set(page.rows.flatMap((r) => Object.keys(r.knobs)))], gs = [];
  for (const r of page.rows) {
    let g = gs.find((g) => names.every((k) => (g.knobs[k] ?? null) === (r.knobs[k] ?? null)) && (g.label ?? "") === (r.label ?? "") && (r.charge === undefined || !g.charges.length || Math.abs(r.charge / g.charges[0] - 1) < 0.1));
    if (!g) gs.push(g = { knobs: r.knobs, label: r.label, charges: [], obs: {} });
    if (r.charge !== undefined) g.charges.push(r.charge);
    const o = (g.obs[r.screen] ||= {});
    for (const k of ["x", "y", "ex", "ey", "cx", "cy", "ec", "energy", "kind"]) if (r[k] !== undefined) o[k] = r[k];
  }
  if (!gs.length && page.pics.length) gs.push({ knobs: {}, charges: [], obs: {} });
  const part = field("e-size", 5) / 100, place = field("e-place", 0.3), varied = names.filter((k) => new Set(gs.map((g) => g.knobs[k])).size > 1), q = gs.map((g) => (g.charges.length ? g.charges.reduce((a, b) => a + b) / g.charges.length : undefined));
  const chargeVaries = new Set(q.map((v) => v && Math.round(v))).size > 1;
  gs.forEach((g, i) => {
    g.state = { ...(page.base?.state || {}), ...g.knobs, ...(q[i] !== undefined ? { charge_pC: q[i] } : {}) };
    g.name = g.label || [...varied.map((k) => `${Setting.about(k).name} ${Setting.typed(g.knobs[k])} ${Setting.about(k).unit}`.trim()), ...(chargeVaries && q[i] !== undefined ? [`charge ${Math.round(q[i])} pC`] : [])].join(", ") || "the setting";
    for (const o of Object.values(g.obs)) { o.how = o.kind || $("how").value; o.ex ??= part * o.x; o.ey ??= part * o.y; o.ec ??= place; }
  });
  for (const p of page.pics) {
    p.at = Math.min(p.at, gs.length - 1);
    if (!p.m || p.m.of !== `${p.mm}|${p.turn}|${p.mirror}|${p.middle}|${part}`) { p.m = measure(turned(p.raw, p.turn, p.mirror), { mm: p.mm, middle: p.middle, error: part }); p.m.of = `${p.mm}|${p.turn}|${p.mirror}|${p.middle}|${part}`; }
    if (p.m.none) continue;
    const o = (gs[p.at].obs[p.screen] ||= { ec: place });
    o.pic = p;
    if (o.x === undefined && o.y === undefined) { o.x = p.m.x; o.y = p.m.y; o.ex = p.m.ex; o.ey = p.m.ey; o.how = "window"; }
    if (o.cx === undefined && p.m.cx !== null) { o.cx = p.m.cx; o.cy = p.m.cy; }
  }
  page.groups = gs; page.varied = varied.length === 1 && !chargeVaries ? varied[0] : !varied.length && chargeVaries ? "charge_pC" : null; page.at = Math.min(page.at, Math.max(0, gs.length - 1));
}

// Everything again after something was loaded or changed
export async function brought() {
  const turn = ++page.turnOf;
  page.after = page.now = null;
  try { group(); } catch (e) { say(e.message, true); return; }
  const some = page.groups.length > 0;
  for (const id of ["given", "beside"]) $(id).hidden = !some;
  $("clear").hidden = !some; document.body.classList.toggle("has", some);
  written();
  for (const f of page.listeners) f("brought");
  if (!some) return;
  options.push = $("push").checked;
  const bar = $("going"); bar.hidden = false; bar.value = 0; $("verdict").textContent = "Computing the same settings.";
  try {
    page.stop?.abort(); page.stop = new AbortController();
    const now = await beams(page.groups.map((g) => g.state), { each: (n, all) => { if (turn === page.turnOf) bar.value = n / all; }, signal: page.stop.signal });
    if (turn !== page.turnOf) return;
    page.now = now; bar.hidden = true; shown();
    for (const f of page.listeners) f("computed");
  } catch (e) { if (turn === page.turnOf && e.name !== "AbortError") { bar.hidden = true; $("verdict").textContent = `This could not be computed: ${e.message}`; } }
}

// --- what was brought, written down

function written() {
  $("pictures").replaceChildren(...page.pics.map(picture));
  const b = page.base, varied = Object.keys(page.groups[0]?.knobs || {});
  $("base").textContent = `${b ? `From ${b.name}: ${Object.keys(b.state).length} values.` : "The start setting of this website: 2,000 pC, 45 MeV."}${varied.length ? ` ${list(varied.map((k) => Setting.about(k).name))} as in your table.` : ""}${b?.left.length ? ` Not used: ${b.left.slice(0, 3).join(" ")}` : ""}`;
  $("setting-back").hidden = !b;
  $("how").disabled = !page.rows.some((r) => r.x !== undefined || r.y !== undefined);
  const rows = page.groups.flatMap((g) => SCREENS.filter((s) => g.obs[s]).map((s) => [g, s, g.obs[s]])), many = page.groups.length > 1;
  $("as-table").querySelector("div").replaceChildren(el("table", {}, el("thead", {}, el("tr", {}, ...[...(many ? ["Setting"] : []), "Screen", "Width, mm", "Height, mm", "Middle, mm"].map((t) => el("th", { scope: "col", textContent: t })))),
    el("tbody", {}, ...rows.map(([g, s, o]) => el("tr", {}, ...[...(many ? [g.name] : []), s, o.x === undefined ? "" : `${num(o.x)} \u00b1 ${num(o.ex)}`, o.y === undefined ? "" : `${num(o.y)} \u00b1 ${num(o.ey)}`, o.cx === undefined ? "" : `${num(o.cx)}, ${num(o.cy)} \u00b1 ${num(o.ec)}`].map((t) => el("td", { textContent: t })))))));
  if (page.left.length) say(page.left.slice(0, 4).join(" "), true);
}

function picture(p) {
  const c = el("canvas", { width: 176, height: 132 }), m = p.m, name = (t) => `${t} of ${p.name}`;
  if (m) whole(c, m);
  const again = (f) => (ev) => { f(ev.target); page.example = null; brought(); };
  const number = (v, label, set, or = "") => el("input", { className: "exact", inputMode: "decimal", value: v ?? "", placeholder: or, ariaLabel: name(label), onchange: again((e) => { const x = Number(e.value.trim().replace(",", ".")); set(e.value.trim() === "" || !Number.isFinite(x) ? null : x); }) });
  const pick = (label, options, value, set) => { const s = el("select", { ariaLabel: name(label), onchange: again((e) => set(e.value)) }, ...options.map(([v, t]) => el("option", { value: v, textContent: t }))); s.value = value; return s; };
  const middle = (i) => (v) => { const w = [...(p.middle || [null, null])]; w[i] = v; p.middle = w[0] === null && w[1] === null ? null : [w[0] ?? m.picture.w / 2, w[1] ?? m.picture.h / 2]; };
  return el("div", { className: "picture" }, c, el("div", {},
    el("p", {}, el("b", { textContent: p.name }), ` ${m.picture.w} \u00d7 ${m.picture.h} pixels. `, m.none ? "" : `Beam ${num(m.x)} \u00d7 ${num(m.y)} mm rms. `, el("span", { className: "flag", textContent: m.flags.join(" ") })),
    el("div", { className: "row" }, el("label", {}, "Screen ", pick("Screen", SCREENS.map((s) => [s, s]), p.screen, (v) => { p.screen = v; p.mm = PIXEL_MM[v]; })),
      page.groups.length > 1 ? el("label", {}, "Setting ", pick("Setting", page.groups.map((g, i) => [i, g.name]), p.at, (v) => { p.at = Number(v); })) : null,
      el("label", {}, "mm per pixel ", number(p.mm, "Millimetres per pixel", (v) => { if (v > 0) p.mm = v; })),
      el("label", {}, "Turn ", pick("Turn", [[0, "not"], [1, "90\u00b0 left"], [3, "90\u00b0 right"], [2, "180\u00b0"]], p.turn, (v) => { p.turn = Number(v); p.middle = null; })),
      el("label", { className: "tick" }, el("input", { type: "checkbox", checked: p.mirror, onchange: again((e) => { p.mirror = e.checked; p.middle = null; }) }), " Mirror"),
      el("label", {}, "Screen's middle, pixel ", number(p.middle?.[0], "Screen's middle, column", middle(0), "column"), number(p.middle?.[1], "Screen's middle, row", middle(1), "row")),
      el("button", { type: "button", textContent: "Remove", ariaLabel: `Remove ${p.name}`, onclick: () => { page.pics.splice(page.pics.indexOf(p), 1); brought(); } }))));
}

// The whole picture small, with the frame inside which the beam was measured
function whole(c, m) {
  const p = m.picture, k = Math.min(c.width / p.w, c.height / p.h), W = c.width, H = c.height, ox = (W - p.w * k) / 2, oy = (H - p.h * k) / 2, t = c.getContext("2d"), im = t.createImageData(W, H), q = new Uint32Array(im.data.buffer), top = (m.none ? p.top : m.peak) - m.level || 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = Math.floor((x - ox) / k), b = Math.floor((y - oy) / k); q[y * W + x] = a < 0 || b < 0 || a >= p.w || b >= p.h ? 0 : shade((p.v[b * p.w + a] - m.level) / top); }
  t.putImageData(im, 0, 0);
  if (!m.none) { t.strokeStyle = "#fff"; t.lineWidth = 1.5; const w = 6 * m.x / m.mm * k, h = 6 * m.y / m.mm * k; t.strokeRect(ox + m.px[0] * k - w / 2, oy + m.px[1] * k - h / 2, w, h); }
}
const shade = (v) => SHADES[Math.max(0, Math.min(SHADES.length - 1, Math.round(v * (SHADES.length - 1))))];

// --- measured and simulated

// The differences at one screen: [[what, measured, its error, simulated, unit, in errors]]; the error of a size has the
// simulation's own in it
export function differences(o, s) {
  const z = s && sizeOf(s, o.how), own = field("e-model", 4) / 100, r = [];
  if (!z) return null;
  const add = (what, v, e, w, model, n = 2, unit = "mm") => { if (v !== undefined && v !== null) r.push({ what, v, e, w, n, unit, off: (w - v) / Math.hypot(e, model), part: w / v - 1 }); };
  add("Width", o.x, o.ex, z.x, own * z.x); add("Height", o.y, o.ey, z.y, own * z.y);
  add("Sideways", o.cx, o.ec, z.cx, 0); add("Up", o.cy, o.ec, z.cy, 0);
  if (o.energy !== undefined) add("Energy", o.energy, 0.01 * o.energy, s.energy, 0, 1, "MeV");
  return r;
}
const OUT = 2;
const agrees = (d) => d && d.every((q) => Math.abs(q.off) <= OUT);
const words = (q) => (q.what === "Width" ? (q.w > q.v ? "wider" : "narrower") : q.what === "Height" ? (q.w > q.v ? "higher" : "flatter") : "");

export function shown() {
  if (!page.now) return;
  const many = page.groups.length > 1, g = page.groups[page.at], sims = page.after || page.now;
  $("which").hidden = !many;
  $("at").replaceChildren(...page.groups.map((x, i) => el("option", { value: i, textContent: x.name }))); $("at").value = page.at;
  verdict(sims);
  const has = SCREENS.filter((s) => g.obs[s]);
  line($("line"), g, page.now[page.at], page.after?.[page.at]);
  $("strip").style.setProperty("--n", has.length);
  $("strip").replaceChildren(...has.map((s) => screen(s, g.obs[s], sims[page.at].screens[s])));
  for (const c of $("strip").querySelectorAll("canvas")) c.draw();
  scan(sims);
}

function verdict(sims) {
  const all = page.groups.flatMap((g, i) => SCREENS.filter((s) => g.obs[s]).map((s) => ({ g, s, d: differences(g.obs[s], sims[i].screens[s]) }))), good = all.filter((a) => agrees(a.d)), many = page.groups.length > 1;
  let worst = null;
  for (const a of all) for (const q of a.d || []) if (!worst || Math.abs(q.off) > Math.abs(worst.q.off)) worst = { ...a, q };
  const n = all.length, t = [];
  t.push(el("b", { textContent: good.length === n ? `${n === 1 ? "The screen agrees" : `All ${n} ${many ? "beams" : "screens"} agree`} within the errors. ` : good.length ? `${good.length} of ${n} ${many ? "beams" : "screens"} agree within the errors${many ? "" : `: ${list(good.map((a) => a.s))}`}. ` : `${n === 1 ? "The screen does not agree" : `None of the ${n} ${many ? "beams" : "screens"} agrees`} within the errors. ` }));
  if (worst && good.length < n) t.push(`Furthest apart: ${worst.s}${many ? ` at ${worst.g.name}` : ""}, where the ${worst.q.what === "Sideways" || worst.q.what === "Up" ? `middle ${worst.q.what === "Up" ? "(up and down)" : "(sideways)"}` : worst.q.what.toLowerCase()} is ${num(worst.q.v, worst.q.n)} ${worst.q.unit} measured and ${num(worst.q.w, worst.q.n)} simulated, ${num(Math.abs(worst.q.off), 1)} errors apart.`);
  if (page.example) t.unshift(el("span", { className: "made-up", textContent: "This measurement is made up. " }));
  $("verdict").replaceChildren(...t);
}

const NS = "http://www.w3.org/2000/svg";
export const svg = (tag, a = {}, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), q = v / p; return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * p; };
const tick = (v, q) => num(v, Math.max(0, -Math.floor(Math.log10(q) + 1e-9)));

// A chart of `w` pixels: axes and what is put on them. xs, ys: [from, to]
export function chart(w, h, xs, ys, { left = 40, bottom = 26, top = 8, right = 10, label = "" } = {}) {
  const s = svg("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": label }), X = (v) => left + (v - xs[0]) / (xs[1] - xs[0] || 1) * (w - left - right), Y = (v) => h - bottom - (v - ys[0]) / (ys[1] - ys[0] || 1) * (h - top - bottom), q = nice((ys[1] - ys[0]) / Math.max(2, (h - top - bottom) / 42));
  for (let v = Math.ceil(ys[0] / q) * q; v <= ys[1] + 1e-9; v += q) s.append(svg("path", { class: "grid", d: `M${left} ${Y(v)}H${w - right}` }), svg("text", { x: left - 7, y: Y(v) + 5, "text-anchor": "end" }, tick(v, q)));
  const path = (cls, x, y) => { let d = "", on = false; x.forEach((v, i) => { const ok = Number.isFinite(y[i]) && y[i] <= ys[1] * 1.5 + 1; d += ok ? `${on ? "L" : "M"}${X(v).toFixed(1)} ${Math.max(-50, Y(y[i])).toFixed(1)}` : ""; on = ok; }); s.append(svg("path", { class: cls, d })); };
  const point = (x, y, e, cls = "") => s.append(svg("path", { class: `bar ${cls}`, d: `M${X(x)} ${Y(y - e)}V${Y(y + e)}m-4 0h8M${X(x) - 4} ${Y(y - e)}h8` }), cls === "square" ? svg("rect", { class: "point square", x: X(x) - 4.5, y: Y(y) - 4.5, width: 9, height: 9 }) : svg("circle", { class: "point", cx: X(x), cy: Y(y), r: 5 }));
  return { s, X, Y, path, point, w, h, left, right, bottom, top };
}

// The beam's width and height along the machine, and the measured ones on their screens
function line(at, g, now, after) {
  const has = SCREENS.filter((s) => g.obs[s] && (g.obs[s].x || g.obs[s].y));
  at.replaceChildren();
  if (!has.length) return;
  const W = at.clientWidth, two = matchMedia("(min-width: 980px)").matches, w = two ? (W - 32) / 2 : W, top = 1.2 * Math.max(...has.flatMap((s) => [g.obs[s].x + g.obs[s].ex || 0, g.obs[s].y + g.obs[s].ey || 0]), ...has.flatMap((s) => { const z = sizeOf((after || now).screens[s], g.obs[s].how); return z ? [z.x, z.y] : [0]; }));
  for (const [k, e, name, col] of [["x", "ex", "Width along the machine, mm rms", "rms_x_mm"], ["y", "ey", "Height along the machine, mm rms", "rms_y_mm"]]) {
    const c = chart(w, 236, [0, 17.8], [0, top], { bottom: 50, right: 24, label: `${name}: measured points beside the simulated line` });
    c.s.setAttribute("data-along", ""); // over the place on the line: turned with the machine (../direction.js)
    SCREENS.forEach((s, i) => { const x = c.X(zOf(s)); c.s.append(svg("path", { class: "place", d: `M${x} ${c.top}V${c.h - c.bottom}` }), svg("text", { class: g.obs[s] ? "has" : "", x, y: c.h - c.bottom + 19, "text-anchor": "middle" }, w < 560 ? s.slice(3) : s)); });
    c.s.append(svg("text", { x: c.left, y: c.h - 6 }, "0 m, the gun"), svg("text", { x: w - c.right, y: c.h - 6, "text-anchor": "end" }, "17.8 m"));
    if (after) c.path("sim before", now.line.z, now.line[col]);
    c.path("sim", (after || now).line.z, (after || now).line[col]);
    for (const s of has) if (g.obs[s][k]) c.point(zOf(s), g.obs[s][k], g.obs[s][e]);
    at.append(el("figure", {}, el("figcaption", { textContent: name }), c.s));
  }
  at.append(el("p", { className: "key" }, el("i", { className: "k-dot" }), "measured, with its error ", el("i", { className: "k-line" }), after ? "simulated, adjusted " : "simulated ", ...(after ? [el("i", { className: "k-line before" }), "simulated before"] : []), el("span", { className: "what", textContent: "One \u201cerror\u201d is the uncertainty of the measured and the simulated size together. Up to two errors apart counts as agreeing." })));
}

function screen(name, o, s) {
  const d = differences(o, s), m = o.pic?.m, half = 3.1 * Math.max(o.x || 0, o.y || 0, ...(d || []).filter((q) => /Width|Height/.test(q.what)).map((q) => q.w), 0.05), fig = (cap, draw, label) => { const c = el("canvas", { width: 360, height: 360, role: "img", ariaLabel: label }); c.setAttribute("role", "img"); c.setAttribute("aria-label", label); c.draw = () => draw(c); return el("figure", {}, c, el("figcaption", { textContent: cap })); };
  const r = el("article", {}, el("h3", {}, name, el("span", { textContent: `${num(zOf(name), 1)} m` })));
  if (!d) { r.append(el("p", { textContent: "In the simulation no electrons arrive here." })); return r; }
  const z = sizeOf(s, o.how), sim = (c) => { drawGlow(c, { x: s.x.map((v) => v - z.cx), y: s.y.map((v) => v - z.cy) }, half, [z.x, z.y]); if (!m && o.x && o.y) ring(c, o, half); scale(c, half); };
  r.append(el("div", { className: "two" }, m ? fig("measured", (c) => { seen(c, m, half); scale(c, half); }, `The measured picture at ${name}`) : null, fig(m ? "simulated" : "simulated; ring: measured", sim, `The simulated beam at ${name}${m ? "" : ", with a ring for the measured size"}`)));
  if (m) r.append(profiles(m, s, z));
  const pm = (q) => el("span", { className: "pm", textContent: ` \u00b1 ${num(q.e, q.n)}` });
  r.append(el("table", {}, el("thead", {}, el("tr", {}, ...["", "measured", "simulated", ""].map((t) => el("th", { scope: "col", textContent: t })))), el("tbody", {}, ...d.map((q) => el("tr", { className: Math.abs(q.off) > OUT ? "off" : "" }, el("th", { scope: "row", textContent: q.what }), el("td", {}, num(q.v, q.n), pm(q)), el("td", { textContent: num(q.w, q.n) }), el("td", { textContent: /Width|Height|Energy/.test(q.what) ? `${q.part > 0 ? "+" : "\u2212"}${Math.abs(100 * q.part).toFixed(Math.abs(q.part) < 0.095 ? 1 : 0)} %` : `${q.w > q.v ? "+" : "\u2212"}${num(Math.abs(q.w - q.v))}` }))))));
  const far = d.filter((q) => Math.abs(q.off) > OUT).sort((a, b) => Math.abs(b.off) - Math.abs(a.off))[0];
  r.append(el("p", { className: far ? "off" : "" }, el("b", { textContent: far ? "Does not agree" : "Agrees" }), far ? `: simulated ${words(far) || "elsewhere"}, ${num(Math.abs(far.off), 1)} errors.` : " within the errors."));
  return r;
}

// The measured light about its middle, `half` mm to each side, in the colours of the simulated beam
function seen(c, m, half) {
  const n = c.width, t = c.getContext("2d"), im = t.createImageData(n, n), q = new Uint32Array(im.data.buffer), p = m.picture, k = 2 * half / n / m.mm, top = m.peak - m.level;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = m.px[0] + (x + 0.5 - n / 2) * k, b = m.px[1] + (y + 0.5 - n / 2) * k, i = Math.floor(a), j = Math.floor(b);
    if (i < 0 || j < 0 || i >= p.w - 1 || j >= p.h - 1) { q[y * n + x] = 0; continue; }
    const f = a - i, g = b - j, v = (p.v[j * p.w + i] * (1 - f) + p.v[j * p.w + i + 1] * f) * (1 - g) + (p.v[(j + 1) * p.w + i] * (1 - f) + p.v[(j + 1) * p.w + i + 1] * f) * g;
    q[y * n + x] = shade((v - m.level) / top);
  }
  t.putImageData(im, 0, 0);
}
function ring(c, o, half) { const t = c.getContext("2d"), k = c.width / 2 / half; t.strokeStyle = "#fff"; t.lineWidth = 3; t.beginPath(); t.ellipse(c.width / 2, c.height / 2, 2 * o.x * k, 2 * o.y * k, 0, 0, 7); t.stroke(); }
function scale(c, half) { const t = c.getContext("2d"), mm = nice(half / 2.4), w = mm * c.width / 2 / half; t.fillStyle = "#fff"; t.fillRect(16, c.height - 20, w, 4); t.font = "600 24px Barlow, sans-serif"; t.fillText(`${mm} mm`, 16, c.height - 30); }

// The light added up in columns, and in rows: measured and simulated with the same area, each about its own middle
function profiles(m, s, z) {
  const box = el("div", { className: "profiles" });
  [["across", s.x, z.cx, z.x, s.y, z.cy, z.y], ["up and down", s.y, z.cy, z.y, s.x, z.cx, z.x]].forEach(([name, a, ca, wa, b, cb, wb], i) => {
    const p = m.profiles[i], far = 3.6 * Math.max(wa, [m.x, m.y][i]), n = 44, h = new Float64Array(n), w = 2 * far / n;
    for (let j = 0; j < a.length; j++) if (Math.abs(b[j] - cb) <= 3 * wb) { const k = Math.floor((a[j] - ca + far) / w); if (k >= 0 && k < n) h[k]++; }
    const g = h.map((v, k) => (v * 2 + (h[k - 1] ?? v) + (h[k + 1] ?? v)) / 4), sum = g.reduce((x, y) => x + y) * w || 1, ms = p.v.reduce((x, y) => x + y) * m.mm || 1, mv = p.v.map((v) => v / ms), sv = [...g].map((v) => v / sum), top = 1.08 * Math.max(...mv, ...sv);
    const c = chart(170, 92, [-far, far], [0, top], { left: 2, right: 2, bottom: 4, top: 4, label: `Profile ${name}, measured and simulated` });
    c.s.querySelectorAll("text, .grid").forEach((e) => e.remove());
    c.path("sim", sv.map((_, k) => -far + (k + 0.5) * w), sv); c.path("seen", p.at, mv);
    box.append(el("figure", {}, c.s, el("figcaption", { textContent: name })));
  });
  return box;
}

// Several settings of one thing: each screen's size against it
function scan(sims) {
  const k = page.varied, at = $("scan");
  at.hidden = !k || page.groups.length < 3;
  if (at.hidden) { at.replaceChildren(); return; }
  const a = Setting.about(k), xs = page.groups.map((g) => g.state[k]), order = xs.map((_, i) => i).sort((i, j) => xs[i] - xs[j]), lo = Math.min(...xs), hi = Math.max(...xs), room = (hi - lo) * 0.06, has = SCREENS.filter((s) => page.groups.some((g) => g.obs[s]?.x));
  const figs = has.map((s) => {
    const pts = order.filter((i) => page.groups[i].obs[s]?.x), sim = order.map((i) => sizeOf(sims[i].screens[s], page.groups[i].obs[s]?.how || "all")), was = page.after ? order.map((i) => sizeOf(page.now[i].screens[s], page.groups[i].obs[s]?.how || "all")) : null, top = 1.1 * Math.max(...pts.map((i) => page.groups[i].obs[s].x + page.groups[i].obs[s].ex), ...sim.map((z) => z?.x || 0));
    const c = chart(260, 190, [lo - room, hi + room], [0, top], { label: `Width at ${s} against ${a.name}` });
    if (was) c.path("sim before", order.map((i) => xs[i]), was.map((z) => z?.x));
    c.path("sim", order.map((i) => xs[i]), sim.map((z) => z?.x));
    for (const i of pts) c.point(xs[i], page.groups[i].obs[s].x, page.groups[i].obs[s].ex);
    for (const i of [order[0], order.at(-1)]) c.s.append(svg("text", { x: c.X(xs[i]), y: 184, "text-anchor": "middle" }, Setting.typed(xs[i])));
    return el("figure", {}, el("figcaption", {}, el("b", { textContent: s })), c.s);
  });
  at.replaceChildren(el("h3", { textContent: `Width on each screen against ${a.name}` }), el("p", { textContent: `Across: ${a.name} in ${a.unit}. Up: width in mm rms.` }), el("div", { className: "many" }, ...figs));
}

// --- the machine's present values, from the small program on this computer (../bring.py)

const HELPER = "http://127.0.0.1:8765";
async function live() {
  const s = $("live-screen").value;
  $("live-say").textContent = "Reading";
  try {
    const r = await fetch(`${HELPER}/now${s ? `?screen=${s}` : ""}`, { cache: "no-store" }).catch(() => { throw new Error("The program does not answer. Is it running on this computer? The browser may also ask whether this page may reach it."); }), a = await r.json();
    if (!r.ok) throw new Error(a.error || "The program refused.");
    const knobs = Object.fromEntries(Object.entries(a.knobs).filter(([k, v]) => known(k) && !Setting.refused(k, v))), at = new Date(a.time * 1000).toLocaleTimeString();
    page.base = { name: `the control system at ${at}`, state: knobs, left: [] }; page.example = null;
    if (a.picture) {
      const p = a.picture, b = Uint8Array.from(atob(p.v), (c) => c.charCodeAt(0)), d = new DataView(b.buffer), v = Float32Array.from({ length: p.w * p.h }, (_, i) => d.getUint16(2 * i, true));
      page.pics = page.pics.filter((q) => !(q.live && q.screen === p.screen));
      page.pics.push({ live: true, name: `${p.screen} at ${at}`, raw: { w: p.w, h: p.h, v, top: v.reduce((x, y) => Math.max(x, y), 0), color: false }, screen: p.screen, sure: true, mm: p.mm, turn: 0, mirror: false, middle: p.middle, at: 0 });
    }
    $("live-say").textContent = `${Object.keys(knobs).length} settings read at ${at}${s ? (a.picture ? `, and the picture of ${s}` : ", but no picture came") : ""}.${a.missing.length ? ` ${a.missing.length} control system values did not answer, among them ${a.missing.slice(0, 2).join(" and ")}: they keep their start value.` : ""}`;
    brought();
  } catch (e) { $("live-say").textContent = e.message; }
}

// --- the example

async function example(kind) {
  say("");
  const at = (f) => new URL(`example/${f}`, document.baseURI), get = async (f) => { const r = await fetch(at(f)); if (!r.ok) throw new Error("The example did not load."); return r; };
  try {
    page.pics = []; page.base = null; page.at = 0;
    const text = await (await get(`${kind}.csv`)).text();
    $("paste").value = text.split("\n").filter((l) => l[0] !== "#").join("\n").trim(); $("how").value = "all";
    takeTable(text);
    if (kind === "one") for (const s of ["YAG1", "YAG4"]) { const raw = await decode(await (await get(`${s}.png`)).arrayBuffer()); page.pics.push({ name: `${s}.png`, raw, screen: s, sure: true, mm: PIXEL_MM[s], turn: 0, mirror: false, middle: null, at: 0 }); }
    page.example = kind;
    await brought();
    $("beside").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  } catch (e) { say(e.message, true); }
}

// --- the page

async function open() {
  Runs.root = "../"; await Runs.open(); Setting.open({});
  $("choose").addEventListener("click", () => $("file").click());
  $("file").addEventListener("change", async () => { await takeFiles([...$("file").files]); $("file").value = ""; });
  const give = $("give");
  for (const t of ["dragover", "drop"]) document.addEventListener(t, (ev) => { if (!ev.dataTransfer?.types.includes("Files")) return; ev.preventDefault(); give.classList.toggle("over", t === "dragover"); if (t === "drop") takeFiles([...ev.dataTransfer.files]); });
  document.addEventListener("dragleave", (ev) => { if (!ev.relatedTarget) give.classList.remove("over"); });
  $("load").addEventListener("click", () => { try { say(""); takeTable($("paste").value); page.example = null; brought(); } catch (e) { say(e.message, true); } });
  $("clear").addEventListener("click", () => { Object.assign(page, { rows: [], left: [], pics: [], base: null, example: null, at: 0 }); $("paste").value = ""; say(""); brought(); });
  $("setting").addEventListener("click", () => $("setting-file").click());
  $("setting-file").addEventListener("change", async () => { const f = $("setting-file").files[0]; if (!f) return; try { takeSetting(await f.text(), f.name); say(""); brought(); } catch (e) { say(`${f.name}: ${e.message}`, true); } $("setting-file").value = ""; });
  $("setting-back").addEventListener("click", () => { page.base = null; brought(); });
  $("live").addEventListener("click", live);
  for (const id of ["how", "e-size", "e-place", "push"]) $(id).addEventListener("change", brought);
  $("e-model").addEventListener("change", shown);
  $("at").addEventListener("change", () => { page.at = Number($("at").value); shown(); });
  $("try-one").addEventListener("click", () => example("one")); $("try-scan").addEventListener("click", () => example("scan"));
  let wide = 0; new ResizeObserver(() => { const w = $("line").clientWidth; if (w && Math.abs(w - wide) > 8) { wide = w; shown(); } }).observe($("compare"));
  document.addEventListener("mode", shown);
  await warm();
  $("ready").textContent = "The simulation has loaded: you can switch the network off now.";
}
open().catch((e) => { $("ready").textContent = `The simulation did not load: ${e.message}`; });
