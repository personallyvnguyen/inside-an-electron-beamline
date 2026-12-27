// The sweeps against the tracker the page has now: at places over each range, the largest error of width and height anywhere along the line [percent]
import fs from "node:fs"; import { base, end, out, page } from "./common.mjs";
const [part = "0/1", many = "40"] = process.argv.slice(2), [i, n] = part.split("/").map(Number), p = await page(800, 700, "dark"); await p.goto(`${base}/simulator/?way=watch&hold=DQ4_K1`); await p.waitForFunction(() => window.flight?.ready, null, { timeout: 40000 });
const r = await p.evaluate(async ({ i, n, many }) => {
  const s = window.flight.shared.machine.follow.slide, { run } = await import("/live/live.js"), base = s.beams.data.start(), all = Object.keys(s.list.sweeps).filter((_, j) => j % n === i), out = {}, more = {}, ms = []; let next = 0;
  await Promise.all([51, 52, 53, 54].map(async (worker) => { while (next < all.length) {
    const k = all[next++], w = await s.take(k), a = w.h.at, count = k === "SolM_current" ? 2 * many : many, rows = [], em = []; s.list.sweeps[k].checked = [[-1e9, 0], [1e9, 0]];
    for (let j = 0; j < count; j++) {
      const x = a[0] + (a.at(-1) - a[0]) * j / (count - 1), v = w.h.map === "sqrt" ? x * x : x, b = s.now({ ...base, [k]: v }), r = await run({ ...base, [k]: v }, { particles: 2000, worker }); ms.push(r.seconds);
      if (!b) { rows.push([+v.toPrecision(7), 0]); continue; }
      let most = 0; for (const z of ["z1", "z2"]) for (const c of ["rms_x_mm", "rms_y_mm"]) r[z][c].forEach((q, m) => { if (z === "z2" || m > 2) most = Math.max(most, Math.abs(b.ways[0].beam[z][c][m] / q - 1)); });
      rows.push([+v.toPrecision(7), +(100 * most).toFixed(2)]); em.push(100 * Math.abs(b.stats.YAG4.emit_x_um / r.stats.YAG4.emit_x_um - 1));
    }
    out[k] = rows; more[k] = +Math.max(...em).toFixed(1);
  } })); ms.sort((a, b) => a - b); return { out, more, ms: ms[ms.length >> 1] };
}, { i, n, many: Number(many) });
fs.writeFileSync(`${out}/checked-${i}.json`, JSON.stringify(r.out));
for (const [k, v] of Object.entries(r.out)) { const e = v.map((q) => q[1]).sort((a, b) => a - b); console.log(k, "half", e[e.length >> 1], "nine of ten", e[Math.floor(e.length * 0.9)], "worst", e.at(-1), "over 5 %:", v.filter((q) => q[1] >= 5).length, "of", v.length, "emittance YAG4 worst", r.more[k]); }
console.log("a run takes", r.ms); await end();
