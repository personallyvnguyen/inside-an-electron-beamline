// The main numbers at the chosen screen: sideways and up and down beside each other, and how they differ from today's setting or
// from the run before; the loss with its place.
import { lostAt, saidLost } from "../../twiss.js";
import { NUMBERS, ROWS, change, make, put, three } from "./words.js";

const AGAINST = [["today", "Today"], ["before", "Before"]];

export class Numbers {
  constructor(box) {
    this.against = "today";
    this.at = make("th", { scope: "col" });
    this.choose = AGAINST.map(([k, name]) => { const b = make("button", { type: "button", textContent: name }); b.addEventListener("click", () => { this.against = k; this.show(...this.last); }); b.dataset.against = k; return b; });
    this.rows = ROWS.map(([name, ...keys]) => {
      const is = make("td", { className: "is" }), second = make("td", { className: "is" }), how = [make("td"), make("td")];
      if (keys.length < 2) how[0].colSpan = 2;
      const unit = NUMBERS.find((n) => n[0] === keys[0])[2], lost = keys[0] === "lost";
      if (lost) { how[0].colSpan = 3; second.className = "unit"; second.textContent = unit; }
      const tr = make("tr", {}, make("th", { scope: "row", textContent: name }), is, second, ...(lost ? [] : [make("td", { className: "unit", textContent: unit })]), how[0], ...(keys.length > 1 ? [how[1]] : []));
      tr.dataset.card = keys[0];
      return { keys: keys.map((k) => NUMBERS.find((n) => n[0] === k)), cells: [is, second], how, tr };
    });
    const head = make("th", { colSpan: 2, scope: "col" }, make("span", { className: "tabs" }, ...this.choose));
    box.append(make("table", {}, make("thead", {}, make("tr", {}, this.at, make("th", { scope: "col", textContent: "x" }), make("th", { scope: "col", textContent: "y" }), make("th"), head)), make("tbody", {}, ...this.rows.map((r) => r.tr))));
  }
  // `today`, `before`: the numbers of those runs at every screen, or null
  show(beam, on) {
    this.last = [beam, on];
    const { picked } = on, s = beam.stats[picked], a = on[this.against]?.[picked];
    put(this.at, `At ${picked}`);
    for (const b of this.choose) b.setAttribute("aria-pressed", String(b.dataset.against === this.against));
    for (const { keys, cells, how } of this.rows) keys.forEach((n, i) => {
      const k = n[0], v = s[k];
      put(cells[i], k === "lost" ? three(100 * v) : three(v));
      const place = k === "lost" && saidLost(lostAt(beam.line.z, beam.line.lost, Runs.index.positions[picked], Runs.index.elements));
      put(how[i], place || (a ? change(n, v, a[k]) : ""));
      how[i].classList.toggle("same", how[i].textContent === "same");
    });
  }
}
