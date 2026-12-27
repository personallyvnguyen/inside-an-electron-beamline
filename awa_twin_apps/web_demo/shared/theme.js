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

// The 3D machine of the whole website: "real" (rebuilt after photographs) or "simple" (our drawing), as chosen by hand (kept
// in this browser, or `machine` in the address), else the real one where the device can draw it. The choice is made in
// the sheet of all pages (way.js) or at a picture (machine-view.js); each hears of it by "machine-choice" on the document.
const Machine3D = {
  names: { photo: "real", drawn: "simple", real: "real", simple: "simple" },
  asked() { return this.names[new URLSearchParams(location.search).get("machine")]; },
  kept() { try { return this.names[localStorage.getItem("machine-view")]; } catch { return undefined; } },
  // too little memory, too few cores, a line that is paid by the byte, or found too slow on a page before
  weak() {
    let slow = false;
    try { slow = sessionStorage.getItem("machine-slow") === "1"; } catch { /* asked again on each page then */ }
    return slow || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2 || Boolean(navigator.connection?.saveData);
  },
  now(first = "real") { return this.asked() || this.kept() || (this.weak() ? "simple" : first); },
  // one line for a visitor who did not choose the simple drawing
  why() { return this.asked() || this.kept() || !this.weak() ? "" : "This device shows the simple drawing, because the real machine needs more power."; },
  tell() { document.dispatchEvent(new CustomEvent("machine-choice", { detail: this.now() })); },
  choose(id) {
    try { localStorage.setItem("machine-view", id); } catch { /* not kept then */ }
    const u = new URL(location.href);
    if (u.searchParams.has("machine")) { u.searchParams.delete("machine"); history.replaceState(history.state, "", u); }
    document.dispatchEvent(new CustomEvent("machine-choice", { detail: id }));
  },
  slow() { try { sessionStorage.setItem("machine-slow", "1"); } catch { /* found again on the next page */ } this.tell(); },
};
// chosen in another window of the browser
addEventListener("storage", (e) => { if (e.key === "machine-view" && !Machine3D.asked()) Machine3D.tell(); });

// a sentence that holds for one of the two only has the class `for-real` or `for-simple` (site.css)
document.documentElement.dataset.machine = Machine3D.now();
document.addEventListener("machine-choice", (e) => { document.documentElement.dataset.machine = e.detail; });
document.documentElement.dataset.mode = Theme.now();
// the sidebar as it was left (way.js), before the first picture too
try { if (localStorage.getItem("way") === "folded") document.documentElement.dataset.way = "folded"; } catch { /* open then */ }
Theme.system.addEventListener("change", () => Theme.show());
document.addEventListener("DOMContentLoaded", () => {
  Theme.show();
  document.getElementById("mode")?.addEventListener("click", () => Theme.choose(Theme.now() === "light" ? "dark" : "light"));
});
