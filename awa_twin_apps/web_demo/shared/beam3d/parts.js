// The beamline's parts at their places, and the hall round them. Positions and lengths are the machine's (index.json). The
// parts are the site's shared models (../models/: drawn by us after photographs and published designs); the pipe between
// them, the tables and the hall are drawn here, after the photographs of 2012 and 2013 on /parts/. All in true proportion.
// Axes: X along the beam [m], Y up, Z towards the viewer (minus the lab's x). An angle round the beam goes from up (0)
// towards the viewer (90 degrees); the side towards the viewer is cut out.
import * as T from "./three.js";
import { piece } from "../models/models.js";

const RAD = Math.PI / 180, MODELS = new URL("../models/", import.meta.url).href;
export const BORE = 0.0254, CUT = [25, 140], FLOOR = -1.2, TABLE = -0.272, OUT = 0.062;
const at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];

class Shape {
  constructor() { this.p = []; this.n = []; this.i = []; }
  quad(a, b, c, d, na, nb, nc, nd) {
    const k = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d); this.n.push(...na, ...(nb || na), ...(nc || na), ...(nd || na));
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  add(geometry, matrix) {
    const g = geometry.index ? geometry : geometry.clone(), k = this.p.length / 3;
    if (matrix) g.applyMatrix4(matrix);
    this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array);
    if (g.index) for (const i of g.index.array) this.i.push(i + k); else for (let i = 0; i < g.attributes.position.count; i++) this.i.push(i + k);
    return this;
  }
  box(x, y, z, w, h, d, turn = 0) {
    return this.add(new T.BoxGeometry(w, h, d), new T.Matrix4().makeRotationX(turn).setPosition(x, y, z));
  }
  rod(a, b, r, sides = 14) {
    const u = new T.Vector3(...a), v = new T.Vector3(...b), d = v.clone().sub(u), m = new T.Matrix4();
    m.makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())).setPosition(u.add(v).multiplyScalar(0.5));
    return this.add(new T.CylinderGeometry(r, r, d.length(), sides), m);
  }
  // A closed outline [[x, r], ...] turned round the beam from `a` to `b` [degrees]; its cut ends go in `face`
  turn(line, a, b, face, steps) {
    let area = 0;
    line.forEach((p, i) => { const q = line[(i + 1) % line.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const l = area > 0 ? line : [...line].reverse(), n = l.length, full = b - a >= 359.9, m = steps || Math.max(6, Math.round((b - a) / 6));
    const edge = l.map((p, i) => { const q = l[(i + 1) % n], x = q[0] - p[0], y = q[1] - p[1], s = Math.hypot(x, y) || 1; return [y / s, -x / s]; });
    const soft = (i, j) => {
      const e = edge[i], f = edge[j]; if (e[0] * f[0] + e[1] * f[1] < 0.75) return e;
      const x = e[0] + f[0], y = e[1] + f[1], s = Math.hypot(x, y); return [x / s, y / s];
    };
    for (let i = 0; i < n; i++) {
      const p = l[i], q = l[(i + 1) % n], np = soft(i, (i + n - 1) % n), nq = soft(i, (i + 1) % n);
      if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) continue;
      for (let k = 0; k < m; k++) {
        const u = (a + (b - a) * k / m) * RAD, v = (a + (b - a) * (k + 1) / m) * RAD;
        this.quad(at(p[0], p[1], u), at(q[0], q[1], u), at(q[0], q[1], v), at(p[0], p[1], v), at(np[0], np[1], u), at(nq[0], nq[1], u), at(nq[0], nq[1], v), at(np[0], np[1], v));
      }
    }
    if (!full && face) {
      const tri = T.ShapeUtils.triangulateShape(l.map((p) => new T.Vector2(...p)), []);
      for (const [deg, side] of [[a, -1], [b, 1]]) {
        const u = deg * RAD, k = face.p.length / 3, nn = [0, -Math.sin(u) * side, Math.cos(u) * side];
        for (const p of l) { face.p.push(...at(p[0], p[1], u)); face.n.push(...nn); }
        for (const t of tri) face.i.push(k + t[0], k + t[1], k + t[2]);
      }
    }
    return this;
  }
  mesh(material) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(this.n), 3));
    g.setIndex(this.p.length / 3 > 65535 ? new T.BufferAttribute(new Uint32Array(this.i), 1) : new T.BufferAttribute(new Uint16Array(this.i), 1));
    const m = new T.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
  }
}

