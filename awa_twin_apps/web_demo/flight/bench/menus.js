// The two menus of the workbench: a setting to begin with, and what leaves the page: links, files, and a setting from a file.
import { make } from "./words.js";

// Opens below its button; closes with Esc or a press beside it
export function menu(button, fill) {
  const box = make("div", { className: "menu", hidden: true });
  button.after(box);
  button.setAttribute("aria-expanded", "false");
  const open = (yes) => { box.hidden = !yes; button.setAttribute("aria-expanded", String(yes)); if (yes) { box.replaceChildren(...fill(() => open(false))); const r = box.getBoundingClientRect(); box.classList.toggle("left", r.right > innerWidth - 4); box.querySelector("button, input, textarea")?.focus(); } };
  button.addEventListener("click", () => open(box.hidden));
  box.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); open(false); button.focus(); } });
  document.addEventListener("pointerdown", (e) => { if (!box.hidden && !box.contains(e.target) && !button.contains(e.target)) open(false); });
  return { close: () => open(false) };
}
const entry = (title, text, act) => { const b = make("button", { type: "button", className: "entry" }, make("b", { textContent: title }), ...(text ? [make("span", { textContent: text })] : [])); b.addEventListener("click", act); return b; };

// The settings that were searched for or tried on /results/ (its data.json), each in a few words
const TRIES = {
  small: ["Smallest spot at the end", "Laser, gun, coils and magnets together. Three programs give 0.015 to 0.019 mm."], spot: ["Small spot, magnets only", "Only the magnets DQ4 to DQ7 are on."], quads: ["Narrow tube, magnets only", "Only the magnets DQ4 to DQ7 are on."], tube: ["Narrow tube, everything set", "Laser, gun, coils and magnets together."],
  solm430: ["Focusing coil SolM at 430 A", "The narrow place moves forward."], solm460: ["Focusing coil SolM at 460 A", "The beam is narrowest before YAG5."], charge100: ["Only 100 pC", "Few electrons hardly push each other."],
  gun_m20: ["Gun phase 20\u00b0 earlier", "The electrons start in a weaker field."], laser12: ["Laser spot of 1.2 mm", "More order at the start, more push."], pulse10: ["Laser pulse of 10 ps", "More room along the beam, less push."],
  soll1: ["Coil SolL1 at 100 A", "Catches the beam while it grows."], dq4: ["One four-pole magnet alone", "Thinner one way, wider the other."], l1phase: ["First cavity 20\u00b0 early", "Front and end get different energies."],
};
// The best settings at the charges the machine mostly runs at (../results/best.json), before all others: in 25 and 15 mm of
// pipe, and with the push behind YAG4, as they were computed
const BEST = {
  "1nC-6ps": ["1 nC, small emittance", "1.4 mm mrad and 62 MeV at YAG7. Two programs differ by 4 percent."],
  "50nC-6ps": ["50 nC, small emittance", "Not settled: two programs differ, 19 and 22 mm mrad."],
};
export function begins(on) {
  let tries = null, best = null;
  fetch("../results/best.json").then((r) => r.json()).then((d) => { best = d.settings; }).catch(() => { best = []; });
  fetch("../results/data.json").then((r) => r.json()).then((d) => { tries = d.tries; }).catch(() => { tries = []; });
  return (close) => [
    ...(best || []).filter((b) => BEST[b.id]).map((b) => entry(...BEST[b.id], () => { on.many({ ...b.knobs }, BEST[b.id][0], true); close(); })),
    entry("As it ran on 19 November 2026", "Every setting back to today", () => { on.many({}, "Today's setting", false); close(); }),
    ...(tries || []).filter((t) => TRIES[t.id]).map((t) => {
      const [name, line] = TRIES[t.id];
      return entry(name, line, () => { const k = { ...t.k }; if (k.charge_pC === Setting.start("charge_pC")) delete k.charge_pC; on.many(k, name, true); close(); });
    }),
    make("a", { href: "../results/", textContent: "Where these come from: Results" }),
  ];
}

// Which electron gun computes: the list of ../../live/machines/machines.json
export function guns(on) {
  const LINES = { today: "The one the beamline has now.", "gun-2016": "As papers of 2016 and 2017 describe it." };
  return (close) => {
    const notes = make("a", { href: `../simulator/?${on.query()}&door=settings`, textContent: "What is known of both guns" });
    return [...on.guns().map((g) => { const b = entry(g.name, LINES[g.id] || g.short, () => { on.choose(g.id); close(); }); b.setAttribute("aria-pressed", String(g.id === on.gun())); return b; }), notes];
  };
}

export function save(name, text, type = "text/csv") { const a = make("a", { href: URL.createObjectURL(new Blob([text], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

export function saves(on) {
  const file = save;
  return (close) => {
    const field = make("textarea", { rows: 3, spellcheck: false, placeholder: "Paste a link, a table, JSON or a YAML state" }), said = make("p", { className: "said" }), pick = make("input", { type: "file", accept: ".json,.csv,.tsv,.txt,.yaml,.yml", hidden: true });
    field.setAttribute("aria-label", "A setting to load");
    const load = (text) => { try { const r = on.load(text); if (r.left.length) said.textContent = `Not taken: ${r.left.join(" ")}`; else close(); } catch (e) { said.textContent = e.message; } };
    field.addEventListener("paste", () => setTimeout(() => load(field.value)));
    pick.addEventListener("change", async () => { if (pick.files[0]) load(await pick.files[0].text()); });
    const link = entry("Copy a link to this setting", "", () => on.link(null, link));
    return [
      link,
      entry("Save all runs", "Settings and numbers at every screen, CSV", () => file("pocketbeam-runs.csv", on.csv(), "text/csv")),
      entry("Save this setting and its numbers", "JSON", () => file("pocketbeam-setting.json", on.json(), "application/json")),
      entry("Save this setting as a table", "CSV", () => file("pocketbeam-setting.csv", on.says() + Files.csv(), "text/csv")),
      entry("Save it as a machine state", "YAML, as the lattice codes read it", () => file("pocketbeam-state.yaml", on.says() + Files.yaml(), "text/yaml")),
      ...(on.says() ? [] : [entry("Save it for the control room", "Names and amperes, CSV", async () => file("pocketbeam-control.csv", await on.control(), "text/csv"))]),
      entry("Save the particles at the chosen screen", "CSV", () => file(`pocketbeam-${on.screen()}.csv`, on.particles(), "text/csv")),
      make("hr"), field, entry("Load a file", "", () => pick.click()), pick, said,
    ];
  };
}
