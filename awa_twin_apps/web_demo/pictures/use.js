// "Use this setting": a setting from a link, a file or an example as a table for the control room. It only shows and saves.
import { $ } from "./draw.js";

const el = (n, o = {}, ...inside) => { const e = Object.assign(document.createElement(n), o); e.append(...inside); return e; };
const EXAMPLES = { narrow: { SolM_current: 460 }, half: { charge_pC: 1000, SolM_current: 440 }, flat: { DQ4_K1: -0.35, DT8_strength_x: 0.1 } };

export async function use() {
  try { await Runs.open(); await Control.open(); } catch { $("use-say").textContent = "The list of control values did not load. Please load the page again."; return; }
  let values = {}, link = "";
  function show(v, from) {
    values = v; const q = new URLSearchParams(); for (const [k, x] of Object.entries(v)) if (Math.abs(x - Setting.start(k)) > 1e-9) q.set(k, x);
    link = new URL(`../data/?${q}`, location.href).href; $("change-it").href = link;
    const { rows, cannot } = Control.rows(v), body = $("control").tBodies[0], cell = (of, ...inside) => { const d = el("td", {}, ...inside); d.dataset.of = of; return d; };
    body.replaceChildren(...rows.map((r) => el("tr", {}, el("th", { scope: "row" }, `${r.order}. ${r.device}, in the twin ${r.name}`, el("code", {}, r.set)), cell("Now", el("i", {}, "read it at the machine")), cell("Wanted", el("b", {}, `${Control.wanted(r)} ${r.unit}`), r.change ? "" : el("small", {}, `our start: ${r.from}`)), cell("Limit", el("i", {}, "unknown: ask the operator")), cell("How sure", r.note))));
    $("control").hidden = !rows.length;
    $("cannot").replaceChildren(...cannot.map((c) => el("li", {}, el("b", {}, `${c.name}: `), c.why))); $("cannot-part").hidden = !cannot.length;
    $("use-say").textContent = `${from} ${rows.length ? `${rows.length} control value${rows.length > 1 ? "s differ" : " differs"} from our start setting.` : "No control value differs from our start setting."}`;
  }
  for (const b of document.querySelectorAll("[data-example]")) b.addEventListener("click", () => show(EXAMPLES[b.dataset.example], `Example: ${b.textContent.toLowerCase()}.`));
  const take = (text) => { try { const { values: v, from, left } = Files.read(text); show(v, `Read from ${from}.${left.length ? ` Not taken: ${left.slice(0, 3).join(" ")}` : ""}`); } catch (e) { $("use-say").textContent = `Nothing was changed. ${e.message}`; } };
  $("take").addEventListener("click", () => take($("setting").value)); $("pick").addEventListener("click", () => $("pick-file").click());
  $("pick-file").addEventListener("change", async () => { const f = $("pick-file").files[0]; $("pick-file").value = ""; if (f) f.size > 2e6 ? ($("use-say").textContent = "This file is larger than 2 MB: it is not a setting.") : take(await f.text()); });
  $("save-control").addEventListener("click", () => { const u = URL.createObjectURL(new Blob([Control.csv(values, link)], { type: "text/csv" })), a = el("a", { href: u, download: "for-the-control-room.csv" }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); $("use-say").textContent = "Your browser saves for-the-control-room.csv, with every magnet in it."; });
  const own = [...new URLSearchParams(location.search)].filter(([k]) => Setting.known(k));
  if (own.length) take(`?${new URLSearchParams(own)}`); else show(EXAMPLES.narrow, "Example: a narrow spot on the fourth screen.");
}
