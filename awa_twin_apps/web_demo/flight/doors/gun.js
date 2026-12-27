// Which electron gun the machine has. The list comes from ../../live/machines/machines.json: another gun there is another
// button here. `gunNotes()` is the switch with what is known of the chosen gun, for the door "Settings".
import { machines } from "../../live/live.js";

const TODAY = { id: "today", name: "The gun of today", short: "" };
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };

// All guns, today's first. Without the list there is only today's
export async function guns() {
  try { return (await machines()).map((g) => ({ start: {}, unknown: [], papers: [], cases: [], ...g })); } catch (e) { console.error(e); return [{ start: {}, unknown: [], papers: [], cases: [], ...TODAY }]; }
}

export function gunNotes(machine) {
  const tabs = make("div", { className: "tabs" }), notes = make("div", { className: "gun-notes" });
  tabs.setAttribute("role", "group");
  tabs.setAttribute("aria-label", "Which electron gun computes");
  tabs.hidden = machine.guns.length < 2;
  for (const gun of machine.guns) {
    const b = make("button", { type: "button", textContent: gun.name });
    b.dataset.gun = gun.id;
    b.addEventListener("click", () => machine.setGun(gun.id));
    tabs.append(b);
  }
  const show = () => { for (const b of tabs.children) b.setAttribute("aria-pressed", String(b.dataset.gun === machine.gun.id)); notes.replaceChildren(...told(machine.gun)); };
  machine.on("gun", show);
  show();
  return make("div", { id: "gun-choice" }, tabs, notes);
}

const link = ({ title, name, authors, year, link: href }) => make("a", { href, textContent: title || name, title: [authors, year].filter(Boolean).join(", ") });
function told(gun) {
  const own = gun.id !== "today", rows = [["Years", gun.years], ["Laser", gun.laser], ["Field in the gun", gun.field], ["Focusing coil (solenoid SolM)", gun.solenoid]].filter(([, t]) => t);
  const more = make("details", {}, make("summary", { textContent: "What is not known, and the sources" }), ...(gun.made ? [make("p", { textContent: gun.made })] : []),
    ...(gun.unknown.length ? [make("ul", {}, ...gun.unknown.map((t) => make("li", { textContent: t })))] : []));
  for (const c of gun.compared || []) {
    more.append(make("p", { textContent: `Compared with ${c.with} (${c.setting}):` }), make("table", {}, make("thead", {}, make("tr", {}, ...["", "Paper", "Pocketbeam"].map((t) => make("th", { textContent: t })))),
      make("tbody", {}, ...c.rows.map(([name, a, b]) => make("tr", {}, make("td", { textContent: name }), make("td", { textContent: a }), make("td", { textContent: b }))))));
  }
  const sources = [...new Map([...gun.papers, ...(gun.source ? [gun.source] : [])].map((s) => [s.link, s])).values()];
  if (sources.length) more.append(make("p", { textContent: "Sources:" }), make("ul", {}, ...sources.map((s) => make("li", {}, link(s), s.year ? `, ${s.authors}, ${s.year}` : ""))));
  return [
    make("p", { textContent: gun.short }),
    ...(own ? [make("p", { className: "gun-assumed", textContent: "The 3D picture shows the gun of today for every choice." })] : []),
    make("dl", {}, ...rows.flatMap(([name, text]) => [make("dt", { textContent: name }), make("dd", { textContent: text })])),
    ...(gun.start_says ? [make("p", { textContent: gun.start_says })] : []), more,
  ];
}
