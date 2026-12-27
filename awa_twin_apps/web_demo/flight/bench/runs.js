// The list of runs: every change is a line by itself, with what was changed, the main numbers and a small picture. A press
// brings a run back; ticked ones are laid over the present one. It is kept in this browser, so an afternoon is not lost.
//
//   const list = new Runs_(box, { go(run), over(runs), save(kind) });
//   list.add({ values, push, what }) -> run;  list.better(run, beam, shape);  list.now = run
import { lostAlong, twissAlong } from "../../twiss.js";
import { LINE, SCREENS } from "./beam.js";
import { NUMBERS, brief, make, nameOf, put, three, withUnit, written } from "./words.js";

const KEY = "pocketbeam-runs-3", MOST = 150;
export const COLORS = ["#ffb454", "#6db7ff", "#ff8fb8", "#c9a6ff"]; // of the runs that are laid over, in the order they were ticked
const SHOWN = ["emit_x_um", "energy_mev", "lost", "alpha_x", "beta_x", "rms_x_mm", "rms_y_mm"], HEADS = ["Emittance", "Energy", "Lost", "Alpha", "Beta", "Width", "Height"];
const round = (v) => (Number.isFinite(v) ? Number(v.toPrecision(5)) : 0);
const all = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]));

// What differs between two settings, in words
export function said(from, to) {
  const keys = [...new Set([...Object.keys(from), ...Object.keys(to)])].filter((k) => Math.abs((from[k] ?? Setting.start(k)) - (to[k] ?? Setting.start(k))) > 1e-9);
  const one = (k) => `${nameOf(k)} ${written(k, from[k] ?? Setting.start(k))} \u2192 ${withUnit(k, to[k] ?? Setting.start(k))}`;
  if (!keys.length) return "Nothing changed";
  if (keys.length === 1) return one(keys[0]);
  const short = (k) => `${nameOf(k).replace(/^(Four-pole magnet|Focusing coil|Steering|Cavity power|Cavity phase) /, "")} ${withUnit(k, to[k] ?? Setting.start(k))}`;
  return keys.slice(0, 4).map(short).join(", ") + (keys.length > 4 ? ` and ${keys.length - 4} more` : "");
}

export class RunList {
  constructor(box, on) {
    Object.assign(this, { box, on, runs: [], ticked: [], picked: "YAG7", now: null });
    this.head = make("div", { className: "run titles" }, make("span"), make("span", { textContent: "Run" }), make("span"), this.title = make("span", { textContent: "What was changed" }), ...HEADS.map((h, i) => make("span", { className: `n c${i}`, textContent: h, title: NUMBERS.find((n) => n[0] === SHOWN[i]).slice(1, 3).join(", ") })), make("span"));
    this.body = make("div", { className: "lines" });
    box.append(this.head, this.body);
    this.body.addEventListener("keydown", (e) => {
      const way = { ArrowUp: -1, ArrowDown: 1 }[e.key], row = e.target.closest(".run");
      if (!way || !row || e.target.matches("input[type=text]")) return;
      e.preventDefault();
      const to = way < 0 ? row.previousElementSibling : row.nextElementSibling;
      if (to) { to.querySelector(".what").focus(); this.on.go(this.runs.find((r) => String(r.id) === to.dataset.id)); }
    });
  }

  open() { try { const kept = JSON.parse(localStorage.getItem(KEY) || "[]"); this.runs = kept.filter((r) => r.id && r.values && r.stats); for (const r of this.runs) for (const s of Object.values(r.stats)) s.lost ??= Math.max(0, 1 - s.arriving); } catch { this.runs = []; } }
  keep() {
    clearTimeout(this.late);
    this.late = setTimeout(() => {
      while (this.runs.length > MOST) this.runs.splice(this.runs.findIndex((r) => !r.name && r !== this.now && r.n > 1), 1);
      try { localStorage.setItem(KEY, JSON.stringify(this.runs)); } catch { this.full = true; }
    }, 600);
  }

  // The run with these values, if there is one
  find(values, push, gun) { const key = nameKey(values, push, gun); return this.runs.find((r) => nameKey(r.values, r.push, r.gun) === key); }
  add({ values, push = false, gun = "today", what, name = "", from = this.now }) {
    const run = { id: Date.now() + Math.random(), n: Math.max(0, ...this.runs.map((r) => r.n)) + 1, values: { ...values }, push, gun, what: what || (from && (from.gun || "today") !== gun ? [this.on.gun(gun).name, ...(Object.keys(values).length ? [said({}, values)] : [])].join(", ") : said(from?.values || {}, values)), before: from?.id ?? null, stats: null, level: 0, name };
    this.runs.push(run);
    return run;
  }
  // A better beam of the same run
  better(run, beam, shape, small) {
    const level = beam.level === 1 ? 0 : beam.level;
    if (level < run.level) return;
    run.level = level;
    run.count = beam.count;
    run.stats = all(beam.stats, (s) => all(s, round));
    run.shape = all(shape, (s) => all(s, (e) => all(e, round)));
    run.line = Object.fromEntries(["z", ...LINE].map((k) => [k, Array.from(beam.line[k]).filter((_, i) => i % 2 === 0).map(round)]));
    if (small) run.small = small;
    this.keep();
  }
  over() { return this.ticked.map((id, i) => { const r = this.runs.find((x) => x.id === id); return r?.line && { run: r, color: COLORS[i], shape: r.shape, line: this._whole(r) }; }).filter(Boolean); }

