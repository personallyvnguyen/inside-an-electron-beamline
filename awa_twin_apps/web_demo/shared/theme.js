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

// The 3D machine of the whole website: "real" (rebuilt after photographs; everybody's at first, on every visit) or "simple"
// (our drawing). Chosen in the sheet of all pages (way.js) it holds for every visit, at a picture (machine-view.js) for this
// tab, by `machine` in the address for this page. Each choice is told by "machine-choice" on the document.
const Machine3D = {
  names: { photo: "real", drawn: "simple", real: "real", simple: "simple" },
  asked() { return this.names[new URLSearchParams(location.search).get("machine")]; },
  kept() { try { return this.names[sessionStorage.getItem("machine-view")] || this.names[localStorage.getItem("machine-default")]; } catch { return undefined; } },
  now(first = "real") { return this.asked() || this.kept() || first; },
  // one line for a device on which the real machine takes long: little memory, few cores, a line that is paid by the byte
  slow() { return (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2 || navigator.connection?.saveData ? "The real machine loads slowly on this device. The simple drawing is quicker." : ""; },
  _tell(id) {
    const u = new URL(location.href);
    if (u.searchParams.has("machine")) { u.searchParams.delete("machine"); history.replaceState(history.state, "", u); }
    document.dispatchEvent(new CustomEvent("machine-choice", { detail: id }));
  },
  hold(id) { try { sessionStorage.setItem("machine-view", id); } catch { /* not kept then */ } this._tell(id); },
  choose(id) {
    try { localStorage.setItem("machine-default", id); sessionStorage.removeItem("machine-view"); } catch { /* not kept then */ }
    this._tell(id);
  },
};
// chosen for all visits in another window of the browser
addEventListener("storage", (e) => { if (e.key === "machine-default" && !Machine3D.asked()) document.dispatchEvent(new CustomEvent("machine-choice", { detail: Machine3D.now() })); });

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
