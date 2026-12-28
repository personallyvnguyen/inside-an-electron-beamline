// Riding along with the bunch: play, stop, the speed, from where one looks, and a sentence at each part with the numbers
// before and after it. `ride()` moves the scene of beam3d.js, `controls()` and `graph()` draw what belongs to it into any
// element of a page (ride.css). How to call it: README.md beside this file.

import { Clock } from "../clock.js";

const C = 299792458, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// [its name, metres a second in the scene]
export const SPEEDS = [["Very slow", 0.12], ["Slow", 0.45], ["Normal", 1.4], ["Fast", 5]];
// Where the camera is: x is from the bunch along the line; az, el [degrees], d [m], fov as in the scene's camera()
export const VIEWS = {
  side: ["From the side", { x: 0.03, az: 14, el: 17, d: 0.52, fov: 38 }], behind: ["From behind", { x: 0.1, az: -62, el: 17, d: 0.5, fov: 44 }],
  inside: ["From inside the pipe", { x: 0.12, az: -90, el: 0.5, d: 0.3, fov: 66 }], still: ["Stand still", null],
};
// At the screen in the beam one looks at its plate
const PLATE = { x: 0, az: 76, el: 7, d: 0.36, fov: 38 };
const n2 = (v) => Math.abs(v).toFixed(2), n1 = (v) => v.toFixed(1);
export function slower(speed) { const n = C / speed, [k, w] = n >= 1e9 ? [1e9, "billion"] : [1e6, "million"], v = n / k; return `${v < 10 ? Number(v.toPrecision(2)) : Number(v.toPrecision(2)).toFixed(0)} ${w} times slower than in reality`; }

