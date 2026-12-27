// What the cards say: one line of at most nine words each, and what stands behind "More" (../../settings.json, ../../terms.json).
import { CHECKED, brief, make, nameOf, namesOf, rangeOf, stepOf, unitOf, withUnit } from "./words.js";

// [the picture of signs.js, the line], by the first pattern a setting's key fits
const SETTINGS = [
  [/^charge/, "apart", "More electrons push each other apart harder."],
  [/^laser_sigma/, "spot", "A larger spot gives the electrons more room."],
  [/^laser_shape/, "spot", "An uneven spot makes the beam less orderly."],
  [/^pipe_/, "wide", "An electron that reaches the wall is lost."],
  [/^laser_length/, "long", "A longer flash makes a longer bunch."],
  [/^laser_rise/, "rise", "How fast the flash reaches full strength."],
  [/^laser_x/, "side", "Starts the beam left or right of the middle."],
  [/^laser_y/, "over", "Starts the beam above or below the middle."],
  [/^laser_scale_x/, "oval", "Stretches the laser spot sideways."],
  [/^laser_scale_y/, "tall", "Stretches the laser spot up and down."],
  [/^laser_thin$/, "thin", "Takes light away from one side."],
  [/^laser_thin_deg/, "thin", "Turns the thin side of the spot."],
  [/^work_/, "metal", "Energy an electron needs to leave the metal."],
  [/^Gun_P/, "forward", "Pulls the electrons off the plate harder."],
  [/^Gun_phid/, "wave", "When on the radio wave the electrons start."],
  [/^gun_pitch/, "tilt", "Tips the gun up or down."],
  [/^gun_yaw/, "tilt", "Turns the gun left or right."],
  [/^SolBF/, "squeeze", "Squeezes the beam where it starts."],
  [/^Sol/, "squeeze", "Squeezes the beam from all sides."],
  [/_P_actual$/, "forward", "Gives the electrons more energy."],
  [/_phid$/, "wave", "When on the radio wave the bunch arrives."],
  [/_K1$/, "quad", "Squeezes one way, stretches the other."],
  [/_strength_x$/, "sideways", "Pushes the whole beam left or right."],
  [/_strength_y$/, "upward", "Pushes the whole beam up or down."],
];
// The numbers and the controls: [name, picture, line, the word of terms.json behind "More" or its text]
const OTHERS = {
  rms_x_mm: ["Size, rms", "wide", "How far electrons typically are from the middle.", "rms"],
  x_mm: ["Off centre", "side", "How far the beam's middle is off.", "centroid"],
  emit_x_um: ["Emittance", "mess", "How disorderly the beam is. Smaller is better.", "emittance"],
  alpha_x: ["Twiss alpha", "narrows", "Above 0 the beam narrows, below 0 it widens.", "twiss"], beta_x: ["Twiss beta", "wide", "How wide the beam is for its emittance.", "twiss"], gamma_x: ["Twiss gamma", "spray", "How far directions differ, for its emittance.", "Gamma belongs to alpha and beta: gamma = (1 + alpha\u00b2) / beta. The emittance times gamma is the spread of the electrons' directions, squared."],
  energy_mev: ["Energy", "forward", "The energy of an average electron.", "energy"], spread_kev: ["Energy spread", "unlike", "How much the electrons differ in energy.", "spread"],
  length_ps: ["Bunch length", "bunch", "How long the bunch takes to pass.", "length"], lost: ["Lost", "arrive", "Electrons that do not reach this screen.", "The place is where half of them were gone. An electron counts as lost when it falls back to the cathode or reaches the pipe's wall, 60 mm from the middle unless the pipe is set narrower, as in the digital twin. The real pipe is narrower and its size is not known to us, so more may be lost there."],
  push: ["Push after YAG4", "apart", "Electrons push there too. The twin ignores it.", "The digital twin leaves out the electrons' push behind YAG4, and so do the numbers here until you tick this. With it, every change of a magnet there is computed anew, which takes seconds."],
  fit: ["Fit each picture", "frame", "Gives every picture a scale of its own.", ""],
};
const EXACT = "Everything here is computed in your browser by Pocketbeam, our own small tracker, not measured. In 95 of 100 comparisons with 2,000 particles in both it stayed within 8 % of RF-Track in size and 7 % in emittance.";

let terms = {};
fetch("../terms.json").then((r) => r.json()).then((d) => { terms = d; }).catch(() => {});

// The card of a key; `level`: how exact the beam is that is shown; `steer(knob)`: the field of a kick's steering part
export function told(key, { level, unsure, steer }) {
  if (key === "sure" && Setting.get("charge_pC") > CHECKED) return { name: "Not checked here", sign: "steps", line: "Our tracker met RF-Track up to 3 nC only.", more: () => [make("p", { textContent: "Up to 3 nC this tracker was compared with RF-Track. Above that nobody has compared them yet, and electrons that bring the metal to its limit are the hardest part. Take the numbers as a first guess." })] };
  if (key === "left") return { name: "What left the cathode", sign: "metal", line: "Too many on one spot hold each other back.", more: () => [make("p", { textContent: "The electrons that have left pull on the metal behind them until the gun's field is used up. Then no more come out. A larger laser spot shares them over more of the metal; more gun power helps too." })] };
  if (key === "sure") return { name: ["", "Estimate", "First computed answer", "Good answer", "Best answer"][level], sign: "steps", line: level === 1 ? (unsure ? "A trained model's guess, unsure here." : "A trained model's guess. The computed answer follows.") : "Computed in your browser. More particles, more exact.", more: () => [make("p", { textContent: EXACT })] };
  if (OTHERS[key]) {
    const [name, sign, line, more] = OTHERS[key], text = more.length > 20 ? more : terms[more]?.text;
    return { name, sign, line, more: text && (() => [make("p", { textContent: text })]) };
  }
  const rule = SETTINGS.find(([p]) => p.test(key));
  if (!rule || !Settings.list[key]) return null;
  const a = Setting.about(key), unit = unitOf(key), [lo, hi] = rangeOf(key);
  return {
    name: nameOf(key), sign: rule[1], line: rule[2], usual: namesOf(key) ? "" : `Usual ${brief(lo)} to ${withUnit(key, hi)}`,
    more: () => [make("p", { textContent: Settings.list[key].plain }), ...(namesOf(key) ? [make("a", { href: "../not-perfect/", textContent: "What each shape does" })] : [make("p", { textContent: `One arrow key: ${brief(stepOf(key))}${unit && ` ${unit}`}. With Shift ten times that.` })]), ...(Setting.isKick(key) ? [steer(key)] : []), ...(a.part ? [make("a", { href: Setting.source(a.part), textContent: "Its line in the lattice" })] : [])],
  };
}
