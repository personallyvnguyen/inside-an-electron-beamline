// Makes ../today.json and ../today.bin: today's setting computed by Pocketbeam (../../../shared/live/) in a headless browser.
// To be done again after every change of the tracker or of today's setting: node today.mjs ADDRESS-OF-THE-BUILT-SITE OUT
//
// It runs inside a page of the site; bench/tools/today.mjs of the working folder starts the browser on a Mac mini.
export async function make() {
  const live = await import("/live/live.js"), { fromRun, behindYag4, lot, FRONT, LINE } = await import("/simulator/bench/beam.js"), KEPT = 4000, COLUMNS = ["x", "y", "xp", "yp", "dt", "dk"];
  Runs.root = "/"; await Runs.open(); Setting.open({}); const values = Setting.state(), stats = {}, lines = {}; let front;
  const round = (v) => Number(Number(v ?? 0).toPrecision(6));
  for (const [level, how] of [[2, { particles: 500, rough: true }], [3, { particles: 2000 }], [4, { particles: 10000, grid: 2 }]]) {
    front = fromRun(await live.run(values, how), { values, push: false, level, count: how.particles });
    lines[level] = Object.fromEntries(["rms_x_mm", "rms_y_mm", "emit_x_um", "emit_y_um", "length_ps", "spread_kev"].map((k) => [k, Array.from(front.line[k], (v) => Number(v.toPrecision(5)))]));
    stats[level] = Object.fromEntries(Object.entries(behindYag4(front, values, false).stats).map(([s, n]) => [s, Object.fromEntries(Object.entries(n).map(([k, v]) => [k, round(v)]))]));
  }
  // the same particles on every screen, drawn by lot, their middle put where that of all is
  const there = [...front.screens.YAG1.id].filter((i) => FRONT.every((s) => front.screens[s].id.includes(i))), ids = there.sort((a, b) => lot(a) - lot(b)).slice(0, KEPT);
  const q = new Int16Array(FRONT.length * COLUMNS.length * KEPT), units = {};
  FRONT.forEach((s, i) => { const p = front.screens[s], place = new Map([...p.id].map((v, j) => [v, j])); units[s] = {}; COLUMNS.forEach((c, j) => { const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, some = ids.map((id) => p[c][place.get(id)]), off = mean(p[c]) - mean(some), v = some.map((x) => x + off), u = units[s][c] = Math.max(...v.map(Math.abs)) / 32000; v.forEach((x, k) => { q[(i * COLUMNS.length + j) * KEPT + k] = Math.round(x / u); }); }); });
  let text = ""; for (const b of new Uint8Array(q.buffer)) text += String.fromCharCode(b);
  return { bin: btoa(text), json: { made: new Date().toISOString().slice(0, 10), from: "Pocketbeam, tracker 2026-12-27.1, today's setting", particles: 10000, kept: KEPT, units, stats, lines: { 2: lines[2], 3: lines[3] }, line: Object.fromEntries(["z", ...LINE].map((k) => [k, Array.from(front.line[k], round)])) } };
}
