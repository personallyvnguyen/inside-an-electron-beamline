"use strict";

// Which way the beam flies on every picture of the machine and on everything drawn along its length: "rtl", the gun on the
// right as one sees it from the aisle (everybody's at first), or "ltr". Chosen in the sheet of all pages (way.js), in the
// simulator and in the 3D room it holds for every visit; `beam=ltr` in the address goes before that, for this page.
// In the head after theme.js: <html data-beam> is there before the first picture. Each choice is told by "beam-direction" on
// the document and by "mode", on which every page draws again.
//
// What is drawn along the machine is written with the gun on the left, and turned here, never its words and numbers:
//   data-along on an <svg>          (data-along="rtl": it is written with the gun on the right) turned by site.css; <g class="keep"> in it is only moved, not turned
//   data-along on a row or a table  its first child or column stands at the gun's end (site.css)
//   data-along on a range input     the gun's end at the gun's side; the arrow keys go the way they point
//   data-flies="ltr" on a picture or film      so it was taken: site.css turns it when it does not fit ("rtl" as well)
//   data-ground="ltr" on a box      the same for its background; class for-rtl, for-ltr: words for one direction only
//   Direction.canvas(g, w, "ltr")   all that is drawn after this on the 2D context `g`, `w` wide, until its state is reset
//   Direction.place(u)              0 to 1 along the machine to 0 to 1 across the picture, and back
//   Direction.order(list)           a list from the gun on, as it stands from left to right
//   Direction.step(key)             1 (away from the gun), -1 or 0 for an arrow key
const Direction = {
  names: ["rtl", "ltr"],
  _valid(v) { return this.names.includes(v) ? v : undefined; },
  asked() { return this._valid(new URLSearchParams(location.search).get("beam")); },
  kept() { try { return this._valid(localStorage.getItem("beam-direction")); } catch { return undefined; } },
  now() { return this.asked() || this.kept() || this.names[0]; },
  get rtl() { return document.documentElement.dataset.beam !== "ltr"; },
  place(u) { return this.rtl ? 1 - u : u; },
  step(key) { const d = { ArrowLeft: -1, ArrowRight: 1 }[key] || 0; return (this.rtl ? -d : d) || { ArrowDown: -1, ArrowUp: 1 }[key] || 0; },
  // a list in the machine's order, as it stands from left to right on the page
  order(list) { return this.rtl ? [...list].reverse() : [...list]; },
  // of two words or values: the one for the present direction, first the one for right to left
  say(rtl, ltr) { return this.rtl ? rtl : ltr; },

  choose(id) {
    try { localStorage.setItem("beam-direction", id); } catch { /* for this page then */ this.asked = () => id; }
    const u = new URL(location.href);
    if (u.searchParams.has("beam")) { u.searchParams.delete("beam"); history.replaceState(history.state, "", u); }
    this.tell(this._valid(id));
  },
  tell(id = this.now()) {
    if (document.documentElement.dataset.beam === id) return;
    document.documentElement.dataset.beam = id;
    document.dispatchEvent(new CustomEvent("beam-direction", { detail: id }));
    document.dispatchEvent(new Event("mode"));
  },
  // the address `url` as it is shared: with the direction where it is not everybody's
  shared(url) {
    const u = new URL(url);
    if (this.rtl) u.searchParams.delete("beam"); else u.searchParams.set("beam", "ltr");
    return u.href;
  },
  // The two buttons (data-beam) in `row` choose and show it
  buttons(row) {
    const all = [...row.querySelectorAll("button[data-beam]")], show = () => { for (const b of all) b.setAttribute("aria-pressed", String(b.dataset.beam === (this.rtl ? "rtl" : "ltr"))); };
    for (const b of all) b.addEventListener("click", () => this.choose(b.dataset.beam));
    document.addEventListener("beam-direction", show);
    show();
    return row;
  },

  // The drawing on the 2D context `g`, `w` wide in its present units, is turned round, but words stay readable at their
  // places and pictures (drawImage) as they are. Called after the drawing's own setTransform(); true when it is turned
  canvas(g, w, written = "ltr") {
    if (this.rtl === (written === "rtl")) return false;
    g.translate(w, 0); g.scale(-1, 1);
    if (g._turned) return true;
    g._turned = true;
    const P = CanvasRenderingContext2D.prototype, back = { left: "right", right: "left", start: "right", end: "left", center: "center" };
    // a word is turned back only where the drawing is: after a setTransform() of the page it is written as ever
    const turned = () => { const m = g.getTransform(); return m.a * m.d - m.b * m.c < 0 && m; };
    for (const n of ["fillText", "strokeText"]) g[n] = function (t, x, y, ...more) {
      const m = turned();
      if (!m) return P[n].call(g, t, x, y, ...more);
      g.save(); g.translate(x, y);
      // written upwards it is turned over its own line, so that it still goes upwards
      if (Math.abs(m.b) > Math.abs(m.a)) { g.scale(1, -1); g.textBaseline = { top: "bottom", bottom: "top", hanging: "bottom", alphabetic: "hanging" }[g.textBaseline] || g.textBaseline; } else { g.scale(-1, 1); g.textAlign = back[g.textAlign]; }
      P[n].call(g, t, 0, 0, ...more);
      g.restore();
    };
    g.drawImage = function (i, ...a) {
      if (!turned() || a.length < 4) return P.drawImage.call(g, i, ...a);
      const k = a.length > 4 ? 4 : 0, x = a[k], b = a.slice(), dw = a[k + 2];
      g.save(); g.translate(x + dw, 0); g.scale(-1, 1); b[k] = 0; P.drawImage.call(g, i, ...b); g.restore();
    };
    return true;
  },
};
document.documentElement.dataset.beam = Direction.now();
// chosen in another window of the browser
addEventListener("storage", (e) => { if (e.key === "beam-direction") Direction.tell(); });
