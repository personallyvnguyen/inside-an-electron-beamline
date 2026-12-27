// node flight/make/compare.mjs SITE: the pictures that the door "Compare" shows at once, to flight/doors/compare.json. SITE is
// the built site (export.py's directory `new`), whose tracker and stored runs are read. Run it again when export.py says that
// the file is older than the tracker, the guns or the stored runs. In the file:
//   tracker, version    the tracker: a sum of its file, and the date in shared/setting.js
//   guns                a sum of each gun's file, and its start values
//   runs                when the stored runs were made
//   spots {name: {numbers, xy}}   by the names of flight/doors/answers.js: each gun at its own start and at the others', by
//                       Pocketbeam; "run " and a setting: a stored run of RF-Track
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SITE = path.resolve(process.argv[2]), HERE = new URL("../", import.meta.url), PARTICLES = 2000, LAST = 5;
const file = (name) => fs.readFileSync(path.join(SITE, name)), sum = (b) => crypto.createHash("sha256").update(b).digest("hex").slice(0, 16);
globalThis.matchMedia = () => ({ matches: false });
globalThis.fetch = async (name) => new Response(file(name));
const use = (name) => import(pathToFileURL(path.join(SITE, name)));
const { Beams } = await use("beams.js"), { Answers } = await use("simulator/doors/answers.js"), { SETS } = await use("simulator/doors/compare.js");

const beams = new Beams("data2/");
await beams.open();
const { data } = beams, base = data.index.base, { machines } = JSON.parse(file("live/machines/machines.json"));
const name = (gun, values) => Answers.prototype.key.call({ base }, gun, values), spots = {};
const put = (key, x, y, n) => {
  const kept = [...x.keys()].filter((i) => x[i] === x[i]), v = Int16Array.from([...kept.map((i) => x[i]), ...kept.map((i) => y[i])], (q) => Math.max(-32767, Math.min(32767, Math.round(q * 100))));
  spots[key] = { numbers: Object.fromEntries(["rms_x_mm", "rms_y_mm", "x_mm", "y_mm", "emit_x_um", "emit_y_um", "energy_mev", "charge_pc"].map((k) => [k, Number(n[k].toPrecision(5))])), xy: Buffer.from(v.buffer).toString("base64") };
};

for (const [, list] of SETS) for (const [, values] of list) {
  const all = { ...data.start(), ...values }, b = await beams.at(all, false), at = b.at(data.end);
  put(name("run ", all), at.x, at.y, b.numbers(data.end));
}

const COLUMNS = ["macroparticles", "charge_pc", "x_mm", "y_mm", "rms_x_mm", "rms_y_mm", "emit_x_um", "emit_y_um", "length_ps", "energy_mev", "spread_kev"];
for (const gun of machines) {
  const w = (await WebAssembly.instantiate(file("live/fast_twin.wasm"), {})).instance.exports, numbers = (p, n) => new Float64Array(w.memory.buffer, p, n);
  if (gun.file) {
    const text = file(`live/machines/${gun.file}`), n = Math.ceil(text.length / 8), p = w.ft_alloc(n);
    new Uint8Array(w.memory.buffer, p, text.length).set(text);
    if (w.ft_machine(p, text.length)) throw new Error(`${gun.file} cannot be read`);
    w.ft_release(p, n);
  }
  const knobs = Array.from({ length: w.ft_knobs() }, (_, i) => { let s = ""; for (let j = 0, c; (c = w.ft_name(i, j)); j++) s += String.fromCharCode(c); return s; });
  for (const other of machines) {
    const values = { ...base, ...data.start(), ...other.start }, k = w.ft_alloc(knobs.length);
    numbers(k, knobs.length).set(knobs.map((q) => { if (!(q in values)) throw new Error(`no value for ${q}`); return values[q]; }));
    const r = w.ft_new(k, PARTICLES, 0), p = w.ft_alloc(6 * PARTICLES);
    w.ft_own_field(r, 1, 0);
    while (w.ft_step(r, 2000) < 1);
    w.ft_stats(r, p);
    const s = numbers(p + 8 * COLUMNS.length * LAST, COLUMNS.length).slice();
    w.ft_particles(r, LAST, p);
    const q = numbers(p, 6 * PARTICLES).slice(), column = (c) => Float64Array.from({ length: PARTICLES }, (_, i) => q[6 * i + c]);
    put(name(gun.id, values), column(0), column(1), Object.fromEntries(COLUMNS.map((c, i) => [c, s[i]])));
    w.ft_free(r);
    console.log(gun.id, "at the start of", other.id, spots[name(gun.id, values)].numbers);
  }
}
const out = {
  tracker: sum(file("live/fast_twin.wasm")), version: String(file("setting.js")).match(/TRACKER = "([^"]+)"/)[1], made: new Date().toISOString().slice(0, 10), particles: PARTICLES,
  guns: Object.fromEntries(machines.map((g) => [g.id, { file: g.file ? sum(file(`live/machines/${g.file}`)) : "", start: g.start || {} }])), runs: data.index.made, spots,
};
fs.writeFileSync(new URL("doors/compare.json", HERE), JSON.stringify(out));
console.log(Object.keys(spots).length, "spots");