const rect = (x0, x1, r0, r1, c = 0.002) => [[x0 + c, r0], [x1 - c, r0], [x1, r0 + c], [x1, r1 - c], [x1 - c, r1], [x0 + c, r1], [x0, r1 - c], [x0, r0 + c]];
const OPEN = [CUT[1], CUT[0] + 360];
// Round the pipe: what is always there in `s[of]`, and the side that is cut out in `s.lid`, for the closed machine
function round(s, line, of = "steel", steps) { s[of].turn(line, ...OPEN, s.steelCut, steps); if (of === "steel") s.lid.turn(line, ...CUT, null, steps && Math.round(steps / 2)); }
const kit = (...n) => Object.fromEntries(n.map((k) => [k, new Shape()]));

export function materials() {
  const m = (color, metalness, roughness, more) => new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide, ...more });
  return {
    crystal: m(0x5a6156, 0, 0.6), steel: m(0xb4babf, 1, 0.34), steelCut: m(0xc2c7cb, 0.85, 0.45), inside: m(0x1b1f22, 0.7, 0.55), dark: m(0x202326, 0.3, 0.5), black: m(0x0c0d0e, 0, 0.55), aluminium: m(0xb9bdbf, 0.75, 0.5), groove: m(0x5d6265, 0.6, 0.6),
    duct: m(0x8d9498, 0.5, 0.55), green: m(0x1f4a36, 0.1, 0.55), tray: m(0x9aa0a3, 0.7, 0.5), box: m(0x9ba2a4, 0.2, 0.6), cable: m(0x16181a, 0, 0.7), blueCable: m(0x1f4fa0, 0, 0.6), yellow: m(0xe3b722, 0.05, 0.5),
    lamp: new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.15, 2.0) }), white: m(0xe9e8e2, 0, 0.85),
  };
}

// The missing side of the machine is sawn off by one plane through the beam's axis: its angle goes from one edge of the
// opening to the other. Behind the plane one sees the insides of the far walls; painted flat they are the face of the cut
function saw() {
  const plane = new T.Plane(new T.Vector3(0, 0, 1), 9), lit = { value: 0.8 }, made = new Map();
  const over = (m) => {
    if (made.has(m)) return made.get(m); const c = m.clone(), cap = { value: m.color.clone().multiplyScalar(m.metalness > 0.5 ? 0.75 : 1) }; c.clippingPlanes = [plane]; c.clipShadows = true; c.side = T.DoubleSide;
    c.onBeforeCompile = (p) => { p.uniforms.cap = cap; p.uniforms.lit = lit; p.fragmentShader = `uniform vec3 cap; uniform float lit;\n${p.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n if (!gl_FrontFacing) gl_FragColor = vec4(cap * lit, 1.0);")}`; }; c.customProgramCacheKey = () => "sawn"; made.set(m, c); return c;
  };
  return { plane, lit, covers: [], cut: [], cover(o) { o.traverse((q) => { if (q.material) q.material = over(q.material); }); o.visible = false; this.covers.push(o); } };
}

async function group(name, shapes, M, rest) {
  const g = new T.Group(); g.name = name;
  for (const [k, s] of Object.entries(shapes)) if (s.i.length) { await rest(); const m = s.mesh(M[k]); m.name = k; g.add(m); }
  return g;
}

function flange(s, x, dir = 1) {
  round(s, rect(x, x + 0.017 * dir, BORE + 0.001, 0.054, 0.0012));
  for (let a = OPEN[0] + 9; a < OPEN[1] - 4; a += 30) s.dark.rod(at(x - 0.005, 0.045, a * RAD), at(x + 0.023 * dir, 0.045, a * RAD), 0.0032, 6);
}
// What stands on free stretches of the pipe on the photographs: a gate valve with its black drive, a bellows, a pump below
function valve(s, x) {
  round(s, rect(x - 0.02, x + 0.02, BORE + 0.001, 0.078)); s.steel.box(x, 0.12, 0, 0.04, 0.12, 0.15); s.steel.rod([x, 0.18, 0], [x, 0.29, 0], 0.031, 28); s.black.rod([x, 0.29, 0], [x, 0.41, 0], 0.036, 28);
  s.aluminium.box(x, (TABLE - 0.075) / 2, 0, 0.05, -TABLE - 0.075, 0.09);
}
function bellows(s, x0, x1) {
  const n = Math.round((x1 - x0) / 0.007), l = []; for (let k = 0; k <= n; k++) l.push([x0 + (x1 - x0) * k / n, BORE + (k % 2 ? 0.0135 : 0.003)]); round(s, [...l, [x1, BORE + 0.0012], [x0, BORE + 0.0012]], "steel", 40);
}
function pump(s, x) {
  s.steel.rod([x, -0.02, 0], [x, -0.13, 0], 0.026, 24); s.steel.rod([x, -0.125, 0], [x, -0.142, 0], 0.052, 28); s.box.box(x, -0.206, 0, 0.17, 0.126, 0.2); s.dark.box(x, -0.206, 0.102, 0.12, 0.08, 0.006); s.cable.rod([x + 0.06, -0.2, -0.1], [x + 0.06, -0.24, -0.34], 0.006, 8);
}
// An aluminium profile along one axis, with its grooves
function profile(s, x, y, z, w, h, d) {
  s.aluminium.box(x, y, z, w, h, d); const e = 0.0008, g = 0.008;
  if (w > h && w > d) for (const q of [-0.25, 0.25]) { s.groove.box(x, y + q * h, z + d / 2, w - 0.004, g, e); s.groove.box(x, y + q * h, z - d / 2, w - 0.004, g, e); }
  else if (d > h && d > w) for (const q of [-0.25, 0.25]) { s.groove.box(x + w / 2, y + q * h, z, e, g, d - 0.004); s.groove.box(x + q * w, y + h / 2, z, g, e, d - 0.004); }
  else for (const q of [-0.25, 0.25]) { s.groove.box(x + q * w, y, z + d / 2, g, h - 0.004, e); s.groove.box(x + w / 2, y, z + q * d, e, h - 0.004, g); }
}

