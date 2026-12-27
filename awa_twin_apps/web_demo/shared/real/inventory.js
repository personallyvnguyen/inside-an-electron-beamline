// The inventory of the photorealistic room: every thing that works for the machine, in groups, with a search field. Its words are those of
// names.json, through names.js; it has none of its own.
//
//   import { inventory } from "../real/inventory.js";
//   const i = inventory(n, box, { space: (px) => ... });   // `n` from names(); `space`: how much of the box's left side the list takes
//   i.show(true); i.on; i.end()                            // `button`, an option, is marked while the list stands
//
// Pointing at a line, or reaching it by keyboard, lights the thing in the room; pressing it flies there. On a narrow window it is a sheet.
const SHEET = new URL("./pictures/small.webp", import.meta.url).href, ACROSS = 8; // the small pictures, 8 in a row, in the order of names.json
const OPEN = 3; // so many groups stand open: the important parts

export function inventory(names, box, { space = () => {}, button = null } = {}) {
  const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
  const narrow = matchMedia("(max-width: 860px)"), list = make("aside", { className: "inventory", hidden: true }), find = make("input", { type: "search", placeholder: "Search, for example: L3", autocomplete: "off" }), shut = make("button", { type: "button", className: "shut", textContent: "Close" }), none = make("p", { className: "none", textContent: "Nothing here has that name.", hidden: true }), body = make("div", { className: "groups" });
  list.setAttribute("aria-label", "Inventory of the room"); find.setAttribute("aria-label", "Search the inventory"); none.setAttribute("role", "status");
  list.append(make("header", {}, make("h2", { textContent: "Inventory" }), shut, find), body, none);
  const shots = [], shot = (i) => { const e = make("i", { className: "shot" }); e.setAttribute("aria-hidden", "true"); e.style.backgroundPosition = `${-64 * (i % ACROSS)}px ${-48 * Math.floor(i / ACROSS)}px`; shots.push(e); return e; };
  const lines = [], groups = names.groups.map(([title, kinds], i) => {
    const head = make("button", { type: "button", className: "group" }, make("span", { textContent: title }), make("i", { textContent: String(kinds.length) })), inside = make("div"), g = { head, inside, open: i < OPEN };
    head.setAttribute("aria-expanded", String(g.open)); inside.hidden = !g.open;
    head.addEventListener("click", () => { g.open = inside.hidden; draw(g, g.open); });
    for (const k of kinds) {
      const many = k.count > 1, count = make("span", { className: "many", textContent: many ? `${k.count} of them` : "" }), b = make("button", { type: "button", className: "item" }, shot(k.place), make("b", { textContent: k.name }), make("em", { textContent: k.expert }), count, make("span", { className: "say", textContent: k.say })), l = { k, b, g, count, one: null };
      const text = [k.name, k.expert, k.say, title].join(" ").toLowerCase();
      l.fits = (w) => { l.one = null; if (!w || text.includes(w)) return true; l.one = k.things.find((t) => t.text.toLowerCase().split(" ").at(-1) === w) || k.things.find((t) => t.text.toLowerCase().includes(w)) || null; return Boolean(l.one); };
      const point = () => names.point(l.one || names.nearest(k.id)), leave = () => names.point(null);
      b.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") point(); }); b.addEventListener("pointerleave", leave); b.addEventListener("focus", () => { if (b.matches(":focus-visible")) point(); }); b.addEventListener("blur", leave);
      b.addEventListener("click", () => { names.press(l.one || names.nearest(k.id)); if (narrow.matches) show(false); });
      inside.append(b); lines.push(l);
    }
    body.append(make("section", {}, head, inside)); return g;
  });
  function draw(g, open) { g.inside.hidden = !open; g.head.setAttribute("aria-expanded", String(open)); }
  function search() {
    const w = find.value.trim().toLowerCase(); let any = false;
    for (const g of groups) { let n = 0; for (const l of lines) if (l.g === g) { const yes = l.fits(w); l.b.hidden = !yes; if (yes) n++; l.count.textContent = l.one ? l.one.text.split(" ").at(-1) : l.k.count > 1 ? `${l.k.count} of them` : ""; } g.head.parentElement.hidden = !n; g.head.lastElementChild.textContent = String(n); draw(g, w ? n > 0 : g.open); any ||= n > 0; }
    none.hidden = any;
  }
  // the line of the thing whose card stands, wherever it was pressed
  function follow(t) {
    for (const l of lines) { const mine = Boolean(t) && l.k.id === t.id; l.b.toggleAttribute("aria-current", mine); if (!mine) { if (!l.one) l.count.textContent = l.k.count > 1 ? `${l.k.count} of them` : ""; continue; } if (l.k.count > 1) l.count.textContent = `${l.k.things.indexOf(t) + 1} of ${l.k.count}`; if (l.b.hidden) { find.value = ""; search(); follow(t); return; } if (l.g.inside.hidden) { l.g.open = true; draw(l.g, true); } if (on) seen(l.b); }
  }
  // only the list scrolls, never the page
  function seen(b) { const r = b.getBoundingClientRect(), c = body.getBoundingClientRect(); if (r.top < c.top || r.bottom > c.bottom) body.scrollTop += r.top - c.top - (c.height - r.height) / 2; }
  find.addEventListener("input", search); shut.addEventListener("click", () => { show(false); button?.focus(); });
  list.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); if (find.value) { find.value = ""; search(); find.focus(); } else { show(false); button?.focus(); } return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") { e.stopPropagation(); return; }
    const all = [find, ...body.querySelectorAll("button")].filter((b) => b.offsetParent), i = all.indexOf(document.activeElement); all[Math.min(all.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))]?.focus(); e.preventDefault(); e.stopPropagation();
  });
  for (const n of ["wheel", "pointerdown"]) list.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
  let on = false;
  const settle = () => space(on && !narrow.matches ? list.offsetWidth : 0);
  function show(yes) { on = yes; if (on) for (const e of shots.splice(0)) e.style.backgroundImage = `url("${SHEET}")`; (narrow.matches ? document.body : box).append(list); list.classList.toggle("sheet", narrow.matches); list.hidden = !on; button?.setAttribute("aria-pressed", String(on)); names.keep(on); if (!on) names.point(null); settle(); names.again(); if (on) { follow(names.current); if (!narrow.matches) find.focus({ preventScroll: true }); } }
  const turned = () => { if (on) show(true); }; narrow.addEventListener("change", turned); const stop = names.follow(follow);
  return { get on() { return on; }, show, end() { on = false; stop(); narrow.removeEventListener("change", turned); list.remove(); space(0); } };
}
