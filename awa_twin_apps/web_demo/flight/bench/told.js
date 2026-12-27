// What the cards say: one line of at most nine words each, and what stands behind "More" (../../settings.json, ../../terms.json).
import { brief, make, nameOf, unitOf, withUnit } from "./words.js";

// [the picture of signs.js, the line], by the first pattern a setting's key fits
const SETTINGS = [
  [/^charge/, "apart", "More electrons push each other apart harder."],
  [/^laser_sigma/, "spot", "A larger spot gives the electrons more room."],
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
  rms_x_mm: ["Width, rms x", "wide", "How far electrons typically are from the middle.", "rms"], rms_y_mm: ["Height, rms y", "high", "How far electrons typically are from the middle.", "rms"],
  x_mm: ["Off centre x", "side", "How far the beam's middle is off, sideways.", "centroid"], y_mm: ["Off centre y", "over", "How far the beam's middle is off, upwards.", "centroid"],
  emit_x_um: ["Emittance x", "mess", "How disorderly the beam is. Smaller is better.", "emittance"], emit_y_um: ["Emittance y", "mess", "How disorderly the beam is. Smaller is better.", "emittance"],
  energy_mev: ["Energy", "forward", "The energy of an average electron.", "energy"], spread_kev: ["Energy spread", "unlike", "How much the electrons differ in energy.", "spread"],
  length_ps: ["Bunch length", "bunch", "How long the bunch takes to pass.", "length"], arriving: ["Electrons arriving", "arrive", "How many electrons reach this screen.", ""],
  push: ["Push after YAG4", "apart", "Electrons push there too. The twin ignores it.", "The digital twin leaves out the electrons' push behind YAG4, and so do the numbers here until you tick this. With it, every change of a magnet there is computed anew, which takes seconds."],
  fit: ["Fit each picture", "frame", "Gives every picture a scale of its own.", ""],
};
const EXACT = "Everything here is computed in your browser by Pocketbeam, our own small tracker, not measured. Until 27 December its version stayed within 6 % of RF-Track in size and 7 % in emittance in 95 of 100 comparisons with 2,000 particles. The new version is being compared.";

let terms = {};
fetch("../terms.json").then((r) => r.json()).then((d) => { terms = d; }).catch(() => {});

// The card of a key; `level`: how exact the beam is that is shown; `steer(knob)`: the field of a kick's steering part
export function told(key, { level, unsure, steer }) {
  if (key === "sure") return { name: ["", "Estimate", "First computed answer", "Good answer", "Best answer"][level], sign: "steps", line: level === 1 ? (unsure ? "A trained model's guess, unsure here." : "A trained model's guess. The computed answer follows.") : "Computed in your browser. More particles, more exact.", more: () => [make("p", { textContent: EXACT })] };
  if (OTHERS[key]) {
    const [name, sign, line, more] = OTHERS[key], text = more.length > 20 ? more : terms[more]?.text;
    return { name, sign, line, more: text && (() => [make("p", { textContent: text })]) };
  }
  const rule = SETTINGS.find(([p]) => p.test(key));
  if (!rule || !Settings.list[key]) return null;
  const a = Setting.about(key), unit = unitOf(key), [lo, hi] = Setting.range(key);
  return {
    name: nameOf(key), sign: rule[1], line: rule[2], usual: `Usual ${brief(lo)} to ${withUnit(key, hi)}`,
    more: () => [make("p", { textContent: Settings.list[key].plain }), make("p", { textContent: `One arrow key: ${brief(Setting.step(key))}${unit && ` ${unit}`}. With Shift ten times that.` }), ...(Setting.isKick(key) ? [steer(key)] : []), ...(a.part ? [make("a", { href: Setting.source(a.part), textContent: "Its line in the lattice" })] : [])],
  };
}