// `scene`: of beam3d.js. options: `strength(name)`: 0 where a part is off in this run; `before()`: called before it plays or
// takes the camera; `story(z)`: what to say at each place, else the sentences below; `calm`: no glides of the camera, it jumps
export function ride(scene, options = {}) {
  const s = scene, parts = s.index.elements.filter((e) => e.width_m).sort((a, b) => a.z_m - b.z_m), hear = [], strength = options.strength || (() => 1), last = s.index.elements.filter((e) => e.kind === "screen").sort((a, b) => a.z_m - b.z_m).pop();
  const r = { speed: 1.4, slow: true, view: "still", playing: false, ended: false, part: null, now: 1.4 };
  let base = null, put = null, off = { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }, said = null, told = "";
  const tell = () => { for (const f of hear) f(r); }, end = () => (s.inserted ? s.index.elements.find((e) => e.name === s.inserted) : last).z_m, reach = (e) => e.name === "SolBF" ? 0.05 : e.width_m / 2;
  r.on = (f) => { hear.push(f); f(r); return r; };
  r.play = () => { options.before?.(); if (r.ended || s.z >= end() - 0.01) s.at(-0.1); if (!s.inserted) s.screen(last.name); r.ended = false; r.playing = true; pace(); s.play(r.now); tell(); return r; };
  r.stop = () => { r.playing = false; s.pause(); tell(); return r; };
  r.faster = (v) => { r.speed = clamp(v, 0.03, 10); tell(); return r; };
  r.slowing = (on) => { r.slow = on; tell(); return r; };
  r.go = (z) => { r.stop(); r.ended = false; s.at(clamp(z, 0, end() + 0.02)); s.start(); return r; };
  r.step = (m) => r.go(s.z + m);
  r.look = (view) => { options.before?.(); const was = s._held(); s.turned = { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }; off = { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }; r.view = view; s.fly = null; const h = s.halo.position; base = view === "still" ? null : { x: was.x - h.x, y: was.y - h.y, z: was.z - h.z, az: was.az, el: was.el, d: was.d, fov: was.fov }; s.look(was); put = s.view; s.start(); tell(); return r; };

  // The time [ns] after the laser flash at which the bunch is at `z`, from the run's own energy along the line
  let clock = null, set = 0;
  r.ns = (z = s.z) => { if (!s.way) return 0; if (!clock || set !== s.stamp) { clock = new Clock({ z: s.way.z, energy_mev: s.way.energy_mev }); set = s.stamp; } return clock.at(z); };
  // The part the bunch is in, or next to
  r.at = (z = s.z) => { let best = null, near = 9; for (const e of parts) { const d = Math.abs(e.z_m - z) - reach(e) - (e.kind === "screen" ? 0.02 : 0); if (d < near && d < 0.05) { near = d; best = e; } } return best; };
  function pace() {
    let k = 1; if (r.slow) for (const e of parts) if (e.kind === "screen" || strength(e.name)) k = Math.min(k, 1 - 0.68 * (1 - step(reach(e) + 0.03, reach(e) + 0.28, Math.abs(e.z_m - s.z))));
    r.now = r.speed * k; if (r.playing) s.speed = r.now;
  }
  // What a part does to the bunch, in one sentence, from the run's own numbers just before and just after it
  const drift = (key, z) => { const a = Math.max(0, z - 0.05), b = Math.min(end(), z + 0.05); return (s.numbers(b)[key] - s.numbers(a)[key]) / (b - a); };
  const turns = (a, b) => { const w = (v) => Math.abs(v) < 0.05 ? "it kept its size" : `it ${v > 0 ? "grew" : "shrank"} by ${n2(v)} mm in each metre`, x = (v) => Math.abs(v) < 0.05 ? "it keeps its size" : `it ${v > 0 ? "grows" : "shrinks"} by ${n2(v)} mm in each metre`; return `Before it ${w(a).slice(3)}, now it ${x(b).slice(3)}`; };
  r.says = (e) => {
    const z0 = Math.max(0, e.z_m - reach(e) - 0.02), z1 = Math.min(end(), e.z_m + reach(e) + 0.02), a = s.numbers(z0), b = s.numbers(z1), on = e.kind === "screen" || strength(e.name), all = { part: e, before: a, after: b };
    if (e.kind === "screen") { const x = Math.abs(b.x_mm) > 0.05 ? `, ${n1(Math.abs(b.x_mm))} mm to the ${b.x_mm < 0 ? "left" : "right"}` : ""; return { ...all, before: null, text: s.inserted === e.name ? `The bunch hits the plate of ${e.name}, and the plate glows where the electrons arrive: ${n2(b.rms_x_mm)} mm wide and ${n2(b.rms_y_mm)} mm high (rms)${x}.` : `The plate of ${e.name} hangs above the beam, so the bunch flies on. It is ${n2(b.rms_x_mm)} mm wide here (rms).` }; }
    if (!on) return { ...all, text: `${e.name} is off or very weak in this run. The bunch flies through it as if it were not there.` };
    if (e.name === "Gun") return { ...all, before: null, text: `The electric field of the gun pulls the electrons off the plate and brings them to ${n1(b.energy_mev)} MeV, nearly the speed of light.` };
    if (e.kind === "cavity") return { ...all, text: `The radio wave in ${e.name} pushes the bunch forward: from ${n1(a.energy_mev)} to ${n1(b.energy_mev)} MeV.` };
    if (e.name === "SolBF") return { ...all, before: null, text: "This pair of coils round the plate holds the electrons together from the very start." };
    if (e.kind === "solenoid") return { ...all, text: `The coil ${e.name} makes the electrons circle and turns them inwards. ${turns(drift("rms_x_mm", z0), drift("rms_x_mm", z1 + 0.05))}.` };
    if (e.kind === "corrector") { const v = drift("x_mm", z1 + 0.05) - drift("x_mm", z0); return { ...all, text: Math.abs(v) < 0.02 ? `${e.name} hardly pushes the bunch in this run.` : `${e.name} pushes the whole bunch to the ${v < 0 ? "left" : "right"}: ${n2(v)} mm for every metre it flies on.` }; }
    const x = drift("rms_x_mm", z1 + 0.05) - drift("rms_x_mm", z0), y = drift("rms_y_mm", z1 + 0.05) - drift("rms_y_mm", z0); return { ...all, text: Math.abs(x) + Math.abs(y) < 0.04 ? `${e.name} hardly changes the bunch in this run.` : `The four poles of ${e.name} press the bunch together ${x < y ? "from the sides" : "from above and below"} and let it widen ${x < y ? "upwards and downwards" : "to the sides"}.` };
  };

  s.on("frame", (dt) => {
    // somebody else has sent the camera elsewhere: it is theirs
    if (base && s.fly) { base = null; r.view = "still"; tell(); }
    pace();
    if (r.playing && s.z >= end() + (s.stops ? 0.12 : 0)) { r.playing = false; r.ended = true; s.pause(); tell(); }
    if (base) {
      if (s.view !== put) { const v = s.view, p = put; off.az += v.az - p.az; off.el += v.el - p.el; off.d *= v.d / p.d; for (const k of ["x", "y", "z"]) off[k] += v[k] - p[k]; }
      const to = r.view !== "inside" && s.z > end() - 0.13 ? PLATE : VIEWS[r.view][1], k = options.calm ? 1 : 1 - Math.exp(-dt * 3.2), h = s.halo.position, x = r.view === "inside" ? clamp(s.z, 0, 17.6) : clamp(s.z, 0, 17.8), turn = ((to.az - base.az + 180) % 360 + 360) % 360 - 180;
      base.az += turn * k; for (const n of ["x", "el", "fov"]) base[n] += (to[n] - base[n]) * k; base.d *= (to.d / base.d) ** k; for (const n of ["y", "z"]) base[n] *= 1 - k;
      // inside the pipe it looks from behind the bunch, but never from behind the plate it starts from
      const d = r.view === "inside" ? Math.min(base.d, Math.max(0.03, x + base.x - 0.004)) : base.d, mid = r.view === "inside" ? 0.35 : 1;
      const v = { x: x + base.x + off.x, y: h.y * mid + base.y + off.y, z: h.z * mid + base.z + off.z, az: base.az + off.az, el: base.el + off.el, d: d * off.d, fov: base.fov };
      if (!put || Object.keys(v).some((q) => Math.abs(v[q] - s.view[q]) > 1e-7)) s.look(v); put = s.view;
    }
    // a page with ../happens.js gives its words for each place: `story(z)`: {title, text, rows}, the same object while they stay
    if (options.story) { const t = options.story(s.z); if (t !== told) { told = t; r.part = r.at(); r.said = t; tell(); } return; }
    const e = r.ended ? s.index.elements.find((q) => q.z_m === end()) : r.at(), key = `${e?.name} ${s.stamp} ${s.inserted}`; if (key !== told) { told = key; r.part = e; said = e && s.way ? r.says(e) : null; r.said = said; tell(); }
  });
  pace(); return r;
}

