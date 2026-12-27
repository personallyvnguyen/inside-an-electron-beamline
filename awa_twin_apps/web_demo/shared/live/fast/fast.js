// The quick Pocketbeam: the whole beamline in under a millisecond, no worker needed.
//   const fast = await load();
//   const { screens, line } = fast({ SolM_current: 430 }, { places: 200, push: true, pipe: 15 });
// pipe: its radius in mm; without it `kept` says nothing of electrons lost behind YAG4. With it and without places a run ends when half are
// lost: then every number is 0. push: the electrons' push behind YAG4 too. What is not named stays at the start state. screens: YAG1, YAG2, YAG3, YAG4, YAG5, YAG7, each { kept, sx, sy, ex, ey, length, energy, spread };
// line: Float64Arrays { z, sx, sy, ex, ey, energy }. mm, mm mrad (normalized), ps, MeV, keV.
export async function load(url = new URL("fast_pocketbeam.wasm", import.meta.url)) {
  const bytes = await (await fetch(url)).arrayBuffer();
  return make((await WebAssembly.instantiate(bytes, {})).instance.exports);
}

export function make(w) {
  const names = Array.from({ length: w.fp_knobs() }, (_, i) => {
    let s = "";
    for (let j = 0, c; (c = w.fp_name(i, j)); j++) s += String.fromCharCode(c);
    return s;
  });
  const start = new Float64Array(w.memory.buffer, w.fp_settings(), names.length).slice();
  const at = ["kept", "sx", "sy", "ex", "ey", "length", "energy", "spread"], way = ["z", "sx", "sy", "ex", "ey", "energy"];
  const fast = (settings = {}, { places = 0, push = false, pipe = 0 } = {}) => {
    const n = Math.min(places, 1024), k = start.slice();
    for (const [name, v] of Object.entries(settings)) {
      const i = names.indexOf(name);
      if (i < 0) throw new Error(`no setting ${name}`);
      k[i] = v;
    }
    new Float64Array(w.memory.buffer, w.fp_settings(), k.length).set(k);
    const p = w.fp_run(n, push ? 1 : 0, pipe), v = new Float64Array(w.memory.buffer, p, 48 + 6 * n);
    const screens = Object.fromEntries(["YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"].map((s, i) => [s, Object.fromEntries(at.map((a, j) => [a, v[8 * i + j]]))]));
    const line = Object.fromEntries(way.map((a, j) => [a, Float64Array.from({ length: n }, (_, i) => v[48 + 6 * i + j])]));
    return { screens, line };
  };
  // The best setting it can find for goal "spot", "tube" or "emittance": free = { knob: [low, high] }, the others from `settings`. One call is
  // one way down, a few tenths of a second (so in a worker); call it with attempt 0, 1, 2, ... and keep the best. Ask the slower Pocketbeam then
  fast.find = (goal, free, { settings = {}, attempt = 0, tries = 8, most = 60, pipe = 15 } = {}) => {
    const k = start.slice(), f = Object.entries(free).flatMap(([name, [a, b]]) => [names.indexOf(name), a, b]);
    if (f.includes(-1) && Object.keys(free).some(n => !names.includes(n))) throw new Error("no such setting");
    for (const [name, v] of Object.entries(settings)) k[names.indexOf(name)] = v;
    new Float64Array(w.memory.buffer, w.fp_settings(), k.length).set(k);
    new Float64Array(w.memory.buffer, w.fp_free(), f.length).set(f);
    const p = w.fp_find(["spot", "tube", "emittance"].indexOf(goal), f.length / 3, attempt * tries, tries, most, pipe), v = new Float64Array(w.memory.buffer, p, 1 + names.length);
    return { value: v[0], settings: Object.fromEntries(Object.keys(free).map(n => [n, v[1 + names.indexOf(n)]])) };
  };
  fast.names = names;
  fast.start = Object.fromEntries(names.map((n, i) => [n, start[i]]));
  return fast;
}
