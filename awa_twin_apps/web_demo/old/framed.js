"use strict";

// The twin viewer as a part of the website's page /original/: light or dark as that page is, without the bar, the note
// and the credit that page has itself, and that page told of every step shown (an event "viewer" on its document).
// On its own address the viewer is as it was.

const Framed = {
  page: null,

  say(step) {
    if (this.page) this.page.dispatchEvent(new CustomEvent("viewer", { detail: step }));
  },

  open() {
    // a page of another address may not be read
    try { this.page = window.parent === window ? null : window.parent.document; } catch { return; }
    if (!this.page) return;
    const root = document.documentElement, mode = () => { root.dataset.theme = this.page.documentElement.dataset.mode || "dark"; };
    root.classList.add("framed");
    mode();
    // the way the beam flies on that page (direction.js): the drawing of the line is turned by adapter.css
    const beam = () => { root.dataset.beam = this.page.documentElement.dataset.beam || "ltr"; };
    beam();
    this.page.addEventListener("beam-direction", beam);
    // the plots take their colours when they are drawn
    this.page.addEventListener("mode", () => { const was = root.dataset.theme; mode(); if (was !== root.dataset.theme && window.loadStep) window.loadStep(); });
  },
};

Framed.open();
