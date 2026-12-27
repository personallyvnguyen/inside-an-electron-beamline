// Draws settings evenly over their ranges and computes each with the quick Pocketbeam, a tenth of a second at a time
import { load } from "./live/fast/fast.js";
let fast, knobs, on = false, tried = 0, kept = 0, best = Infinity;
const go = () => {
  if (!on) return;
  const until = performance.now() + 100;
  while (performance.now() < until) {
    const k = {};
    for (const [name, a, b] of knobs) k[name] = a + Math.random() * (b - a);
    const s = fast(k, { push: true, pipe: 15 }).screens.YAG7, size = Math.sqrt((s.sx ** 2 + s.sy ** 2) / 2);
    tried++;
    if (s.kept >= .97) { kept++; if (size < best) best = size; }
  }
  postMessage({ tried, kept, best });
  setTimeout(go, 20);
};
onmessage = async e => {
  if (e.data.knobs) { knobs = e.data.knobs; fast = await load(); }
  const was = on;
  on = e.data.on;
  if (on && !was) go();
};
