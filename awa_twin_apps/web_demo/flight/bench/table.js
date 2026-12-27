// The table of settings: name, value, unit, today's value. In a cell one types, goes on with Tab or Enter, changes by steps
// with the arrow keys (Shift ten, Alt a tenth), drags across the number to scrub it, or pastes a column.
//
//   new Table(box, { turn(key, value, moving), add({key: value}, what), back(key), tell(key), point(key | null) }); table.show()
import { CHARGES, FIRST, GROUPS, NAMES, PIPES, brief, make, nameOf, namesOf, placeIn, put, stepOf, unitOf, written } from "./words.js";

const PULL = 3; // pixels before a press on a number becomes a scrub
const read = (text) => { const t = text.trim().replace(/\u2212/g, "-").replace(/^(-?\d+),(\d+)$/, "$1.$2"); return t === "" ? null : Number(t); };

export class Table {
  constructor(box, on) {
    Object.assign(this, { box, on, rows: [], open: new Set(["What matters most"]) });
    const list = [["What matters most", FIRST], ...GROUPS].map(([name, keys]) => this._group(name, keys));
    this.none = make("p", { className: "none", textContent: "No setting has this name.", hidden: true });
    box.append(...list, this.none);
    box.addEventListener("keydown", (e) => this._keys(e));
    box.addEventListener("paste", (e) => this._paste(e));
    box.addEventListener("pointerover", (e) => on.point(e.target.closest?.(".set")?.dataset.key || null));
    box.addEventListener("pointerleave", () => on.point(null));
  }

  _group(name, keys) {
    const count = make("span"), head = make("button", { type: "button", className: "group" }, make("b", { textContent: name }), count), rows = keys.map((k) => this._row(k, name)), body = make("div", { className: "rows" }, ...rows.map((r) => r.row));
    if (name === "Pipe") body.append(make("p", { className: "about-pipe" }, "Radius, assumed: the true widths are not known to us.", make("span", { className: "usual" }, ...PIPES.map(([label, set]) => { const b = make("button", { type: "button", textContent: label }); b.addEventListener("click", () => this.on.add(set, `Pipe ${label}`)); return b; }))));
    head.addEventListener("click", () => { this.open.has(name) ? this.open.delete(name) : this.open.add(name); this.lay(); });
    const g = make("section", {}, head, body);
    (this.groups ||= []).push({ name, g, head, count, body, rows });
    this.rows.push(...rows);
    return g;
  }

  _row(k, group) {
    const [what, short] = NAMES[k], a = Setting.about(k), alone = group === "What matters most", z = a.part && Runs.index.positions[a.part];
    const equal = !alone && short && /magnets|cavities|coils/.test(group), axis = equal && k.match(/_strength_([xy])$/)?.[1], first = equal ? (/cavities/.test(group) ? `${short} ${what.replace("Cavity ", "")}` : axis ? `${a.part} ${axis === "x" ? "sideways" : "up, down"}` : short) : what, second = equal ? (z !== undefined && z !== null ? `at ${z.toFixed(1)} m` : "") : short;
    const name = make("span", { className: "name" }, k === "charge_pC" ? "Charge" : first, second && make("small", { textContent: second }));
    if (k === "charge_pC") name.append(make("span", { className: "usual" }, ...CHARGES.map(([label, set]) => { const b = make("button", { type: "button", textContent: label, title: set.laser_sigma_mm ? "With a laser spot of 9 mm in radius" : "With today's laser spot" }); b.addEventListener("click", (e) => { e.stopPropagation(); this.on.charge(set, label); }); return b; })));
    if (namesOf(k)) return this._choice(k, group, name, a);
    const value = make("input", { type: "text", inputMode: "decimal", autocomplete: "off", spellcheck: false, className: "value" }), mark = make("i", { className: "span" }, make("s")), was = make("button", { type: "button", className: "was", tabIndex: -1 });
    value.setAttribute("aria-label", `${nameOf(k)}${unitOf(k) ? `, ${unitOf(k)}` : ""}`);
    const row = make("div", { className: "set" }, name, make("span", { className: "cell" }, value, mark), make("span", { className: "unit", textContent: unitOf(k) }), was);
    row.dataset.key = row.dataset.card = k;
    was.setAttribute("aria-label", `${nameOf(k)}: back to today's value`);
    was.addEventListener("click", () => this.on.back(k));
    name.addEventListener("click", () => value.focus());
    value.addEventListener("focus", () => { value.value = Setting.typed(Setting.get(k)); value.select(); this.on.tell(k); });
    value.addEventListener("blur", () => { this._take(k, value); this._write(r); });
    this._scrub(k, value);
    const r = { k, row, value, mark, was, group, words: `${nameOf(k)} ${k} ${a.name} ${a.plain} ${Settings.list[k].called}`.toLowerCase() };
    return r;
  }

