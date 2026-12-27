"use strict";

// The way through all the pages (header.html, export.py's `PAGES`). Beside the text of a reading page in a wide window,
// where "Pages" folds it away and that is remembered; a sheet over the page everywhere else.

const Way = {
  box: document.getElementById("way"), opener: document.getElementById("way-open"), wide: matchMedia("(min-width: 1100px)"),

  beside() { return this.wide.matches && "beside" in this.box.dataset; },

  // As the window is now: beside the text, or closed until asked for
  lay() {
    if (this.box.open) this.box.close();
    if (this.beside()) this.box.show();
    if (document.activeElement && this.box.contains(document.activeElement)) document.activeElement.blur();
    this.say();
  },

  say() {
    const root = document.documentElement;
    this.opener.setAttribute("aria-expanded", this.beside() ? root.dataset.way !== "folded" : this.box.matches(":modal"));
  },

  turn() {
    const root = document.documentElement;
    if (this.beside()) {
      if (root.dataset.way === "folded") delete root.dataset.way; else root.dataset.way = "folded";
      try { localStorage.setItem("way", root.dataset.way || "open"); } catch { /* not kept then */ }
      dispatchEvent(new Event("resize"));
    } else {
      if (this.box.open) this.box.close();
      this.box.showModal();
      this.box.focus();
    }
    this.say();
  },

  // This page's sections under its name, the one being read marked
  sections() {
    const here = this.box.querySelector("nav a[aria-current=page]"), all = [...document.querySelectorAll("main section[id], main > h2[id]")].map((e) => [e, e.matches("h2") ? e : e.querySelector("h2")]).filter(([e, h]) => h && !e.hidden && h.textContent.trim());
    if (!here || all.length < 2) return;
    const ul = document.createElement("ul");
    ul.className = "own";
    const links = all.map(([e, h]) => { const a = document.createElement("a"), li = document.createElement("li"); a.href = `#${e.id}`; a.textContent = h.textContent.trim(); li.append(a); ul.append(li); return a; });
    here.after(ul);
    let last = null;
    const mark = () => {
      let n = -1;
      all.forEach(([e], i) => { if (!e.hidden && e.getBoundingClientRect().top < innerHeight * 0.35) n = i; });
      if (n >= 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 4) n = all.length - 1;
      if (n === last) return;
      last = n;
      links.forEach((a, i) => (i === n ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    };
    addEventListener("scroll", mark, { passive: true });
    addEventListener("resize", mark);
    mark();
  },

  async find(text) {
    const list = document.getElementById("found"), nav = this.box.querySelector("nav"), words = text.toLowerCase().split(/\s+/).filter(Boolean);
    list.hidden = !words.length; nav.hidden = Boolean(words.length);
    if (!words.length) return;
    try { this.index ||= await (await fetch(`${this.box.dataset.root}search.json`)).json(); } catch { this.index = null; list.textContent = "The search did not load."; return; }
    if (document.getElementById("find").value !== text) return;
    const rank = ([t, , more]) => { const a = t.toLowerCase(), b = `${a} ${more.toLowerCase()}`; return !words.every((w) => b.includes(w)) ? 0 : a.startsWith(words[0]) ? 3 : words.every((w) => a.includes(w)) ? 2 : 1; };
    const hits = this.index.map((e) => [rank(e), e]).filter(([r]) => r).sort((a, b) => b[0] - a[0]).slice(0, 12);
    list.replaceChildren(...hits.map(([, [t, u, more]]) => {
      const li = document.createElement("li"), a = document.createElement(u === null ? "b" : "a"), s = document.createElement("span");
      a.textContent = t; if (u !== null) a.href = this.box.dataset.root + u;
      s.textContent = more; li.append(a, " ", s);
      return li;
    }));
    if (!hits.length) list.textContent = "Nothing found.";
  },

  // The setting in the address (the simulator's form, which /original/ has too) goes along between the two pages
  carry() {
    const last = (p) => /([^/]*)\/?$/.exec(p.replace(/index\.html$/, ""))[1], both = ["simulator", "original"], here = last(location.pathname);
    if (!both.includes(here)) return;
    for (const w of ["pointerdown", "click", "focusin", "contextmenu"]) document.addEventListener(w, (e) => {
      const a = e.target.closest?.("a[href]");
      if (!a || a.origin !== location.origin || last(a.pathname) === here || !both.includes(last(a.pathname)) || (a.search && !("carried" in a.dataset))) return;
      const q = new URLSearchParams(location.search);
      for (const k of ["mode", "scan", "task", "hold", "z", "plane"]) q.delete(k);
      a.dataset.carried = ""; a.search = String(q);
    }, true);
  },

  // The 3D machine, real or drawn, for all pages (theme.js)
  machine() {
    const box = document.getElementById("machine-set"), note = box.querySelector("p"), buttons = [...box.querySelectorAll("button")];
    const show = () => { for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.machine === Machine3D.now())); note.textContent = Machine3D.now() === "real" ? Machine3D.slow() : ""; note.hidden = !note.textContent; };
    for (const b of buttons) b.addEventListener("click", () => Machine3D.choose(b.dataset.machine));
    document.addEventListener("machine-choice", show);
    show();
  },

  start() {
    this.lay();
    this.machine();
    Direction.buttons(document.getElementById("beam-set")); // the beam's direction on all pages (direction.js)
    this.carry();
    this.sections();
    this.wide.addEventListener("change", () => this.lay());
    this.opener.addEventListener("click", () => this.turn());
    this.box.addEventListener("close", () => this.say());
    document.getElementById("way-close").addEventListener("click", () => this.box.close());
    // the dark beside the sheet closes it, and so does a link to a place on this page
    this.box.addEventListener("click", (e) => { if (this.box.matches(":modal") && (e.target === this.box && e.clientX > this.box.getBoundingClientRect().right || e.target.closest("a"))) this.box.close(); });
    const f = document.getElementById("find");
    f.addEventListener("input", () => this.find(f.value));
    f.form.addEventListener("submit", (e) => { e.preventDefault(); document.querySelector("#found a")?.click(); });
  },
};

Way.start();
