// Today's beam as it was computed ahead of time (make/today.mjs), so that the workbench has its first answer without waiting:
// the numbers with 500, 2,000 and 10,000 particles, the beam along the line, and 4,000 of the 10,000 particles.
import { FRONT, LINE } from "./beam.js";

const COLUMNS = ["x", "y", "xp", "yp", "dt", "dk"];

// {front: for the engine, ref: {level: {stats, line}}, the numbers of each step up to YAG4}
export async function today() {
  const at = new URL("./", import.meta.url), [d, bytes] = await Promise.all([fetch(new URL("today.json", at)).then((r) => r.json()), fetch(new URL("today.bin", at)).then((r) => r.arrayBuffer())]);
  const q = new Int16Array(bytes), n = d.kept, screens = {};
  FRONT.forEach((s, i) => { screens[s] = { id: Uint32Array.from({ length: n }, (_, j) => j) }; COLUMNS.forEach((c, j) => { const from = (i * COLUMNS.length + j) * n, unit = d.units[s][c]; screens[s][c] = Float32Array.from(q.subarray(from, from + n), (v) => v * unit); }); });
  const line = Object.fromEntries(["z", ...LINE].map((k) => [k, Float32Array.from(d.line[k])]));
  const ref = Object.fromEntries([2, 3, 4].map((l) => [l, { stats: d.stats[l], line: l === 4 ? line : d.lines[l] }]));
  return { ref, front: { values: Setting.state(Runs.start()), push: false, gun: "today", level: 4, count: d.particles, seconds: 0, screens, stats: Object.fromEntries(FRONT.map((s) => [s, d.stats[4][s]])), line } };
}
