// The beamline in three dimensions, cut open, with a stored run's own macroparticles flying through it. How to call it:
// README.md beside this file. The shapes are in parts.js, the three.js that is used is in three.js (its own licence).
//
// What is a run's: every point's place across the beam at each screen, and along the way the bunch's size, its place and
// its energy (the envelope). Between two screens a point goes from its place in the one to its place in the other, and
// all together are held at the envelope's size. What is not to scale, and `real(true)` puts back: the beam's cross
// section, `WIDER` times, and the bunch's length, `LONGER` times, against the machine's length.
import * as T from "./three.js";
import { color } from "./properties.js";
import { FLOOR, OUT, crystal, machine, materials } from "./parts.js";

export const WIDER = 4, LONGER = 30;
export const PLOT = 0.1;
const RAD = Math.PI / 180, HERE = new URL(".", import.meta.url);
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (t) => t * t * (3 - 2 * t);

const QUAD_V = "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const LOOKS = {
  dark: { room: 0x141210, floor: 0x5b605c, wall: 0x8f8c84, key: 0.85, fill: 0.26, env: 0.55, exposure: 1.0, bloom: 0.9, cover: 0, mark: "#b8ae9f" },
  light: { room: 0xe3e7ea, floor: 0xb9c0bb, wall: 0xeceae4, key: 2.3, fill: 1.15, env: 0.95, exposure: 0.82, bloom: 0.35, cover: 0.75, mark: "#39424a" },
};

let can; // asked once: a drawing context costs time
export function possible() {
  if (can !== undefined) return can;
  try {
    const g = document.createElement("canvas").getContext("webgl2"); can = Boolean(g && (g.getExtension("EXT_color_buffer_float") || g.getExtension("EXT_color_buffer_half_float"))); g?.getExtension("WEBGL_lose_context")?.loseContext(); return can;
  } catch { return false; }
}

// The index gives of a corrector and a quadrupole the place where it begins (the lattice's `elemedge`), of every other
// part its middle: here all have their middle (`z_is` "middle": they have it already)
function middles(index) {
  if (index.z_is === "middle") return index;
  return { ...index, elements: index.elements.map((e) => e.kind === "corrector" || e.kind === "quadrupole" ? { ...e, z_m: e.z_m + e.width_m / 2 } : e) };
}

// Work in small pieces, so that the page answers while the scene is made: `await rest()` pauses when `ms` are used up.
// `quiet` does one piece after each picture of the page, for a scene nobody waits for yet
function pace(quiet, ms = quiet ? 6 : 12) {
  let t0 = performance.now(); const line = new MessageChannel(), waiting = []; line.port1.onmessage = () => waiting.shift()();
  const pause = quiet ? () => new Promise((ok) => { requestAnimationFrame(() => setTimeout(ok)); setTimeout(ok, 150); }) : () => new Promise((ok) => { waiting.push(ok); line.port2.postMessage(0); });
  let now = null; return (must) => { if (!must && !now && performance.now() - t0 < ms) return; return now ||= pause().then(() => { t0 = performance.now(); now = null; }); };
}

// The runs' index and the shapes' field lines are loaded once for a page
export async function open(canvas, options = {}) {
  const draws = () => new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: Boolean(options.keep) });
  // a drawing context takes the page some 20 ms: the scene nobody waits for asks its own whether it can draw, not one more
  let r = null; if (options.quiet && can === undefined) { r = draws(); can = r.extensions.has("EXT_color_buffer_float") || r.extensions.has("EXT_color_buffer_half_float"); }
  if (!possible()) { r?.dispose(); throw new Error("this browser has no WebGL 2"); }
  // the shapes are asked for beside the field lines, not after them
  const rest = pace(options.quiet); await rest(true);
  const index = middles(options.index), M = materials(), small = Math.min(screen.width, screen.height) < 600 || (navigator.deviceMemory || 8) < 4;
  // `real`: the machine and its bunker with light computed ahead of time (hall.js); "light" or a weak device takes the smaller files
  const shapes = options.real ? import("./hall.js").then((h) => h.baked(index, { light: options.real === "light" || (options.real !== "full" && small), first: options.first, progress: options.progress })) : machine(index, M, rest);
  const [fields, m] = await Promise.all([fetch(new URL("fields.json", HERE)).then((r) => r.json()), shapes]);
  await rest(); const s = new Beam3D(canvas, index, fields, options, M, m, rest, r || draws()); await s._make(rest); return s;
}

