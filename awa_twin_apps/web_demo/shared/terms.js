"use strict";

// Every term and unit explains itself, on every page: an element with `data-term="rms"` has a dotted underline, and
// pointing at it, pressing it or reaching it by keyboard shows its entry of terms.json in the page's one place for
// that. A page calls `Terms.open(root, place)`: where the shared files are, and the function that gives the element to
// write in for a term (what stood there comes back when the pointer leaves, unless the term was pressed).

const Terms = {
  list: null,

  async open(root, place) {
    this.root = root; this.place = place;
    this.list = await (await fetch(`${root}terms.json`)).json();
    // the lessons are another page, which may not be there
    this.lessons = !!document.querySelector("nav a[href*='how-it-works']");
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
    if (this.lessons && t.lesson) { const a = document.createElement("a"); a.href = `${this.root}how-it-works/#${t.lesson}`; a.textContent = "Learn more"; p.append(a); }
  },

  back() { if (this.before) { const [p, was] = this.before; this.before = null; p.replaceChildren(...was); } },
};
