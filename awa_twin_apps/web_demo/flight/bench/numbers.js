// The main numbers at the chosen screen: now, against today's setting and against the run before.
import { NUMBERS, change, make, put, three } from "./words.js";

export class Numbers {
  constructor(box) {
    this.head = make("caption");
    this.today = make("th", { scope: "col", textContent: "Against today" });
    this.before = make("th", { scope: "col", textContent: "Run before" });
    this.rows = NUMBERS.map((n) => { const cells = [make("td", { className: "is" }), make("td", { className: "unit", textContent: n[2] }), make("td"), make("td")]; return { n, cells, tr: make("tr", {}, make("th", { scope: "row", textContent: n[1] }), ...cells) }; });
    for (const r of this.rows) r.tr.dataset.card = r.n[0];
    box.append(make("table", {}, this.head, make("thead", {}, make("tr", {}, this.at = make("th", { scope: "col" }), make("th", { colSpan: 2, scope: "col", textContent: "Now" }), this.today, this.before)), make("tbody", {}, ...this.rows.map((r) => r.tr))));
  }
  // `today`, `before`: the numbers of those runs at every screen, or null
  show(beam, { picked, today, before }) {
    const s = beam.stats[picked], a = today?.[picked], b = before?.[picked];
    put(this.at, `At ${picked}`);
    for (const { n, cells } of this.rows) {
      const k = n[0], v = s[k];
      put(cells[0], k === "arriving" ? three(100 * v) : three(v));
      put(cells[2], change(n, v, a?.[k]));
      put(cells[3], b ? change(n, v, b[k]) : "");
      cells[2].classList.toggle("same", cells[2].textContent === "same");
      cells[3].classList.toggle("same", cells[3].textContent === "same");
    }
  }
}
