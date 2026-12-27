// How common good settings are: the curve, the map of settings, and the numbers in the text, from data.json (made by the study's web.py).
const NS = "http://www.w3.org/2000/svg";
const el = (name, attrs = {}, text) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
};
const many = n => n < 1e4 ? String(Math.round(n / (n < 1e3 ? 1 : 100)) * (n < 1e3 ? 1 : 100)).replace(/\B(?=(\d{3})+$)/g, ",") : n < 1e6 ? `${two(n / 1e3)},000` : n < 1e9 ? `${two(n / 1e6)} million` : n < 1e12 ? `${two(n / 1e9)} billion` : `${two(n / 1e12)} trillion`;
const two = x => String(+x.toPrecision(2));
export const oneIn = share => `one in ${many(1 / share)}`;

const coil = "Focusing coil", names = {
  laser_sigma_mm: "Size of the laser spot", laser_length_ps: "Length of the laser flash", laser_rise_ps: "How sharply the flash begins", laser_x_mm: "Laser spot, sideways", laser_y_mm: "Laser spot, up and down",
  Gun_phid: "Timing of the gun's wave", Gun_P_actual: "Power of the gun", SolBF_current: `${coil} at the gun, SolBF`, SolM_current: `${coil} behind the gun, SolM`, SolL1_current: `${coil} at tank 1, SolL1`,
  SolL2_current: `${coil} at tank 2, SolL2`, SolL4_current: `${coil} at tank 4, SolL4`, L1_phid: "Timing of tank 1", L2_phid: "Timing of tank 2", charge_pC: "Charge of the bunch", work_function_eV: "Work function of the cathode",
  gun_pitch_mrad: "Tilt of the gun, up", gun_yaw_mrad: "Tilt of the gun, sideways", laser_scale_x: "Laser spot, wider", laser_scale_y: "Laser spot, taller",
};
export const called = k => names[k] ?? k.replace(/^L(\d)_P_actual$/, "Power of tank $1").replace(/^(DQ\d+)_K1$/, "Four-pole magnet $1").replace(/^(DT\d+|ET2)_strength_x$/, "Steering magnet $1, sideways").replace(/^(DT\d+|ET2)_strength_y$/, "Steering magnet $1, up and down");

/** How many settings of `way` give a spot under each size: a line with its uncertainty, both axes in factors of ten */
export function curve(box, data, ways = ["centred", "all"]) {
  const W = box.clientWidth > 620 ? 860 : 390, small = W < 500, H = small ? 420 : 440, L = small ? 92 : 128, R = small ? 14 : 150, T = 34, B = 62;
  const sizes = [10, 5, 3, 2, 1, .7, .5, .3, .2, .15, .1, .07, .05], svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-labelledby": "odds-says" });
  const least = Math.min(...ways.flatMap(w => Object.values(data.ways[w].shares).map(s => s[1] || s[0]))), low = 10 ** Math.floor(Math.log10(least));
  const x = v => L + (W - L - R) * (1 - Math.log10(v / .05) / Math.log10(10 / .05)), y = s => T + (H - T - B) * Math.log10(Math.max(s, low)) / Math.log10(low);
  for (let e = 0; 10 ** -e >= low * .99; e += small ? 3 : 1) {
    svg.append(el("line", { class: "grid", x1: L, x2: W - R, y1: y(10 ** -e), y2: y(10 ** -e) }));
    if (e % 3 === 0) svg.append(el("text", { x: L - 10, y: y(10 ** -e) + 5, "text-anchor": "end" }, e ? `1 in ${many(10 ** e)}` : "all"));
  }
  for (const v of small ? [10, 1, .1] : [10, 3, 1, .3, .1]) svg.append(el("text", { x: x(v), y: H - B + 24, "text-anchor": "middle" }, `${v} mm`));
  svg.append(el("text", { x: L + (W - L - R) / 2, y: H - 10, "text-anchor": "middle" }, small ? "size of the spot, smaller to the right" : "size of the spot on the last screen, smaller to the right"));
  for (const w of ways) {
    const s = data.ways[w].shares, on = sizes.filter(v => s[v]), up = on.map(v => `${x(v)} ${y(s[v][2])}`), down = on.map(v => `${x(v)} ${y(s[v][1] || low)}`).reverse();
    svg.append(el("path", { class: `band ${w}`, d: `M${[...up, ...down].join("L")}Z` }), el("path", { class: `line ${w}`, d: `M${on.map(v => `${x(v)} ${y(s[v][0])}`).join("L")}` }));
    const last = on.at(-1), words = { all: ["every setting", "at random"], centred: ["beam already", "in the middle"], charge: ["any charge"] }[w];
    if (!small) words.forEach((t, i) => svg.append(el("text", { class: "who", x: x(last) + 12, y: y(s[last][0]) + 5 + i * 19 }, t)));
  }
  for (const [v, t] of [[data.best.today, "today"], [data.best.best, "our best"]]) svg.append(el("line", { class: "mark", x1: x(v), x2: x(v), y1: T, y2: H - B }), el("text", { class: "who", x: x(v), y: T - 12, "text-anchor": "middle" }, t));
  box.replaceChildren(svg);
}

/** Where along each setting's range the good ones lie: a row a setting, darker where good ones are more common than by chance */
export function map(box, data, way, goal) {
  const l = data.ways[way].leads[goal], range = Object.fromEntries(data.ways[way].knobs.map(k => [k[0], k]));
  box.replaceChildren(...l.order.slice(0, 10).map((k, i) => {
    const row = document.createElement("li"), name = document.createElement("span"), cells = document.createElement("span"), [, a, b] = range[k], best = l.rows[i].indexOf(Math.max(...l.rows[i])), n = l.rows[i].length;
    name.textContent = called(k); cells.className = "cells"; cells.setAttribute("role", "img");
    const at = j => +(a + (b - a) * j / n).toPrecision(3);
    cells.setAttribute("aria-label", `Good settings are most common from ${at(best)} to ${at(best + 1)}, ${l.rows[i][best]} times as often as by chance`);
    l.rows[i].forEach((v, j) => { const c = document.createElement("i"); c.style.setProperty("--on", Math.min(v / 4, 1).toFixed(2)); c.title = `${at(j)} to ${at(j + 1)}: ${v} times as often as by chance`; cells.append(c); });
    const from = document.createElement("small"), to = document.createElement("small"); from.textContent = a; to.textContent = b; row.append(name, from, cells, to); return row;
  }));
}
