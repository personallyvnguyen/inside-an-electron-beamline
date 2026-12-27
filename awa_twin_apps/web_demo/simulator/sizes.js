// Runs beside each other by their size: one graph along the line, the spots at one screen in true proportion, and a table.
// The list of runs is the visitor's own: kept in this browser, saved and loaded as a file, shared in the link.
const NS = "http://www.w3.org/2000/svg", KEPT = "simulator-runs", FORMAT = "awa-web-demo-runs-1";
export const MOST = 14;
// The colors of the runs, on black; from the ninth on again, as a dashed line
const COLORS = ["#3987e5", "#d95926", "#199e70", "#c98500", "#9085e9", "#d55181", "#62b32d", "#e66767"];

const minus = (t) => String(t).replace("-", "\u2212");
const few = (v) => minus(Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : (Math.abs(v) < 0.005 ? 0 : v).toFixed(2));
const el = (tag, more = {}, ...inside) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(more)) k in e ? e[k] = v : e.setAttribute(k, v);
  e.append(...inside);
  return e;
};
const svg = (tag, more = {}, ...inside) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(more)) e.setAttribute(k, v);
  e.append(...inside);
  return e;
};
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
const button = (name, press, more = {}) => {
  const b = el("button", { type: "button", textContent: name, ...more });
  b.addEventListener("click", press);
  return b;
};
const keyOf = (values) => JSON.stringify(Object.entries(values).map(([k, v]) => [k, Number(Number(v).toPrecision(6))]).sort());

// The colour of a setting, the same in every view of the page
const seen = new Map();
export function look(values) {
  const key = keyOf(values);
  if (!seen.has(key)) seen.set(key, seen.size);
  const i = seen.get(key);
  return { color: COLORS[i % COLORS.length], dash: Math.floor(i / COLORS.length) % 2 ? "8 5" : "none" };
}

// What the graph shows: {name: [the unit, its value from the numbers of a place]}
const joined = (n) => Math.sqrt(n.rms_x_mm * n.rms_y_mm);
const QUANTITIES = {
  Size: ["mm", joined, "Beam size, width and height joined (the root of their product), rms"],
  Width: ["mm", (n) => n.rms_x_mm, "Width of the beam, rms"],
  Height: ["mm", (n) => n.rms_y_mm, "Height of the beam, rms"],
  Disorder: ["mm mrad", (n) => Math.sqrt(n.emit_x_um * n.emit_y_um), "Emittance, both directions joined, normalized rms, all electrons"],
  Energy: ["MeV", (n) => n.energy_mev, "Mean energy"],
  Length: ["ps", (n) => n.length_ps, "Length of the bunch, rms"],
  Electrons: ["%", (n, first) => 100 * n.charge_pc / first.charge_pc, "Electrons that are left"],
};

export class Sizes {
  // `on`: {beam(values): the promise of a Beam, named(values), sets(): {id: [its name, [[title, , values], ...]]}, now(): the
  // setting in hand, clean(values): those that can be set, screens: [[name, z], ...], end, place(z): where z is across the
  // window [px], back(px): the reverse, go(z), stored: how many particles a stored run has, changed()}
  constructor(box, on) {
    Object.assign(this, { box, on, runs: [], tried: [], quantity: "Size", screen: on.screens.at(-1)[0], sort: null, turn: 0 });
    this._build();
  }

  // --- the list