const el = (tag, more = {}, ...inside) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(more)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...inside); return e; };
// The controls, into `to`: `play` false leaves out play and the steps, where a page has its own
export function controls(to, r, { play = true } = {}) {
  const press = (b, on) => b.setAttribute("aria-pressed", String(Boolean(on))), row = (name, ...inside) => el("div", { className: "ride-row", role: "group", "aria-label": name }, el("span", { className: "ride-name", textContent: name }), ...inside);
  const views = Object.entries(VIEWS).map(([k, [name]]) => { const b = el("button", { type: "button", textContent: name }); b.addEventListener("click", () => r.look(k)); return [k, b]; }), speeds = SPEEDS.map(([name, v]) => { const b = el("button", { type: "button", textContent: name }); b.addEventListener("click", () => r.faster(v)); return [v, b]; });
  const fine = el("input", { type: "range", min: Math.log(0.03), max: Math.log(10), step: 0.01, "aria-label": "Speed of the flight" }), how = el("span", { className: "ride-how" }), slow = el("input", { type: "checkbox" }); fine.addEventListener("input", () => r.faster(Math.exp(Number(fine.value)))); slow.addEventListener("change", () => r.slowing(slow.checked));
  const go = el("button", { type: "button", className: "ride-go" }); go.addEventListener("click", () => r.playing ? r.stop() : r.play()); const by = (m, t, l) => { const b = el("button", { type: "button", textContent: t, "aria-label": l }); b.addEventListener("click", () => r.step(m)); return b; };
  to.classList.add("ride"); to.append(...(play ? [row("Flight", go, by(-0.05, "5 cm back", "One step back, 5 centimetres"), by(0.05, "5 cm on", "One step on, 5 centimetres"))] : []), row("Follow the beam", ...views.map((v) => v[1])), row("Speed", ...speeds.map((v) => v[1]), fine), el("div", { className: "ride-row" }, el("label", {}, slow, " Slow down at each part"), how));
  let was = ""; const say = () => { const t = r.playing ? `Now about ${slower(r.now)}` : `It plays about ${slower(r.speed)}`; if (t !== was) how.textContent = was = t; }; setInterval(say, 200);
  r.on(() => { for (const [k, b] of views) press(b, r.view === k); for (const [v, b] of speeds) press(b, Math.abs(r.speed / v - 1) < 0.01); fine.value = Math.log(r.speed); fine.setAttribute("aria-valuetext", slower(r.speed)); slow.checked = r.slow; go.textContent = r.playing ? "Stop" : r.ended ? "Play again" : "Play"; say(); });
}
// What happens to the bunch now, into `to`
export function teller(to, r) {
  const line = (name, n) => n ? [el("span", { textContent: name }), ...[n1(n.energy_mev) + " MeV", `${n2(n.rms_x_mm)} mm wide`, `${n2(n.rms_y_mm)} mm high`].map((t) => el("b", { textContent: t }))] : [];
  to.classList.add("ride-now"); r.on(() => { const q = r.said; to.hidden = !q; if (!q) return; to.replaceChildren(...(q.title ? [el("h2", { textContent: q.title })] : []), el("p", { textContent: q.text }), ...(q.rows ? [el("div", { className: "ride-rows" }, ...q.rows.map(([n, a, b, u]) => el("span", {}, `${n} `, el("b", { textContent: a === b ? `${a} ${u}` : `${a} to ${b} ${u}` }))))] : []), ...(q.before ? [el("div", { className: "ride-numbers" }, ...line("Before", q.before), ...line("After", q.after))] : [])); });
}
// How wide and how high the bunch is along the line, with a mark that goes with it; `end` [m]: where the line ends
export function graph(to, r, scene, end = 17.79) {
  let w = 0, h = 0, place = ""; const s = scene, c = el("canvas"), mark = el("i"), what = el("p", {}, el("span", { className: "w", textContent: "wide" }), " ", el("span", { className: "h", textContent: "high" }), " ", el("span", { className: "most" })); to.classList.add("ride-graph"); to.setAttribute("role", "img"); to.setAttribute("aria-label", "How wide and how high the bunch is along the machine"); to.append(c, mark, what); let drawn = "";
  // its size is asked for only when it changed: asking in each frame makes the browser lay out the page each time
  const size = () => { w = c.clientWidth; h = c.clientHeight; }; new ResizeObserver(size).observe(c); size();
  s.on("frame", () => {
    const key = `${s.stamp} ${w} ${h} ${document.documentElement.dataset.mode}`; if (!s.way || !w) return;
    const to_ = `translateX(${(Direction.place(clamp(s.z / end, 0, 1)) * w).toFixed(1)}px)`; if (to_ !== place) mark.style.transform = place = to_; if (key === drawn) return; drawn = key;
    const q = Math.min(2, devicePixelRatio || 1), g = c.getContext("2d"), way = s.way, style = getComputedStyle(to); let most = 0; for (const k of ["rms_x_mm", "rms_y_mm"]) for (const v of way[k]) most = Math.max(most, v); most = Math.ceil(most * 2) / 2; c.width = w * q; c.height = h * q; g.scale(q, q);
    g.strokeStyle = style.getPropertyValue("--edge"); g.globalAlpha = 0.6; g.beginPath(); g.moveTo(0, h - 0.5); g.lineTo(w, h - 0.5); g.stroke(); g.globalAlpha = 1; g.lineWidth = 2;
    for (const [k, col] of [["rms_y_mm", "--ride-high"], ["rms_x_mm", "--ride-wide"]]) { g.strokeStyle = style.getPropertyValue(col); g.beginPath(); way.z.forEach((z, i) => { const y = h - 1 - way[k][i] / most * (h - 4); i ? g.lineTo(z / end * w, y) : g.moveTo(z / end * w, y); }); g.stroke(); }
    what.lastChild.textContent = `(rms), up to ${most} mm`;
  });
}
