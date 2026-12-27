"use strict";

// Every term and unit explains itself, on every page: an element with `data-term="rms"` has a dotted underline, and
// pointing at it, pressing it or reaching it by keyboard shows its entry of terms.json in the page's one place for
// that. A page calls `Terms.open(root, place)`: where the shared files are, and the function that gives the element to
// write in for a term (what stood there comes back when the pointer leaves, unless the term was pressed).
//
// The reading pages have no such place: export.py gives them this script with `data-cards`, which finds the words itself
// (an entry's `words`; with `number`, only after a number; with `single`, not its plural), marks the first of each in every section, and explains it
// in a small card above or below its line. A page marks one of its own with `data-term`, in a drawing too.
//
// A page whose scripts write all the time calls it itself:
//
//   await Terms.cards(root, {
//     watch: element,             // its parts with `data-words` are searched again whenever a script has written them
//     never: () => [element],     // what a card never covers, as long as there is room beside it
//     entry: (id, e) => ({ term, plain, text, drawing }),   // its own entry for the word `e`; null: the one of terms.json
//   });
//
// `data-act` stands on a button that has a card: pointing at it or tapping it shows the card, and it is still a button.

const Terms = {
  list: null, page: {},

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

  async cards(root, page = {}) {
    this.root = root; this.page = page;
    try { this.list = await (await fetch(`${root}terms.json`)).json(); } catch { return; }
    this.lessons = !!document.querySelector("nav a[href*='learn/']");
    if (page.watch) this._watch(page.watch);
    else this.find(document.querySelector(".page") || document.querySelector("main") || document.body);
    // a part of the page that a script writes again (`data-words`): its words anew each time
    if (!page.watch) for (const e of document.querySelectorAll("[data-words]")) new MutationObserver((l, o) => { this.find(e); o.takeRecords(); }).observe(e, { childList: true });
    const at = (ev) => ev.target.closest && ev.target.closest("[data-term]"), inside = (ev) => this.card && this.card.contains(ev.target);
    const later = (f, ms) => { clearTimeout(this.wait); this.wait = setTimeout(f, ms); };
    document.addEventListener("pointerover", (ev) => {
      if (ev.pointerType !== "mouse") return;
      const e = at(ev);
      if (inside(ev) || (e && e === this.of)) clearTimeout(this.wait);
      else if (e && !this.held) later(() => this.put(e), 120);
      // the word was written anew while its card was open
      else if (this.card && !this.of.isConnected) later(() => this.close(), 250);
    });
    document.addEventListener("pointerout", (ev) => { if (ev.pointerType === "mouse" && !this.held && (at(ev) || inside(ev))) later(() => this.close(), 250); });
    document.addEventListener("click", (ev) => {
      const e = at(ev);
      if (inside(ev)) return;
      // a button with a card does what it does; only a finger, which cannot point at it, opens the card,
      // and not where the button takes the page elsewhere (`data-act="away"`)
      if (e && "act" in e.dataset) { if (e.dataset.act !== "away" && /touch|pen/.test(ev.pointerType)) { this.put(e); this.held = true; } return; }
      if (e && !(this.held && this.of === e)) { this.put(e); this.held = true; } else this.close();
    });
    document.addEventListener("focusin", (ev) => { const e = at(ev); if (e && e !== this.of && e.matches(":focus-visible")) this.put(e); else if (!e && !inside(ev)) this.close(); });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && this.card) { ev.preventDefault(); const e = this.of, back = inside(ev); this.close(); if (back) { this.quiet = true; e.focus(); this.quiet = false; } }
      else if ((ev.key === "Enter" || ev.key === " ") && at(ev) === ev.target && at(ev) && !("act" in ev.target.dataset)) { ev.preventDefault(); this.put(ev.target); this.held = true; this.card.querySelector("a")?.focus(); }
      // the card stands at the end of the page: from its link the keyboard goes on where the word is
      else if (ev.key === "Tab" && inside(ev)) { this.quiet = true; this.of.focus(); this.quiet = false; this.close(); if (ev.shiftKey) ev.preventDefault(); }
    });
    addEventListener("resize", () => this.close());
  },

  // Searches the parts with `data-words` in `box`, now and whenever something in them was written
  _watch(box) {
    const parts = (e) => (e.matches?.("[data-words]") ? [e] : []).concat([...e.querySelectorAll?.("[data-words]") || []]);
    for (const e of parts(box)) this.find(e);
    new MutationObserver((list, observer) => {
      const wrote = new Set();
      for (const { target, addedNodes } of list) {
        const part = target.closest?.("[data-words]");
        if (part) wrote.add(part);
        for (const node of addedNodes) for (const e of parts(node)) wrote.add(e);
      }
      for (const e of wrote) if (e.isConnected) this.find(e);
      observer.takeRecords();
    }).observe(box, { childList: true, subtree: true });
  },

  // Marks in `box` the first of each word in every section and under every heading, so that a screenful has few marks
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
    // a heading with a card of its own (reading-aid.js) has no marked words, and is still where a new count begins
    const own = (n) => n.matches("h2[data-term]");
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (n) => (n.nodeType === 1 ? (n.parentElement?.closest("h2[data-term]") || (n.matches(this.NOT) && !own(n)) ? NodeFilter.FILTER_REJECT : n.matches("h2") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) : n.parentElement?.closest("h2[data-term]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
    const seen = new Map(), jobs = [];
    while (walk.nextNode()) {
      const n = walk.currentNode, part = (n.parentElement || box).closest("[data-words], section, main") || box;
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
    for (const e of box.querySelectorAll("[data-term]:not([data-act])")) { e.setAttribute("tabindex", 0); if (!e.matches("h2")) e.setAttribute("role", "button"); }
  },

  put(e) {
    if (this.quiet) return;
    const t = this.page.entry?.(e.dataset.term, e) || this.list[e.dataset.term];
    if (!t || !e.isConnected) return;
    this.close();
    const c = document.createElement("div"), b = document.createElement("b"), p = document.createElement("p");
    c.className = "term-card"; c.id = "term-card"; c.setAttribute("role", "tooltip");
    if (t.drawing) { const d = document.createElement("span"); d.className = "drawing"; d.innerHTML = t.drawing; c.append(d); }
    // the card of a heading has no name, which stands there already, but maybe a number set `large`, and a last line `after`
    b.textContent = t.large ?? `${t.term}: ${t.plain}`; p.textContent = t.text; c.append(...(b.textContent ? [b, p] : [p]));
    if (t.after) { const a = document.createElement("p"); a.className = "after"; a.textContent = t.after; c.append(a); }
    if (this.lessons && t.lesson) { const a = document.createElement("a"); a.href = `${this.root}learn/#deeper-${t.lesson}`; a.textContent = "Open the lesson about it"; c.append(a); }
    document.body.append(c);
    e.setAttribute("aria-describedby", c.id);
    this.card = c; this.of = e; this.held = false;
    // the page may have a place of its own for the card
    if (this.page.place?.(c, e)) return;
    if (this.page.never) { this._beside(c, e); return; }
    // above or below the whole word, which may run over two lines, and never over the edge of the window
    const r = [...e.getClientRects()], up = r[0], low = r[r.length - 1], W = document.documentElement.clientWidth, gap = 8, w = c.offsetWidth, h = c.offsetHeight;
    const head = document.querySelector("body > .head"), top = head && getComputedStyle(head).position === "sticky" ? head.getBoundingClientRect().bottom : 0;
    const under = innerHeight - low.bottom - 2 * gap, over = up.top - top - 2 * gap, below = under >= h || under >= over;
    c.style.maxHeight = `${Math.max(120, below ? under : over)}px`;
    const x = Math.max(gap, Math.min((below ? low : up).left - 14, W - w - gap)), y = below ? low.bottom + gap : up.top - gap - Math.min(h, Math.max(120, over));
    c.style.left = `${x + scrollX}px`; c.style.top = `${y + scrollY}px`;
  },

  // The card `c` as near to the word `e` as it can stand without covering it or anything of `page.never()`
  _beside(c, e) {
    const word = e.getBoundingClientRect(), gap = 8, w = c.offsetWidth, h = Math.min(c.offsetHeight, innerHeight - 2 * gap);
    const never = this.page.never().map((x) => x.getBoundingClientRect()).filter((r) => r.width);
    const over = (r, x, y) => Math.max(0, Math.min(r.right, x + w) - Math.max(r.left, x)) * Math.max(0, Math.min(r.bottom, y + h) - Math.max(r.top, y));
    const far = (from, to, size) => Math.max(0, from - to, to - (from + size));
    let best = null;
    for (const x of this._places(word.left - 14, innerWidth - w - gap, gap)) for (const y of this._places(word.bottom + gap, innerHeight - h - gap, gap)) {
      const covers = never.reduce((sum, r) => sum + over(r, x, y), 0), hides = over(word, x - 4, y - 4);
      const cost = Math.hypot(far(x, word.left, w), far(y, word.bottom, h)) + (covers ? 1000 + covers / 20 : 0) + (hides ? 1e6 : 0);
      if (!best || cost < best.cost) best = { x, y, cost };
    }
    c.style.maxHeight = `${h}px`;
    c.style.left = `${best.x + scrollX}px`; c.style.top = `${best.y + scrollY}px`;
  },
  // The best place first, then every 16 pixels from `least` to `most`
  _places(wish, most, least) {
    const all = [Math.max(least, Math.min(most, wish))];
    for (let v = least; v <= most; v += 16) all.push(v);
    return all;
  },

  close() {
    clearTimeout(this.wait);
    if (!this.card) return;
    this.card.remove(); this.of.removeAttribute("aria-describedby");
    this.card = this.of = null; this.held = false;
  },
};

if (document.currentScript && "cards" in document.currentScript.dataset) Terms.cards(document.currentScript.dataset.cards);