  open(fromLink) {
    let list = fromLink;
    if (!list?.length) try { list = JSON.parse(localStorage.getItem(KEPT)); } catch { /* a browser that keeps nothing */ }
    if (!Array.isArray(list) || !list.length) list = this.on.sets().best[1].map(([name, , values]) => ({ name, values }));
    this.runs = [];
    this.add(list);
  }
  get link() { return this.runs.map((r) => `${r.name.replace(/[~;]/g, " ")}~${Object.entries(r.values).map(([k, v]) => `${k}:${v}`).join(",")}`).join(";"); }
  static read(text) {
    return text.split(";").filter(Boolean).map((one) => {
      const [name, values = ""] = one.split("~");
      return { name, values: Object.fromEntries(values.split(",").filter(Boolean).map((v) => v.split(":")).map(([k, v]) => [k, Number(v)])) };
    });
  }
  // A setting that was looked at in this visit, to be offered
  visit(values) {
    if (this.tried.some((v) => keyOf(v) === keyOf(values))) return;
    this.tried = [...this.tried, values].slice(-8);
    this._offers();
  }
  add(list) {
    let left = 0;
    for (const { name, values } of list) {
      const good = this.on.clean(values || {});
      if (this.runs.some((r) => keyOf(r.values) === keyOf(good))) continue;
      if (this.runs.length >= MOST) { left++; continue; }
      this.runs.push({ name: String(name || "Run").slice(0, 60), values: good, shown: true, beam: null });
    }
    this._say(left ? `${MOST} runs are the most; ${left} did not fit. Remove some first.` : "");
    this.base ||= this.runs[0];
    this._changed();
    this._load();
  }
  remove(run) {
    this.runs = this.runs.filter((r) => r !== run);
    if (this.base === run) this.base = this.runs[0];
    this._changed();
  }
  _changed() {
    try { localStorage.setItem(KEPT, JSON.stringify(this.runs.map(({ name, values }) => ({ name, values })))); } catch { /* not kept then */ }
    this.on.changed();
    this.draw();
  }
  // The beams of the runs: stored ones at once, the others computed one after another
  async _load() {
    if (this.loading) return;
    this.loading = true;
    for (let run; (run = this.runs.find((r) => !r.beam && !r.failed));) {
      try { run.beam = await this.on.beam(run.values); } catch (e) { run.failed = e.message || "It could not be computed."; }
      this.draw();
    }
    this.loading = false;
  }

  // --- the page

