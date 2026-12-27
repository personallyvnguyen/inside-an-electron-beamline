"use strict";

// "What this setting is": beside the viewer, on a phone at the foot of the window. It explains what was last pressed or
// reached by keyboard in the viewer, or found with the search, in the words of shared/settings.json and terms.json.

const Panel = {
  box: document.getElementById("panel"), about: document.getElementById("told"), field: document.getElementById("seek"), hits: document.getElementById("hits"),
  key: null, step: null, words: null,

  el(tag, props = {}, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k !== null && k !== "")); return e; },

  doc() { return Original.frame.contentDocument; },

  // What `e` in the viewer is about: a setting, a key of `Settings.terms`, or null
  of(e) {
    const row = e.closest("#settings tbody tr");
    if (row) return row.querySelector("input[data-key]")?.dataset.key.replace(".steering", "") || null;
    const part = e.closest("#synoptic g")?.querySelector("text")?.textContent;
    if (part) return /^YAG/.test(part) ? "part:screen" : Object.keys(Settings.list).find((k) => k.startsWith(`${part}_`)) || null;
    if (e.closest("#step, #dataset, .slider")) return this.scanned();
    if (e.closest("#mode, #run-kind")) return "twin";
    const n = e.closest("#numbers tbody tr")?.textContent;
    if (n) return ["position", "rms", "charge"].map((w) => (n.startsWith(w) ? `numbers:${w}` : null)).find(Boolean) || null;
    const kind = e.closest(".legend li")?.textContent.trim();
    return `part:${kind}` in Settings.terms ? `part:${kind}` : null;
  },

  scanned() { return this.step?.settings.find((s) => s.scanned)?.key || null; },

  // The value the viewer's run has; null for a part after its screen
  now(key) { const r = this.step?.settings.find((s) => s.key === key); return r ? r.twin : null; },

  tell(key, open) {
    if (!key) return;
    this.key = key;
    this.about.replaceChildren(...(key in Settings.list ? this.setting(key, Settings.list[key]) : key in Settings.notes ? this.note(Settings.notes[key]) : this.term(key)));
    this.mark();
    if (open) this.about.scrollTop = 0;
  },

  setting(key, s) {
    const v = this.now(key), e = this.el, rows = s.tried;
    const pair = (a, b, n) => `${a.toFixed(n)} \u00d7 ${b.toFixed(n)}`, signed = (x) => (Math.abs(x) < 0.05 ? "0" : x.toFixed(1).replace("-", "\u2212"));
    const cells = { size: [["Spot, rms width \u00d7 height"], (t) => [`${pair(t[1], t[2], 1)} mm`]], place: [["Lands right of the middle", "Lands above it"], (t) => [`${signed(t[3])} mm`, `${signed(t[4])} mm`]], energy: [["Energy", "Spot, rms width \u00d7 height"], (t) => [`${t[5].toFixed(1)} MeV`, `${pair(t[1], t[2], 1)} mm`]] }[s.cols];
    const near = (a, b) => b !== null && Math.abs(a - b) < 1e-3 * Math.max(1, Math.abs(b));
    const body = [
      e("h3", {}, s.label, e("span", {}, s.called)),
      e("p", { className: "now" }, v === null ? (this.step && s.element ? `${s.element} stands after the screen on view, ${this.step.screen}, so it changes nothing there.` : "") : e("b", {}, Settings.value(key, v)), v === null ? null : ` ${Settings.meaning(key, v).replace(/^./, (c) => c.toUpperCase())}.`),
      e("p", { className: "plain" }, s.plain),
      e("dl", {}, e("dt", {}, "More"), e("dd", {}, s.more), e("dt", {}, "Less"), e("dd", {}, s.less)),
    ];
    if (rows.length) {
      const t = e("table", {}, e("caption", {}, `What the simulation gives at the last screen, ${Settings.at}, with everything else as at the start:`),
        e("thead", {}, e("tr", {}, e("th", { scope: "col" }, "Setting"), ...cells[0].map((c) => e("th", { scope: "col" }, c)))),
        e("tbody", {}, ...rows.map((r) => e("tr", near(r[0], v) ? { className: "here" } : {}, e("th", { scope: "row" }, Settings.value(key, r[0]), near(r[0], s.start) ? e("small", {}, " start") : null), ...cells[1](r).map((c) => e("td", {}, c))))));
      body.push(t);
      if (s.note) body.push(e("p", {}, s.note));
    }
    if (s.z_m !== null) body.push(this.place(s));
    const [lo, hi] = s.used, u = (x) => Settings.value(key, x);
    if (s.z_m !== null) body.push(e("p", {}, lo === hi ? `The project's saved machine settings all have ${u(lo)}.` : `The project's saved machine settings have ${u(lo)} to ${u(hi)}.`));
    const also = s.element ? Object.keys(Settings.list).filter((k) => k !== key && Settings.list[k].element === s.element) : [];
    if (also.length) body.push(e("p", { className: "on" }, `Also at ${s.element}:`, ...also.map((k) => { const b = e("button", { type: "button" }, Settings.list[k].label); b.addEventListener("click", () => { this.tell(k, true); this.bring(); }); return b; })));
    body.push(this.links(s));
    return body;
  },

  // Where it sits, on the whole length of the machine
  place(s) {
    const x = (z) => 6 + 288 * z / Settings.end, d = Runs.index, t = `${s.element} is ${s.z_m < 0.05 ? "at the metal plate, the start of the machine" : `${s.z_m.toFixed(1)} m behind the metal plate`}, of ${Settings.end.toFixed(1)} m in all.`;
    const bits = d.elements.map((e) => { const w = Math.max(2, 288 * e.width_m / Settings.end); return `<rect class="${e.kind}${e.name === s.element ? " it" : ""}" x="${(x(d.positions[e.name]) - w / 2).toFixed(1)}" y="${e.name === s.element ? 9 : 14}" width="${w.toFixed(1)}" height="${e.name === s.element ? 22 : 12}"/>`; }).join("");
    const p = this.el("figure");
    p.innerHTML = `<svg viewBox="0 0 300 34" aria-hidden="true"><path d="M2 20H298"/>${bits}<path class="at" d="M${x(d.positions[s.element]).toFixed(1)} 7l-4-6h8z"/></svg>`;
    p.append(this.el("figcaption", {}, t));
    return p;
  },

  links(s) {
    const a = (h, t) => this.el("a", { href: `../${h}` }, t);
    return this.el("p", { className: "on" }, s.lesson ? a(`learn/#deeper-${s.lesson}`, "Go to the lesson") : null, s.part ? a(`parts/#${s.part}`, s.part === "alignment" ? "See how parts are lined up" : "See how this part is built") : null);
  },

  note(s) { return [this.el("h3", {}, s.label, this.el("span", {}, s.called)), this.el("p", { className: "plain" }, s.plain), this.links(s)]; },

  term(key) {
    const [id, name] = Settings.terms[key], t = this.words[id];
    return [this.el("h3", {}, name, this.el("span", {}, t.plain)), this.el("p", { className: "plain" }, t.text)];
  },

  // The setting's row in the viewer, marked
  mark() {
    const d = this.doc();
    d?.querySelectorAll(".told").forEach((e) => e.classList.remove("told"));
    const row = this.key in Settings.list && d?.querySelector(`#settings input[data-key="${this.key}"]`)?.closest("tr");
    if (row) row.classList.add("told");
    return row;
  },

  // The viewer scrolled to the row: in its frame, or on a phone the page
  bring() {
    const row = this.mark();
    if (!row) return;
    const y = row.getBoundingClientRect().top, calm = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (Original.phone.matches) window.scrollTo({ top: scrollY + Original.frame.getBoundingClientRect().top + y - 80, behavior: calm });
    else Original.frame.contentWindow.scrollBy({ top: y - 90, behavior: calm });
  },

  seek() {
    const text = this.field.value.trim(), keys = text ? Settings.search(text) : [];
    this.hits.hidden = !text; this.about.hidden = Boolean(text);
    this.hits.replaceChildren(...keys.map((k) => {
      const s = Settings.list[k] || Settings.notes[k], b = this.el("button", { type: "button" }, this.el("b", {}, s.label), ` ${s.called}`);
      b.addEventListener("click", () => { this.field.value = ""; this.seek(); this.tell(k, true); this.bring(); });
      return this.el("li", {}, b);
    }));
    if (text && !keys.length) this.hits.replaceChildren(this.el("li", {}, "No setting has these words."));
  },

  // The whole text, on a phone, where else only its first lines are in view
  grow(open) {
    this.box.classList.toggle("open", open);
    const b = document.getElementById("grow");
    b.textContent = open ? "Show less" : "Explain more, or search";
    b.setAttribute("aria-expanded", open);
  },

  shown(r) {
    const was = this.step;
    this.step = r;
    const turned = !was || was.scan !== r.scan || was.step !== r.step;
    // a turned step is about the setting it turns; a stored state turns none
    this.tell((turned && this.scanned()) || this.key || "SolM_current");
    // the table is written after the step is told of
    requestAnimationFrame(() => setTimeout(() => this.mark()));
  },

  async open() {
    document.getElementById("grow").addEventListener("click", () => this.grow(!this.box.classList.contains("open")));
    this.field.addEventListener("input", () => this.seek());
    this.field.form.addEventListener("submit", (e) => { e.preventDefault(); this.hits.querySelector("button")?.click(); });
    try {
      const [words] = await Promise.all([fetch("../terms.json").then((r) => r.json()), Settings.open("../")]);
      this.words = words;
    } catch (e) { this.about.textContent = `The explanations did not load. ${e.message}`; return; }
    document.addEventListener("viewer", (e) => this.shown(e.detail));
    if (Original.last) this.shown(Original.last);
    const listen = () => { const d = this.doc(); for (const w of ["click", "focusin"]) d.addEventListener(w, (e) => e.target.closest && this.tell(this.of(e.target), true)); };
    Original.frame.addEventListener("load", listen);
    if (Original.last) listen();
  },
};

Panel.open();
