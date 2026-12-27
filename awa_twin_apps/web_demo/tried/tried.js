// Three ideas of other laboratories on our own simulated beam. The beam comes from ../live/live.js, our own tracker, not
// RF-Track. rebuild.js, operator.js and openpmd.js do the work and know nothing of the page.
import { run } from "../live/live.js";
import * as B from "./rebuild.js";
import * as O from "./operator.js";
import { bunchFile, readBunch, lattice } from "./openpmd.js";

const $ = (s) => document.querySelector(s), color = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), rest = () => new Promise((r) => setTimeout(r));
const LIT = [162, 236, 104];
function sized(c) { const r = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * r); if (c.width !== w) { c.width = w; c.height = w; } return c.getContext("2d"); }

// Centre the laser ---------------------------------------------------------------------------------------------------
// The magnet's hidden faults: moved [mm] and turned [mrad]; the first three are those of the measured comparison
const HIDDEN = [{ dx_mm: 0.7, dy_mm: -0.5, pitch_mrad: 1, yaw_mrad: -0.6 }, { dx_mm: -0.4, dy_mm: 0.9, pitch_mrad: -0.8, yaw_mrad: 0.5 }, { dx_mm: 0.2, dy_mm: 0.3, pitch_mrad: 2, yaw_mrad: 1.5 }];
const NOISE = 0.05, REACH = 5.5, SPOT = 3.75, WINDOW = 6, dice = B.random(7);
let hidden = 0, at = { x: 0, y: 0 }, beams = [null, null, null], turn = 0, busy = false, taken = 0;
const middle = (s) => [s.x, s.y].map((a) => a.reduce((p, q) => p + q, 0) / a.length);
async function shoot(p, I) { const r = await run({ charge_pC: 100, SolM_current: I, laser_x_mm: p.x, laser_y_mm: p.y }, { particles: 400, rough: true, misalignments: { SolM: HIDDEN[hidden] } }); return r.screens.YAG1; }

function drawGun() {
  const c = $("#gun"), g = sized(c), w = c.width, u = w / 2 / REACH; g.fillStyle = "#1b1410"; g.fillRect(0, 0, w, w); g.strokeStyle = "#5a4636"; g.lineWidth = w / 300; for (let r = 1; r < 8; r++) { g.beginPath(); g.arc(w / 2, w / 2, r * u, 0, 7); g.stroke(); }
  const x = w / 2 + at.x * u, y = w / 2 - at.y * u; g.fillStyle = "rgba(162,236,104,.62)"; g.beginPath(); g.arc(x, y, SPOT * u, 0, 7); g.fill(); g.strokeStyle = "#0c1a08"; g.lineWidth = w / 130; g.beginPath(); g.moveTo(x - 0.5 * u, y); g.lineTo(x + 0.5 * u, y); g.moveTo(x, y - 0.5 * u); g.lineTo(x, y + 0.5 * u); g.stroke();
}
function drawYag() {
  const c = $("#yag"), g = sized(c), w = c.width, u = w / 2 / WINDOW; g.fillStyle = "#060807"; g.fillRect(0, 0, w, w); const tint = ["#6ea2ff", "#a2ec68", "#ff7a68"], mid = [];
  beams.forEach((s, i) => { if (!s) return; g.fillStyle = tint[i]; g.globalAlpha = 0.4; const d = w / 220; for (let k = 0; k < s.x.length; k++) g.fillRect(w / 2 + s.x[k] * u - d / 2, w / 2 - s.y[k] * u - d / 2, d, d); g.globalAlpha = 1; mid.push([i, middle(s)]); });
  g.strokeStyle = "#fff"; g.lineWidth = w / 260; g.beginPath(); mid.forEach(([, m], k) => g[k ? "lineTo" : "moveTo"](w / 2 + m[0] * u, w / 2 - m[1] * u)); g.stroke(); for (const [i, m] of mid) { g.fillStyle = tint[i]; g.beginPath(); g.arc(w / 2 + m[0] * u, w / 2 - m[1] * u, w / 70, 0, 7); g.fill(); g.stroke(); }
}
function sayWalk() { if (beams.some((b) => !b)) return; const w = O.walk(beams.map(middle)); $("#walk").textContent = w < 0.1 ? `Centred: the beam moves only ${w.toFixed(2)} mm` : `The beam moves by ${w.toFixed(2)} mm. Aim for less than 0.10 mm`; }
async function look() { const mine = ++turn; for (let i = 0; i < 3; i++) { const s = await shoot(at, O.LOOK[i]); if (mine !== turn) return; beams[i] = s; drawYag(); } sayWalk(); }
let waiting = false; async function follow() { drawGun(); if (waiting || busy) return; waiting = true; let p; do { p = at; await look(); } while (p !== at); waiting = false; }
function place(e) { const r = $("#gun").getBoundingClientRect(), k = (v) => Math.max(-2, Math.min(2, v)); at = { x: k(((e.clientX - r.left) / r.width * 2 - 1) * REACH), y: k((1 - (e.clientY - r.top) / r.height * 2) * REACH) }; follow(); }
$("#gun").addEventListener("pointerdown", (e) => { if (busy) return; $("#gun").setPointerCapture(e.pointerId); place(e); });
$("#gun").addEventListener("pointermove", (e) => { if (!busy && $("#gun").hasPointerCapture(e.pointerId)) place(e); });
$("#gun").addEventListener("keydown", (e) => { const d = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key]; if (!d || busy) return; e.preventDefault(); at = { x: Math.max(-2, Math.min(2, at.x + d[0])), y: Math.max(-2, Math.min(2, at.y + d[1])) }; follow(); });
async function solve(way) {
  if (busy) return; busy = true; turn++; document.querySelectorAll("#centre button").forEach((b) => { b.disabled = true; }); const most = way === "straight" ? 6 : 12, g = way === "straight" ? O.straight() : O.learned(dice, { noise: NOISE }); let q = g.next().value; taken = 0; beams = [null, null, null];
  while (taken < most) { at = { x: q.x, y: q.y }; drawGun(); const s = await shoot(at, q.I), i = O.LOOK.indexOf(q.I); beams = beams.map((b, k) => (k === i ? s : null)); drawYag(); taken++; $("#walk").textContent = `Picture ${taken} of ${most}: laser at ${q.x.toFixed(1)}, ${q.y.toFixed(1)} mm, ${q.I} ampere`; q = g.next(middle(s).map((v) => v + NOISE * dice.n())).value; await new Promise((r) => setTimeout(r, 250)); }
  at = q.best; busy = false; beams = [null, null, null]; document.querySelectorAll("#centre button").forEach((b) => { b.disabled = false; }); await follow(); $("#told").textContent = `Found with ${most} pictures. Each reading was given an error of ${NOISE} mm, as a camera has.`;
}
document.querySelectorAll("[data-way]").forEach((b) => b.addEventListener("click", () => solve(b.dataset.way)));
$("#crooked").addEventListener("click", () => { hidden = (hidden + 1) % HIDDEN.length; at = { x: 0, y: 0 }; follow(); });

