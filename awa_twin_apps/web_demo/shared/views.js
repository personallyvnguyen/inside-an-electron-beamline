"use strict";

// A page of several views, one at a time, so that nobody scrolls up and down to go on. Used by /learn/ and /parts/.
//
//   <div class="frozen"> <nav class="steps"><a href="#aim">...</a></nav> ... </div>   stays under the bar
//   <article data-sheet="Aim" id="aim">...</article>                                   a view: its name, its address
//
// Views.open({ find, show }) adds Back and Next at the window's bottom (`Views.bar`, a page may put more between them)
// and shows the view that the address names. Keys left and right and a swipe go on and back.
//   find(id)          the view for an address that is not in the page as such, or nothing
//   show(view, id)    called after a view was put up; `id` is what the address said

const Views = {
  all: [], now: null,

  open({ find = () => null, show = () => {}, start = () => this.all[0] } = {}) {
    Object.assign(this, { find, show, start });
    this.all = [...document.querySelectorAll("[data-sheet]")];
    this.bar = document.createElement("nav");
    this.bar.className = "go";
    this.bar.setAttribute("aria-label", "Back and next");
    this.back = this._way("Back");
    this.next = this._way("Next");
    this.bar.append(this.back, this.next);
    document.querySelector("main").append(this.bar);
    // the frozen part begins where the bar of the site ends, which is higher on a phone
    const head = document.querySelector("body > .head"), root = document.documentElement;
    const measure = () => {
      root.style.setProperty("--head", `${head.offsetHeight}px`);
      root.style.setProperty("--frozen", `${document.querySelector(".frozen").offsetHeight}px`);
    };
    new ResizeObserver(measure).observe(head);
    new ResizeObserver(measure).observe(document.querySelector(".frozen"));
    history.scrollRestoration = "manual";
    addEventListener("hashchange", () => this.go());
    this._keys();
    this._swipe();
    this.go();
  },

  _way(word) {
    const a = document.createElement("a"), name = document.createElement("span");
    a.className = `btn ${word.toLowerCase()}`;
    a.append(word, name);
    return a;
  },

  // The view that `id` names or lies in
  of(id) {
    const e = id && document.getElementById(id);
    return this.find(id) || (e && e.closest("[data-sheet]")) || null;
  },

  go() {
    const id = decodeURIComponent(location.hash.slice(1)), named = this.of(id), view = named || this.start();
    if (!named) history.replaceState(null, "", `#${view.id}`);
    this.now = view;
    for (const v of this.all) v.classList.toggle("on", v === view);
    for (const a of document.querySelectorAll(".steps a")) {
      // a step may stand for several views: `data-for` names them
      const here = a.hash === `#${view.id}` || (a.dataset.for || "").split(" ").includes(view.id);
      if (here) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    }
    const i = this.all.indexOf(view);
    this._lead(this.back, this.all[i - 1]);
    this._lead(this.next, this.all[i + 1]);
    document.documentElement.toggleAttribute("data-last", i === this.all.length - 1);
    this.show(view, id);
    const at = named && document.getElementById(id);
    if (at && at !== view && view.contains(at) && at.getBoundingClientRect().top > innerHeight * 0.7) at.scrollIntoView({ block: "center" });
    else scrollTo(0, 0);
    document.dispatchEvent(new Event("view"));
  },

  _lead(a, view) {
    a.classList.toggle("none", !view);
    if (!view) { a.removeAttribute("href"); return; }
    a.href = `#${view.id}`;
    a.lastChild.textContent = view.dataset.sheet;
  },

  _keys() {
    addEventListener("keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      // a slider, a text field and an open sheet use the arrows themselves
      if (e.target.closest?.("input, select, textarea, dialog, [data-keys]") || document.querySelector("dialog:modal")) return;
      const a = { ArrowLeft: this.back, ArrowRight: this.next }[e.key];
      if (a?.hash) { e.preventDefault(); location.hash = a.hash; }
    });
  },

  _swipe() {
    let from = null;
    const main = document.querySelector("main");
    main.addEventListener("touchstart", (e) => {
      const t = e.touches[0], edge = 24;
      // the window's edges belong to the browser's own way back; a slider and a drawing one can turn keep their drag
      const free = e.touches.length === 1 && t.clientX > edge && t.clientX < innerWidth - edge && !e.target.closest("input, .turn, canvas[tabindex]");
      from = free ? [t.clientX, t.clientY] : null;
    }, { passive: true });
    main.addEventListener("touchend", (e) => {
      if (!from) return;
      const t = e.changedTouches[0], x = t.clientX - from[0], y = t.clientY - from[1];
      from = null;
      if (Math.abs(x) < 60 || Math.abs(x) < 2 * Math.abs(y)) return;
      const a = x < 0 ? this.next : this.back;
      if (a.hash) location.hash = a.hash;
    }, { passive: true });
  },
};