export const crystal = (M) => plate(M);
async function plate(M, rest = () => {}) {
  // the glowing plate, with millimetres of the enlarged beam on it; the mirror behind it is left out, or it would hide the spot
  const p = kit("steel", "crystal", "black"); p.crystal.turn(rect(-0.0005, 0.0005, 0.0003, 0.0238, 0.0001), 0, 360, null, 64); p.steel.turn(rect(-0.0018, 0.0018, 0.0238, 0.0262, 0.0005), 0, 360, null, 64); p.steel.rod([0, 0.026, 0], [0, 0.11, 0], 0.0028);
  for (const a of [0, 90, 180, 270]) for (let k = 0; k <= 5; k++) { const [, y, z] = at(0, 0.004 * k, a * RAD), up = a % 180 === 0, n = k ? 0.0011 : 0.0019; p.black.box(0.0007, y, z, 0.0001, up ? 0.0003 : 2 * n, up ? 2 * n : 0.0003); }
  return group("plate", p, M, rest);
}
// `rest` is called between two pieces of work and may take a pause
export async function machine(index, M, rest = () => {}) {
  const sawn = saw(), halved = new Map(); M.lid = M.steel;
  const all = new T.Group(), parts = new Map(), end = Math.max(...index.elements.map((e) => e.z_m)) + 0.16;
  const names = ["gun", "gun-solenoids", "cavity", "solenoid", "steering-magnet", "quadrupole", "screen"], got = await Promise.all(names.map((n) => piece(T, n, MODELS, rest))), models = Object.fromEntries(names.map((n, i) => [n, got[i]])), taken = [], last = index.elements.filter((e) => e.kind === "screen").pop().name;
  for (const m of got) m.traverse((o) => { if (!o.material) return; o.material.side = T.DoubleSide; if (o.material.name === "iron" || o.material.name === "steel") o.material.roughness = Math.max(o.material.roughness, 0.55); if (o.material.name === "copper") { o.material.roughness = 0.52; o.material.color.setRGB(0.52, 0.24, 0.12); } });
  const crystal = await plate(M, rest);
  for (const e of index.elements) {
    await rest();
    const [name, long, x] = e.name === "Gun" ? ["gun", 1, e.z_m] : e.name === "SolBF" ? ["gun-solenoids", 1, 0] : e.name === "SolM" ? ["solenoid", 0.8, e.z_m] : e.kind === "cavity" ? ["cavity", 1, e.z_m] : e.kind === "solenoid" ? ["solenoid", 1, e.z_m]
      : e.kind === "corrector" ? ["steering-magnet", Math.max(0.6, e.width_m / 0.0859), e.z_m] : e.kind === "quadrupole" ? ["quadrupole", e.width_m / 0.1684, e.z_m] : ["screen", 1, e.z_m];
    const g = models[name].clone(true); g.name = e.name; g.position.x = x; g.scale.x = long; g.userData = { element: e };
    const more = [];
    for (const c of g.children) {
      c.visible = c.userData.show !== "whole"; c.userData.at = [0, 0, 0];
      // the sheet over the tanks is taken off, and of the magnets the pieces that stand between the viewer and the beam
      if (["cover", "iron_front", "coil_front", "pole_top_front", "coil_top_front"].includes(c.name)) c.visible = false;
      const whole = (name === "quadrupole" && c.name === "frame_top") || (e.name === last && c.name === "cross") ? c.clone(true) : null;
      if (name === "quadrupole" && c.name === "frame_top") c.traverse((o) => { if (o.material) { const k = o.material; if (!halved.has(k)) { const m = k.clone(); m.clippingPlanes = [new T.Plane(new T.Vector3(0, 0, -1), 0.012)]; halved.set(k, m); } o.material = halved.get(k); } });
      if (c.name === "leads") c.visible = false;
      // the last screen is looked at from behind: what of its housing stands behind the plate is cut off
      if (e.name === last && ["cross", "shell_cut"].includes(c.name)) c.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.clippingPlanes = [new T.Plane(new T.Vector3(-1, 0, 0), x + 0.003)]; } });
      if (whole) { whole.name += "_whole"; more.push(whole); }
      if (!c.visible) sawn.cover(c); else if (c.userData.show === "cut") sawn.cut.push(c);
      if (c.name === "plate") { c.clear(); for (const o of [...crystal.children]) c.add(o.clone()); g.userData.plate = c; }
    }
    for (const c of more) { g.add(c); sawn.cover(c); }
    parts.set(e.name, g); all.add(g); const half = { cavity: 0.47, screen: 0.1, solenoid: 0.12, quadrupole: 0.1 * long, corrector: 0.055 }[e.kind]; taken.push([e.name === "Gun" ? -0.2 : x - half, e.name === "Gun" ? 0.24 : x + half, e.kind]);
  }
  // the pipe, wherever no cavity, screen or gun has its own
  const s = kit("steel", "lid", "steelCut", "dark", "inside", "black", "aluminium", "box", "cable"), own = index.elements.filter((e) => e.kind === "cavity" || e.kind === "screen").map((e) => e.name === "Gun" ? [0, 0.219] : [e.z_m - (e.kind === "screen" ? 0.093 : 0.464), e.z_m + (e.kind === "screen" ? 0.093 : 0.464)]).sort((a, b) => a[0] - b[0]);
  const free = (q) => taken.every(([a, b, k]) => k === "cavity" || k === "screen" || q < a - 0.02 || q > b + 0.02); let x = 0;
  for (const [a, b] of own) {
    await rest();
    if (a > x + 0.01) { round(s, rect(x, a, BORE + 0.0004, BORE + 0.002, 0.0002), "steel", 44); round(s, rect(x, a, BORE, BORE + 0.0004, 0.0001), "inside", 44); if (x > 0.3 && free(x + 0.01)) flange(s, x, 1); if (a < end && free(a - 0.01)) flange(s, a, -1); }
    x = Math.max(x, b);
  }
  taken.sort((a, b) => a[0] - b[0]); let edge = 0.24;
  for (const [a, b] of [...taken, [end, end]]) {
    await rest();
    const w = a - edge;
    if (w > 0.2) { const m = edge + w / 2; if (w > 0.9) for (const q of [0.14, 0.42, 0.72]) { await rest(); valve(s, edge + w * q); pump(s, edge + w * (q + 0.1)); bellows(s, edge + w * (q + 0.16), edge + w * (q + 0.16) + 0.09); flange(s, edge + w * (q + 0.16) - 0.017); flange(s, edge + w * (q + 0.16) + 0.09); } else if (w > 0.42) { valve(s, m - w * 0.22); pump(s, m + w * 0.02); bellows(s, m + w * 0.18, m + w * 0.18 + 0.08); } else bellows(s, m - 0.035, m + 0.035); }
    edge = Math.max(edge, b);
  }
  const pipe = await group("pipe", s, M, rest); all.add(pipe); sawn.cover(pipe.children.find((o) => o.name === "lid"));
  // tables of aluminium profile, with cross-beams that end in black caps
  const f = kit("aluminium", "groove", "black", "steel"), from = -0.55, to = end + 0.35, top = TABLE - 0.045, rail = top - 0.09;
  for (let q = from + 0.15; q < to; q += 0.36) { await rest(); profile(f, q, top, 0, 0.09, 0.09, 0.94); for (const z of [-1, 1]) f.black.box(q, top, z * 0.475, 0.092, 0.092, 0.012); }
  for (let a = from; a < to - 0.1; a += 3.12) {
    await rest();
    const b = Math.min(to, a + 3.1), m = (a + b) / 2, w = b - a; for (const z of [-0.36, 0.36]) { profile(f, m, rail, z, w, 0.09, 0.09); profile(f, m, -0.93, z, w - 0.1, 0.06, 0.06); for (const q of [a, b]) f.black.box(q, rail, z, 0.012, 0.092, 0.092); }
    for (let k = 0; k < 4 && a + 0.05 + k * 1 < b; k++) { const q = Math.min(b - 0.05, a + 0.05 + k * 1); for (const z of [-0.36, 0.36]) { profile(f, q, (rail - 0.045 + FLOOR + 0.04) / 2, z, 0.09, rail - 0.045 - FLOOR - 0.04, 0.09); f.steel.rod([q, FLOOR, z], [q, FLOOR + 0.04, z], 0.028, 16); f.aluminium.box(q + 0.07, rail - 0.085, z, 0.05, 0.08, 0.05, 0); } profile(f, q, -0.93, 0, 0.06, 0.06, 0.64); }
  }
  for (const e of index.elements) if (e.kind !== "cavity") { const low = { quadrupole: -0.13, corrector: -0.075, screen: -0.16, solenoid: -0.15 }[e.kind]; f.aluminium.box(e.z_m, (low + TABLE) / 2, 0, 0.05, low - TABLE, 0.14); f.aluminium.box(e.z_m, TABLE + 0.007, 0, 0.09, 0.014, 0.24); }
  all.add(await group("tables", f, M, rest));
  // the hall
  const h = kit("duct", "black", "green", "tray", "box", "cable", "blueCable", "yellow", "lamp", "white"), high = 1.32, r = kit("green", "tray", "lamp", "white", "cable", "blueCable", "duct");
  for (const e of index.elements) if (e.kind === "cavity") {
    const q = e.z_m; if (e.name === "Gun") continue; await rest();
    h.duct.box(q, 0, -0.36, 0.17, 0.09, 0.14); h.duct.box(q, 0.12, -0.44, 0.17, 0.3, 0.09); h.black.box(q, 0.37, -0.44, 0.19, 0.2, 0.11); for (let k = 0; k < 7; k++) h.black.box(q, 0.285 + k * 0.028, -0.44, 0.205, 0.012, 0.125); h.duct.box(q, 0.92, -0.44, 0.17, 0.9, 0.09); h.duct.box(q, 0.48, -0.44, 0.225, 0.02, 0.14); h.duct.box(q, 0.27, -0.44, 0.225, 0.02, 0.14);
  }
  for (const z of [-0.95, 0.55]) { await rest(); for (const d of [-0.2, 0.2]) r.tray.box(8.9, 1.12, z + d, 20.5, 0.07, 0.012); for (let q = -1.3; q < 19; q += 0.3) r.tray.box(q, 1.095, z, 0.025, 0.015, 0.4); for (let k = 0; k < 6; k++) (k === 3 ? r.blueCable : r.cable).rod([-1.3, 1.118 + (k % 2) * 0.012, z - 0.13 + k * 0.05], [19.1, 1.118 + (k % 3) * 0.008, z - 0.13 + k * 0.05], 0.014, 6); }
  for (let q = 0.6; q < 19; q += 2.7) { r.green.box(q, 1.21, -0.2, 0.1, 0.11, 3.6); r.lamp.box(q + 1.35, high - 0.03, 0.05, 1.2, 0.03, 0.5); }
  for (const q of [1.9, 5.9, 9.9, 13.9, 17.4]) { h.box.box(q, 0.25, -1.62, 0.36, 0.5, 0.16); h.black.box(q + 0.05, 0.36, -1.535, 0.1, 0.06, 0.01); h.tray.rod([q, 0.5, -1.64], [q, 1.3, -1.64], 0.016, 10); h.box.box(q + 0.62, 0.1, -1.64, 0.2, 0.26, 0.12); h.yellow.box(q + 0.62, 0.1, -1.575, 0.05, 0.05, 0.02); }
  for (const e of index.elements) if (e.kind === "solenoid" || e.kind === "quadrupole") { await rest(); const q = e.z_m, y0 = e.kind === "solenoid" ? 0.14 : 0.1, pts = [[q, y0, -0.12], [q + 0.05, y0 + 0.22, -0.3], [q + 0.02, 0.8, -0.7], [q, 1.1, -0.9]].map((p) => new T.Vector3(...p)); for (const d of [0, 0.03]) h.cable.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => p.clone().add(new T.Vector3(d, 0, 0)))), 24, 0.0075, 6)); }
  for (let q = 0.2; q < 19; q += 3.05) h.box.box(q, 0.05, -1.7, 0.012, 2.6, 0.012);
  r.white.box(8.9, high + 0.02, 0, 60, 0.02, 9); const roof = await group("roof", r, M, rest), hall = await group("hall", h, M, rest); roof.traverse((o) => { o.castShadow = false; }); all.add(hall, roof);
  return { all, parts, end, roof, sawn };
}