// Rebuild ------------------------------------------------------------------------------------------------------------
function paint(c, p) { c.width = c.height = B.PIX; const g = c.getContext("2d"), d = g.createImageData(B.PIX, B.PIX); let top = 0; for (const v of p) top = Math.max(top, v); for (let i = 0; i < p.length; i++) { const u = i % B.PIX, v = B.PIX - 1 - ((i / B.PIX) | 0), k = 4 * (v * B.PIX + u), f = Math.sqrt(p[i] / top); d.data[k] = 6 + f * (LIT[0] - 6) + f ** 4 * 80; d.data[k + 1] = 8 + f * (LIT[1] - 8) + f ** 4 * 19; d.data[k + 2] = 7 + f * (LIT[2] - 7) + f ** 4 * 120; d.data[k + 3] = 255; } g.putImageData(d, 0, 0); }
let bunch = null;
async function beam(uneven) { if (bunch?.uneven === uneven) return bunch; const knobs = { charge_pC: 1000, ...(uneven ? { laser_scale_x: 1.5, laser_scale_y: 0.7, laser_thin: 0.4 } : {}) }, r = await run(knobs, { particles: 4000 }); return (bunch = { uneven, r, energy: r.stats.YAG4.energy_mev }); }
const VIEWS = [["Direction against place, sideways", 0, 1], ["Direction against place, upwards", 2, 3], ["Seen from the front", 0, 2]];
$("#go").addEventListener("click", async () => {
  const say = $("#rebuild-say"), go = $("#go"); go.disabled = true; try {
    say.textContent = "Computing the beam from the gun to the screen YAG4"; const { r, energy } = await beam($("#uneven").checked), s = r.screens.YAG4, truth = [s.x, s.xp_mrad, s.y, s.yp_mrad], rnd = B.random(5), see = (b, m) => [b[0].map((v, i) => m[0] * v + m[1] * b[1][i]), b[2].map((v, i) => m[2] * v + m[3] * b[3][i])];
    const pairs = [[-5, -3], [-5, 3], [-3, 5], [-3, -1], [-1, 1], [-1, -5], [1, 3], [1, -3], [3, -5], [3, 1], [5, -1], [5, 5]], shots = pairs.map(([a, b]) => { const m = B.optics({ DQ1: a, DQ7: b }, "YAG5", energy); return { ...B.picture(...see(truth, m), 0.01, rnd), m }; });
    const box = $("#shots"); box.replaceChildren(...shots.map((q) => { const c = document.createElement("canvas"); paint(c, q.p); return c; }));
    const planes = $("#planes"), m7 = B.optics({ DQ1: 2, DQ7: -2 }, "YAG7", energy), views = [...VIEWS.map(([n, i, j]) => [n, (b) => [b[i], b[j]]]), ["A later screen, YAG7, never shown to it", (b) => see(b, m7)]]; planes.replaceChildren(); planes.hidden = false;
    const row = (cls, first, cells) => { const d = document.createElement("div"); d.className = `row ${cls}`; const t = document.createElement("span"); t.textContent = first; d.append(t, ...cells); planes.append(d); return cells; }, word = (t) => { const e = document.createElement("span"); e.textContent = t; return e; };
    row("top", "", [word("True beam"), word("First guess, from sizes"), word("Rebuilt")]); const cells = views.map(([n]) => row("", n, [0, 1, 2].map(() => document.createElement("canvas")))), like = views.map(([, f], i) => { const c = B.picture(...f(truth)); paint(cells[i][0], c.p); return c; });
    const net = new B.Rebuild(shots, { seed: 2 }), z = new Float64Array(16000).map(() => net.rnd.n()), show = (k) => views.map(([, f], i) => { const p = B.picture(...f(net.beam(z)), 0, null, like[i].w).p; paint(cells[i][k], p); return B.same(p, like[i].p); }); const w = net.w.slice(); net.w.fill(0); const first = show(1); net.w.set(w);
    const steps = 400; let last = performance.now(); for (let k = 0; k < steps; k++) { net.train(); if (performance.now() - last > 120) { show(2); say.textContent = `Learning, ${Math.round((100 * k) / steps)} percent`; await rest(); last = performance.now(); } }
    const learnt = net.w.slice(); net.w.fill(0); const g = B.numbers(...net.beam(z), energy); net.w.set(learnt);
    const end = show(2), v = B.numbers(...net.beam(z), energy), t = B.numbers(...truth, energy), pc = (a) => `${Math.round(100 * a)} percent`; say.textContent = `At the later screen the rebuilt beam shares ${pc(end[3])} of its light with the true one; the first guess shares ${pc(first[3])}. Emittance sideways: truly ${t.x.emittance.toFixed(2)}, first guess ${g.x.emittance.toFixed(2)}, rebuilt ${v.x.emittance.toFixed(2)} mm mrad.`;
  } catch (e) { say.textContent = `This did not work: ${e.message}`; } go.disabled = false;
});

