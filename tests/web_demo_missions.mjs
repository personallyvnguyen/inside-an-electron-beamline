// Solves every mission of web_demo/learn/ on the stored runs: node tests/web_demo_missions.mjs RUNS/index.json
import fs from "node:fs"; import vm from "node:vm";
const web = new URL("../awa_twin_apps/web_demo/", import.meta.url), read = (f) => fs.readFileSync(new URL(f, web), "utf8");
const c = vm.createContext({ console }); vm.runInContext(`${read("shared/runs.js")}\n${read("learn/missions.js")}\nglobalThis.all = { Runs, MISSIONS, START, reached, spotOf, MEASURES };`, c);
const { Runs, MISSIONS, START, reached, spotOf, MEASURES } = c.all; Runs.index = JSON.parse(fs.readFileSync(process.argv[2]));
let bad = 0;
for (const m of MISSIONS) {
  let at = { ...START, ...m.set };
  m.goals.forEach((g, i) => {
    const turn = (i && m.then) || m.turn, axes = Runs.axes(), found = [], see = (v) => { const p = Runs.find(v); if (!p) throw new Error(`${m.id}: no stored run at ${JSON.stringify(v)}`); return spotOf(Runs.stats(p, m.screen)); };
    if (!m.fire && reached(g, see(at), at)) { bad++; console.log(m.id, i + 1, "IS REACHED BEFORE ANYTHING IS TURNED"); }
    const go = (v, ks) => { if (!ks.length) { const s = see(v); if (reached(g, s, v)) found.push([v, s]); return; } for (const x of axes[ks[0]]) go({ ...v, [ks[0]]: x }, ks.slice(1)); };
    go(at, turn);
    console.log(`${m.id} ${i + 1}: ${found.length} of ${turn.reduce((n, k) => n * axes[k].length, 1)} settings`, found.length ? turn.map((k) => `${k} ${+found[0][0][k].toFixed(2)}`).join(", ") + " -> " + g.want.map(([k]) => `${MEASURES[k][0]} ${MEASURES[k][2](found[0][1]).toFixed(2)}`).join(", ") : "NO SOLUTION");
    if (!found.length) bad++; else at = found[0][0];
  });
}
process.exit(bad ? 1 : 0);
