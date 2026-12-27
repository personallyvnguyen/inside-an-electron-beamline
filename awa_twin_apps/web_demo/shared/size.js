// Two sizes for everything that is looked at: "Expand" fills the window (the website around it is gone), "Full screen" is
// the browser's own. The same two signs at the same corner of every view.
//
//   import { sizes } from "../size.js";
//   const s = sizes(box, { name: "beam", put: corner, changed() {} });   // box: what grows; put: where the signs go (else box)
//   s.expand(true)      s.expanded
//
// Esc or the same sign goes back. `?expand=beam` in the address opens the page with it expanded.
const SIGNS = {
  expand: ["Expand", '<path d="M3 8V3h5M17 12v5h-5M3 3l6 6M17 17l-6-6"/>'],
  shrink: ["Back to the page", '<path d="M9 4v5H4M11 16v-5h5M9 9 3 3M11 11l6 6"/>'],
  full: ["Full screen", '<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/>'],
  leave: ["Leave full screen", '<path d="M7 3v4H3M17 7h-4V3M13 17v-4h4M3 13h4v4"/>'],
};
const draw = (button, sign) => {
  const [name, path] = SIGNS[sign];
  button.innerHTML = `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${path}</svg>`;
  button.title = name;
  button.setAttribute("aria-label", name);
};
let open = null; // the one that is expanded

export function sizes(box, { name = box.id, put = box, changed = () => {} } = {}) {
  const corner = document.createElement("div"), grow = document.createElement("button"), full = document.createElement("button");
  corner.className = "sizes";
  for (const b of [grow, full]) { b.type = "button"; b.className = "btn round"; }
  corner.append(grow);
  if (document.fullscreenEnabled) corner.append(full);
  put.append(corner);
  const me = { expanded: false, corner, expand };

  function expand(yes) {
    if (yes === me.expanded) return;
    if (yes && open) open.expand(false);
    me.expanded = yes;
    open = yes ? me : null;
    box.classList.toggle("expanded", yes);
    document.documentElement.classList.toggle("one-view", yes);
    draw(grow, yes ? "shrink" : "expand");
    const u = new URL(location.href);
    if (yes) u.searchParams.set("expand", name); else u.searchParams.delete("expand");
    history.replaceState(history.state, "", u);
    dispatchEvent(new Event("resize"));
    changed(me);
  }
  grow.addEventListener("click", () => expand(!me.expanded));
  full.addEventListener("click", () => (document.fullscreenElement ? document.exitFullscreen() : box.requestFullscreen().catch(() => expand(true))));
  document.addEventListener("fullscreenchange", () => { draw(full, document.fullscreenElement === box ? "leave" : "full"); changed(me); });
  draw(grow, "expand");
  draw(full, "full");
  if (new URLSearchParams(location.search).get("expand") === name) expand(true);
  return me;
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && open && !document.fullscreenElement && !e.defaultPrevented) open.expand(false);
});
