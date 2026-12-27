// The switch between 1 nC and 50 nC, and the table of all numbers (data.json, at YAG7)
const $ = (q) => [...document.querySelectorAll(q)], numbers = document.getElementById("numbers"), values = document.getElementById("values");
let charge = "1000", value = "emit", data = null;
const cell = (row, text, tag = "td") => { const e = document.createElement(tag); e.textContent = text; if (tag === "th") e.scope = row.parentNode?.tagName === "THEAD" ? "col" : "row"; row.append(e); return e; };
const minus = (s) => s.replace("-", "\u2212"), percent = (a, b, n = 2) => (b ? `${minus((100 * a / Math.abs(b)).toFixed(n))} %` : "\u2013");

function table() {
  const [name, unit, n] = data.values[value], rows = data.table[charge][value], even = rows[0], t = document.createElement("table"), caption = t.createCaption(), head = t.createTHead().insertRow(), body = t.createTBody();
  caption.textContent = `${name}${unit ? `, ${unit}` : ""}, at YAG7, ${charge === "1000" ? "1 nC" : "50 nC"}`;
  for (const h of ["Starting beam", "Mean", "Standard deviation", "Standard error", "Deviation, percent", "Error, percent", "Change against even"]) cell(head, h, "th");
  rows.forEach(([mean, sd, se], i) => {
    const r = body.insertRow(), [who, more] = data.beams[i];
    cell(r, more ? `${who}, ${more}` : who, "th");
    for (const v of [mean, sd, se]) cell(r, minus(v.toFixed(n)));
    cell(r, percent(sd, mean)); cell(r, percent(se, mean));
    cell(r, i && even[0] ? `${mean > even[0] ? "+" : ""}${percent(mean - even[0], even[0], 1)} \u00b1 ${percent(Math.hypot(se, even[2]), even[0], 1)}` : "\u2013");
  });
  numbers.replaceChildren(t);
}

function show() {
  for (const e of $(":is(div, p)[data-charge]")) e.hidden = e.dataset.charge !== charge;
  for (const b of $(".charge button")) b.setAttribute("aria-pressed", b.dataset.charge === charge);
  for (const b of values.children) b.setAttribute("aria-pressed", b.dataset.value === value);
  if (data) table();
}

for (const b of $(".charge button")) b.onclick = () => { const y = b.getBoundingClientRect().top; charge = b.dataset.charge; show(); scrollBy({ top: b.getBoundingClientRect().top - y, behavior: "instant" }); };
document.getElementById("table").addEventListener("toggle", async () => {
  if (data) return;
  data = await (await fetch("data.json")).json();
  for (const [k, [name]] of Object.entries(data.values)) { const b = document.createElement("button"); b.type = "button"; b.dataset.value = k; b.textContent = name.replace("Twiss a", "A").replace("Twiss b", "B").replace("Twiss g", "G").replace(", rms", ""); b.onclick = () => { value = k; show(); }; values.append(b); }
  show();
});