// Files --------------------------------------------------------------------------------------------------------------
function save(name, data, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
const told = (t) => { $("#files-say").textContent = t; };
document.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", async () => { told("Computing the bunch"); try { const { r } = await beam($("#uneven").checked), n = b.dataset.save, s = r.screens[n], z_m = { YAG4: 11.37285, YAG7: 17.7927 }[n]; const u = bunchFile({ x: s.x, y: s.y, xp: s.xp_mrad, yp: s.yp_mrad, t_ps: s.t_ps, k_kev: s.k_kev }, { charge_pC: r.stats[n].charge_pc, z_m, name: n }); save(`bunch-${n}.h5`, u, "application/x-hdf5"); told(`Saved ${s.x.length} macroparticles at ${n}, ${Math.round(u.length / 1000)} kB. Simulated by our own tracker, not measured.`); } catch (e) { told(e.message); } }));
$("#pals").addEventListener("click", async () => { try { const { energy } = await beam($("#uneven").checked); save("behind-YAG4.pals.yaml", lattice({}, energy), "text/yaml"); told("Saved the magnets behind YAG4 at the start setting, all quadrupoles off."); } catch (e) { told(e.message); } });
$("#open").addEventListener("change", async (e) => { const f = e.target.files[0]; if (!f) return; try { const q = readBunch(await f.arrayBuffer()), box = $("#opened"), c = document.createElement("canvas"), mm = (a) => a.map((v) => v * 1000); paint(c, B.picture(mm(q.x), mm(q.y)).p); box.replaceChildren(c); box.hidden = false; const sd = (a) => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); }; told(`${f.name}: ${q.x.length} particles (${q.species}), ${(q.charge * 1e12).toFixed(0)} pC, ${(sd(q.x) * 1000).toFixed(3)} mm wide and ${(sd(q.y) * 1000).toFixed(3)} mm high (rms).`); } catch (err) { $("#opened").hidden = true; told(err.message); } e.target.value = ""; });

addEventListener("resize", () => { drawGun(); drawYag(); }); follow();
