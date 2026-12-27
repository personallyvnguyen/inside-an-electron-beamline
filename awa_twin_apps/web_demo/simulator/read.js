// The sentence under the beam that reads the graph in view, and all that can be said about it, folded away until it is
// asked for. What it says comes from ../reading.js.
import { Reading } from "../reading.js";

const el = (tag, text, ...inside) => {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  e.append(...inside);
  return e;
};
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };

// What turns the cloud quickly at a place, so that nobody takes it for a fault of the page
const TURNS = {
  gun: "the field at the gun's exit pushes the electrons outwards while they are still slow.",
  solenoid: "in this coil the whole beam turns round its axis while it is squeezed.",
  quadrupole: "the magnet pushes each electron harder the further out it is, one way inwards, the other way outwards.",
  cavity: "the wave squeezes the beam at the cavity's entrance and pushes it out again at the exit. In each of its cells it also shakes the angles to and fro; the graph shows their mean.",
};
const turn = (flight, z, kind) => {
  const part = kind === "x" || kind === "y" ? flight.parts.find((p) => z >= p.from && z <= p.to) : null;
  return TURNS[part?.kind] ? ` This quick turn is real: ${TURNS[part.kind]}` : "";
};

export class Reader {
  // `say`: the element of the sentence, `more`: a <details> for the rest
  constructor(say, more) {
    this.say = say;
    this.more = more;
    this.body = more.appendChild(el("div"));
    this.body.dataset.words = "";
    more.addEventListener("toggle", () => this._unfold());
    this.readings = new WeakMap();
  }

  // Reads the graph `kind` of `flight` at `z`; while the bunch is `moving` in one sentence without numbers
  show(flight, z, kind, moving) {
    if (!this.readings.has(flight)) this.readings.set(flight, new Reading(flight));
    const read = this.readings.get(flight).read(z, kind), form = read.parts.find((p) => p.id === "form");
    put(this.say, (moving || !form ? read.short : form.text) + turn(flight, z, kind));
    this.more.classList.toggle("off", moving || !form);
    if (moving || read === this.read) return;
    this.read = read;
    this._unfold();
  }

  _unfold() {
    if (!this.more.open || !this.read || this.shown === this.read) return;
    this.shown = this.read;
    const { parts, rows } = this.read;
    this.body.replaceChildren(
      ...parts.map((p) => el("section", "", el("h3", p.title), el("p", [p.text, p.more].filter(Boolean).join(" ")))),
      el("table", "", ...rows.map((row) => el("tr", "", ...row.map((cell) => el("td", cell))))),
    );
  }
}
