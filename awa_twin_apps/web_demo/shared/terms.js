"use strict";

// Every term and unit explains itself, on every page: an element with `data-term="rms"` has a dotted underline, and
// pointing at it, pressing it or reaching it by keyboard shows its entry of terms.json in the page's one place for
// that. A page calls `Terms.open(root, place)`: where the shared files are, and the function that gives the element to
// write in for a term (what stood there comes back when the pointer leaves, unless the term was pressed).
//
// The reading pages have no such place: export.py gives them this script with `data-cards`, which finds the words itself
// (an entry's `words`; with `number`, only after a number; with `single`, not its plural), marks the first of each in every section, and explains it
// in a small card above or below its line. A page marks one of its own with `data-term`, in a drawing too.

const Terms = {
  list: null,

  async open(root, place) {
    this.root = root; this.place = place;
    this.list = await (await fetch(`${root}terms.json`)).json();
    // the lessons are another page, which may not be there
    this.lessons = !!document.querySelector("nav a[href*='learn/']");
    const at = (ev) => ev.target.closest && ev.target.closest("[data-term]");
    document.addEventListener("pointerover", (ev) => { if (ev.pointerType === "mouse" && at(ev)) this.show(at(ev)); });
    document.addEventListener("pointerout", (ev) => { if (ev.pointerType === "mouse" && at(ev)) this.back(); });
    document.addEventListener("click", (ev) => { const e = at(ev); if (e) { this.show(e); this.before = null; } });
    document.addEventListener("focusin", (ev) => { if (at(ev) && ev.target.matches(":focus-visible")) this.show(at(ev)); });
    document.addEventListener("focusout", (ev) => { if (at(ev)) this.back(); });
  },

  // Markup for `text` as the term `id`
  mark(id, text) { const e = document.createElement("span"); e.dataset.term = id; e.tabIndex = 0; e.textContent = text; return e; },

  show(e) {
    const t = this.list && this.list[e.dataset.term], p = t && this.place(e);
    if (!p) return;
    if (!this.before) this.before = [p, [...p.childNodes]];
    const b = document.createElement("b"), d = document.createElement("span");
    b.textContent = `${t.term}, ${t.plain}. `; d.className = "drawing"; d.innerHTML = t.drawing;
    p.replaceChildren(d, b, `${t.text} `);
    if (this.lessons && t.lesson) { const a = document.createElement("a"); a.href = `${this.root}learn/#deeper-${t.lesson}`; a.textContent = "Learn more"; p.append(a); }
  },

  back() { if (this.before) { const [p, was] = this.before; this.before = null; p.replaceChildren(...was); } },

  // Not in what is pressed itself, nor in what is not text of the page
  NOT: "a, button, summary, label, select, textarea, script, style, code, pre, svg, h1, nav, header, footer, dialog, [aria-hidden=true], [data-term], [data-plain]",

  async cards(root) {
    this.root = root;
    try { this.list = await (await fetch(`${root}terms.json`)).json(); } catch { return; }
    this.lessons = !!document.querySelector("nav a[href*='learn/']");
    this.find(document.querySelector(".page") || document.querySelector("main") || document.body);
    // a part of the page that a script writes again (`data-words`): its words anew each time
    for (const e of document.querySelectorAll("[data-words]")) new MutationObserver((l, o) => { this.find(e); o.takeRecords(); }).observe(e, { childList: true });
    const at = (ev) => ev.target.closest && ev.target.closest("[data-term]"), inside = (ev) => this.card && this.card.contains(ev.target);
    const later = (f, ms) => { clearTimeout(this.wait); this.wait = setTimeout(f, ms); };
    document.addEventListener("pointerover", (ev) => {
      if (ev.pointerType !== "mouse") return;
      const e = at(ev);
      if (inside(ev) || (e && e === this.of)) clearTimeout(this.wait);
      else if (e && !this.held) later(() => this.put(e), 120);
    });
    document.addEventListener("pointerout", (ev) => { if (ev.pointerType === "mouse" && !this.held && (at(ev) || inside(ev))) later(() => this.close(), 250); });
    document.addEventListener("click", (ev) => {
      const e = at(ev);
      if (inside(ev)) return;
      if (e && !(this.held && this.of === e)) { this.put(e); this.held = true; } else this.close();
    });
    document.addEventListener("focusin", (ev) => { const e = at(ev); if (e && e !== this.of && e.matches(":focus-visible")) this.put(e); else if (!e && !inside(ev)) this.close(); });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && this.card) { const e = this.of, back = inside(ev); this.close(); if (back) { this.quiet = true; e.focus(); this.quiet = false; } }
      else if ((ev.key === "Enter" || ev.key === " ") && at(ev) === ev.target && at(ev)) { ev.preventDefault(); this.put(ev.target); this.held = true; this.card.querySelector("a")?.focus(); }
      // the card stands at the end of the page: from its link the keyboard goes on where the word is
      else if (ev.key === "Tab" && inside(ev)) { this.quiet = true; this.of.focus(); this.quiet = false; this.close(); if (ev.shiftKey) ev.preventDefault(); }
    });
    addEventListener("resize", () => this.close());
  },

  // Marks in `box` the first of each word in every section, article, closed part and under every heading
  find(box) {
    const by = new Map(), some = [];
    for (const [id, t] of Object.entries(this.list)) for (const w of t.words || []) {
      by.set(w, id);
      const plain = /^[a-z]/.test(w) && w === w.toLowerCase() && w.length > 3;
      if (plain) by.set(w[0].toUpperCase() + w.slice(1), id);
      const x = w.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&").replace(/'/g, "['\u2019]").replace(/ /g, "\\s+");
      some.push([w.length, `${t.number ? (w === "°" ? "(?<=\\d ?)" : "(?<=\\d\\s)") : ""}(?:${plain ? `[${w[0]}${w[0].toUpperCase()}]${x.slice(1)}${t.single ? "" : "s?"}` : x})`]);
    }
    const all = new RegExp(`(?<![\\p{L}_-])(?<!\\d(?=[^°\\s]))(?:${some.sort((a, b) => b[0] - a[0]).map((x) => x[1]).join("|")})(?![\\p{L}\\d_])`, "gu");
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (n) => (n.nodeType === 1 ? (n.matches(this.NOT) ? NodeFilter.FILTER_REJECT : n.matches("h2") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT));
    const seen = new Map(), jobs = [];
    while (walk.nextNode()) {
      const n = walk.currentNode, part = (n.parentElement || box).closest("details, article, section, main") || box;
      if (n.nodeType === 1) { seen.delete(part); continue; }
      if (!seen.has(part)) seen.set(part, new Set());
      const had = seen.get(part), hits = [];
      for (const m of n.data.matchAll(all)) {
        const k = m[0].replace(/\s+/g, " ").replace(/\u2019/g, "'"), id = by.get(k) || by.get(k.replace(/s$/, ""));
        if (id && !had.has(id)) { had.add(id); hits.push([m.index, m[0], id]); }
      }
      if (hits.length) jobs.push([n, hits]);
    }
    for (const [n, hits] of jobs) for (const [i, text, id] of hits.reverse()) { const e = n.splitText(i); e.splitText(text.length); e.replaceWith(this.mark(id, text)); }
    for (const e of box.querySelectorAll("[data-term]")) { e.setAttribute("tabindex", 0); e.setAttribute("role", "button"); }
  },

  put(e) {
    if (this.quiet) return;
    const t = this.list[e.dataset.term];
    if (!t) return;
    this.close();
    const c = document.createElement("div"), b = document.createElement("b"), p = document.createElement("p");
    c.className = "term-card"; c.id = "term-card"; c.setAttribute("role", "tooltip");
    if (t.drawing) { const d = document.createElement("span"); d.className = "drawing"; d.innerHTML = t.drawing; c.append(d); }
    b.textContent = `${t.term}: ${t.plain}`; p.textContent = t.text; c.append(b, p);
    if (this.lessons && t.lesson) { const a = document.createElement("a"); a.href = `${this.root}learn/#deeper-${t.lesson}`; a.textContent = "Open the lesson about it"; c.append(a); }
    document.body.append(c);
    // above or below the whole word, which may run over two lines, and never over the edge of the window
    const r = [...e.getClientRects()], up = r[0], low = r[r.length - 1], W = document.documentElement.clientWidth, gap = 8, w = c.offsetWidth, h = c.offsetHeight;
    const head = document.querySelector("body > .head"), top = head && getComputedStyle(head).position === "sticky" ? head.getBoundingClientRect().bottom : 0;
    const under = innerHeight - low.bottom - 2 * gap, over = up.top - top - 2 * gap, below = under >= h || under >= over;
    c.style.maxHeight = `${Math.max(120, below ? under : over)}px`;
    const x = Math.max(gap, Math.min((below ? low : up).left - 14, W - w - gap)), y = below ? low.bottom + gap : up.top - gap - Math.min(h, Math.max(120, over));
    c.style.left = `${x + scrollX}px`; c.style.top = `${y + scrollY}px`;
    e.setAttribute("aria-describedby", c.id);
    this.card = c; this.of = e; this.held = false;
  },

  close() {
    clearTimeout(this.wait);
    if (!this.card) return;
    this.card.remove(); this.of.removeAttribute("aria-describedby");
    this.card = this.of = null; this.held = false;
  },
};

if (document.currentScript && "cards" in document.currentScript.dataset) Terms.cards(document.currentScript.dataset.cards);