  // The line of a kept run with its Twiss parameters and its loss, which are worked out from the rest and not kept
  _whole(r) { if (this.lined?.get(r.line)) return this.lined.get(r.line); const l = { ...r.line, ...twissAlong(r.line), lost: lostAlong(r.line, r.values.charge_pC ?? this.on.gun(r.gun).start?.charge_pC ?? Runs.index.base.charge_pC) }; (this.lined ||= new WeakMap()).set(r.line, l); return l; }

  _tick(run) {
    const i = this.ticked.indexOf(run.id);
    if (i >= 0) this.ticked.splice(i, 1); else { this.ticked.push(run.id); if (this.ticked.length > COLORS.length) this.ticked.shift(); }
    this.show();
    this.on.over();
  }

  show() {
    const rows = [...this.runs].reverse().map((r) => this._line(r));
    if (this.body.children.length !== rows.length || rows.some((e, i) => this.body.children[i] !== e)) this.body.replaceChildren(...rows);
  }
  _line(r) {
    this.lines ||= new Map();
    let l = this.lines.get(r.id);
    if (!l) {
      const tick = make("input", { type: "checkbox" }), n = make("span", { className: "count" }), small = make("img", { alt: "", width: 24, height: 24 }), what = make("button", { type: "button", className: "what" }), cells = SHOWN.map((_, i) => make("span", { className: `n c${i}` }));
      const does = make("span", { className: "does" }, ...[["Name", "name"], ["Link", "link"], ["Remove", "remove"]].map(([t, k]) => { const b = make("button", { type: "button", textContent: t, tabIndex: -1 }); b.addEventListener("click", () => this[`_${k}`](r, b)); return b; }));
      const row = make("div", { className: "run" }, tick, n, small, what, ...cells, does);
      row.dataset.id = r.id;
      tick.addEventListener("change", () => this._tick(r));
      what.addEventListener("click", () => this.on.go(r));
      small.addEventListener("click", () => this.on.go(r));
      l = { row, tick, n, small, what, cells };
      this.lines.set(r.id, l);
    }
    const s = r.stats?.[this.picked], i = this.ticked.indexOf(r.id);
    l.tick.checked = i >= 0;
    l.tick.setAttribute("aria-label", `Lay run ${r.n} over the present one`);
    l.row.style.setProperty("--mine", i >= 0 ? COLORS[i] : "transparent");
    put(l.n, String(r.n));
    if (r.small && l.small.src !== r.small) l.small.src = r.small;
    l.what.replaceChildren(...(r.name ? [make("b", { textContent: r.name }), ` ${r.what}`] : [r.what]), ...(r.gun && r.gun !== "today" && !r.what.startsWith(this.on.gun(r.gun).name) ? [make("small", { textContent: ` ${this.on.gun(r.gun).name.replace(/^The /, "")}` })] : []), ...(r.push ? [make("small", { textContent: " push after YAG4" })] : []));
    l.what.title = r.what;
    SHOWN.forEach((k, j) => put(l.cells[j], s ? (r.level ? "" : "~") + (k === "lost" ? `${three(100 * s[k])} %` : three(s[k])) : "\u2026"));
    l.row.classList.toggle("now", r === this.now);
    l.what.setAttribute("aria-current", String(r === this.now));
    return l.row;
  }

  _name(r) {
    const { what } = this.lines.get(r.id), field = make("input", { type: "text", value: r.name, maxLength: 60, placeholder: "A name for this run" });
    field.setAttribute("aria-label", `Name of run ${r.n}`);
    what.replaceWith(field);
    field.focus();
    let done = false;
    const end = (take) => { if (done) return; done = true; if (take) r.name = field.value.trim(); field.replaceWith(what); this.keep(); this.show(); };
    field.addEventListener("blur", () => end(true));
    field.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") end(true); if (e.key === "Escape") end(false); });
  }
  _link(r, b) { this.on.link(r, b); }
  _remove(r) {
    this.runs = this.runs.filter((x) => x !== r);
    this.ticked = this.ticked.filter((id) => id !== r.id);
    this.lines.delete(r.id);
    if (this.now === r) this.now = null;
    this.keep(); this.show(); this.on.over();
  }
  clear() { this.runs = this.runs.filter((r) => r.name || r === this.now); this.ticked = []; this.keep(); this.show(); this.on.over(); }

  // All of it as a table for another program
  csv() {
    const keys = [...new Set(this.runs.flatMap((r) => Object.keys(r.values)))].sort(), quote = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ""));
    const head = ["run", "name", "what was changed", "particles", "gun", "push after YAG4", ...keys, ...SCREENS.flatMap((s) => NUMBERS.map((n) => `${s} ${n[0]}`))];
    return `${[head, ...this.runs.map((r) => { const b = r.stats; return [r.n, r.name, r.what, r.level ? r.count : "estimate", r.gun || "today", r.push ? 1 : 0, ...keys.map((k) => r.values[k] ?? this.on.gun(r.gun).start[k] ?? Runs.start()[k] ?? Runs.index.base[k] ?? 0), ...SCREENS.flatMap((s) => NUMBERS.map((n) => b?.[s]?.[n[0]]))]; })].map((l) => l.map(quote).join(",")).join("\n")}\n`;
  }
}
const nameKey = (values, push, gun = "today") => JSON.stringify([Object.entries(values).map(([k, v]) => [k, Number(v.toPrecision(9))]).sort(), Boolean(push), gun]);