class Beam3D {
  constructor(canvas, index, fields, options, M, m, rest, r) {
    Object.assign(this, { canvas, index, fields, options, z: 0, mode: "dark", inserted: null, turned: { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }, opened: 1, listeners: {}, wide: WIDER, long: LONGER, light: 1, power: 1, running: false, shift: 0, dirty: true });
    this.renderer = r;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace;
    const small = Math.min(screen.width, screen.height) < 600;
    this.ratio = options.ratio || Math.min(devicePixelRatio || 1, small ? 1.75 : 1.5); this.blur = options.real ? false : options.blur ?? !small; this.baked = Boolean(options.real);
    this.rtl = options.direction ? options.direction === "rtl" : Direction.rtl; this.mirrored = this.baked !== this.rtl; this.hand = this.mirrored ? -1 : 1;
    this.scene = new T.Scene(); this.scene.fog = new T.Fog(0, 10, 40); this.scene.background = new T.Color();
    this.eye = new T.PerspectiveCamera(34, 1, 0.03, 80);
    this.M = M; this.machine = m; r.localClippingEnabled = true; this.scene.add(m.all); this._together();
    this.home = {}; for (const [n, g] of m.parts) if (g.userData.plate) { g.userData.plate.position.y = OUT; this.home[n] = OUT; }
    this.rest = rest;
  }
  async _make(rest) {
    const { canvas, options } = this;
    await rest(true); await (this.baked ? this._bunker(this.index, this.M) : this._hall()); await rest(); this._beam(); await this._lines(); this._post(); for (const o of [this.points, this.spots, this.tube, ...this.lines.values()]) o.scale.z = this.hand; await rest();
    this.view = { x: 8.9, y: -0.1, z: 0, az: 0, el: 12, d: 20, fov: 34 };
    this.theme(options.mode || "dark"); this._hands();
    if (!options.direction) document.addEventListener("beam-direction", this.turned_round = (e) => this.direction(e.detail));
    this.watch = new ResizeObserver(() => this.size()); this.watch.observe(canvas.parentElement || canvas); this.size(); this.sight = new IntersectionObserver((es) => { this.away = !es[es.length - 1].isIntersecting; if (!this.away) this.dirty = true; }, { rootMargin: "60px" }); this.sight.observe(canvas);
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.emit("lost"); });
  }

  // Which way the beam flies on the picture ("rtl" or "ltr"; ../direction.js): the choice of all pages, unless a page gave its
  // own `direction`. The baked room can be seen only from its aisle, where it flies from right to left, the simple drawing from
  // the other side: for the other direction the picture is shown mirrored. It is turned round when it is laid on the canvas;
  // project(), pick(), slide() and turn() know of it, so a page need not. The beam, its fields and the plots are turned round
  // beforehand (`hand`), so that only the hardware is mirrored
  direction(id) {
    this.rtl = id === "rtl"; this.mirrored = this.baked !== this.rtl; this.hand = this.mirrored ? -1 : 1;
    if (!this.lines) return this;
    for (const o of [this.points, this.spots, this.tube, ...this.lines.values()]) o.scale.z = this.hand;
    this.pEnd.material.uniforms.hand.value = this.hand; this.stamp = (this.stamp || 0) + 1; this.dirty = true;
    this._rule(this.tone.mark); if (this.plotted) this.space(this.plotted, 1); this.emit("direction", id); return this.at(this.z);
  }

  on(name, f) { (this.listeners[name] ||= []).push(f); return this; }
  emit(name, ...x) { for (const f of this.listeners[name] || []) f(...x); }

  // --- what is shown

  // `beam`: what Runs.beam() gives, or the same as plain arrays: {z1, z2: {z, rms_x_mm, rms_y_mm, x_mm, y_mm,
  // energy_mev}, screens: {name: {x, y [mm], and if there t [ps], K [MeV]}}}
  show(beam) {
    // the bunch's rms length [mm]: the run's where it is stored, else that of a bunch of 2,000 pC, or what the page said
    const ps = beam.z2?.length_ps || beam.z1?.length_ps; this.length_mm = ps ? ps[ps.length - 1] * 0.299792458 : beam.length_mm || 0.59;
    const zones = [beam.z1, beam.z2].filter(Boolean), keys = ["z", "rms_x_mm", "rms_y_mm", "x_mm", "y_mm", "energy_mev"];
    this.way = Object.fromEntries(keys.map((k) => [k, Float32Array.from(zones.flatMap((z) => Array.from(z[k])))]));
    const where = Object.fromEntries(this.index.elements.map((e) => [e.name, e.z_m])), got = Object.entries(beam.screens).filter(([n, s]) => where[n] !== undefined && s.x.length > 9).sort((a, b) => where[a[0]] - where[b[0]]);
    // a macroparticle keeps its number (id) where the run gives one: only those that are at every screen are drawn
    if (got[0][1].id && got.some(([, s]) => s.id.length !== got[0][1].id.length || s.id.some((v, i) => v !== got[0][1].id[i]))) {
      const last = got.map(([, s]) => new Set(s.id)), all = Array.from(got[0][1].id).filter((k) => last.every((q) => q.has(k)));
      if (all.length > 49) for (const g of got) { const at = new Map(Array.from(g[1].id, (k, i) => [k, i])), pick = all.map((k) => at.get(k)); g[1] = Object.fromEntries(Object.entries(g[1]).map(([k, v]) => [k, Float32Array.from(pick, (i) => v[i])])); }
    }
    const n = this.count = Math.min(...got.map(([, s]) => s.x.length)); this.full = Boolean(got[0][1].k_kev);
    const unit = (a) => { let m = 0, q = 0; for (let i = 0; i < n; i++) m += a[i] / n; for (let i = 0; i < n; i++) q += (a[i] - m) ** 2 / n; q = Math.sqrt(q) || 1; const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (a[i] - m) / q; return o; };
    this.stops = got.map(([name, s]) => ({ name, z: where[name], raw: s, x: unit(s.x), y: unit(s.y) }));
    this.steps = this.stops.slice(1).map((b, i) => {
      const a = this.stops[i], angle = (u, v) => { let c = 0; for (let k = 0; k < n; k++) c += u[k] * v[k] / n; return Math.min(Math.acos(clamp(c, -1, 1)), 0.94 * Math.PI); };
      return { a, b, ax: angle(a.x, b.x), ay: angle(a.y, b.y) };
    });
    // the place along the bunch: the run's arrival times where they are stored, else the laser pulse's even length
    const t = got[0][1].t || got[0][1].t_ps, s = this.along = t ? unit(t).map((v) => -v) : Float32Array.from({ length: n }, (_, i) => (((i * 0.754877666 + 0.37) % 1) * 2 - 1) * Math.sqrt(3));
    let lo = 0, hi = 0; for (const v of s) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    this.span = [lo, hi]; this.stamp = (this.stamp || 0) + 1; this.points.material.uniforms.own.value = 0;
    this.shade(this.by || "place");
    for (const x of this.stops) for (const k of ["x", "y"]) x[`g${k}`] = null;
    const g = this.points.geometry; g.setAttribute("s", new T.BufferAttribute(s, 1)); g.setAttribute("position", new T.BufferAttribute(new Float32Array(3 * n), 3)); g.setDrawRange(0, n);
    this.exact = null; this.step = -1; this._tube(); this._spots(); this.at(this.z); return this;
  }

  // The same, but the bunch changes over into the new one in `ms`
  change(beam, ms = 450) {
    const old = this.beam; if (!old || !ms) { this.beam = beam; return this.show(beam); }
    this.beam = beam; const m = this.morph = { from: old.now || old, to: beam, t0: performance.now(), ms }; void m; return this;
  }
  _blend(k) {
    const { from, to } = this.morph, arr = (a, b) => { if (!b || !a || a === b || a.length !== b.length) return b; const o = new Float32Array(b.length); for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o; }, all = (a, b) => b && Object.fromEntries(Object.entries(b).map(([n, v]) => [n, arr(a?.[n], v)]));
    return { length_mm: to.length_mm, z1: all(from.z1, to.z1), z2: all(from.z2, to.z2), screens: Object.fromEntries(Object.entries(to.screens).map(([n, s]) => [n, all(from.screens[n], s)])) };
  }
  // The run's own columns at the screen the bunch passed last (before the first: the first)
  passed(z = this.z) { let i = 0; while (i < this.stops.length - 1 && this.stops[i + 1].z <= z + 0.005) i++; return this.stops[i]; }
  // Colours the points by `values`, one for each, from range[0] to range[1]; null gives the light of the beam back
  paint(values, range, signed) {
    this.dirty = true; this.points.material.uniforms.own.value = values ? 1 : 0; if (!values) return this;
    // the picture's film curve is undone, so that the colours are those of the legend
    const n = this.count, c = new Float32Array(3 * n), e = this.tone.exposure * 0.8, film = (y) => { const l = y <= 0.04045 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4, a = 2.51 - 2.43 * l, b = 0.03 - 0.59 * l; return (-b + Math.sqrt(b * b + 4 * a * 0.14 * l)) / (2 * a) / e; };
    for (let i = 0; i < n; i++) c.set(color((values[i] - range[0]) / (range[1] - range[0]), signed).map(film), 3 * i);
    this.points.geometry.setAttribute("tone", new T.BufferAttribute(c, 3)); return this;
  }
  // Draws the points in another space: `axes` are two or three lists of values with their ranges [[values, [lo, hi]], ...],
  // to the right, up, towards the viewer. The same points glide there; null lets them glide back into the bunch
  space(axes, ms = 1100) {
    this.plotted = axes; const n = this.count, u = this.points.material.uniforms, was = this.spot && this.spot.length === 3 * n && u.m.value > 0.01 ? this.spot : null, to = new Float32Array(3 * n);
    if (axes) for (let k = 0; k < axes.length; k++) { const [v, [lo, hi]] = axes[k]; for (let i = 0; i < n; i++) to[3 * i + k] = ((v[i] - lo) / (hi - lo) * 2 - 1) * PLOT * (k || !this.rtl ? 1 : -1); } // the first axis goes to the right whichever way the beam flies
    if (!axes && !was) { u.m.value = 0; this.back.visible = false; this.points.material.depthTest = true; this.gliding = null; return this; }
    this.back.scale.setScalar(axes && axes.length > 2 ? 1.4 : 1); this.gliding = { from: was || to, to: axes ? to : was, m0: u.m.value, m1: axes ? 1 : 0, t0: performance.now(), ms: Math.max(1, ms) }; return this.start();
  }
  _glide(now) {
    const g = this.gliding, k = clamp((now - g.t0) / g.ms, 0, 1), e = ease(k), u = this.points.material.uniforms, a = g.from === g.to ? g.to : g.from.map((v, i) => mix(v, g.to[i], e));
    this.spot = a; this.points.geometry.setAttribute("spot", new T.BufferAttribute(a, 3)); u.m.value = mix(g.m0, g.m1, e); const on = u.m.value > 0.01; this.points.material.depthTest = !on; this.points.renderOrder = on ? 9 : 0; this.back.visible = on; this.back.material.opacity = 0.93 * u.m.value; if (k >= 1) this.gliding = null; this.dirty = true;
  }
  // Takes a part apart (`k` 1), or puts it together again (0)
  apart(name, k = 1) { for (const [n, g] of this.machine.parts) g.userData.apart = n === name ? k : 0; return this.start(); }

  // The points' colour: by "place" along the bunch, "energy" (where stored), or "none"
  shade(by) {
    const n = this.count, K = this.stops[this.stops.length - 1].raw.K; let v = this.along;
    if (by === "energy" && K) v = K;
    if (by === "angle" && this.stops[0].raw.xp) v = this.stops[Math.max(0, this.step)].raw.xp;
    this.by = by; let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { lo = Math.min(lo, v[i]); hi = Math.max(hi, v[i]); }
    this.points.geometry.setAttribute("shade", new T.BufferAttribute(Float32Array.from({ length: n }, (_, i) => by === "none" ? 0.5 : (v[i] - lo) / (hi - lo || 1)), 1)); this.dirty = true; return this;
  }

  // The bunch's numbers at `z` [m]: {rms_x_mm, rms_y_mm, x_mm, y_mm, energy_mev}
  numbers(z = this.z) {
    const w = this.way, n = w.z.length; let a = 0, b = n - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (w.z[m] <= z) a = m; else b = m; }
    const t = clamp((z - w.z[a]) / (w.z[b] - w.z[a] || 1), 0, 1);
    return Object.fromEntries(["rms_x_mm", "rms_y_mm", "x_mm", "y_mm", "energy_mev"].map((k) => [k, mix(w[k][a], w[k][b], t)]));
  }

  // The bunch's middle at `z` metres from the cathode
  at(z) {
    this.z = z; this.dirty = true; if (!this.steps) return this;
    let i = 0; while (i < this.steps.length - 1 && z > this.steps[i + 1].a.z) i++;
    const s = this.steps[i], g = this.points.geometry, u = this.points.material.uniforms, q = this.numbers(z), t = clamp((z - s.a.z) / (s.b.z - s.a.z), 0, 1);
    // where a page knows every electron's own place (`exact(z)`: {x, y} [mm], one for each point, or null), it is drawn there
    const own = this.exact?.(z);
    if (own) { this.step = -1; for (const [n, v] of [["ax", own.x], ["ay", own.y], ["bx", own.x], ["by", own.y]]) g.setAttribute(n, new T.BufferAttribute(v, 1)); }
    else if (i !== this.step) {
      this.step = i;
      for (const [n, v] of [["ax", s.a.x], ["ay", s.a.y], ["bx", s.b.x], ["by", s.b.y]]) g.setAttribute(n, new T.BufferAttribute(v, 1));
    }
    const w = (o) => o < 0.02 ? [1 - t, t] : [Math.sin((1 - t) * o) / Math.sin(o), Math.sin(t * o) / Math.sin(o)];
    u.wx.value.set(...w(s.ax)); u.wy.value.set(...w(s.ay)); u.size.value.set(q.rms_x_mm, q.rms_y_mm); u.mid.value.set(q.x_mm, q.y_mm); if (own) { u.wx.value.set(1, 0); u.wy.value.set(1, 0); u.size.value.set(1, 1); u.mid.value.set(0, 0); } u.z.value = z; u.len.value = this.length_mm * this.long / 1000;
    const stop = this.inserted ? this.stops.find((x) => x.name === this.inserted) : null; u.end.value = stop ? stop.z : 99;
    this.halo.position.set(z, q.y_mm * this.wide / 1000, -q.x_mm * this.wide / 1000 * this.hand);
    const seen = z + this.span[1] * u.len.value > 0 && (!stop || z < stop.z + 0.02); this.halo.visible = seen; this.glow.position.copy(this.halo.position); this.born = seen; // the light stays, at nothing: with one light fewer three.js would make every shader anew
    return this;
  }

  // The wave in the cavity the bunch is in, or nearest to: 1 when it pushes hardest forward in the cells whose sign is plus.
  // In step with the bunch: it finds a forward push in each cell it comes to
  phase(z) {
    let best = null; for (const e of this.index.elements) if (e.kind === "cavity" && (!best || Math.abs(e.z_m - z) < Math.abs(best.z_m - z))) best = e;
    return best.name === "Gun" ? Math.cos(Math.PI * Math.max(0, z) / 0.121) : -Math.cos(Math.PI * (z - best.z_m) / 0.1153);
  }
  // Which screen is in the beam: all hang above it but this one. The bunch ends on it, and it glows
  screen(name) {
    this.inserted = name || null; this._spots();
    for (const [n, g] of this.machine.parts) if (g.userData.plate) g.userData.plate.userData.to = n === name ? 0 : OUT;
    if (this.options.still) for (const g of this.machine.parts.values()) if (g.userData.plate) g.userData.plate.position.y = g.userData.plate.userData.to;
    this.renderer.shadowMap.needsUpdate = true; return this.at(this.z);
  }

  // How large the bunch is in the scene [m]: the largest of its width, height (four rms sizes) and length
  extent() { const q = this.numbers(); return Math.max(q.rms_x_mm * 4 * this.wide, q.rms_y_mm * 4 * this.wide, (this.span[1] - this.span[0]) * this.length_mm * this.long, 0.2 * this.wide) / 1000; }
  // Is it the bunch one looks at? Then nothing is out of focus
  close(k = 9) { return this.view.d * this.turned.d < k * this.extent(); }
  // Everything in its real proportions, or the beam enlarged
  real(yes) { this.wide = yes ? 1 : WIDER; this.long = yes ? 1 : LONGER; this.points.material.uniforms.wide.value = this.wide / 1000; this.spots.material.uniforms.wide.value = this.wide / 1000; this._tube(); return this.at(this.z); }

  // Field lines of one part (its name) at `strength` 0 to 1, below 0 the other way round; more than one may shine. `null` puts all out
  field(name, strength = 1) {
    if (!name) { for (const f of this.lines.values()) f.material.uniforms.on.value = 0; this.dirty = true; return this; }
    const f = this.lines.get(name); if (f) { f.material.uniforms.on.value = Math.abs(strength); f.material.uniforms.way.value = strength < 0 ? -1 : 1; f.visible = Math.abs(strength) > 0.002; this.dirty = true; } return this;
  }

  // The machine from closed (0) to cut open (1). Closed, its parts are whole and hide the bunch, as they do in the hall
  cut(k) {
    if (this.baked) { this.opened = clamp(k, 0, 1); this.machine.close(1 - this.opened); this.dirty = true; return this; }
    const { plane, covers, cut } = this.machine.sawn, a = mix(230, 45, (1 - (this.opened = clamp(k, 0, 1))) ** 1.7) * RAD, shut = this.opened < 0.004, open = this.opened > 0.996;
    plane.normal.set(0, Math.cos(a), Math.sin(a)); plane.constant = shut ? 9 : 0; for (const o of covers) o.visible = !open; for (const o of cut) o.visible = !shut;
    this.renderer.shadowMap.needsUpdate = this.dirty = true; return this;
  }

  theme(mode) {
    this.machine.sawn.lit.value = mode === "dark" ? 0.4 : 0.85; this.mode = mode; const l = this.tone = LOOKS[mode], c = this.scene.background.setHex(l.room, T.SRGBColorSpace);
    this.scene.fog.color.copy(c); this.floor.material.color.setHex(l.floor, T.SRGBColorSpace); this.wall.material.color.setHex(l.wall, T.SRGBColorSpace);
    this._rule(l.mark); for (const m of this.glowing) { m.uniforms.cover.value = l.cover; }
    this.dirty = true; return this;
  }

  // The baked bunker has its own light: only the lamps' strength changes with the mode, and the bunch's own light
  async _bunker(index, M) {
    const none = () => ({ material: { color: new T.Color() }, visible: false }); this.floor = none(); this.wall = none(); this._rule = () => {}; const s = this.scene; this.blind = none();
    this.key = new T.DirectionalLight(0xffffff, 1); this.key.position.set(4, 6, -6); this.fill = new T.HemisphereLight(0xffffff, 0x8a8a84, 1); s.add(this.key, this.fill);
    this.glow = new T.PointLight(0x9cff60, 0, 0.4, 1.4); this.flash = new T.PointLight(0x9a70ff, 0, 2.2, 1.6); this.sweep = new T.PointLight(0xffe2b8, 0, 6, 1.2); s.add(this.glow, this.flash, this.sweep); this.renderer.shadowMap.enabled = false;
    for (const e of index.elements) if (e.kind === "screen") { const p = await crystal(M); p.position.set(e.z_m, OUT, 0); const g = this.machine.parts.get(e.name); g.add(p); g.userData.plate = p; }
    this.machine.on = () => { this.dirty = true; };
  }

  // Only with the baked machine: `wiring(true)` shows all cables and hoses, the rest as thin glass; `wires(name)` lights the wires of one
  // part and gives their way, {way: [[x, y, z], ...], to: "A" to "D"}, or null
  wiring(yes) { this.machine.whole?.(); this.machine.wiring?.(yes); this.dirty = true; return this; }
  wires(name) { if (name) this.machine.whole?.(); this.dirty = true; return this.machine.follow?.(name) || null; }

  // --- the camera

  // Look from: "machine", "gun", "bunch", "along", "screen", an element's name, or {x, y, z [m]: what is looked at; az, el
  // [degrees]: from where; d [m]; fov}. `seconds` 0 jumps
  camera(to, seconds = 1.2) {
    const e = this.index.elements.find((x) => x.name === to), q = this.numbers(), here = { x: this.z, y: q.y_mm * this.wide / 1000, z: -q.x_mm * this.wide / 1000 * this.hand };
    const v = typeof to === "object" ? to : e ? { x: e.z_m, y: 0, z: 0, az: 22, el: 16, d: clamp(e.width_m * 2.3, 0.62, 1.75), fov: 34 } : {
      machine: { x: 8.9, y: -0.1, z: 0, az: 0, el: 10, d: 30, fov: 34 }, gun: { x: 0.12, y: 0, z: 0, az: 28, el: 18, d: 0.95, fov: 34 }, bunch: { ...here, az: 25, el: 14, d: this.extent() / 0.306, fov: 34 },
      along: { ...here, az: -68, el: 9, d: 0.8, fov: 44 }, screen: { x: this.stops ? this.stops[this.stops.length - 1].z : 17.79, y: 0, z: 0, az: 90, el: 0, d: 0.17, fov: 34 },
    }[to];
    if (!v) throw new Error(`no camera called ${to}`);
    const full = { ...this.view, ...v }, from = this._held(); from.az = full.az + ((from.az - full.az + 180) % 360 + 360) % 360 - 180; this.turned = { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }; this.dirty = true;
    if (!seconds) { this.view = full; this.fly = null; } else { this.machine.whole?.(); this.view = from; this.fly = { from: { ...from }, to: full, t0: performance.now(), ms: seconds * 1000 }; }
    return this;
  }
  // The view as it is held now: the scene's own with what the hands have added
  _held() { const v = this.view, t = this.turned; return { ...v, x: v.x + (t.x || 0), y: v.y + (t.y || 0), z: v.z + (t.z || 0), az: v.az + t.az, el: clamp(v.el + t.el, -80, 89), d: v.d * t.d }; }
  look(view) { this.view = view; this.fly = null; this.dirty = true; return this; }
  _side(az) { return this.baked ? 180 - az : az; }
  _place() {
    const v = this.view, t = this.turned, az = this._side(v.az + t.az) * RAD, el = clamp(v.el + t.el, -80, 89) * RAD, tall = clamp(1.25 / this.eye.aspect, 1, 1.9), d = clamp(v.d * t.d * (v.d < 8 ? mix(1, tall, 0.62) : tall), 0.008, 48);
    const e = this.eye, X = v.x + (t.x || 0), Y = v.y + (t.y || 0), Z = v.z + (t.z || 0); e.fov = v.fov; e.position.set(X + d * Math.sin(az) * Math.cos(el), Math.max(FLOOR + 0.08, Y + d * Math.sin(el)), Z + d * Math.cos(az) * Math.cos(el)); if (this.baked) e.position.set(clamp(e.position.x, -6, 20.4), Math.min(e.position.y, 1.3), clamp(e.position.z, this.deep ?? -3.0, 0.3)); e.lookAt(X, Y, Z);
    e.near = clamp(d * 0.04, 0.0004, 0.3); e.far = 90; const w = this.w, h = this.h; e.setViewOffset(w, h, Math.round((this.side || 0) * w * this.hand), Math.round(this.shift * h), w, h); e.updateProjectionMatrix(); e.updateMatrixWorld();
    this.machine.roof.visible = e.position.y < 1.05; this.focus = d; this.scene.fog.near = d + 5; this.scene.fog.far = d + 30; return d;
  }
  // Where a place of the machine [m] is on the canvas [CSS px]; null behind the camera
  project(x, y, z) { this._place(); const v = new T.Vector3(x, y, z).project(this.eye); return v.z > 1 ? null : [(v.x * this.hand + 1) / 2 * this.cssw, (1 - v.y) / 2 * this.cssh]; }
  // The same for many places [[x, y, z], ...] at once
  projects(list) { this._place(); const v = new T.Vector3(); return list.map((p) => { v.set(...p).project(this.eye); return v.z > 1 ? null : [(v.x * this.hand + 1) / 2 * this.cssw, (1 - v.y) / 2 * this.cssh]; }); }
  // Where a place of the bunch is in the scene: x, y [mm] across, `s` along the bunch (as `along` has it)
  spot3(x, y, s = 0, z = this.z) { return [z + s * this.length_mm * this.long / 1000, y * this.wide / 1000, -x * this.wide / 1000 * this.hand]; }
  // The part under a place on the canvas [CSS px], or null
  pick(px, py) {
    const r = this.ray ||= new T.Raycaster(); r.setFromCamera(new T.Vector2((px / this.cssw * 2 - 1) * this.hand, 1 - py / this.cssh * 2), this.eye);
    for (const h of r.intersectObjects([...this.machine.parts.values()], true)) { let o = h.object; while (o && !o.userData.element) o = o.parent; if (o) return o.userData.element; } return null;
  }

  _hands() {
    const c = this.canvas, held = new Map(); let gap = 0, mid = null, sliding = false;
    c.style.touchAction = this.options.scrolls ? "pan-y" : "none"; if (this.options.hands === false) return; // the page has its own (home/hold.js, lab/)
    const start = () => { this.fly = null; this.emit("turn"); };
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    c.addEventListener("pointerdown", (e) => { if (e.button === 1) e.preventDefault(); held.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; sliding = e.button > 0 || e.shiftKey; c.setPointerCapture(e.pointerId); this.moved = 0; });
    c.addEventListener("pointermove", (e) => {
      const p = held.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; this.moved += Math.abs(dx) + Math.abs(dy); if (this.moved < 4) return;
      held.set(e.pointerId, [e.clientX, e.clientY]); start();
      if (held.size === 1) sliding ? this.slide(dx, dy) : this.turn(-dx * 0.32, dy * 0.26);
      else { const [a, b] = [...held.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (gap) { this.nearer(gap / g); this.slide(m[0] - mid[0], m[1] - mid[1]); } gap = g; mid = m; }
    });
    const end = (e) => { if (held.delete(e.pointerId) && e.type === "pointerup" && this.moved < 4) this.emit("press", this.pick(e.offsetX, e.offsetY), [e.offsetX, e.offsetY]); gap = 0; };
    c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
    if (!this.options.scrolls) c.addEventListener("wheel", (e) => { e.preventDefault(); start(); this.nearer(Math.exp(clamp(e.deltaY, -80, 80) * 0.0022)); }, { passive: false });
  }
  turn(az, el) { this.machine.whole?.(); const t = this.turned; t.az += this.rtl ? -az : az; t.el = clamp(t.el + el, -80 - this.view.el, 88 - this.view.el); this.dirty = true; }
  // Moves the picture by so many CSS px: what one looks at goes with the hand, and one turns round the new middle.
  // Not further than the hall
  slide(dx, dy) {
    this.machine.whole?.();
    const v = this.view, t = this.turned, k = 2 * (this.focus || v.d) * Math.tan(v.fov * RAD / 2) / this.cssh, az = this._side(v.az + t.az) * RAD, el = clamp(v.el + t.el, -80, 89) * RAD, s = Math.sin(az), c = Math.cos(az); dx *= this.hand;
    const go = { x: -dx * k * c - dy * k * s * Math.sin(el), y: dy * k * Math.cos(el), z: dx * k * s - dy * k * c * Math.sin(el) };
    for (const [n, lo, hi] of [["x", -1.5, 19.5], ["y", FLOOR, 1.2], ["z", -2, 2]]) t[n] = clamp(v[n] + (t[n] || 0) + go[n], Math.min(lo, v[n]), Math.max(hi, v[n])) - v[n];
    this.dirty = true;
  }
  nearer(f) { this.machine.whole?.(); this.turned.d = clamp(this.turned.d * f, 0.06, 8); this.dirty = true; }
  // Gives the turned camera back, by `k` of what is left; true when it is there
  settle(k) { const t = this.turned; t.az = ((t.az + 180) % 360 + 360) % 360 - 180; t.az *= 1 - k; t.el *= 1 - k; t.d = Math.exp(Math.log(t.d) * (1 - k)); for (const n of ["x", "y", "z"]) t[n] = (t[n] || 0) * (1 - k); this.dirty = true; if (Math.abs(t.az) + Math.abs(t.el) + Math.abs(Math.log(t.d)) * 40 + Math.hypot(t.x, t.y, t.z) / (this.focus || 1) * 60 < 0.15) { this.turned = { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }; return true; } return false; }

  // --- running by itself: the bunch flies down the line, again and again

  play(speed = 1.6) { this.speed = speed; this.flying = true; this.start(); return this; }
  pause() { this.flying = false; return this; }
  start() { if (this.running) return this; this.running = true; this.last = performance.now(); const f = (now) => { if (!this.running) return; requestAnimationFrame(f); this._tick(now); }; requestAnimationFrame(f); return this; }
  stop() { this.running = false; return this; }
  _tick(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (!this.cssw) return;
    if (this.fly) { const f = this.fly, t = clamp((now - f.t0) / f.ms, 0, 1), k = ease(t); for (const n of ["x", "y", "z", "az", "el", "fov"]) this.view[n] = mix(f.from[n], f.to[n], k); this.view.d = f.from.d * (f.to.d / f.from.d) ** k; if (t >= 1) this.fly = null; this.dirty = true; }
    if (this.flying && this.steps) { const end = this.stops[this.stops.length - 1].z; this.at(this.z > end + 0.8 ? -0.15 : this.z + dt * this.speed); }
    this.emit("frame", dt);
    if (this.gliding) this._glide(now);
    if (this.morph) { const m = this.morph, k = clamp((now - m.t0) / m.ms, 0, 1), b = this._blend(ease(k)); this.show(b); m.to.now = k < 1 ? b : null; if (k >= 1) this.morph = null; }
    for (const g of this.machine.parts.values()) { const to = g.userData.apart || 0, was = g.userData.is || 0; if (this.baked && Math.abs(to - was) > 1e-3) { g.userData.is = Math.abs(to - was) < 0.004 ? to : mix(was, to, 1 - Math.exp(-dt * 5)); for (const c of g.children) if (c.userData.lid) { c.position.set(0, 0.10 * g.userData.is, -0.42 * g.userData.is); c.visible = g.userData.is > 0.01 || this.opened < 0.999; } if (g.userData.is > 0.01) this.machine.edge.value = 9; this.dirty = true; } else if (Math.abs(to - was) > 1e-3) { g.userData.is = Math.abs(to - was) < 0.004 ? to : mix(was, to, 1 - Math.exp(-dt * 5)); for (const c of g.children) if (c.userData.apart && c !== g.userData.plate) c.position.set(...c.userData.apart.map((v) => v * g.userData.is * 1.15)); this.dirty = true; this.renderer.shadowMap.needsUpdate = true; } }
    for (const g of this.machine.parts.values()) { const p = g.userData.plate; if (p && p.userData.to !== undefined && Math.abs(p.position.y - p.userData.to) > 1e-4) { p.position.y = mix(p.position.y, p.userData.to, 1 - Math.exp(-dt * 7)); this.dirty = true; this.renderer.shadowMap.needsUpdate = true; } }
    if (this.away) return; // drawn when it comes into view again
    if (this.dirty) { if (this.rested) { this.rested = false; this.size(true); } this.changed = now; this.render(now / 1000); this._pace(dt); }
    else if (!this.rested && now - this.changed > 350) { this.rested = true; if (this._best() > this.ratio * 1.05) { this.size(true); this.render(now / 1000); } }
  }
  // Once it stands still: one picture with all the display's points, as far as the memory for it is no burden
  _best() { return this.options.ratio || Math.max(this.ratio, Math.min(devicePixelRatio || 1, 2, Math.sqrt(6e6 / (this.cssw * this.cssh)))); }
  // Fewer pixels where the machine is slow, and no depth of field
  _pace(dt) {
    if (this.options.ratio) return;
    this.took = mix(this.took ?? 0.016, dt, 0.06); this.frames = (this.frames || 0) + 1;
    if (this.frames < 45) return;
    if (this.took > 0.0205 && (this.blur || this.ratio > 0.8)) { if (this.blur && this.took > 0.027) this.blur = false; else this.ratio = Math.max(0.75, this.ratio * 0.82); this.frames = 0; this.size(true, true); }
  }

  // `drawn`: only the picture drawn gets another size; the canvas keeps its own, a change of which would halt the page
  size(force, drawn) {
    const b = (this.canvas.parentElement || this.canvas).getBoundingClientRect(), w = Math.round(b.width), h = Math.round(b.height);
    if (!w || !h || (!force && w === this.cssw && h === this.cssh)) return;
    this.cssw = w; this.cssh = h; const k = this.fine = this.rested ? this._best() : this.ratio; this.w = Math.round(w * k); this.h = Math.round(h * k); if (!drawn) { this.renderer.setPixelRatio(1); this.renderer.setSize(this.w, this.h, false); } this.eye.aspect = w / h;
    this.rt.setSize(this.w, this.h); this.soft.setSize(this.w, this.h); this.mips.forEach((m, i) => m.setSize(Math.max(2, this.w >> (i + 1)), Math.max(2, this.h >> (i + 1)))); this.dirty = true;
  }

  // --- how it is made

  // The machine has ten equal quadrupoles, eight equal steering magnets and so on, of a dozen pieces each. The parts stay
  // as they are for everything that moves, hides or picks them, but out of the scene; what is drawn are their equal
  // pieces together, one drawing for each shape and material. Made again when the machine changed: whoever changes it
  // asks for a new shadow, too
  _together() { const { all, parts } = this.machine; this.store = new T.Group(); for (const g of parts.values()) this.store.add(g); this.equal = new T.Group(); this.equal.name = "equal"; this.batches = new Map(); this.twins = new Map(); all.add(this.equal); }
  // Everything made ready to be drawn, also what is taken off for the view; gives what puts that away again
  _all() { const off = []; this.store.traverse((o) => { if (!o.visible) { off.push(o); o.visible = true; } }); this._gather(); return () => { for (const o of off) o.visible = false; this._gather(); }; }
  _gather() {
    const got = new Map(); let plain = false; this.store.updateMatrixWorld();
    const walk = (o) => { if (!o.visible) return; if (o.isMesh) { const m = o.material; if (!m.isMeshStandardMaterial && !m.isMeshBasicMaterial) plain = true; const k = `${o.geometry.id} ${m.id} ${o.castShadow} ${o.receiveShadow}`, l = got.get(k); l ? l.push(o) : got.set(k, [o]); } for (const c of o.children) walk(c); }; walk(this.store);
    // materials that know nothing of this (the x-ray of ../lab/hall.js): the parts themselves
    const all = this.machine.all; this.equal.visible = !plain; if (plain) { if (!this.store.parent) all.add(this.store); return; } if (this.store.parent) all.remove(this.store);
    for (const b of this.batches.values()) b.visible = false;
    for (const [k, l] of got) {
      let b = this.batches.get(k); if (!b || b.room < l.length) {
        // a material that the pipe has as well gets a twin, or its program would change to and fro in each picture
        const o = l[0]; let m = o.material; if (Object.values(this.M).includes(m)) { if (!this.twins.has(m)) this.twins.set(m, m.clone()); m = this.twins.get(m); }
        if (b) { this.equal.remove(b); b.dispatchEvent({ type: "dispose" }); } b = new T.Mesh(o.geometry, m); b.castShadow = o.castShadow; b.receiveShadow = o.receiveShadow; b.frustumCulled = false; b.matrixAutoUpdate = false; b.room = l.length;
        const at = new T.BufferAttribute(new Float32Array(16 * l.length), 16); at.isInstancedBufferAttribute = true; at.meshPerAttribute = 1; Object.assign(b, { isInstancedMesh: true, instanceMatrix: at, instanceColor: null, morphTexture: null }); this.batches.set(k, b); this.equal.add(b);
      }
      b.visible = true; b.count = l.length; l.forEach((o, i) => o.matrixWorld.toArray(b.instanceMatrix.array, 16 * i)); b.instanceMatrix.needsUpdate = true;
    }
  }

  async _hall() {
    const s = this.scene, plane = (w, h, c, r) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 })); m.receiveShadow = true; s.add(m); return m; };
    this.floor = plane(90, 40, 0x222222, 0.5); this.floor.rotation.x = -Math.PI / 2; this.floor.position.set(9, FLOOR, 6);
    this.wall = plane(90, 9, 0x222222, 0.92); this.wall.position.set(9, FLOOR + 4.5, -1.72);
    this.rule = new T.Mesh(new T.PlaneGeometry(19, 0.38), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); this.rule.rotation.x = -Math.PI / 2; this.rule.position.set(9, FLOOR + 0.004, 0.75); s.add(this.rule);
    const key = this.key = new T.DirectionalLight(0xfff1df, 1); key.position.set(5, 6, 5.2); key.target.position.set(9, -0.3, 0); key.castShadow = true;
    Object.assign(key.shadow.camera, { left: -11, right: 11, top: 2.6, bottom: -2.6, near: 1, far: 20 }); key.shadow.mapSize.set(4096, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; s.add(key, key.target);
    this.fill = new T.HemisphereLight(0xdfe9ff, 0x4a3c2e, 1); s.add(this.fill);
    this.glow = new T.PointLight(0x9cff60, 0, 0.4, 1.4); s.add(this.glow); this.flash = new T.PointLight(0x9a70ff, 0, 2.2, 1.6); this.flash.position.set(0.05, 0.015, 0.02); s.add(this.flash);
    this.sweep = new T.PointLight(0xffe2b8, 0, 6, 1.2); this.sweep.position.set(0, 0.5, 2.3); s.add(this.sweep);
    // the lamps the metal mirrors: long tubes overhead, a bright side, dark between
    const e = new T.Scene(), lamp = (x, y, z, w, h, d, k) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(k, k * 0.95, k * 0.88) })); m.position.set(x, y, z); e.add(m); };
    lamp(0, 0, 0, 1, 1, 1, 0); e.children[0].visible = false;
    const box = new T.Mesh(new T.BoxGeometry(24, 12, 24), new T.MeshBasicMaterial({ color: new T.Color(0.11, 0.105, 0.1), side: T.BackSide })); e.add(box);
    lamp(0, 5.6, 2.5, 22, 0.2, 0.9, 9); lamp(0, 5.6, -3, 22, 0.2, 0.7, 7); lamp(-10, 1, 6, 0.3, 5, 3, 3.5); lamp(10, 2, 7, 0.3, 4, 2, 4); lamp(0, 0.2, 11.6, 16, 0.5, 0.2, 3); lamp(0, -5.8, 3, 20, 0.2, 8, 0.35);
    // its programs are made ahead, side by side with the page (_setSize and the others are three.js' own, of the version in three.js)
    const p = new T.PMREMGenerator(this.renderer); if (p._allocateTargets) { p._setSize(256); p._allocateTargets().dispose(); const o = [p._blurMaterial, p._ggxMaterial].filter(Boolean).map((m) => new T.Mesh(box.geometry, m)); const wait = []; for (const x of [...o, ...e.children]) { await this.rest(); wait.push(this.renderer.compileAsync(x, this.eye)); } await Promise.all(wait); await this.rest(true);
      // what fromScene() does, one step after the other
      const to = p._allocateTargets(), next = () => this.rest(true); to.depthBuffer = true; p._sceneToCubeUV(e, 0.1, 100, to, new T.Vector3()); await next(); p._blur(to, 0, 0, 0.02); await next(); p._applyPMREM(to); this.renderer.setRenderTarget(null); to.scissorTest = false; to.viewport.set(0, 0, to.width, to.height); to.scissor.set(0, 0, to.width, to.height); s.environment = to.texture; await next();
    } else s.environment = p.fromScene(e, 0.02).texture;
    p.dispose(); this.renderer.shadowMap.needsUpdate = true;
  }

  // Metres, written on the floor
  _rule(color) {
    const c = document.createElement("canvas"); c.width = 4096; c.height = 82; const g = c.getContext("2d"), k = 4096 / 19, X = (q) => (0.5 + q) * k; g.fillStyle = color; g.font = "600 46px Barlow, Helvetica, Arial, sans-serif"; g.textAlign = "center";
    for (let i = 0; i <= 180; i++) { const x = X(i / 10), m = i % 10 === 0; g.globalAlpha = m ? 1 : 0.5; g.fillRect(x - (m ? 2 : 1), 0, m ? 4 : 2, m ? 26 : 12); }
    // in a mirrored picture the numbers are written mirrored, so that one can read them
    g.globalAlpha = 1; for (let i = 0; i <= 18; i++) { g.save(); g.translate(X(i), 72); g.scale(this.hand, 1); g.fillText(i === 18 ? "18 m" : i, 0, 0); g.restore(); } g.fillRect(0.5 * k, 0, 18 * k, 3);
    this.rule.material.map?.dispose(); const t = this.rule.material.map = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; this.rule.material.needsUpdate = true;
  }

  _glowing(uniforms, vertex, fragment, more) {
    // light is added up; in a bright room it also covers what is behind it, or it could not be seen
    const m = new T.ShaderMaterial({ uniforms: { cover: { value: 0 }, ...uniforms }, vertexShader: vertex, fragmentShader: `uniform float cover; ${fragment}`, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, ...more });
    (this.glowing ||= []).push(m); return m;
  }

  _beam() {
    const V = (x = 0, y = 0) => ({ value: new T.Vector2(x, y) }), DOT = "vec2 d = gl_PointCoord * 2.0 - 1.0; float q = dot(d, d); if (q > 1.0) discard; float f = exp(-3.6 * q) - 0.027;";
    const color = "vec3 tint(float s) { return mix(vec3(0.03, 0.62, 0.16), vec3(0.62, 0.95, 0.12), s); }";
    const g = new T.BufferGeometry();
    this.points = new T.Points(g, this._glowing({ wx: V(), wy: V(), size: V(), mid: V(), z: { value: 0 }, len: { value: 0.035 }, wide: { value: WIDER / 1000 }, end: { value: 99 }, px: { value: 1 }, dot: { value: 0.0024 }, gain: { value: 1 }, slice: V(-9, 9), own: { value: 0 }, m: { value: 0 } },
      `attribute float ax, ay, bx, by, s, shade; attribute vec3 tone, spot; uniform float own, m; uniform vec2 wx, wy, size, mid, slice; uniform float z, len, wide, end, px, dot, gain; varying vec4 c; ${color}
      void main() {
        vec3 p = vec3(z + s * len, (mid.y + (wy.x * ay + wy.y * by) * size.y) * wide, -(mid.x + (wx.x * ax + wx.y * bx) * size.x) * wide);
        float in0 = step(0.0, p.x) * step(p.x, end); p = mix(p, vec3(z, 0.0, 0.0) + spot, m);
        vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
        float w = dot * px / -v.z, k = max(w, 1.6), out1 = in0 * step(slice.x, s) * step(s, slice.y);
        gl_PointSize = k * out1; c = vec4(mix(tint(shade), tone, own), min(1.0, w * w / (k * k)) * mix(gain, 1.0, own) * out1); if (out1 < 0.5) gl_Position = vec4(9.0);
      }`, `uniform float own; varying vec4 c; void main() { ${DOT} f *= c.a; if (own > 0.5) { float a = smoothstep(1.0, 0.45, q) * c.a * 0.9; gl_FragColor = vec4(c.rgb * a, a); return; } gl_FragColor = vec4(c.rgb * f * 2.4, min(1.0, f * cover * 1.6)); }`));
    this.points.frustumCulled = false; this.scene.add(this.points);
    this.back = new T.Mesh(new T.PlaneGeometry(6, 4), new T.MeshBasicMaterial({ color: 0x050706, transparent: true, depthTest: false, depthWrite: false, fog: false })); this.back.visible = false; this.back.renderOrder = 8; this.scene.add(this.back);
    // the same light as one spark, for when the bunch is far away and its points are too small to see
    const h = new T.BufferGeometry(); h.setAttribute("position", new T.BufferAttribute(new Float32Array(3), 3));
    this.halo = new T.Points(h, this._glowing({ px: { value: 1 }, k: { value: 1 }, s: { value: 1 } }, "uniform float px, s; varying float far; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; far = smoothstep(1.5, 9.0, -v.z); gl_PointSize = max(0.15 * s * px / -v.z, 7.0 + 16.0 * far); }",
      `uniform float k; varying float far; void main() { ${DOT} f *= k * (0.10 + 5.0 * far); gl_FragColor = vec4(vec3(0.30, 0.95, 0.16) * f, min(1.0, f * cover * 0.7)); }`));
    this.halo.frustumCulled = false; this.scene.add(this.halo);
    // what the screen in the beam has caught
    this.spots = new T.Points(new T.BufferGeometry(), this._glowing({ z: { value: 0 }, len: { value: 0.035 }, wide: { value: WIDER / 1000 }, end: { value: 0 }, px: { value: 1 }, k: { value: 1 } },
      `attribute vec2 a; attribute float s; uniform float z, len, wide, end, px, k; varying float w1; void main() { float late = z + s * len - end; vec4 v = modelViewMatrix * vec4(end, a.y * wide, -a.x * wide, 1.0); gl_Position = projectionMatrix * v; v.z += 0.0; float w = 0.75 * wide * px / -v.z, m = max(w, 1.6); gl_PointSize = m; w1 = step(0.0, late) * k * min(1.0, w * w / (m * m)) * (0.55 + 2.2 * exp(-late * 22.0)); if (late < 0.0) gl_Position = vec4(9.0); }`,
      `varying float w1; void main() { ${DOT} f *= w1; gl_FragColor = vec4(vec3(0.16, 0.95, 0.14) * f * 1.25, min(1.0, f * cover)); }`, { depthTest: true }));
    this.spots.frustumCulled = false; this.spots.visible = false; this.scene.add(this.spots);
    // the bunch's outline along the way, twice its rms size, as a trace of light behind it
    this.tube = new T.Mesh(new T.BufferGeometry(), this._glowing({ z: { value: 0 }, k: { value: 0 }, all: { value: 0 } },
      "varying float x, rim; void main() { x = position.x; vec4 v = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); rim = 1.0 - abs(dot(n, normalize(v.xyz))); gl_Position = projectionMatrix * v; }",
      "uniform float z, k, all; varying float x, rim; void main() { float late = z - x, w = max(all, step(0.0, late) * mix(0.25, 1.0, exp(-late / 1.6))) * k * (0.05 + 0.62 * pow(clamp(rim, 0.0, 1.0), 2.2)); gl_FragColor = vec4(vec3(0.16, 0.72, 0.16) * w, min(1.0, w * cover)); }", { side: T.FrontSide }));
    this.tube.frustumCulled = false; this.scene.add(this.tube);
  }
  _spots() {
    const s = this.stops?.find((x) => x.name === this.inserted); this.spots.visible = Boolean(s); if (!s) return;
    const n = this.count, a = new Float32Array(2 * n); for (let i = 0; i < n; i++) { a[2 * i] = s.raw.x[i]; a[2 * i + 1] = s.raw.y[i]; }
    const g = this.spots.geometry; g.setAttribute("a", new T.BufferAttribute(a, 2)); g.setAttribute("position", new T.BufferAttribute(new Float32Array(3 * n), 3)); g.setAttribute("s", new T.BufferAttribute(this.along, 1)); this.spots.material.uniforms.end.value = s.z + 0.0016; this.spots.renderOrder = 6;
  }
  _tube() {
    const w = this.way, n = w.z.length, m = 36, g = this.tube.geometry, size = n * (m + 1) * 3, W = this.wide / 1000, round = this.round ||= Array.from({ length: m + 1 }, (_, j) => [Math.cos(j / m * 2 * Math.PI), Math.sin(j / m * 2 * Math.PI)]);
    if (g.attributes.position?.array.length !== size) { const i = []; for (let k = 0; k < n - 1; k++) for (let j = 0; j < m; j++) { const u = k * (m + 1) + j; i.push(u, u + 1, u + m + 1, u + 1, u + m + 2, u + m + 1); } g.setAttribute("position", new T.BufferAttribute(new Float32Array(size), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(size), 3)); g.setIndex(i); }
    const p = g.attributes.position.array, q = g.attributes.normal.array; let o = 0;
    for (let k = 0; k < n; k++) { const rx = 2 * w.rms_x_mm[k] * W, ry = 2 * w.rms_y_mm[k] * W, x = w.z[k], y = w.y_mm[k] * W, z = -w.x_mm[k] * W; for (let j = 0; j <= m; j++) { const [c, s] = round[j], a = c * rx, b = s * ry, l = Math.sqrt(a * a + b * b) || 1; p[o] = x; q[o++] = 0; p[o] = y + ry * c; q[o++] = a / l; p[o] = z + rx * s; q[o++] = b / l; } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }

  // Ribbons of light from lines [[x, y, z, ...], sign], as wide on the canvas everywhere
  _ribbon(lines, color, width, more = {}) {
    const p = [], q = [], e = [], i = [];
    for (const [l, sign = 1] of lines) {
      const n = l.length / 3; let arc = 0;
      for (let k = 0; k < n; k++) {
        const a = Math.max(0, k - 1) * 3, b = Math.min(n - 1, k + 1) * 3, c = k * 3; if (k) arc += Math.hypot(l[c] - l[c - 3], l[c + 1] - l[c - 2], l[c + 2] - l[c - 1]);
        for (const side of [-1, 1]) { p.push(l[c], l[c + 1], l[c + 2]); q.push(l[b] - l[a], l[b + 1] - l[a + 1], l[b + 2] - l[a + 2]); e.push(side, arc, sign, k / (n - 1)); }
        if (k < n - 1) { const u = p.length / 3 - 2; i.push(u, u + 1, u + 2, u + 1, u + 3, u + 2); }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("along", new T.Float32BufferAttribute(q, 3)); g.setAttribute("e", new T.Float32BufferAttribute(e, 4)); g.setIndex(i);
    const m = this._glowing({ on: { value: 0 }, phase: { value: 0 }, flow: { value: 0 }, dash: { value: more.dash || 0.05 }, way: { value: 1 }, wave: { value: more.wave ? 1 : 0 }, color: { value: new T.Color(...color) }, view: { value: new T.Vector2(1, 1) }, width: { value: width } },
      `attribute vec3 along; attribute vec4 e; uniform vec2 view; uniform float width; varying vec4 v; void main() { v = e; vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(position + normalize(along) * 0.002, 1.0);
        vec2 d = b.xy / b.w * view - a.xy / a.w * view; d = length(d) > 1e-6 ? normalize(d) : vec2(1.0, 0.0); a.xy += vec2(-d.y, d.x) * e.x * width / view * a.w; gl_Position = a; }`,
      `uniform float on, phase, flow, dash, wave, way; uniform vec3 color; varying vec4 v; void main() { float a = mix(way, phase * v.z, wave), run = fract((v.y - flow * sign(a)) / dash), w = on * abs(a) * (1.0 - v.x * v.x) * (0.34 + 1.5 * smoothstep(0.55, 0.98, run)) * smoothstep(0.0, 0.06, v.w) * smoothstep(1.0, 0.94, v.w); gl_FragColor = vec4(color * w, min(1.0, w * cover)); }`, { side: T.DoubleSide });
    const o = new T.Mesh(g, m); o.frustumCulled = false; o.visible = false; this.scene.add(o); return o;
  }
  async _lines() {
    this.lines = new Map(); const F = this.fields, R = 1;
    const round = (l, z, a) => { const o = []; for (let k = 0; k < l.length; k += 2) o.push(z + l[k], l[k + 1] * R * Math.cos(a), l[k + 1] * R * Math.sin(a)); return o; };
    for (const e of this.index.elements) {
      await this.rest(); const z = e.z_m, out = [];
      if (e.kind === "solenoid") {
        const f = F[e.name === "SolBF" ? "SolBF" : e.name === "SolM" ? "SolM" : "SolL"], half = e.width_m * 0.95;
        for (const l of f.lines) { const cut = []; for (let k = 0; k < l.length; k += 2) if (Math.abs(l[k]) < half && z + l[k] > 0) cut.push(l[k], l[k + 1]); if (cut.length > 5) for (let j = 0; j < 9; j++) out.push([round(cut, z, j * 40 * RAD)]); }
        this.lines.set(e.name, this._ribbon(out, [0.22, 0.52, 1.5], 1.5));
        const rings = [], r0 = e.name === "SolBF" ? 0.142 : 0.054, arc = (r, x, back) => { const o = []; for (let j = 0; j <= 80; j++) { const a = (140 + 245 * (back ? 80 - j : j) / 80) * RAD; o.push(x, r * Math.cos(a), r * Math.sin(a)); } return o; };
        const wide = 0.04 * (e.name === "SolM" ? 0.8 : 1), x0 = e.name === "SolBF" ? 0.034 : z - wide, x1 = e.name === "SolBF" ? 0.096 : z + wide;
        for (let k = 0; k < 9; k++) { rings.push([arc(r0 - 0.003, mix(x0, x1, k / 8), e.name === "SolM" || e.name === "SolBF")]); if (e.name === "SolBF") rings.push([arc(r0 - 0.003, -mix(x0, x1, k / 8), false)]); }
        this.lines.set(`${e.name} current`, this._ribbon(rings, [1.5, 0.75, 0.3], 1.8, { dash: 0.22 }));
      } else if (e.kind === "cavity") {
        const f = F[e.name === "Gun" ? "Gun" : "L"], base = e.name === "Gun" ? 0 : z;
        // each line runs the way the electrons are pushed when its cell's sign and the wave's agree
        for (const m of f.lines) { const l = m[0] <= m[m.length - 2] ? m : m.map((_, i) => m[m.length - 2 - (i & ~1) + (i & 1)]); const c = l[Math.floor(l.length / 4) * 2]; let cell = 0; f.zeros.forEach((q) => { if (c > q) cell++; }); for (let j = 0; j < 10; j++) out.push([round(l, base, (j * 36 + 9) * RAD), cell % 2 ? -1 : 1]); }
        this.lines.set(e.name, this._ribbon(out, [1.7, 0.62, 0.16], 1.6, { wave: true, dash: 0.045 }));
      } else if (e.kind === "quadrupole") {
        // the field between four poles: y times x is the same all along a line
        const h = 0.0242; for (const x of [-0.5, 0, 0.5]) for (const c of [0.1, 0.3, 0.62]) for (let s = 0; s < 4; s++) { const l = []; for (let k = 0; k <= 26; k++) { const u = c + (1 / c - c) * 0, t = mix(-1, 1, k / 26) * Math.log(1 / Math.sqrt(c * 0.5)); void u; const a = Math.sqrt(c * 0.5) * Math.exp(t), b = c * 0.5 / a, g = [[a, b], [-b, a], [-a, -b], [b, -a]][s]; if (Math.hypot(a, b) < 1.02) l.push(z + x * e.width_m, g[0] * h, g[1] * h); } if (l.length < 9) continue;
          // turned by 45 degrees to the poles: y squared minus x squared is the same along a line. For K1 above 0 (narrower in x)
          // the field is (z, y) in the scene's (Y, Z): from the poles where it leaves the iron to those where it enters
          const r = Math.SQRT1_2, t = l.map((v, i) => i % 3 === 0 ? v : i % 3 === 1 ? r * (v - l[i + 1]) : r * (l[i - 1] + v)), m = Math.floor(t.length / 6) * 3, along = (t[m + 4] - t[m + 1]) * t[m + 2] + (t[m + 5] - t[m + 2]) * t[m + 1];
          out.push([along > 0 ? t : t.map((_, i) => t[t.length - 3 - 3 * Math.floor(i / 3) + i % 3])]); }
        this.lines.set(e.name, this._ribbon(out, [1.5, 0.3, 0.18], 1.6));
      } else if (e.kind === "corrector") {
        // left and right: the field stands upright, the push is across it. A strength above 0 pushes electrons to minus x:
        // force = -e v x B, so the field points down
        for (const x of [-0.6, 0, 0.6]) for (let k = -3; k <= 3; k++) { const b = k / 3.6 * 0.024, h = Math.sqrt(0.0245 ** 2 - b * b), l = []; for (let j = 0; j <= 16; j++) l.push(z + x * 0.05, mix(h, -h, j / 16), b); out.push([l]); }
        this.lines.set(e.name, this._ribbon(out, [1.6, 1.0, 0.16], 1.6));
      }
    }
    // the laser's way to the cathode, from a mirror beside the beam (drawn; the real light cannot be seen)
    const l = []; for (let k = 0; k <= 40; k++) l.push(mix(2.6, 0.004, k / 40), mix(0.62, 0, k / 40), mix(0.62, 0, k / 40));
    const wide = []; for (let j = 0; j < 12; j++) { const a = j * 30 * RAD, r = 0.007; wide.push([l.map((v, i) => i % 3 === 1 ? v + r * Math.cos(a) : i % 3 === 2 ? v + r * Math.sin(a) : v)]); }
    this.lines.set("laser", this._ribbon([[l], ...wide], [0.85, 0.42, 2.4], 3.2, { dash: 0.6 }));
  }

  _post() {
    const f = T.HalfFloatType, rt = (o) => new T.WebGLRenderTarget(2, 2, { type: f, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o });
    this.rt = rt({ samples: 4, depthTexture: new T.DepthTexture(2, 2, T.UnsignedIntType) }); this.soft = rt({ depthBuffer: false }); this.mips = Array.from({ length: 6 }, () => rt({ depthBuffer: false }));
    const pass = (uniforms, fragmentShader, more) => new T.ShaderMaterial({ uniforms, vertexShader: QUAD_V, fragmentShader: `varying vec2 at; ${fragmentShader}`, depthTest: false, depthWrite: false, ...more }), v = (x) => ({ value: x });
    this.pDof = pass({ t: v(null), d: v(null), near: v(1), far: v(2), focus: v(1), wide: v(0), view: v(new T.Vector2()) },
      `uniform sampler2D t, d; uniform float near, far, focus, wide; uniform vec2 view;
      float deep(vec2 p) { return near * far / (far - texture2D(d, p).x * (far - near)); }
      float blur(float z) { return clamp(abs(z - focus) - focus * 0.10, 0.0, 1e3) / z * wide; }
      void main() { float z = deep(at), c = min(blur(z), 0.011 * view.y); vec3 s = texture2D(t, at).rgb; float n = 1.0, m = 0.011 * view.y;
        for (int i = 1; i < 30; i++) { float r = sqrt(float(i) / 30.0) * m, a = float(i) * 2.39996; vec2 p = at + vec2(cos(a), sin(a)) * r / view; float q = deep(p), b = min(blur(q), m); if (q > z) b = min(b, c * 1.3); float w = smoothstep(r - 1.2, r + 1.2, b); s += min(texture2D(t, p).rgb, vec3(14.0)) * w; n += w; }
        gl_FragColor = vec4(s / n, 1.0); }`);
    this.pDown = pass({ t: v(null), px: v(new T.Vector2()), first: v(0) }, `uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 g(vec2 o) { vec3 c = min(texture2D(t, at + o * px).rgb, vec3(24.0)); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= max(0.0, l - 0.95) / max(l, 1e-4); c /= 1.0 + 0.06 * l; } return c; }
      void main() { vec3 s = g(vec2(0.0)) * 0.25; for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) s += g(vec2(x, y)) * 0.125 + g(vec2(x, y) * 2.0) * 0.0625; gl_FragColor = vec4(s, 1.0); }`);
    this.pUp = pass({ t: v(null), px: v(new T.Vector2()), k: v(1) }, `uniform sampler2D t; uniform vec2 px; uniform float k; void main() { vec3 s = texture2D(t, at).rgb * 4.0; for (int x = -1; x <= 1; x += 2) { s += texture2D(t, at + vec2(x, 0) * px).rgb * 2.0 + texture2D(t, at + vec2(0, x) * px).rgb * 2.0; for (int y = -1; y <= 1; y += 2) s += texture2D(t, at + vec2(x, y) * px).rgb; } gl_FragColor = vec4(s / 16.0 * k, 1.0); }`, { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true });
    this.pEnd = pass({ t: v(null), b: v(null), k: v(1), expo: v(1), shade: v(0.3), black: v(0), photo: v(this.baked ? 1 : 0), hand: v(this.hand), room: v(new T.Color()) }, `uniform sampler2D t, b; uniform float k, expo, shade, black, photo, hand; uniform vec3 room;
      vec3 film(vec3 x) { return clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() { vec2 p = vec2((at.x - 0.5) * hand + 0.5, at.y); vec3 c = (texture2D(t, p).rgb + texture2D(b, p).rgb * k) * expo; vec2 q = at - 0.5; c *= 1.0 - shade * smoothstep(0.12, 0.62, dot(q, q) * 1.6);
        if (photo > 0.5) { c = c * (1.0 + c * 0.055) / (1.0 + c * 0.72 + 0.055 * c * c); c = pow(clamp(c * vec3(1.045, 1.0, 1.03), 0.0, 1.0), vec3(1.0 / 2.2)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.52); c = mix(c, room, black); gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 70.0, 1.0); return; }
        c = film(c * 0.8); c = mix(12.92 * c, 1.055 * pow(max(c, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); c = mix(c, room, black); gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 160.0, 1.0); }`);
    this.sheet = new T.Mesh(new T.PlaneGeometry(2, 2), this.pEnd); this.sheet.frustumCulled = false; this.flat = new T.Scene(); this.flat.add(this.sheet); this.lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  _pass(m, to) { this.sheet.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.flat, this.lens); }

  // Everything the first picture needs, made ahead in pieces: the shaders all at once beside the page, then each part drawn
  // once where nobody sees it. Call it when all is in the scene, before the first render()
  async warm() {
    const r = this.renderer, g = r.getContext(), rest = this.rest, eye = this.eye, scene = this.scene; this.size(); if (!this.w) return this; this._place(); this._all()();
    // until the graphics chip has done what it was given
    const done = async () => { const f = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); for (let i = 0; i < 200 && !g.isContextLost(); i++) { await rest(true); if (g.getSyncParameter(f, g.SYNC_STATUS) === g.SIGNALED) break; } g.deleteSync(f); };
    const shown = (o) => { for (; o; o = o.parent) if (!o.visible && o.parent !== scene) return false; return true; }, all = [], seen = new Set(), wait = [];
    scene.traverse((o) => { if ((o.isMesh || o.isPoints) && o.material && shown(o)) all.push(o); });
    const target = () => r.setRenderTarget(this.rt); target();
    for (const o of all) { if (o.geometry.attributes.position && !o.geometry.boundingSphere) { await rest(); o.geometry.computeBoundingSphere(); } if (seen.has(o.material)) continue; seen.add(o.material); await rest(); target(); wait.push(r.compileAsync(o, eye, scene)); }
    for (const m of [this.pDof, this.pDown, this.pUp, this.pEnd]) { this.sheet.material = m; r.setRenderTarget(m === this.pEnd ? null : this.soft); wait.push(r.compileAsync(this.sheet, this.lens)); }
    // the shadows' own, as three.js makes them: with and without a cutting plane
    for (const c of [null, [new T.Plane()]]) { await rest(); target(); const m = new T.MeshDepthMaterial({ side: T.DoubleSide }); m.clippingPlanes = c; m.clipShadows = Boolean(c); const fog = scene.fog; scene.fog = null; wait.push(r.compileAsync(new T.Mesh(this.sheet.geometry, m), eye, scene)); scene.fog = fog; }
    await Promise.all(wait); await rest(true);
    // `some` drawn once with the camera `cam`, and the shadows they throw; the others are out of the picture meanwhile
    const once = async (list, max, cam, culled) => {
      for (let i = 0, n = 4; i < list.length;) {
        const t0 = performance.now(), some = []; for (let v = 0; i < list.length && some.length < n && v < max; i++) { some.push(list[i]); v += list[i].geometry.attributes.position?.count || 0; }
        const was = every.map((o) => [o.visible, o.frustumCulled]), up = groups.filter((o) => !o.visible); for (const o of every) o.visible = false; for (const o of some) { o.visible = true; o.frustumCulled = culled; } for (const o of up) o.visible = true;
        r.shadowMap.needsUpdate = true; target(); r.render(scene, cam); every.forEach((o, k) => { [o.visible, o.frustumCulled] = was[k]; }); for (const o of up) o.visible = false;
        const t1 = performance.now(); await done(); n = clamp(Math.round(n * (t1 - t0 > 8 || performance.now() - t1 > 45 ? 0.5 : 1.6)), 2, 40);
      }
    };
    const every = [], groups = []; scene.traverse((o) => { if ((o.isMesh || o.isPoints) && o.material) every.push(o); else if (o !== scene && !o.isLight) groups.push(o); });
    await once(all, 15000, eye, false);
    // The shadows are those of the whole machine, also of the parts that are taken off for the view (as render() makes them when
    // it was not warmed): thrown for a camera that looks away, so that nothing but the shadows is drawn
    const away = new T.PerspectiveCamera(1, 1, 0.01, 0.02); away.position.set(0, 60, 0); away.lookAt(0, 90, 0.1); const now = new Set(all); await once(every.filter((o) => o.castShadow && !now.has(o)), 40000, away, true);
    const back = this._all(), hidden = [], loose = []; scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } if (!o.frustumCulled) { loose.push(o); o.frustumCulled = true; } });
    r.shadowMap.needsUpdate = true; target(); r.render(scene, away); for (const o of hidden) o.visible = false; for (const o of loose) o.frustumCulled = false; back(); await done();
    this.ready = true; this.render(); await done(); return this;
  }

  // The baked machine loads what is in the picture (hall.js)
  _near() { this.machine.near(this.view.x + (this.turned.x || 0), this.h / (2 * (this.focus || 2) * Math.tan(this.view.fov * RAD / 2)), new T.Matrix4().multiplyMatrices(this.eye.projectionMatrix, this.eye.matrixWorldInverse)); }
  // When all of the machine that is in the picture is there: until then a page leaves its still picture in front. With `ms` not longer than that
  async seen(ms = 15000) {
    if (!this.baked) return this; if (!this.w) this.size(); const end = new Promise((ok) => setTimeout(ok, ms, true));
    for (let i = 0; i < 4; i++) { this._place(); this._near(); if (await Promise.race([this.machine.settled(), end])) break; } this.dirty = true; return this;
  }
  render(seconds = 0) {
    if (!this.w) this.size(); this.dirty = false; const d = this._place(), r = this.renderer, l = this.tone, px = this.h / (2 * Math.tan(this.eye.fov * RAD / 2)), p = this.power;
    const far = this.mode === "dark" ? 1 + 1.3 * clamp((d - 4) / 7, 0, 1) : 1; this.key.intensity = l.key * p * far; this.fill.intensity = l.fill * (0.25 + 0.75 * p); this.scene.environmentIntensity = l.env * (0.12 + 0.88 * p) * far;
    if (this.baked) { const m = this.machine, u = m.shared, k = (this.mode === "dark" ? 0.42 : 1) * (0.2 + 0.8 * p); u.tint.value.setRGB(k, k, k * (this.mode === "dark" ? 1.06 : 1)); u.bunch.value.copy(this.halo.position); u.glow.value = this.halo.visible ? this.light * clamp(this.opened * 2 - 0.4, 0, 1) * 0.22 * (this.wide / WIDER) ** 2 * (1 - this.points.material.uniforms.m.value) : 0; this._near(); }
    this.scene.background.setHex(l.room, T.SRGBColorSpace); if (this.baked && (this.machine.only || this.machine.veiled)) this.scene.background.setRGB(0.012, 0.018, 0.022); else if (this.mode === "dark") this.scene.background.multiplyScalar(0.35 + 0.65 * p); this.scene.fog.color.copy(this.scene.background);
    const u = this.points.material.uniforms; u.px.value = px; const small = this.wide / WIDER; // a point is as large in the bunch at every scale, and stays as large on the canvas when one comes nearer
    const near = d / small; u.dot.value = Math.min(0.0024 * small, 0.0088 * d); u.gain.value = this.light * clamp(0.52 / Math.sqrt(near), 0.4, 1.3) * clamp(near / 0.32, 0.3, 1) * (this.options.sharp && this.eye.aspect < 1 ? 0.4 : 1); this.halo.material.uniforms.s.value = small; this.halo.material.uniforms.px.value = px;
    const plain = 1 - u.own.value * clamp(1 - (d - 2) / 3, 0, 1), m = u.m.value; this.back.position.set(this.z, -0.006, 0); this.back.quaternion.copy(this.eye.quaternion);
    this.halo.material.uniforms.k.value = (1 - m) * plain * this.light; this.glow.intensity = (this.born ? 0.05 : 0) * this.light * clamp(this.opened * 2 - 0.4, 0, 1) * small ** 2 * (1 - m) * (1 - 0.8 * u.own.value);
    this.spots.material.uniforms.px.value = px; this.spots.material.uniforms.k.value = this.mode === "dark" ? 0.42 : 1.1; this.spots.material.uniforms.z.value = this.z; this.spots.material.uniforms.len.value = u.len.value; this.tube.material.uniforms.z.value = this.z + u.len.value * 1.7;
    for (const f of this.lines.values()) if (f.visible) { const q = f.material.uniforms; q.view.value.set(this.w, this.h); q.flow.value = this.flow ?? seconds * 0.09; q.phase.value = this.phase(this.z); if (!q.width.px) q.width.px = q.width.value; q.width.value = q.width.px * Math.max(1, this.fine) * clamp(this.cssh / 800, 0.7, 1.6); }
    if (!this.ready) { // every shader now, or the film would halt at the first use of each
      this.ready = true; const hidden = [], show = (o) => { if (!o.visible) { hidden.push(o); o.visible = true; } }; this.store.traverse(show); this._gather(); this.scene.traverse(show); r.setRenderTarget(this.rt); r.compile(this.scene, this.eye); r.render(this.scene, this.eye); for (const o of hidden) o.visible = false; this._gather();
    }
    if (r.shadowMap.needsUpdate) this._gather(); r.setRenderTarget(this.rt); r.render(this.scene, this.eye);
    let from = this.rt;
    if (this.blur && !this.baked) { const q = this.pDof.uniforms; q.t.value = this.rt.texture; q.d.value = this.rt.depthTexture; q.near.value = this.eye.near; q.far.value = this.eye.far; q.focus.value = d; q.wide.value = this.h * 0.016 * (this.open ?? (this.options.sharp && this.close() ? 0 : 1)) * (1 - u.m.value); q.view.value.set(this.w, this.h); this._pass(this.pDof, this.soft); from = this.soft; }
    let src = from.texture, w = this.w, h = this.h;
    this.mips.forEach((m, i) => { const q = this.pDown.uniforms; q.t.value = src; q.px.value.set(1 / w, 1 / h); q.first.value = i ? 0 : 1; this._pass(this.pDown, m); src = m.texture; w = m.width; h = m.height; });
    const clear = r.autoClear; r.autoClear = false;
    for (let i = this.mips.length - 1; i > 0; i--) { const q = this.pUp.uniforms; q.t.value = this.mips[i].texture; q.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); q.k.value = 0.85; this._pass(this.pUp, this.mips[i - 1]); }
    r.autoClear = clear; const q = this.pEnd.uniforms; q.t.value = from.texture; q.b.value = this.mips[0].texture; q.k.value = this.baked ? 0.05 : l.bloom * 0.5; q.expo.value = this.baked ? 1 : l.exposure; q.shade.value = this.mode === "dark" ? 0.42 : 0.12; q.black.value = this.black || 0; q.room.value.setHex(l.room, T.LinearSRGBColorSpace);
    this._pass(this.pEnd, null);
  }
  end() { this.stop(); document.removeEventListener("beam-direction", this.turned_round); this.watch.disconnect(); this.sight.disconnect(); this.renderer.dispose(); }
}
