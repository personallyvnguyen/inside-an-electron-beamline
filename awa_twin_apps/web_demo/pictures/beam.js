// The stored beams of data.json, and any setting between them.
import { between, clamp, mix } from "./draw.js";

/** The beam on the first screen at `amps` of the main magnet: {x, y [mm], rms, z [m], w [mm]: its rms width up to there}. The same
 * macroparticles start at every current, so the places between two currents are theirs too. */
export function shot(data, amps) {
  const s = data.shots; let i = 0; while (i < s.length - 2 && s[i + 1].a < amps) i++;
  const f = clamp((amps - s[i].a) / (s[i + 1].a - s[i].a)), of = (k) => s[i][k].map((v, n) => mix(v, s[i + 1][k][n], f)), x = of("x"), y = of("y");
  return { x, y, rms: Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length), z: s[i].z, w: of("w") };
}

/** The rms width [mm] on screen `at` (0: the first, 1: the fourth) for `amps` and `charge` [pC]. */
export function width(data, amps, charge, at = 1) {
  const q = data.charges; let i = 0; while (i < q.length - 2 && q[i + 1] < charge) i++;
  const f = clamp((charge - q[i]) / (q[i + 1] - q[i])), of = (k) => between(data.amps, data.size[k].map((s) => s[at]), amps);
  return mix(of(i), of(i + 1), f);
}
