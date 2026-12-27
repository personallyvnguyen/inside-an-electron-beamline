"use strict";

// How far one is on a page that is read, and its list of sections. export.py writes the sections with the time each
// takes, [address, name, seconds, number, words], into #reading-sections, and loads this only on a page that has at least three.

const Aid = {
  // where on the window one reads, as a share of its height
  LINE: 0.35,
  sections: JSON.parse(document.getElementById("reading-sections").textContent).map(([id, name, seconds, large, text]) => ({ id, name, seconds, large, text, links: [] })),
  head: document.querySelector("body > .head"),
  text: document.querySelector("body > main, body > .page"),
  now: 0,
  // how far right the mouse is; null: a finger or the keyboard
  pointer: null,
  // the section one has just jumped to, and where the page stood then: it is the present one until the page is moved
  jumped: null,

  make(tag, attributes = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
    e.append(...children);
    return e;
  },

  time(seconds) {
    if (seconds < 50) return `${Math.max(10, Math.round(seconds / 10) * 10)} seconds`;
    const n = Math.max(1, Math.round(seconds / 60));
    return n === 1 ? "1 minute" : `${n} minutes`;
  },

  // The list of the sections; there are two, in the margin and behind the place in the bar
  list() {
    return this.make("ol", { class: "read-parts" }, ...this.sections.map((s) => {
      const a = this.make("a", { href: `#${s.id}` }, s.name, this.make("span", {}, this.time(s.seconds)), ...(s.text ? [this.make("small", {}, ...(s.large ? [this.make("b", {}, s.large), " "] : []), s.text)] : []));
      s.links.push(a);
      return this.make("li", {}, a);
    }));
  },

  build() {
    const keys = () => this.make("p", { class: "read-keys" }, "Key J: the next section. Key K: the one before.");
    this.line = this.make("i", { id: "read-line", "aria-hidden": "true" });
    this.name = this.make("b");
    this.left = this.make("span");
    this.place = this.make("button", { type: "button", id: "read-place", "aria-haspopup": "dialog", title: "The sections of this page" }, this.name, this.left);
    this.place.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    const close = this.make("button", { type: "button", class: "btn plain" }, "Close");
    this.sheet = this.make("dialog", { id: "read-list", "aria-label": "The sections of this page" }, this.make("div", { class: "top" }, "On this page", close), this.list(), keys());
    this.marginLeft = this.make("p", { class: "read-left" });
    this.margin = this.make("nav", { id: "read-margin", "aria-label": "The sections of this page" }, this.list(), this.marginLeft, keys());
    this.head.querySelector("nav").after(this.place);
    this.head.append(this.line);
    this.head.after(this.margin);
    document.body.append(this.sheet);

    this.place.addEventListener("click", () => {
      this.update();
      this.sheet.showModal();
      // the present one in the middle of the list; without preventScroll the page itself would move
      const a = this.sheet.querySelector("a[aria-current]");
      a?.focus({ preventScroll: true });
      if (a) this.sheet.scrollTop = a.offsetTop - this.sheet.clientHeight / 2;
    });
    close.addEventListener("click", () => this.sheet.close());
    // the dark around the sheet closes it
    this.sheet.addEventListener("click", (e) => { if (e.target === this.sheet) this.sheet.close(); });
    for (const box of [this.sheet, this.margin]) box.addEventListener("click", (e) => {
      const a = e.target.closest("a");
      if (a) this.jumping(this.sections.findIndex((s) => s.links.includes(a)));
    });
  },

  // The boxes on the page of the sections that are shown now: a page may hide some (its "Show what suits")
  shown() {
    return this.sections.map((s, i) => {
      const e = i ? document.getElementById(s.id) : this.text;
      return { i, e, there: Boolean(e?.getClientRects().length) };
    }).filter((x) => x.there);
  },

  // A link of the list was pressed; the browser itself moves the page, writes the address and knows the way back
  jumping(i) {
    if (this.sheet.open) this.sheet.close();
    Terms.close();
    this.jumped = { i, y: null };
    // when the browser has moved the page
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (this.jumped) this.jumped.y = scrollY;
      this.update();
    }));
  },

  step(by) {
    const all = this.shown(), n = all.findIndex((x) => x.i === this.now) + by;
    if (all[n]) this.sections[all[n].i].links[0].click();
  },

  update() {
    const all = this.shown(), line = innerHeight * this.LINE, most = document.documentElement.scrollHeight - innerHeight;
    if (!all.length) return;
    const tops = all.map((x) => x.e.getBoundingClientRect().top), end = this.text.getBoundingClientRect().bottom;
    if (this.jumped && this.jumped.y !== null && Math.abs(scrollY - this.jumped.y) > 4) this.jumped = null;
    let n = this.jumped ? all.findIndex((x) => x.i === this.jumped.i) : tops.findLastIndex((y) => y <= line);
    // on a page that was not moved one is at its beginning, also when that is short
    if (n < 0 || (scrollY <= 4 && !this.jumped)) n = 0;
    const atEnd = scrollY > 4 && end <= innerHeight;
    if (atEnd && !this.jumped) n = all.length - 1;
    const bottom = tops[n + 1] ?? end;
    const read = Math.min(1, Math.max(0, ((this.jumped ? Math.min(line, tops[n]) : line) - tops[n]) / Math.max(1, bottom - tops[n])));
    let left = this.sections[all[n].i].seconds * (scrollY > 4 ? 1 - read : 1);
    for (const x of all.slice(n + 1)) left += this.sections[x.i].seconds;
    this.say(all, all[n].i, atEnd && !this.jumped ? "the end" : `${this.time(left)} left`);
    // the bar's title of the page has gone when its heading has
    this.place.classList.toggle("is-on", (document.querySelector("h1")?.getBoundingClientRect().bottom ?? 0) < this.head.offsetHeight);
    if (!CSS.supports("animation-timeline: scroll()")) this.line.style.transform = `scaleX(${most > 0 ? Math.min(1, scrollY / most) : 0})`;
  },

  // Writes only what has changed
  say(all, now, left) {
    if (left !== this.left.textContent) this.left.textContent = this.marginLeft.textContent = left;
    const there = new Set(all.map((x) => x.i));
    this.sections.forEach((s, i) => {
      for (const a of s.links) {
        if (a.parentNode.hidden === there.has(i)) a.parentNode.hidden = !there.has(i);
        if (i !== now) a.removeAttribute("aria-current");
        else if (!a.hasAttribute("aria-current")) a.setAttribute("aria-current", "true");
      }
    });
    if (this.name.textContent !== this.sections[now].name) {
      this.name.textContent = this.sections[now].name;
      // a list longer than the window shows the present one
      const a = this.sections[now].links[1], box = this.margin;
      if (box.scrollHeight > box.clientHeight) box.scrollTop = a.offsetTop - box.clientHeight / 2;
    }
    this.now = now;
  },

  // Called when a paragraph, a list's line or a figure passes the line one reads at, not at every step of a scroll
  watch() {
    let asked = false;
    const ask = () => {
      if (asked) return;
      asked = true;
      requestAnimationFrame(() => { asked = false; this.update(); });
    };
    const above = Math.round(this.LINE * 100), seen = new IntersectionObserver(ask, { rootMargin: `-${above}% 0px -${99 - above}% 0px` });
    for (const e of this.text.querySelectorAll("h1, h2, h3, p, li, tr, figure, dd, summary, canvas, svg")) seen.observe(e);
    new IntersectionObserver(ask, { rootMargin: `-${this.head.offsetHeight}px 0px 0px 0px` }).observe(document.querySelector("h1"));
    // the page's end is in view, or its height is another: a part was opened, a picture has come
    new ResizeObserver(ask).observe(this.text);
    for (const e of ["scrollend", "resize", "hashchange"]) addEventListener(e, ask);
    // the list in the margin goes when what stands below the text comes up to it
    const away = new IntersectionObserver((l) => { for (const x of l) x.target.beside = x.isIntersecting; this.margin.classList.toggle("is-away", below.some((e) => e.beside)); });
    const below = [...document.querySelectorAll("body > .onward, body > .foot")];
    for (const e of below) away.observe(e);
  },

  keys() {
    addEventListener("keydown", (e) => {
      const by = { j: 1, k: -1 }[e.key.toLowerCase()];
      if (!by || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea, select, [contenteditable]") || document.querySelector("dialog:modal, .expanded")) return;
      this.step(by);
    });
  },

  // A heading shows its section's conclusion in the card of the explained words (terms.js), which knows how a card
  // opens and where it stands. export.py has marked the headings, `data-term="#address"`
  cards() {
    const of = new Map(this.sections.map((s) => [`#${s.id}`, s]));
    Terms.page.entry = (id) => { const s = of.get(id); return s && { large: s.large, text: s.text, after: `${this.time(s.seconds)} to read` }; };
    Terms.page.place = (c, e) => this.beside(c, e);
    // in the margin a line has the same card, so that the list keeps its length
    for (const s of this.sections) if (s.text) Object.assign(s.links[1].dataset, { term: `#${s.id}`, act: "away" });
    addEventListener("pointermove", (e) => { this.pointer = e.pointerType === "mouse" ? e.clientX : null; }, { passive: true });
    addEventListener("keydown", () => { this.pointer = null; });
    document.querySelector("h2[data-term]")?.classList.add("is-first");
    // the page of words explains them itself: there the cards are for the headings only
    if (Terms.list || document.querySelector("script[data-cards]")) return;
    for (const h of document.querySelectorAll("h2[data-term]")) h.tabIndex = 0;
    Terms.cards(document.getElementById("way").dataset.root, { ...Terms.page, watch: document.createElement("i") });
  },

  // The card `c` of a heading or a line of the list, `e`: at the right of the pointer and of the words, and where there
  // is no room, as on a phone, under them. False: `e` is a word of the text, whose card terms.js places
  beside(c, e) {
    if (!e.dataset.term.startsWith("#")) return false;
    c.classList.add("of-section");
    const words = document.createRange(), gap = 20;
    words.selectNodeContents(e);
    const r = words.getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight, most = document.documentElement.clientWidth - w - 8, top = this.head.offsetHeight + 8;
    let x = Math.max(r.right, this.pointer ?? 0) + gap, y = (r.top + r.bottom - h) / 2;
    if (x > most) {
      x = Math.min(most, this.pointer === null ? r.left : this.pointer + gap);
      y = r.bottom + 12 + h > innerHeight ? r.top - h - 12 : r.bottom + 12;
    }
    c.style.left = `${Math.max(8, x) + scrollX}px`;
    c.style.top = `${Math.max(top, Math.min(innerHeight - h - 8, y)) + scrollY}px`;
    return true;
  },

  start() {
    this.build();
    this.cards();
    this.watch();
    this.keys();
    this.update();
  },
};

// a link to a source or another place inside closed details opens them first
const openFor = (hash) => { const e = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1))); for (let d = e && e.closest("details:not([open])"); d; d = d.parentElement.closest("details:not([open])")) d.open = true; return e; };
addEventListener("click", (ev) => { const a = ev.target.closest?.('a[href^="#"]'); if (a) openFor(a.hash); }, true);
{ const e = openFor(location.hash); if (e && e.closest("details")) e.scrollIntoView(); }

Aid.start();