  _build() {
    this.offers = el("div", { className: "offers", role: "group", "aria-label": "Add runs" });
    this.note = el("p", { role: "status" });
    this.kinds = el("div", { className: "choice", role: "group", "aria-label": "What the graph shows" }, ...Object.keys(QUANTITIES).map((k) => button(k, () => { this.quantity = k; this.on.changed(); this.draw(); })));
    this.graph = svg("svg", { role: "img", "data-along": "" });
    this.cursor = svg("g");
    this.title = el("p", { className: "title", "data-words": "" });
    this.file = el("input", { type: "file", accept: ".json,application/json", hidden: true });
    this.file.addEventListener("change", () => this._read());
    this.screens = el("div", { className: "choice", role: "group", "aria-label": "At which screen" }, ...this.on.screens.map(([name]) => button(name, () => { this.screen = name; this.on.changed(); this.draw(); })));
    this.apart = button("Side by side", () => { this.beside = !this.beside; this.draw(); });
    this.rings = svg("svg", { role: "img" });
    this.scale = el("p", { "data-words": "" });
    this.table = el("table");
    const files = el("div", { className: "files" }, button("Table as CSV", () => this._save("runs.csv", this.csv())), button("Save the runs", () => this._save("runs.json", JSON.stringify({ format: FORMAT, runs: this.runs.map(({ name, values }) => ({ name, values })) }, null, 1))), button("Load runs", () => this.file.click()), this.file);
    this.box.append(
      el("div", { className: "graph" }, el("div", { className: "row" }, this.kinds, this.title), this.graph),
      el("div", { className: "under" },
        el("div", { className: "spots" }, el("div", { className: "row" }, this.screens, this.apart), this.rings, this.scale),
        el("div", { className: "list" }, el("div", { className: "row" }, this.offers, files), this.note, el("div", { className: "wide" }, this.table))),
    );
    let held = false;
    const go = (ev) => this.on.go(this.on.back(ev.clientX - this.graph.getBoundingClientRect().left));
    this.graph.addEventListener("pointerdown", (ev) => { if (ev.button) return; held = true; this.graph.setPointerCapture(ev.pointerId); go(ev); });
    this.graph.addEventListener("pointermove", (ev) => { if (held) go(ev); });
    for (const w of ["pointerup", "pointercancel"]) this.graph.addEventListener(w, () => { held = false; });
    this._offers();
    document.addEventListener("beam-direction", () => { this.sort = null; this._table(); });
  }
  _say(text) { put(this.note, text); }
  _offers() {
    const sets = Object.entries(this.on.sets()).filter(([, [, list]]) => list.length);
    const tried = this.tried.length ? [button(`Tried in this visit (${this.tried.length})`, () => this.add(this.tried.map((values) => ({ name: this.on.named(values), values }))))] : [];
    this.offers.replaceChildren(
      el("b", { textContent: "Add:" }),
      button("The setting now", () => { const values = this.on.now(); this.add([{ name: this.on.named(values), values }]); }),
      ...tried,
      ...sets.map(([, [name, list]]) => button(name, () => this.add(list.map(([title, , values]) => ({ name: title, values }))))),
    );
  }
  _save(name, text) {
    const a = el("a", { href: URL.createObjectURL(new Blob([text])), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async _read() {
    const [file] = this.file.files;
    this.file.value = "";
    if (!file) return;
    try {
      const read = JSON.parse(await file.text());
      if (read.format !== FORMAT || !Array.isArray(read.runs)) throw new Error("");
      this.add(read.runs);
    } catch { this._say("This file has no runs in it. Load one that \"Save the runs\" has made."); }
  }

  // --- drawing

  get ready() { return this.runs.filter((r) => r.beam && r.shown); }
  _value(run, z) {
    const n = run.beam.numbers(z);
    run.first ||= run.beam.numbers(0.02);
    return QUANTITIES[this.quantity][1](n, run.first);
  }
  draw() {
    if (!this.box.clientWidth) return;
    for (const b of this.kinds.children) b.setAttribute("aria-pressed", String(b.textContent === this.quantity));
    for (const b of this.screens.children) b.setAttribute("aria-pressed", String(b.textContent === this.screen));
    this.apart.setAttribute("aria-pressed", String(Boolean(this.beside)));
    this._graph();
    this._rings();
    this._table();
    this.at(this.z ?? this.on.end);
  }
  _graph() {
    const { on, graph } = this, W = graph.clientWidth, H = graph.clientHeight, foot = 24, [unit, , says] = QUANTITIES[this.quantity];
    if (!W || !H) return;
    put(this.title, `${says}, in ${unit}`);
    let top = 0;
    for (const run of this.ready) {
      run.points = Array.from(run.beam.line().z).filter((z) => z >= 0.02 && z <= on.end).map((z) => [z, this._value(run, z)]);
      for (const [, v] of run.points) top = Math.max(top, v);
    }
    top = (top || 1) * 1.06;
    const step = [1, 2, 5, 10].map((q) => q * 10 ** Math.floor(Math.log10(top / 4))).find((q) => top / q <= 5);
    this.y = (v) => H - foot - v / top * (H - foot - 8);
    const parts = [], ticks = [], [left, right] = [on.place(0), on.place(on.end)];
    for (let v = 0; v <= top; v += step) {
      parts.push(svg("line", { x1: left, x2: right, y1: this.y(v), y2: this.y(v), class: "grid" }));
      const t = svg("text", { x: left + 6, y: this.y(v) - 4, class: "tick" });
      t.textContent = Number(v.toPrecision(3));
      if (v) ticks.push(t);
    }
    let last = -99;
    for (const [name, z] of on.screens) {
      const x = on.place(z), final = name === on.screens.at(-1)[0];
      parts.push(svg("line", { x1: x, x2: x, y1: 0, y2: H - foot, class: "grid" }));
      if (x - last < 50 || (!final && x > right - 50)) continue;
      last = x;
      const t = svg("text", { x: Math.min(x, W - 24), y: H - 6, class: "screen", "data-term": "YAG" });
      t.textContent = name;
      parts.push(t);
    }
    for (const run of this.ready) {
      const { color, dash } = look(run.values), d = run.points.map(([z, v], i) => `${i ? "L" : "M"}${on.place(z).toFixed(1)} ${this.y(v).toFixed(1)}`).join("");
      parts.push(svg("path", { d, stroke: color, "stroke-dasharray": dash, class: run === this.base ? "run base" : "run" }));
    }
    graph.replaceChildren(...parts, ...ticks, this.cursor);
    graph.setAttribute("aria-label", `${says} along the line, for ${this.ready.length} runs`);
  }
  // The rms ellipses at the chosen screen, all at one scale
  _rings() {
    const { rings } = this, W = rings.clientWidth, H = rings.clientHeight, z = this.on.screens.find(([n]) => n === this.screen)[1];
    if (!W || !H) return;
    const list = this.ready.map((run) => ({ run, n: run.beam.numbers(z) })), parts = [];
    const columns = this.beside ? Math.ceil(Math.sqrt(list.length * W / H)) : 1, lines = this.beside ? Math.ceil(list.length / columns) : 1;
    const w = W / columns, h = (H - 26) / lines;
    const reach = Math.max(0.1, ...list.map(({ n }) => Math.max(n.rms_x_mm + Math.abs(n.x_mm), n.rms_y_mm + Math.abs(n.y_mm)))), k = Math.min(w, h) / 2 / (reach * 1.12);
    list.forEach(({ run, n }, i) => {
      const cell = this.beside ? i : 0, x = (cell % columns + 0.5) * w, y = (Math.floor(cell / columns) + 0.5) * h, { color, dash } = look(run.values);
      if (this.beside || !i) parts.push(svg("path", { d: `M${x - 6} ${y}h12M${x} ${y - 6}v12`, class: "middle" }));
      const ring = svg("ellipse", { cx: x + n.x_mm * k, cy: y - n.y_mm * k, rx: Math.max(1, n.rms_x_mm * k), ry: Math.max(1, n.rms_y_mm * k), stroke: color, "stroke-dasharray": dash, fill: color, class: "ring" });
      ring.append(svg("title"));
      ring.firstChild.textContent = `${run.name}: ${few(n.rms_x_mm)} \u00d7 ${few(n.rms_y_mm)} mm`;
      parts.push(ring);
    });
    const bar = [0.1, 0.2, 0.5, 1, 2, 5, 10].filter((mm) => mm * k < W / 3).at(-1) || 0.1, t = svg("text", { x: 14 + bar * k, y: H - 6, class: "tick" });
    t.textContent = `${bar} mm`;
    parts.push(svg("path", { d: `M6 ${H - 16}v8h${bar * k}v-8`, class: "bar" }), t);
    rings.replaceChildren(...parts);
    rings.setAttribute("aria-label", `The spots of ${list.length} runs at ${this.screen}, at one scale`);
    put(this.scale, `Each ring is one rms of the spot at ${this.screen}, in true proportion to the others.`);
  }

  // --- the table

  // The columns: [name, value of a run or null, how it is written, whether the smallest is the best]
  _columns() {
    const size = (run, z) => (run.beam ? joined(run.beam.numbers(z)) : null), at = this.on.screens.find(([n]) => n === this.screen)[1];
    const than = this.base?.beam ? size(this.base, at) : null;
    const least = (run) => {
      if (!run.beam) return null;
      const line = run.beam.line();
      return run.least ||= line.z.reduce((best, z) => { const v = z > 0.3 && z <= this.on.end ? size(run, z) : Infinity; return v < best.v ? { v, z } : best; }, { v: Infinity, z: 0 });
    };
    return [
      ...Direction.order(this.on.screens).map(([name, z]) => [name, (r) => size(r, z), few, true]),
      [`Against the chosen, ${this.screen}`, (r) => (r.beam && than !== null ? size(r, at) - than : null), (v, r) => (r === this.base ? "chosen" : `${v > 0 ? "+" : ""}${few(v)} (${v > 0 ? "+" : ""}${minus((100 * v / than).toFixed(0))} %)`), false],
      ["Smallest on the way", (r) => least(r)?.v ?? null, (v, r) => `${few(v)} at ${least(r).z.toFixed(1)} m`, true],
    ];
  }
  _made(run) { return run.failed ? "Not computed" : !run.beam ? "Being computed" : run.beam.live ? "Pocketbeam, 2,000" : `RF-Track, ${this.on.stored.toLocaleString("en-US")}`; }
  _sorted(columns) {
    if (!this.sort) return this.runs;
    const { column, down } = this.sort, of = column < 0 ? (r) => r.name.toLowerCase() : columns[column][1];
    return [...this.runs].sort((a, b) => { const [p, q] = [of(a), of(b)]; return p === null ? 1 : q === null ? -1 : (p < q ? -1 : p > q ? 1 : 0) * (down ? -1 : 1); });
  }
  _table() {
    if (this.table.contains(document.activeElement) && document.activeElement.matches("input[type=text]")) return;
    const columns = this._columns(), best = columns.map(([, of, , small]) => (small ? Math.min(...this.runs.map(of).filter((v) => v !== null)) : null));
    const by = (column) => () => { this.sort = this.sort?.column === column ? (this.sort.down ? null : { column, down: true }) : { column, down: false }; this._table(); };
    const mark = (column) => (this.sort?.column === column ? (this.sort.down ? " \u2193" : " \u2191") : "");
    const head = el("tr", {}, el("th", { textContent: "Shown" }), el("th", {}, button(`Run, and what was changed${mark(-1)}`, by(-1))), ...columns.map(([name], i) => el("th", { className: "number" }, button(name + mark(i), by(i)))), el("th", { textContent: "Made by, particles" }));
    const rows = this._sorted(columns).map((run) => {
      const { color, dash } = look(run.values), shown = el("input", { type: "checkbox", checked: run.shown, "aria-label": `Show ${run.name}` }), name = el("input", { type: "text", value: run.name, "aria-label": "Name of the run" });
      shown.addEventListener("change", () => { run.shown = shown.checked; this.draw(); });
      name.addEventListener("change", () => { run.name = name.value.trim() || run.name; name.blur(); this._changed(); });
      const line = svg("svg", { class: "swatch", viewBox: "0 0 26 10" }, svg("path", { d: "M0 5h26", stroke: color, "stroke-dasharray": dash === "none" ? "none" : "6 4", "stroke-width": 5 }));
      const cells = columns.map(([, of, write, small], i) => {
        const v = of(run), top = small && this.runs.length > 1 && v !== null && v <= best[i] * 1.0001;
        return el("td", { className: "number", "data-name": columns[i][0] }, v === null ? "" : write(v, run), ...(top ? [el("small", { textContent: "smallest" })] : []));
      });
      const choose = button("Choose", () => { this.base = run; this.draw(); }, { title: "Compare the others with this one" }), up = button("Up", () => { const i = this.runs.indexOf(run); this.sort = null; if (i > 0) this.runs.splice(i - 1, 2, run, this.runs[i - 1]); this._changed(); });
      choose.classList.toggle("off", run === this.base);
      return el("tr", { className: run === this.base ? "base" : "" }, el("td", {}, el("label", {}, shown, line)), el("td", { className: "who" }, name, el("p", { className: "what", textContent: this.on.named(run.values) }), el("p", { className: "acts" }, choose, button("Open", () => this.on.open(run.values)), up, button("Remove", () => this.remove(run)))), ...cells, el("td", { className: "made", textContent: this._made(run), title: run.failed || "" }));
    });
    this.table.replaceChildren(el("caption", { textContent: "Size at each screen in mm: width and height joined, rms" }), el("thead", {}, head), el("tbody", {}, ...rows));
  }
  csv() {
    const quoted = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, "\"\"")}"` : v), z = this.on.screens;
    const head = ["run", "changed", "made by", ...z.flatMap(([n]) => [`${n} rms x [mm]`, `${n} rms y [mm]`]), `${this.screen} against ${this.base?.name || ""} [mm]`, "smallest size [mm]", "at [m]"];
    const columns = this._columns(), rows = this.runs.filter((r) => r.beam).map((r) => {
      columns.at(-1)[1](r);
      return [r.name, this.on.named(r.values), this._made(r), ...z.flatMap(([, at]) => { const n = r.beam.numbers(at); return [n.rms_x_mm.toFixed(4), n.rms_y_mm.toFixed(4)]; }), columns.at(-2)[1](r)?.toFixed(4), r.least.v.toFixed(4), r.least.z.toFixed(3)];
    });
    return `${[head, ...rows].map((r) => r.map(quoted).join(",")).join("\n")}\n`;
  }

  // --- each frame: the cursor at `z`, with the value of every run there

  at(z) {
    this.z = z;
    if (!this.y || !this.box.clientWidth) return;
    const x = this.on.place(z), H = this.graph.clientHeight, W = this.graph.clientWidth, unit = QUANTITIES[this.quantity][0];
    const list = this.ready.map((run) => ({ run, v: this._value(run, z) })).sort((a, b) => b.v - a.v), flip = x > W - 330, parts = [svg("line", { x1: x, x2: x, y1: 0, y2: H - 24, class: "here" })];
    // the numbers stand beside the cursor, the largest on top, never over each other
    let y = -99;
    const places = list.map(({ v }) => (y = Math.max(this.y(v) + 5, y + 19)));
    const over = Math.max(0, (places.at(-1) || 0) - (H - 30));
    for (const [i, { run, v }] of list.entries()) {
      const { color } = look(run.values), t = svg("text", { x: x + (flip ? -12 : 12), y: Math.max(places[i] - over, 14 + 19 * i), "text-anchor": flip ? "end" : "start", class: "read" });
      t.textContent = `${few(v)} ${unit}  ${run.name}`;
      parts.push(svg("circle", { cx: x, cy: this.y(v), r: 5, fill: color }), t);
    }
    this.cursor.replaceChildren(...parts);
  }
}
