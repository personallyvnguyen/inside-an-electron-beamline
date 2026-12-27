// The switch between the ways of looking at the simulated machine: the same on each of their pages, with the setting taken
// along. The visitor's last choice is remembered; key V goes to the next one.
//
//   import { views, chosen } from "../views.js";
//   views(box, { here: "watch", place: () => 0.5, stay: (id) => false });  // place: of the bunch [m], or null; stay: true
//                                                                         // when the page shows that view by itself
// On a computer they are links in the row under the head (export.py VIEWS, the same order); on a phone, buttons in `box`.
// A new view is a line in VIEWS; `off` keeps it from the visitors until its page is there.
const VIEWS = [
  { id: "show", name: "Show", page: "simulator/", place: "at", more: { way: "show" } },
  { id: "watch", name: "Watch", page: "simulator/", place: "at", more: { way: "watch" } },
  { id: "analyse", name: "Analyse", page: "simulator/", place: "at", more: { way: "analyse" } },
  { id: "bench", name: "Workbench", page: "simulator/", place: "", more: { way: "bench" } },
  { id: "side", name: "Side by side", page: "side-by-side/", place: "z", more: { compare: "solenoid" } },
  { id: "room", name: "3D room", page: "room/", place: "z" },
];
const KEPT = "simulator-view", ROOT = new URL(".", import.meta.url);

export const chosen = () => { try { return localStorage.getItem(KEPT); } catch { return null; } };
const keep = (id) => { try { localStorage.setItem(KEPT, id); } catch { /* a browser that keeps nothing */ } };

// The address of a view with the present setting (../setting.js) and place
export function address(id, z) {
  const v = VIEWS.find((x) => x.id === id), q = Setting.write(new URLSearchParams()), mode = new URLSearchParams(location.search).get("mode");
  if (v.place && z !== null && z !== undefined) q.set(v.place, z.toFixed(2));
  if (mode) q.set("mode", mode);
  for (const [k, x] of Object.entries(v.more || {})) q.set(k, x);
  return new URL(`${v.page}?${q}`, ROOT).href;
}

export function views(box, { here, place = () => null, stay = () => false }) {
  const shown = VIEWS.filter((v) => !v.off);
  box.classList.add("tabs", "views");
  box.setAttribute("aria-label", "Ways to look at the machine");
  const buttons = shown.map((v) => Object.assign(document.createElement("button"), { type: "button", textContent: v.name, title: "Key V: the next view" }));
  const row = [...document.querySelectorAll(".siblings [data-view]")];
  const mark = (id) => {
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(shown[i].id === id)));
    for (const a of row) if (a.dataset.view === id) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  };
  const go = (id) => {
    if (id === here) return;
    keep(id);
    if (stay(id)) { here = id; mark(id); } else location.href = address(id, place());
  };
  buttons.forEach((b, i) => b.addEventListener("click", () => go(shown[i].id)));
  for (const a of row) a.addEventListener("click", (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(a.dataset.view); });
  document.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() !== "v" || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input:not([type=range]), textarea, select, dialog")) return;
    go(shown[(shown.findIndex((v) => v.id === here) + 1) % shown.length].id);
  });
  box.replaceChildren(...buttons);
  mark(here);
  return { mark(id) { here = id; mark(id); } };
}
