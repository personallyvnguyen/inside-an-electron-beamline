// The one place for explanations: a small card to the right of the pointer, never over the list of settings. A name, a small
// picture, one line of at most nine words; the rest behind "More". Nothing on the page moves for it.
//
//   const card = new Card(wb, list, (key) => ({ name, sign, line, usual, more() { return [nodes]; } }) or null);
//   any element with data-card="key" has one: pointed at, focused with the keyboard, or tapped
import { make } from "./words.js";
import { sign } from "./signs.js";

const WAIT = 250, GRACE = 130, QUIET = 1500; // ms: until it comes, on the way into it, after a change of a value

export class Card {
  constructor(box, list, find) {
    Object.assign(this, { box, list, find, changed: -QUIET });
    this.card = make("div", { className: "card", hidden: true, id: "card" });
    this.card.setAttribute("role", "tooltip");
    box.append(this.card);
    const at = (e) => e.target.closest?.("[data-card]");
    box.addEventListener("pointerover", (e) => {
      if (e.pointerType === "touch" || this.card.contains(e.target)) { clearTimeout(this.goes); return; }
      const on = at(e);
      if (on === this.on) return;
      if (this.kept) return;
      if (!on && !this.card.hidden && e.clientX > this.x) { clearTimeout(this.goes); this.goes = setTimeout(() => this.shut(), GRACE); this.on = null; return; }
      this.shut();
      if (on && !e.buttons) this._soon(on, () => [this.px, this.py]);
    });
    box.addEventListener("pointermove", (e) => { if (!this.card.contains(e.target)) { this.px = e.clientX; this.py = e.clientY; } });
    box.addEventListener("pointerleave", (e) => { if (!this.kept && e.pointerType !== "touch") this.shut(); });
    box.addEventListener("pointerdown", (e) => { if (!this.card.contains(e.target)) { this.shut(); this.finger = e.pointerType === "touch"; } });
    box.addEventListener("click", (e) => { if (this.finger && at(e) && !e.target.closest("input, .row")) this._soon(at(e), () => this._beside(at(e))); });
    box.addEventListener("focusin", (e) => { const on = at(e); if (on && !this.card.contains(e.target) && (this.finger || e.target.matches(":focus-visible")) && performance.now() - this.changed > QUIET && (this.finger || !on.matches(":hover"))) { this.shut(); this._soon(on, () => this._beside(on)); } });
    box.addEventListener("keydown", (e) => { if (!this.card.contains(e.target) && e.key !== "Tab") this.shut(); }, true);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !this.card.hidden) { this.shut(); e.stopPropagation(); } }, true);
    box.addEventListener("wheel", (e) => { if (!this.card.contains(e.target)) this.shut(); }, { passive: true });
  }
  _beside(e) { const r = e.getBoundingClientRect(); return [r.right, r.top + r.height / 2]; }
  _soon(on, where) { this.on = on; clearTimeout(this.comes); this.comes = setTimeout(() => { const d = this.find(on.dataset.card); if (d) this._show(d, where()); }, WAIT); }

  // A value was changed: the results want to be seen
  rest() { this.changed = performance.now(); if (!this.kept) this.shut(); }
  shut() { clearTimeout(this.comes); clearTimeout(this.goes); clearTimeout(this.ends); this.on = null; this.kept = false; this.card.hidden = true; }

  _show(d, [x, y]) {
    clearTimeout(this.goes);
    const c = this.card, picture = make("span", { className: "sign" }), words = make("div", {}, make("b", { textContent: d.name }), make("p", { textContent: d.line }), ...(d.usual ? [make("small", { textContent: d.usual })] : []));
    picture.innerHTML = sign(d.sign);
    c.classList.remove("open", "wrong");
    c.replaceChildren(picture, words);
    if (d.more) {
      const more = make("button", { type: "button", className: "more-of", textContent: "More" });
      more.addEventListener("click", () => { this.kept = true; more.replaceWith(make("div", { className: "rest" }, ...d.more())); c.classList.add("open"); this._put(x, y); });
      words.append(more);
    }
    c.hidden = false;
    this._put(x, y);
  }
  // Something that cannot be, or went wrong
  wrong(name, text) {
    this.shut();
    const on = document.activeElement?.closest?.("[data-card]"), c = this.card;
    c.replaceChildren(make("div", {}, make("b", { textContent: name }), make("p", { textContent: text, role: "alert" })));
    c.classList.add("wrong"); c.classList.remove("open");
    c.hidden = false;
    this._put(...(on ? this._beside(on) : [0, 120]));
    this.ends = setTimeout(() => this.shut(), 5000);
  }
  _put(x, y) {
    const c = this.card, r = this.list.getBoundingClientRect(), phone = innerWidth < 861, left = x < r.right && r.width && !phone ? r.right + 6 : x + 18;
    this.x = x;
    if (phone) { Object.assign(c.style, { left: "12px", top: "108px" }); return; }
    const over = left + c.offsetWidth > innerWidth - 8;
    Object.assign(c.style, { left: `${Math.max(8, over ? x - c.offsetWidth - 14 : left)}px`, top: `${Math.max(56, Math.min(innerHeight - c.offsetHeight - 8, y - 24))}px` });
  }
}
