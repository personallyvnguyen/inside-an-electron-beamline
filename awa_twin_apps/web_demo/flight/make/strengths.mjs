// node flight/make/strengths.mjs OUT.json: what each setting alone does to the beam at the last screen, by Pocketbeam (the
// tracker in shared/live). One setting is changed at a time, the others stay as at the start. OUT.json:
//   {particles, values: {knob: [[value, width, height, left-right, up-down (mm), energy (MeV), charge (pC)], ...]}}
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

const PARTICLES = 2000, STEPS = 12, LAST = 5; // YAG7 is the sixth screen
const SHARED = new URL("../../shared/", import.meta.url);

// The usual range of each knob, read from shared/setting.js, which has the only list
function ranges() {
  const text = fs.readFileSync(new URL("setting.js", SHARED), "utf8");
  const list = text.match(/const RANGE = (\{[\s\S]*?\n\});/)[1];
  return Object.entries(new Function(`return ${list}`)()).filter(([, [lo, hi]]) => hi > lo);
}

async function tracker() {
  const bytes = fs.readFileSync(new URL("live/fast_twin.wasm", SHARED));
  const wasm = (await WebAssembly.instantiate(bytes, {})).instance.exports;
  const count = wasm.ft_knobs();
  const names = Array.from({ length: count }, (_, i) => {
    let s = "";
    for (let j = 0, c; (c = wasm.ft_name(i, j)); j++) s += String.fromCharCode(c);
    return s;
  });
  const numbers = (at, n) => new Float64Array(wasm.memory.buffer, at, n);
  const start = Object.fromEntries(names.map((n, i) => [n, wasm.ft_start(i)]));
  return { start, run(state) {
    const k = wasm.ft_alloc(count);
    numbers(k, count).set(names.map((n) => state[n] ?? start[n]));
    const r = wasm.ft_new(k, PARTICLES, 0);
    wasm.ft_release(k, count);
    wasm.ft_own_field(r, 1, 0);
    while (wasm.ft_step(r, 2000) < 1);
    const at = wasm.ft_alloc(66);
    wasm.ft_stats(r, at);
    const [, charge, x, y, width, height, , , , energy] = numbers(at + 8 * 11 * LAST, 11);
    wasm.ft_release(at, 66);
    wasm.ft_free(r);
    return [width, height, x, y, energy, charge];
  } };
}

if (isMainThread) {
  const jobs = ranges().flatMap(([knob, [lo, hi]]) => Array.from({ length: STEPS + 1 }, (_, i) => [knob, lo + (hi - lo) * i / STEPS]));
  const { start } = await tracker(), found = {};
  for (const [knob] of ranges()) jobs.push([knob, start[knob]]);
  let next = 0, ended = 0;
  const threads = Math.max(1, Math.min(8, os.cpus().length - 4)), began = Date.now();
  await new Promise((done) => { for (let i = 0; i < threads; i++) {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { jobs } });
    const give = () => (next < jobs.length ? w.postMessage(next++) : (w.terminate(), ++ended === threads && done()));
    w.on("message", ([job, row]) => { if (row) (found[jobs[job][0]] ||= []).push(row); give(); });
  } });
  const short = (v) => (Number.isFinite(v) ? Number(v.toPrecision(5)) : null);
  const values = Object.fromEntries(ranges().map(([k]) => {
    const rows = found[k].sort((a, b) => a[0] - b[0]).filter((r, i, all) => !i || r[0] - all[i - 1][0] > 1e-9);
    return [k, rows.map((r) => r.map(short))];
  }));
  fs.writeFileSync(process.argv[2], JSON.stringify({ made: new Date().toISOString().slice(0, 10), by: "Pocketbeam", particles: PARTICLES, screen: "YAG7", values }));
  console.log(jobs.length, "runs in", (Date.now() - began) / 1000, "s on", threads, "threads");
} else {
  const t = await tracker();
  parentPort.postMessage([-1, null]);
  parentPort.on("message", (i) => { const [k, v] = workerData.jobs[i]; parentPort.postMessage([i, [v, ...t.run({ [k]: v })]]); });
}
