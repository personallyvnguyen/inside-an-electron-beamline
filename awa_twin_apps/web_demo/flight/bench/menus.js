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

// Settings that were searched for or tried on /results/, with what RF-Track gave there
export function begins(on) {
  let tries = null;
  fetch("../results/data.json").then((r) => r.json()).then((d) => { tries = d.tries; }).catch(() => { tries = []; });
  return (close) => [
    entry("As it ran on 19 November 2026", "Every setting back to today's value", () => { on.many({}, "Today's setting", false); close(); }),
    ...(tries || []).filter((t) => t.id !== "today").map((t) => {
      const end = t.status === "RF-Track" && t.at?.YAG7;
      return entry(t.name, end ? `RF-Track: ${end.sx.toFixed(2)} \u00d7 ${end.sy.toFixed(2)} mm at the last screen, with the electrons' push after YAG4` : t.goal, () => { const k = { ...t.k }; if (k.charge_pC === Setting.start("charge_pC")) delete k.charge_pC; on.many(k, t.name, true); close(); });
    }),
    make("p", { textContent: "From the page Results, where each is explained." }),
  ];
}

export function saves(on) {
  const file = (name, text, type) => { const a = make("a", { href: URL.createObjectURL(new Blob([text], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  return (close) => {
    const field = make("textarea", { rows: 3, spellcheck: false, placeholder: "Paste a link, a table, JSON or a YAML state" }), said = make("p", { className: "said" }), pick = make("input", { type: "file", accept: ".json,.csv,.tsv,.txt,.yaml,.yml", hidden: true });
    field.setAttribute("aria-label", "A setting to load");
    const load = (text) => { try { const r = Files.read(text); on.many(r.values, `Loaded from ${r.from}`); if (r.left.length) said.textContent = `Not taken: ${r.left.join(" ")}`; else close(); } catch (e) { said.textContent = e.message; } };
    field.addEventListener("paste", () => setTimeout(() => load(field.value)));
    pick.addEventListener("change", async () => { if (pick.files[0]) load(await pick.files[0].text()); });
    const link = entry("Copy a link to this setting", "", () => on.link(null, link));
    return [
      link,
      entry("Save all runs", "Settings and numbers at every screen, CSV", () => file("pocketbeam-runs.csv", on.csv(), "text/csv")),
      entry("Save this setting and its numbers", "JSON", () => file("pocketbeam-setting.json", on.json(), "application/json")),
      entry("Save this setting as a table", "CSV", () => file("pocketbeam-setting.csv", Files.csv(), "text/csv")),
      entry("Save it as a machine state", "YAML, as the lattice codes read it", () => file("pocketbeam-state.yaml", Files.yaml(), "text/yaml")),
      entry("Save it for the control room", "Names and amperes, CSV", () => file("pocketbeam-control.csv", on.control(), "text/csv")),
      entry("Save the particles at the chosen screen", "CSV", () => file(`pocketbeam-${on.screen()}.csv`, on.particles(), "text/csv")),
      make("hr"), field, entry("Load a file", "", () => pick.click()), pick, said,
    ];
  };
}
