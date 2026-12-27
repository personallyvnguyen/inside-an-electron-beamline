// The part of the page that adjusts the simulation to the measurement (fit.js) and says in words what came out.

import { page, el, num, shown } from "./compare.js";
import { VALUES, byId, adjust, next, changed } from "./fit.js";

const $ = (id) => document.getElementById(id);
const list = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`);
const small = (t) => t[0].toLowerCase() + t.slice(1);
const signed = (v, n) => `${v > 0 ? "+" : ""}${num(v, n)}`;
const may = Object.fromEntries(VALUES.map((v) => [v.id, v.may])), on = new Set(VALUES.map((v) => v.id));
let fit = null, stop = null, ideas = null, seen = false;
// How far the bars reach, in units of `may`
const REACH = 3;

function table() {
  const rows = VALUES.map((v) => {
    const i = fit ? fit.use.findIndex((x) => x.id === v.id) : -1, tick = el("input", { type: "checkbox", checked: on.has(v.id), onchange: (ev) => { if (ev.target.checked) on.add(v.id); else on.delete(v.id); ready(); } });
    const far = el("input", { className: "exact", inputMode: "decimal", value: may[v.id], ariaLabel: `${v.name}: how far it may be off, in ${v.unit === "%" ? "percent" : "degrees"}`, onchange: (ev) => { const x = Number(ev.target.value.replace(",", ".")); if (x > 0) may[v.id] = x; ev.target.value = may[v.id]; ready(); } });
    const at = (q) => `${50 + 50 * Math.max(-1, Math.min(1, q / REACH))}%`, bar = el("span", { className: "span" });
    bar.append(el("i", { className: "was" }));
    if (i >= 0) {
      const now = el("i", { className: "now" }), dot = el("i", { className: "dot" }), [a, b] = [at(fit.q[i] - fit.sigma[i]), at(fit.q[i] + fit.sigma[i])];
      now.style.left = a; now.style.width = `calc(${b} - ${a})`; dot.style.left = at(fit.q[i]); bar.append(now, dot);
    }
    if (seen && page.example) { const h = el("i", { className: "truth" }); h.style.left = at((HIDDEN[v.id] || 0) / may[v.id]); bar.append(h); }
    const n = v.unit === "%" ? 1 : 1, s = i >= 0 ? fit.sigma[i] : 1;
    return el("div", { className: "value", role: "row" },
      el("label", { className: "tick" }, tick, el("span", {}, el("b", { textContent: v.name }), el("small", { textContent: v.why }))),
      el("label", { className: "may" }, "\u00b1 ", far, ` ${v.unit}`), bar,
      el("span", { className: "found" }, i < 0 ? (fit ? "left as it is" : "") : el("b", { textContent: `${signed(fit.u[v.id], n)} \u00b1 ${num(fit.e[v.id], n)} ${v.unit}` }), i < 0 ? "" : el("small", { textContent: s < 0.4 ? "fixed by your measurement" : s < 0.8 ? "narrowed" : "not fixed: hardly better known than before" })));
  });
  $("values").replaceChildren(el("div", { className: "value head-row" }, el("span", { textContent: "What may be off" }), el("span", { textContent: "How far" }), el("span", { textContent: "Grey: before. Green: after adjusting" }), el("span", { textContent: fit ? "Found" : "" })), ...rows);
}

// What the visitor changed makes an answer old
function ready() { fit = null; ideas = null; page.after = null; stop?.abort(); $("adjust").disabled = !on.size; $("outcome").hidden = true; $("next-one").hidden = true; $("working").hidden = true; seen = false; table(); if (page.now) shown(); }

const HIDDEN = { charge: 25, coils: -1.5 };

function told() {
  const f = fit, of = (k) => small(f.use[k].name), p = [], fixed = f.use.filter((_, k) => f.sigma[k] < 0.4), open = f.use.filter((_, k) => f.sigma[k] >= 0.8);
  p.push(el("p", { className: "large" }, el("b", { textContent: f.miss < 1.4 ? "The adjusted simulation fits your measurement. " : f.miss < 2.5 ? "The adjusted simulation fits only roughly. " : "No choice of these values fits your measurement. " }), `The ${f.numbers} measured numbers are now ${num(f.miss, 1)} errors apart on average.${f.settings < f.of ? ` ${f.settings} of your ${f.of} settings were used, evenly spread, to save time.` : ""}${f.miss >= 2.5 ? " Something else must be off: a screen's scale, a magnet's setting, or a value that is not in this list." : ""}`));
  p.push(el("p", {}, `Your measurement tells ${f.told === 0 ? "nothing new about these values" : `${f.told} thing${f.told > 1 ? "s" : ""} about these ${f.use.length} values`}${f.told < f.use.length ? `, so not all of them can be known from it` : ""}. ${fixed.length ? `It fixes ${list(fixed.map((v) => small(v.name)))}. ` : "It fixes none of them by itself. "}${open.length ? `It says almost nothing about ${list(open.map((v) => small(v.name)))}.` : ""}`));
  // hidden behind another: well known if the others were, badly as it is
  const pairs = [];
  f.use.forEach((_, a) => { for (let b = 0; b < a; b++) if (Math.abs(f.like[a][b]) > 0.55) pairs.push([Math.abs(f.like[a][b]), b, a]); });
  pairs.sort((a, b) => b[0] - a[0]);
  if (pairs.length) p.push(el("div", { className: "pairs" }, el("h3", { textContent: "What cannot be told apart" }), ...pairs.slice(0, 3).map(([, a, b]) => el("p", { textContent: `${f.use[a].name} and ${of(b)}: ${f.like[a][b] > 0 ? "more of one and more of the other" : "more of one and less of the other"} changes your sizes hardly at all. If ${of(b)} were known, ${of(a)} would be known to \u00b1 ${num(f.use[a].may * f.sigma[a] * Math.sqrt(1 - f.like[a][b] ** 2), 1)} ${f.use[a].unit} instead of \u00b1 ${num(f.e[f.use[a].id], 1)}.` }))));
  if (f.other) p.push(el("p", { className: "flag" }, `A second answer fits as well: ${list(f.use.filter((v, k) => Math.abs(f.other[v.id] - f.u[v.id]) > 0.5 * v.may).map((v) => `${small(v.name)} ${signed(f.other[v.id], 1)} ${v.unit}`))}. This measurement cannot say which is right.`));
  if (page.example) p.push(seen ? el("p", { className: "made-up", textContent: "The hidden error was: 25 % more charge than the meter said, and 1.5 % less field from the gun's solenoids. All else was as stated, with 3 % of noise on every size. Copper marks show it above." }) : el("button", { type: "button", textContent: "Show the error hidden in this example", onclick: () => { seen = true; table(); told(); } }));
  $("told").replaceChildren(...p);
}

async function go() {
  stop?.abort(); stop = new AbortController();
  const mine = stop, use = VALUES.filter((v) => on.has(v.id)).map((v) => ({ ...v, may: may[v.id] })), tell = (part, words) => { if (mine === stop) { $("working").hidden = false; $("fitting").value = part; $("fitting-say").textContent = words; } }, own = (Number($("e-model").value.replace(",", ".")) || 0) / 100;
  $("adjust").disabled = true; fit = null; ideas = null; seen = false;
  try {
    const f = await adjust(page.groups, use, { own, tell, signal: mine.signal });
    if (mine !== stop || mine.signal.aborted) return;
    fit = f; page.after = f.sims; table(); told(); $("outcome").hidden = false; shown();
    tell(0.95, "Trying possible next measurements");
    ideas = await next(page.groups, f, { tell: (p) => tell(p, "Trying possible next measurements"), signal: mine.signal });
    if (mine !== stop || mine.signal.aborted) return;
    onward();
  } catch (e) { if (e.name !== "AbortError" && mine === stop) { $("told").replaceChildren(el("p", { className: "flag", textContent: `This could not be adjusted: ${e.message}` })); $("outcome").hidden = false; } }
  if (mine === stop) { $("working").hidden = true; $("adjust").disabled = false; }
}

// The best next measurements, and what each would leave of the errors
function onward() {
  const f = fit, best = ideas.slice(0, 3);
  $("next-one").hidden = false;
  $("next-list").replaceChildren(...best.map((x) => {
    const gain = f.use.map((v, k) => [v, f.sigma[k] * v.may, x.sigma[k] * v.may]).filter(([, a, b]) => b < 0.85 * a).sort((a, b) => b[1] / b[2] - a[1] / a[2]).slice(0, 4);
    return el("li", {}, el("h3", { textContent: x.name }), el("p", { textContent: x.how }), gain.length ? el("dl", {}, ...gain.map(([v, a, b]) => el("div", {}, el("dt", { textContent: v.name }), el("dd", {}, `\u00b1 ${num(a, 1)} \u2192 `, el("b", { textContent: `\u00b1 ${num(b, 1)} ${v.unit}` }))))) : el("p", { textContent: "It would narrow all of them only a little." }));
  }));
}

function save() {
  Setting.reset(); Files.take(changed(page.groups[page.at].state, fit.u));
  const a = el("a", { href: URL.createObjectURL(new Blob([Files.csv()], { type: "text/csv" })), download: "adjusted-setting.csv" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); Setting.reset();
}

$("adjust").addEventListener("click", go);
$("save-fit").addEventListener("click", save);
$("e-model").addEventListener("change", ready);
page.listeners.push((what) => { if (what === "brought") { $("refine").hidden = !page.groups.length; ready(); $("adjust").disabled = true; } if (what === "computed") $("adjust").disabled = !on.size; });
table();
