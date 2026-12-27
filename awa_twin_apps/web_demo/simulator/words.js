// Every name and unit of the simulator explains itself: the entries of its word cards (../terms.js) for the machine's
// parts and settings, with where they are and how they are set now; and the names on the graphs, which are drawn on a
// canvas and get a small target of their own.
import { partOf } from "./controls.js";

const el = (tag, more = {}, text = "") => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(more)) e.setAttribute(k, v);
  e.textContent = text;
  return e;
};

// The words of terms.json that stand for one of the machine's parts, each with its own number
const PART_WORDS = ["YAG", "DQ", "DT", "ET2", "SolL", "SolM", "SolBF", "linacs", "gun"];
// What a part is: [in short, what it does, its entry in terms.json with the drawing]
const KINDS = {
  screen: ["a crystal plate that lights up where electrons hit it", "It is moved into the beam, and a camera takes the picture. YAG is the crystal, yttrium aluminium garnet.", "YAG"],
  solenoid: ["a focusing coil", "Its current makes a field along the pipe, which squeezes the beam from all sides at once.", "solenoid"],
  corrector: ["a steering magnet", "It pushes the whole beam sideways, or up and down, and leaves its shape alone.", "corrector"],
  quadrupole: ["a four-pole magnet", "It makes the beam narrower one way and longer the other.", "quadrupole"],
  cavity: ["an accelerating cavity", "A radio wave in its copper cells pushes the electrons on and gives them energy.", "cavity"],
  gun: ["where the electrons start", "A laser flash knocks electrons out of a metal plate, and a radio field pulls them away.", "gun"],
};
// The units on the axes of each graph: [across, up]
const AXES = { shape: ["mm", "mm"], x: ["mm", "mrad"], y: ["mm", "mrad"], energy: ["ps", "eV"] };

export class Words {
  // `elements`, `end`: of the runs' index; `value(knob)`: how it is set now
  constructor({ elements, end, value }) {
    this.parts = new Map(elements.map((e) => [e.name, e]));
    this.end = end;
    this.value = value;
  }

  // Terms' question: the entry for the word `e`, marked as `id`; null where terms.json's own is right
  entry(id, e) {
    const [kind, name] = id.split(":");
    if (kind === "knob") return this._knob(name);
    if (kind === "part") return this._part(name);
    return PART_WORDS.includes(id) && this.parts.has(e.textContent) ? this._part(e.textContent) : null;
  }

  _part(name) {
    const part = this.parts.get(name), kind = name === "Gun" ? "gun" : part.kind;
    const [plain, does, word] = KINDS[kind], far = `${part.z_m.toFixed(1)} m from the start`;
    const where = kind === "gun" ? "" : name === "SolBF" ? " It sits around the gun."
      : part.z_m > this.end - 0.01 ? ` This is the last screen, ${far}.` : ` It is ${far}.`;
    const set = Object.keys(Settings.list).filter((k) => kind !== "gun" && partOf(k) === name);
    const now = set.map((k) => `${Settings.list[k].label} ${Settings.value(k, this.value(k))}`);
    const { drawing, lesson } = Terms.list[word];
    return {
      term: kind === "gun" ? "Electron gun" : name, plain, drawing, lesson,
      text: `${does}${where}${now.length ? ` Now: ${now.join(", ")}.` : ""}`,
    };
  }

  _knob(k) {
    const s = Settings.list[k], start = Setting.start(k), now = this.value(k), part = this.parts.get(partOf(k));
    const from = Math.abs(now - start) < 1e-9 ? ", as at the start" : `, at the start ${Settings.value(k, start)}`;
    const drawing = Terms.list[KINDS[part.name === "Gun" ? "gun" : part.kind][2]].drawing;
    return { term: s.called, plain: s.label, drawing, text: `${s.plain} ${s.more} Now ${Settings.value(k, now)}${from}.` };
  }

  // Targets over the names that `along()` has drawn under the line: `names` [[screen, middle, width], ...], `ns` [middle, width]
  line(box, names, ns, font) {
    const target = (id, text, [at, wide]) => {
      const e = el("span", { "data-term": id, tabindex: 0, role: "button" }, text);
      e.style.cssText = `left:${at - wide / 2}px;width:${wide}px`;
      return e;
    };
    box.style.fontSize = `${font}px`;
    box.replaceChildren(
      ...names.map(([name, ...at]) => target("YAG", name, at)),
      ...(ns ? [target("ns", "ns", ns)] : []),
    );
    if (ns) box.lastChild.className = "time";
  }

  // The same over the units of the graph's two axes
  axes(figure, kind) {
    for (const [i, name] of ["across", "up"].entries()) {
      const e = figure.querySelector(`.axis.${name}`) || figure.appendChild(el("span", { class: `axis ${name}`, tabindex: 0, role: "button" }));
      e.dataset.term = AXES[kind][i];
      e.setAttribute("aria-label", `Unit ${name}: ${Terms.list?.[AXES[kind][i]]?.term || ""}`);
    }
  }
}
