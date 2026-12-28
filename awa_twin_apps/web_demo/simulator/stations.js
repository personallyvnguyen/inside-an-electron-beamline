// The two pictures in the player: the part the bunch is in now, and the next one that acts on it. Each is cut out of the
// picture of the machine: lit when it works on the beam, grey when it is switched off, with a moving sign for what it does
// and at most three words. The whole sentence stands in the word card of the picture.

const minus = (t) => String(t).replace("-", "\u2212"), short = (v) => minus(Number(Number(v).toPrecision(3)));
const el = (tag, name, ...inside) => {
  const e = document.createElement(tag);
  if (name) e.className = name;
  e.append(...inside);
  return e;
};
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };

// The moving signs, drawn in 84 by 56: arrows inwards, along, sideways ...; each group moves by its class
const head = (x, y, turn) => `<path transform="translate(${x} ${y}) rotate(${turn})" d="M-13 0H3M-4-6 3 0-4 6"/>`;
const SIGNS = {
  squeeze: `<g class="right">${head(16, 28, 0)}</g><g class="left">${head(68, 28, 180)}</g><g class="down">${head(42, 13, 90)}</g><g class="up">${head(42, 43, -90)}</g>`,
  wide: `<g class="left">${head(16, 28, 180)}</g><g class="right">${head(68, 28, 0)}</g><g class="down">${head(42, 13, 90)}</g><g class="up">${head(42, 43, -90)}</g>`,
  tall: `<g class="right">${head(16, 28, 0)}</g><g class="left">${head(68, 28, 180)}</g><g class="up">${head(42, 13, -90)}</g><g class="down">${head(42, 43, 90)}</g>`,
  along: `<g class="right">${head(26, 28, 0)}${head(46, 28, 0)}${head(66, 28, 0)}</g>`,
  brake: `<g class="left">${head(18, 28, 180)}${head(38, 28, 180)}${head(58, 28, 180)}</g>`,
  left: `<g class="left">${head(42, 28, 180)}</g>`,
  right: `<g class="right">${head(42, 28, 0)}</g>`,
  up: `<g class="up">${head(42, 28, -90)}</g>`,
  down: `<g class="down">${head(42, 28, 90)}</g>`,
  none: "",
};
// How much of the line [m] a picture shows
const SPANS = { cavity: 1.25, gun: 0.75, solenoid: 0.75, quadrupole: 0.6, corrector: 0.6, screen: 0.75, free: 0.75 };

export class Stations {
  constructor(elements) { this.elements = elements; }

  // What the bunch is in at `z` of `flight`: {name, does, kind, z, on, sign}
  at(flight, z) {
    const part = flight.parts.find((p) => z < p.to - 1e-6) || flight.parts.at(-1);
    if (part.kind !== "free") return this._works(flight, part);
    const inside = (e) => Math.abs(e.z_m - z) <= Math.max(e.width_m / 2, e.kind === "screen" ? 0.04 : 0);
    const e = this.elements.find((x) => x.name !== "SolBF" && x.name !== "Gun" && inside(x));
    if (!e) return { name: "Free flight", does: "", kind: "free", z: this._pipe(part), on: true, sign: "none" };
    if (e.kind === "screen") return this._screen(e);
    const weak = e.kind === "solenoid" && Math.abs(flight.value(`${e.name}_current`) || 0) > 0.01;
    return { name: e.name, does: weak ? "nearly off" : "off", kind: e.kind, z: e.z_m, on: false, sign: "none", e };
  }
  // What comes next, as Flight.brief() has it: the part that begins at `next.z`, or the last screen
  next(flight, next) {
    if (!next) return null;
    const part = flight.parts.find((p) => p.kind !== "free" && p.from === next.z);
    return part ? this._works(flight, part) : this._screen(this.elements.filter((e) => e.kind === "screen").at(-1));
  }

  _screen(e) { return { name: e.name, does: "screen", kind: "screen", z: e.z_m, on: true, sign: "none", e }; }
  // The place of the bare pipe that the picture of free flight shows: where the parts beside it are furthest away
  _pipe({ from, to }) {
    const far = (z) => Math.min(...this.elements.map((e) => Math.abs(e.z_m - z) - e.width_m / 2));
    let best = (from + to) / 2;
    for (let z = from; z <= to; z += 0.05) if (far(z) > far(best) + 0.02) best = z;
    return best;
  }
  _works(flight, part) {
    const { kind, name, e } = part, v = (k) => flight.value(`${name}_${k}`) || 0, station = { name, kind, z: e.z_m, on: true, e };
    if (kind === "gun") return { ...station, name: "Gun", does: "", sign: "along" };
    if (kind === "solenoid") return { ...station, does: `${short(v("current"))} A`, sign: "squeeze" };
    if (kind === "quadrupole") return { ...station, does: `${short(v("K1"))} 1/m\u00b2`, sign: v("K1") > 0 ? "tall" : "wide" };
    if (kind === "cavity") {
      const more = flight.beam.numbers(part.to).energy_mev - flight.beam.numbers(part.from).energy_mev;
      return { ...station, does: `${more < 0 ? "\u2212" : "+"}${Math.abs(more).toFixed(1)} MeV`, sign: more < 0 ? "brake" : "along" };
    }
    const [x, y] = [v("strength_x"), v("strength_y")], way = Math.abs(x) >= Math.abs(y) ? (x > 0 ? "left" : "right") : (y > 0 ? "up" : "down");
    return { ...station, does: way, sign: way };
  }
}

// One of the two pictures: `id` "now" or "next"
export class Picture {
  constructor(id, line) {
    this.line = line;
    this.name = el("b");
    this.does = el("span");
    this.sign = el("i", "sign");
    this.photo = el("i", "photo", this.sign);
    this.box = el("div", "station", this.photo, el("p", "", this.name, this.does));
    this.box.id = `at-${id}`;
    this.box.tabIndex = 0;
    this.box.setAttribute("role", "button");
    this.box.dataset.term = `player:${id}`;
  }
  // `far`: 0 to 1, how much of the way to it is done (for the next one, which wakes up as the bunch comes)
  show(station, sentence) {
    this.sentence = sentence;
    const key = station && `${station.name} ${station.does} ${station.on} ${station.z}`;
    if (key === this.key) return;
    this.key = key;
    this.box.classList.toggle("off", !station);
    if (!station) return;
    const { from, to } = this.line, css = { solenoid: "solenoid", quadrupole: "quadrupole", corrector: "corrector", cavity: "copper", gun: "copper" }[station.kind] || "steel";
    put(this.name, station.name);
    put(this.does, station.does);
    this.box.style.setProperty("--c", `var(--${css})`);
    this.photo.style.setProperty("--at", (station.z - from) / (to - from));
    this.photo.style.setProperty("--span", SPANS[station.kind]);
    this.box.classList.toggle("dark", !station.on);
    this.box.classList.toggle("works", station.on && station.sign !== "none");
    this.box.setAttribute("aria-label", sentence);
    this.sign.dataset.sign = station.sign;
    this.sign.innerHTML = SIGNS[station.sign] ? `<svg viewBox="0 0 84 56" aria-hidden="true">${SIGNS[station.sign]}</svg>` : "";
  }
}