  // A setting that is a choice: its names in a list
  _choice(k, group, name, a) {
    const value = make("select", { className: "choice" }, ...namesOf(k).map((n, i) => make("option", { value: i, textContent: n }))), was = make("button", { type: "button", className: "was", tabIndex: -1 }), row = make("div", { className: "set chosen" }, name, value, was);
    value.setAttribute("aria-label", nameOf(k)); was.setAttribute("aria-label", `${nameOf(k)}: back to today's value`);
    row.dataset.key = row.dataset.card = k;
    value.addEventListener("change", () => this.on.turn(k, Number(value.value), false));
    value.addEventListener("focus", () => this.on.tell(k));
    was.addEventListener("click", () => this.on.back(k));
    return { k, row, value, mark: make("i"), was, group, words: `${nameOf(k)} ${k} ${a.plain} ${Settings.list[k].plain}`.toLowerCase() };
  }

  // What stands in the field, to the machine; false if it cannot be
  _take(k, field) {
    if (!field.dataset.typed) return true;
    delete field.dataset.typed;
    const v = read(field.value) ?? Setting.start(k);
    return Math.abs(v - Setting.get(k)) < 1e-12 || this.on.turn(k, v, false);
  }

  _scrub(k, field) {
    let from = null;
    field.addEventListener("input", () => { field.dataset.typed = "yes"; });
    field.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      if (document.activeElement !== field) e.preventDefault();
      from = { x: e.clientX, v: Setting.get(k), moved: false };
      field.setPointerCapture(e.pointerId);
    });
    field.addEventListener("pointermove", (e) => {
      if (!from) return;
      const d = e.clientX - from.x;
      if (!from.moved && Math.abs(d) < PULL) return;
      if (!from.moved) { from.moved = true; document.activeElement?.blur?.(); field.closest(".set").classList.add("scrubbed"); this.on.tell(k); }
      const fine = e.shiftKey || e.altKey ? 0.1 : 1, step = stepOf(k) * fine, v = Setting.clean(Math.round((from.v + d / 2 * step) / step) * step);
      if (v !== Setting.get(k) && !Setting.refused(k, v)) this.on.turn(k, v, true);
    });
    const end = (e) => {
      if (!from) return;
      const moved = from.moved;
      from = null;
      field.closest(".set").classList.remove("scrubbed");
      if (moved) this.on.turn(k, Setting.get(k), false); else if (e.type === "pointerup") field.focus();
    };
    field.addEventListener("pointerup", end);
    field.addEventListener("pointercancel", end);
  }

  _keys(e) {
    const field = e.target.closest?.(".value");
    if (!field) return;
    const k = field.closest(".set").dataset.key, way = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (way) {
      e.preventDefault();
      const step = stepOf(k) * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1), v = read(field.value);
      delete field.dataset.typed;
      this.on.turn(k, Setting.clean((Number.isFinite(v) && v !== null ? v : Setting.get(k)) + way * step), "steps");
      field.value = Setting.typed(Setting.get(k));
      field.select();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!this._take(k, field)) { field.select(); return; }
      const seen = this.rows.filter((r) => r.row.offsetParent), i = seen.findIndex((r) => r.value === field), to = seen[i + (e.shiftKey ? -1 : 1)];
      field.value = Setting.typed(Setting.get(k));
      to?.value.focus();
    } else if (e.key === "Escape") { delete field.dataset.typed; field.value = Setting.typed(Setting.get(k)); field.blur(); e.stopPropagation(); e.preventDefault(); }
  }

  // Lines of numbers go down the rows from here; a table with names finds its rows by itself
  _paste(e) {
    const field = e.target.closest?.(".value"), text = e.clipboardData?.getData("text/plain") || "", lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
    if (!field || (lines.length < 2 && !text.includes("\t"))) return;
    e.preventDefault();
    delete field.dataset.typed;
    if (lines.every((l) => Number.isFinite(read(l) ?? NaN) || !l.trim())) {
      const seen = this.rows.filter((r) => r.row.offsetParent), i = seen.findIndex((r) => r.value === field), values = {};
      lines.forEach((l, j) => { const r = seen[i + j]; if (r && l.trim()) values[r.k] = read(l); });
      this.on.add(values, `${Object.keys(values).length} values pasted`);
    } else this.on.paste(text);
  }

  // The groups that are open at first: as many as have room without scrolling
  begin() {
    this.lay();
    for (const name of ["Focusing coils", "Laser and charge", "Electron gun", "Accelerating cavities", "Four-pole magnets"]) { this.open.add(name); this.lay(); if (this.box.scrollHeight > this.box.clientHeight + 1) { this.open.delete(name); this.lay(); } }
  }

  // Which rows are there: open groups, or what is searched for, or only what is changed
  lay({ find = this.find || "", only = this.only || false } = {}) {
    Object.assign(this, { find, only });
    const words = find.toLowerCase().split(/\s+/).filter(Boolean), seen = new Set();
    for (const { name, g, head, body, rows } of this.groups) {
      let n = 0;
      for (const r of rows) {
        const yes = words.length || only ? words.every((w) => r.words.includes(w)) && (!only || this._changed(r.k)) && !seen.has(r.k) : true;
        r.row.hidden = !yes;
        if (yes) { n++; if (words.length || only) seen.add(r.k); }
      }
      const open = words.length || only ? n > 0 : this.open.has(name);
      g.hidden = Boolean(words.length || only) && !n;
      body.hidden = !open;
      head.setAttribute("aria-expanded", String(open));
    }
    this.none.hidden = !(words.length || only) || seen.size > 0;
    put(this.none, only && !words.length ? "Nothing is changed from today." : "No setting has this name.");
  }

  // Opens the group of a setting and goes to it
  go(k) {
    const inFirst = FIRST.includes(k), r = this.rows.find((x) => x.k === k && (inFirst || x.group !== "What matters most"));
    if (!r) return;
    this.open.add(r.group);
    this.lay({ find: "", only: false });
    r.row.scrollIntoView({ block: "nearest" });
    r.value.focus();
  }

  _changed(k) { return Setting.edited(k) || (Setting.isKick(k) && Setting.edited(Setting.steeringOf(k))); }
  _write(r) {
    const { k } = r, v = Setting.get(k) + (Setting.isKick(k) ? Setting.get(Setting.steeringOf(k)) : 0);
    if (namesOf(k)) r.value.value = String(v);
    else if (document.activeElement !== r.value) r.value.value = brief(v);
    else if (!r.value.dataset.typed) { const t = Setting.typed(Setting.get(k)); if (r.value.value !== t) r.value.value = t; }
    put(r.was, written(k, Setting.start(k)));
    const changed = this._changed(k), at = (x) => `${100 * placeIn(k, x)}%`;
    r.row.classList.toggle("changed", changed);
    r.mark.style.setProperty("--at", at(v));
    r.mark.style.setProperty("--was", at(Setting.start(k)));
    return changed;
  }
  show() {
    for (const { rows, count, name } of this.groups) {
      const n = rows.filter((r) => this._write(r)).length;
      put(count, name === "What matters most" ? (n ? `${n} changed` : "") : n ? `${n} of ${rows.length} changed` : `${rows.length}`);
    }
    if (this.only) this.lay();
  }
  mark(k) { for (const r of this.rows) r.row.classList.toggle("shown", r.k === k); }
}
