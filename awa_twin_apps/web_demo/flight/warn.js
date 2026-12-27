// What Watch says about a beam that is not all there, in the Workbench's words: what did not leave the cathode, a beam too
// large for a screen, where electrons were lost on the way (the pipe's wall among them), a charge nobody has compared
import { CHECKED, brief, three } from "./bench/words.js";
import { wordFor } from "../screen.js";
import { leftCathode, lostAlong, lostAt, saidLost } from "../twiss.js";

const SCREENS = ["YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"], SAID = { "too wide": "Too large for", "mostly off": "Mostly off", missed: "Off" };
const nC = (pc) => (pc >= 1000 ? `${three(pc / 1000)} nC` : `${brief(Math.round(pc))} pC`);
const known = new WeakMap();

// {left, lost, screens: [sentences], checked} of the beam that is shown: each a sentence, or ""
export function warnings(machine) {
  const { beam } = machine;
  if (known.has(beam)) return known.get(beam);
  // the charge of the beam, which may be a moment behind the setting's
  const asked = machine.values.charge_pC ?? machine.start("charge_pC"), line = beam.line(), lost = lostAlong(line, asked), part = leftCathode(line, lost);
  const end = lost[lost.length - 1], at = lostAt(line.z, lost, machine.end, machine.elements), words = new Map();
  for (const s of SCREENS) {
    const p = beam.at(machine.data.where[s]), here = [...p.x.keys()].filter((i) => Number.isFinite(p.x[i]) && Number.isFinite(p.y[i]));
    const w = wordFor({ x: here.map((i) => p.x[i]), y: here.map((i) => p.y[i]) });
    if (w) words.set(w, [...(words.get(w) || []), s]);
  }
  const res = {
    left: part < 0.99 ? `Only ${nC(part * asked)} of ${nC(asked)} left the cathode.` : "",
    lost: end >= 5e-4 ? `${three(100 * end)} % lost, ${saidLost(at)}.` : "",
    screens: [...words].map(([w, names]) => `${SAID[w]} the screen at ${names.join(", ")}.`),
    checked: asked > CHECKED ? "Not checked at this charge." : "",
  };
  known.set(beam, res);
  return res;
}
