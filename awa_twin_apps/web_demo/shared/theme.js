"use strict";

// Light or dark, for every page: as chosen by hand (kept in this browser, or `mode` in the address), else as the
// visitor's system has it. In the head, before the first picture. A page that draws listens to "mode" on the document.

const Theme = {
  asked: new URLSearchParams(location.search).get("mode"),
  system: matchMedia("(prefers-color-scheme: light)"),

  now() {
    let m = this.asked;
    try { m ||= localStorage.getItem("mode"); } catch { /* the system's then */ }
    return ["light", "dark"].includes(m) ? m : this.system.matches ? "light" : "dark";
  },

  show() {
    const m = this.now(), b = document.getElementById("mode");
    document.documentElement.dataset.mode = m;
    if (b) b.setAttribute("aria-label", m === "light" ? "Switch to dark mode" : "Switch to light mode");
    document.querySelector("meta[name=theme-color]")?.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--room").trim() || "#141210");
    document.dispatchEvent(new Event("mode"));
  },

  choose(m) {
    this.asked = m;
    try { localStorage.setItem("mode", m); } catch { /* not kept then */ }
    const u = new URL(location.href);
    u.searchParams.set("mode", m);
    history.replaceState(null, "", u);
    this.show();
  },
};

document.documentElement.dataset.mode = Theme.now();
// the sidebar as it was left (way.js), before the first picture too
try { if (localStorage.getItem("way") === "folded") document.documentElement.dataset.way = "folded"; } catch { /* open then */ }
Theme.system.addEventListener("change", () => Theme.show());
document.addEventListener("DOMContentLoaded", () => {
  Theme.show();
  document.getElementById("mode")?.addEventListener("click", () => Theme.choose(Theme.now() === "light" ? "dark" : "light"));
});
