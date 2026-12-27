// The beamline's parts as shapes. Positions and lengths are the machine's (index.json); the shapes are drawn, with the
// cavities' cells where the field maps have them. Axes: X along the beam [m], Y up, Z towards the viewer (minus the lab's
// x). An angle round the beam goes from up (0) towards the viewer (90 degrees); the part towards the viewer is cut out.
import * as T from "./three.js";

const RAD = Math.PI / 180;
export const BORE = 0.1, CUT = [18, 128], FLOOR = -1.22;
const mix = (a, b, t) => a + (b - a) * t;
const at = (x, r, a) => [x, r * Math.cos(a), r * Math.sin(a)];

class Shape {
  constructor() { this.p = []; this.n = []; this.i = []; this.d = []; this.away = [0, 0, 0]; }
  // Where what is added from now on goes when the part is taken apart [m]
  out(x = 0, y = 0, z = 0) { this._fill(); this.away = [x, y, z]; return this; }
  _fill() { while (this.d.length < this.p.length) this.d.push(...this.away); }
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
    this._fill(); if (this.d.some((v) => v)) { g.morphAttributes.position = [new T.BufferAttribute(new Float32Array(this.d), 3)]; g.morphTargetsRelative = true; }
    const m = new T.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
  }
}

const rect = (x0, x1, r0, r1, c = 0.004) => [[x0 + c, r0], [x1 - c, r0], [x1, r0 + c], [x1, r1 - c], [x1 - c, r1], [x0 + c, r1], [x0, r1 - c], [x0, r0 + c]];
const OPEN = [CUT[1], CUT[0] + 360];

export function materials() {
  const m = (color, metalness, roughness, more) => new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide, ...more });
  return {
    copper: m(0xc97a4c, 1, 0.34), cut: m(0xe09a68, 0.9, 0.42), steel: m(0x9da3a9, 1, 0.42), steelCut: m(0xaab0b6, 0.8, 0.5), inside: m(0x1b1f22, 0.7, 0.55), dark: m(0x34383d, 0.75, 0.5),
    coil: m(0x9a4f28, 0.6, 0.5), blue: m(0x1d56c8, 0.05, 0.42), wire: m(0xb8683c, 0.75, 0.5), hole: m(0x120d0a, 0, 1), yellow: m(0xf0b41c, 0.05, 0.42), red: m(0xc93a2c, 0.1, 0.42),
    crystal: m(0x8f958a, 0, 0.35, { transparent: true, opacity: 0.85, depthWrite: false }), frame: m(0x4b535b, 0.5, 0.55),
  };
}

// One part of the machine as a group of its shapes, one for each material; `userData.pieces` are those that come off
function group(name, shapes, M) {
  const g = new T.Group(); g.name = name;
  for (const [k, s] of Object.entries(shapes)) if (s.i.length) { const m = s.mesh(M[k]); m.name = k; g.add(m); }
  return g;
}
const send = (s, ...v) => { for (const k of Object.values(s)) k.out(...v); };
const kit = (...n) => Object.fromEntries(n.map((k) => [k, new Shape()]));

function flange(s, x, dir = 1) {
  s.steel.turn(rect(x, x + 0.018 * dir, BORE + 0.004, 0.142, 0.002), ...OPEN, s.steelCut);
  for (let a = OPEN[0] + 9; a < OPEN[1] - 4; a += 20) s.dark.rod(at(x - 0.006, 0.128, a * RAD), at(x + 0.026 * dir, 0.128, a * RAD), 0.0062, 6);
}

// A cavity's inside: cells between the walls at `walls`, with rounded noses at the holes in them
function cells(x0, x1, walls, r, closed) {
  const w = 0.011, inner = [], o = 0.03;
  if (closed) inner.push([walls[0], 0.0005], [walls[0], r - o]); else inner.push([x0, BORE], [walls[0] - 0.012, BORE], [walls[0] - 0.003, BORE + 0.003], [walls[0], BORE + 0.012], [walls[0], r - o]);
  for (let i = 0; i < walls.length - 1; i++) {
    const a = walls[i] + (i ? w : 0), b = walls[i + 1] - (i < walls.length - 2 ? w : 0);
    for (let k = 1; k <= 5; k++) { const q = k / 5 * Math.PI / 2; inner.push([a + o * (1 - Math.cos(q)), r - o + o * Math.sin(q)]); }
    for (let k = 0; k <= 5; k++) { const q = k / 5 * Math.PI / 2; inner.push([b - o * (1 - Math.sin(q)), r - o + o * Math.cos(q)]); }
    if (i < walls.length - 2) for (let k = 0; k <= 8; k++) { const q = k / 8 * Math.PI; inner.push([walls[i + 1] - w * Math.cos(q), BORE + w - w * Math.sin(q)]); }
  }
  const e = walls[walls.length - 1];
  inner.push([e, BORE + 0.012], [e + 0.003, BORE + 0.003], [e + 0.012, BORE], [x1, BORE]);
  return inner;
}

function cavity(e, F, M, gun) {
  const s = kit("copper", "cut", "steel", "steelCut", "dark"), z = gun ? 0 : e.z_m, x0 = gun ? 0 : z - e.width_m / 2, x1 = z + (gun ? e.width_m + 0.02 : e.width_m / 2);
  const d = 0.1153, walls = gun ? [0, F.zeros[0], F.zeros[0] + 2 * 0.0605] : [z - 3.5 * d, ...F.zeros.map((q) => z + q), z + 3.5 * d], r = 0.172, out = 0.2;
  const inner = cells(x0, x1, walls, r, gun);
  const line = gun ? [...inner, [x1, 0.142], [walls[2] + 0.02, 0.142], [walls[2] + 0.02, out], [-0.03, out], [-0.03, 0.0005]]
    : [...inner, [x1, 0.142], [x1 - 0.02, 0.142], [x1 - 0.02, 0.12], [walls[7] + 0.018, 0.12], [walls[7] + 0.018, out], [walls[0] - 0.018, out], [walls[0] - 0.018, 0.12], [x0 + 0.02, 0.12], [x0 + 0.02, 0.142], [x0, 0.142]];
  if (gun) s.copper.turn(line, ...OPEN, s.cut, 44);
  else {
    // such a cavity is brazed together from its cells: so it is drawn, and so it comes apart
    const w = 0.011, o = 0.03, bow = (x, y, a, b, e, f) => Array.from({ length: 7 }, (_, k) => { const q = mix(e, f, k / 6); return [x + a * Math.cos(q), y + b * Math.sin(q)]; }), H = Math.PI / 2;
    for (let i = 0; i < 7; i++) {
      const a = walls[i], b = walls[i + 1], L = i === 0, E = i === 6, x = (i - 3) * 0.075; s.copper.out(x); s.cut.out(x);
      s.copper.turn([
        ...(L ? [[a - 0.018, out], [a - 0.018, 0.12], [x0 + 0.02, 0.12], [x0 + 0.02, 0.142], [x0, 0.142], [x0, BORE], [a - 0.012, BORE], [a - 0.003, BORE + 0.003], [a, BORE + 0.012]] : [[a + 0.0004, out], ...bow(a + 0.0004, BORE + w, w, w, -H, 0)]),
        ...bow(a + (L ? 0 : w) + o, r - o, o, o, Math.PI, H), ...bow(b - (E ? 0 : w) - o, r - o, o, o, H, 0),
        ...(E ? [[b, BORE + 0.012], [b + 0.003, BORE + 0.003], [b + 0.012, BORE], [x1, BORE], [x1, 0.142], [x1 - 0.02, 0.142], [x1 - 0.02, 0.12], [b + 0.018, 0.12], [b + 0.018, out]] : [...bow(b - 0.0004, BORE + w, w, w, Math.PI, Math.PI + H), [b - 0.0004, out]]),
      ], ...OPEN, s.cut, 44);
    }
    send(s);
  }
  // water pipes along the outside, and the guide the radio wave comes in by
  if (!gun) {
    s.steel.out(0, 0, -0.35); for (const a of [150, 185, 220, 255, 290, 325]) s.steel.rod(at(walls[0] - 0.01, out + 0.011, a * RAD), at(walls[7] + 0.01, out + 0.011, a * RAD), 0.0095, 10);
    s.copper.out(0, 0.35); s.steel.out(0, 0.35); s.copper.box(z, 0.62, -0.1, 0.17, 0.9, 0.085); s.steel.box(z, 0.5, -0.1, 0.225, 0.03, 0.14); s.steel.box(z, 1.06, -0.1, 0.225, 0.03, 0.14);
    s.copper.box(z, 1.12, -0.66, 0.17, 0.085, 1.2);
  } else {
    send(s, -0.4); s.dark.turn(rect(-0.075, -0.03, 0.0005, 0.15), 0, 360); s.steel.turn(rect(-0.002, 0.0012, 0.0004, 0.062, 0.0005), 0, 360, null, 48); s.steel.rod([-0.42, 0, 0], [-0.07, 0, 0], 0.022, 20);
  }
  return group(e.name, s, M);
}

function coil(s, x0, x1, r0, r1) {
  const wall = 0.014, n = Math.max(3, Math.round((x1 - x0 - 2 * wall) / 0.031)), w = (x1 - x0 - 2 * wall) / n, back = r1 + 0.03;
  s.dark.out(0, 0, -0.62); s.frame.out(0, 0, -0.62);
  s.dark.turn([[x0, r0 - 0.008], [x0 + wall, r0 - 0.008], [x0 + wall, r1 + 0.006], [x1 - wall, r1 + 0.006], [x1 - wall, r0 - 0.008], [x1, r0 - 0.008], [x1, back], [x0, back]], ...OPEN, s.frame, 44);
  for (let i = 0; i < n; i++) {
    for (const k of [s.blue, s.wire, s.hole]) k.out((i - (n - 1) / 2) * 0.034);
    const a = x0 + wall + i * w + 0.0022, b = a + w - 0.0044, rows = Math.floor((r1 - r0 - 0.006) / 0.0145), c = (b - a) / 2;
    s.blue.turn(rect(a, b, r0, r1, 0.005), ...OPEN, s.blue, 44);
    // the conductors in the cut: copper, with the hole the cooling water runs in
    for (const [deg, side] of [[OPEN[0], -1], [OPEN[1], 1]]) for (let j = 0; j < rows; j++) for (const k of [0, 1]) {
      const u = deg * RAD, x = a + 0.0008 + k * c, y = r0 + 0.004 + j * 0.0145, nn = [0, -Math.sin(u) * side, Math.cos(u) * side], lift = (q, h) => [q[0], q[1] + nn[1] * h, q[2] + nn[2] * h];
      const sq = (shape, m, h) => shape.quad(lift(at(x + m, y + m, u), h), lift(at(x + c - 0.0016 - m, y + m, u), h), lift(at(x + c - 0.0016 - m, y + 0.0128 - m, u), h), lift(at(x + m, y + 0.0128 - m, u), h), nn);
      sq(s.wire, 0.0008, 0.0009); sq(s.hole, 0.0043, 0.0014);
    }
  }
}

function solenoid(e, M) {
  const s = kit("dark", "frame", "blue", "wire", "hole", "steel"), x0 = e.z_m - e.width_m / 2, x1 = e.z_m + e.width_m / 2;
  if (e.name === "SolBF") { coil(s, x0, x0 + 0.17, 0.09, 0.3); coil(s, -0.024, 0.148, 0.215, 0.33); }
  else if (e.name === "SolM") coil(s, x0 + 0.004, x1, 0.215, 0.36);
  else coil(s, x0, x1, 0.122, 0.25);
  const top = e.name === "SolM" ? 0.39 : e.name === "SolBF" ? 0.33 : 0.28, z = e.name === "SolBF" ? x0 + 0.085 : e.z_m;
  for (const k of [-0.03, 0.03]) s.steel.rod([z + k, top - 0.03, -0.12], [z + k, top + 0.3, -0.16], 0.008);
  return group(e.name, s, M);
}

function corrector(e, M) {
  const s = kit("yellow", "dark", "steel", "steelCut"), w = Math.max(0.085, e.width_m) / 2, z = e.z_m;
  // four flat loops of wire laid round the pipe: above and below for left and right, at the sides for up and down
  for (const mid of [0, 180, 270]) for (let k = 0; k < 4; k++) {
    s.yellow.out(0, Math.cos(mid * RAD) * (0.1 + k * 0.035), Math.sin(mid * RAD) * (0.1 + k * 0.035));
    const h = (35 - k * 6.2) * RAD, l = w - k * 0.0085, r = 0.124 + (k % 2) * 0.004, c = mid * RAD, pts = [], q = 0.35;
    for (const [sx, sa, first] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 0], [1, -1, 1]]) for (let j = 0; j <= 4; j++) {
      const t = first ? 1 - j / 4 : j / 4, u = t * Math.PI / 2; void u;
      pts.push(new T.Vector3(...at(z + sx * l * (1 - q * (1 - Math.cos(u)) * 1), r, c + sa * h * (1 - q * 0.6 * (1 - Math.sin(u))))));
    }
    s.yellow.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true, "centripetal"), 72, 0.0058, 7, true));
  }
  for (const d of [-1, 1]) s.dark.turn(rect(z + d * (w + 0.008) - 0.004, z + d * (w + 0.008) + 0.004, 0.108, 0.15, 0.002), ...OPEN, s.steelCut);
  return group(e.name, s, M);
}

function quadrupole(e, M) {
  const s = kit("red", "coil", "dark"), L = e.width_m, z = e.z_m, tip = 0.108, back = 0.262, put = (shape, a, len, to) => {
    const g = new T.ExtrudeGeometry(shape, { depth: len, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 10 });
    // the drawing's x across the pole, y outwards; the extrusion along the beam
    g.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(0, -Math.sin(a), Math.cos(a)), new T.Vector3(0, Math.cos(a), Math.sin(a)), new T.Vector3(1, 0, 0)).setPosition(z - len / 2, 0, 0)); to.add(g);
  };
  for (const deg of [135, 225, 315]) {
    const go = [0, 0.2 * Math.cos(deg * RAD), 0.2 * Math.sin(deg * RAD)]; s.red.out(...go); s.coil.out(0, go[1] * 2.1, go[2] * 2.1);
    const a = deg * RAD, p = new T.Shape(), n = 12, half = 0.052;
    // the pole's face is a hyperbola, as in the real thing: that makes the push grow evenly from the middle
    for (let k = 0; k <= n; k++) { const x = -half + 2 * half * k / n, y = Math.sqrt(tip * tip + x * x); k ? p.lineTo(x, y) : p.moveTo(x, y); }
    p.lineTo(0.036, 0.15); p.lineTo(0.036, back + 0.01); p.lineTo(-0.036, back + 0.01); p.lineTo(-0.036, 0.15); p.closePath();
    put(p, a, L, s.red);
    for (let k = 0; k < 6; k++) {
      const c = new T.Shape(), y0 = 0.158 + k * 0.0155, y1 = y0 + 0.0135, x0 = 0.041, x1 = 0.072 - (k < 2 ? 0.012 : 0);
      for (const q of [-1, 1]) { const c2 = new T.Shape(); c2.moveTo(q * x0, y0); c2.lineTo(q * x1, y0); c2.lineTo(q * x1, y1); c2.lineTo(q * x0, y1); c2.closePath(); put(c2, a, L + 0.012, s.coil); }
      c.moveTo(-x1, y0); c.lineTo(x1, y0); c.lineTo(x1, y1); c.lineTo(-x1, y1); c.closePath();
      for (const q of [-1, 1]) { const g = new T.ExtrudeGeometry(c, { depth: 0.024, bevelEnabled: false }); g.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(0, -Math.sin(a), Math.cos(a)), new T.Vector3(0, Math.cos(a), Math.sin(a)), new T.Vector3(1, 0, 0)).setPosition(z + q * (L / 2 + 0.018) - 0.012, 0, 0)); s.coil.add(g); }
    }
  }
  // the iron round them, open towards the viewer
  s.red.out(0, 0, -0.75);
  const yoke = new T.Shape(), oct = (r, k) => [r / Math.cos(22.5 * RAD) * Math.cos((k * 45 + 22.5) * RAD), r / Math.cos(22.5 * RAD) * Math.sin((k * 45 + 22.5) * RAD)];
  for (let k = 2; k <= 8; k++) { const p = oct(0.318, k); k > 2 ? yoke.lineTo(...p) : yoke.moveTo(...p); }
  for (let k = 8; k >= 2; k--) yoke.lineTo(...oct(0.258, k));
  yoke.closePath();
  const g = new T.ExtrudeGeometry(yoke, { depth: L, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
  g.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1), new T.Vector3(1, 0, 0)).setPosition(z - L / 2, 0, 0)); s.red.add(g);
  return group(e.name, s, M);
}

function screen(e, M) {
  const s = kit("steel", "steelCut", "dark", "inside"), z = e.z_m, plate = kit("steel", "crystal", "dark");
  s.steel.turn(rect(z - 0.075, z + 0.075, 0.159, 0.166, 0.002), ...OPEN, s.steelCut); s.inside.turn(rect(z - 0.075, z + 0.075, 0.158, 0.159, 0.0002), ...OPEN, s.steelCut);
  for (const d of [-1, 1]) s.steel.turn(rect(z + d * 0.079 - 0.006, z + d * 0.079 + 0.006, BORE + 0.004, 0.18, 0.002), ...OPEN, s.steelCut);
  // the plate hangs on a rod; an air cylinder pushes it into the beam and pulls it out again
  s.steel.rod([z, 0.44, 0], [z, 0.47, 0], 0.1, 32); s.dark.rod([z, 0.47, 0], [z, 0.74, 0], 0.034, 24); s.steel.rod([z, 0.74, 0], [z, 0.755, 0], 0.04, 24);
  for (const d of [-1, 1]) s.steel.rod([z + d * 0.06, 0.16, -0.05], [z + d * 0.06, 0.45, -0.05], 0.008);
  s.dark.box(z, -0.36, 0, 0.07, 0.13, 0.07); s.steel.rod([z, -0.3, 0], [z, -0.22, 0], 0.028, 24);
  plate.steel.turn(rect(z - 0.006, z + 0.006, 0.0905, 0.099, 0.0015), 0, 360, null, 72); plate.crystal.turn(rect(z - 0.0012, z + 0.0012, 0.0004, 0.0905, 0.0003), 0, 360, null, 72);
  for (const d of [0, 90, 180, 270]) for (let k = 0; k <= 5; k++) { const r = 0.016 * k, a = d * RAD, long = k ? 0.0045 : 0.007; if (k < 6) plate.dark.box(z + 0.0016, r * Math.cos(a), r * Math.sin(a), 0.0004, Math.abs(Math.sin(a)) > 0.5 ? long * 2 : 0.0011, Math.abs(Math.sin(a)) > 0.5 ? 0.0011 : long * 2); }
  plate.steel.rod([z, 0.098, 0], [z, 0.47, 0], 0.007);
  const g = group(e.name, s, M), p = group("plate", plate, M); g.add(p); g.userData.plate = p; return g;
}

export function machine(index, fields, M) {
  const all = new T.Group(), parts = new Map(), end = Math.max(...index.elements.map((e) => e.z_m)) + 0.14;
  // a part like an earlier one is that one's shapes again, at its own place: made once, and once in the graphics' memory
  const like = new Map(), again = (e) => {
    const k = e.kind === "solenoid" && /^Sol(BF|M)$/.test(e.name) || e.name === "Gun" ? e.name : `${e.kind} ${e.width_m}`, first = like.get(k);
    if (!first) { const g = make(e); like.set(k, [g, e.z_m]); return g; }
    // clone() would write out all that `userData` holds
    const was = first[0].userData; first[0].userData = {}; const g = first[0].clone(); first[0].userData = was; g.name = e.name; g.position.x = e.z_m - first[1]; if (e.kind === "screen") g.userData.plate = g.getObjectByName("plate"); return g;
  };
  const make = (e) => (e.kind === "cavity" ? cavity(e, e.name === "Gun" ? fields.Gun : fields.L, M, e.name === "Gun") : e.kind === "solenoid" ? solenoid(e, M) : e.kind === "corrector" ? corrector(e, M) : e.kind === "quadrupole" ? quadrupole(e, M) : screen(e, M));
  for (const e of index.elements) {
    const g = again(e); g.userData.element = e; parts.set(e.name, g); all.add(g);
  }
  // the pipe: wherever no cavity and no screen's box is
  const s = kit("steel", "steelCut", "dark", "inside"), gaps = index.elements.filter((e) => e.kind === "cavity" || e.kind === "screen").map((e) => e.name === "Gun" ? [0, e.width_m + 0.02] : e.kind === "screen" ? [e.z_m - 0.085, e.z_m + 0.085] : [e.z_m - e.width_m / 2, e.z_m + e.width_m / 2]).sort((a, b) => a[0] - b[0]);
  let x = 0;
  const near = (q) => index.elements.some((e) => e.kind !== "cavity" && e.kind !== "screen" && Math.abs(e.z_m - q) < Math.max(e.width_m, 0.08) / 2 + 0.03);
  for (const [a, b] of [...gaps, [end, end]]) {
    if (a > x + 0.01) { s.steel.turn(rect(x, a, BORE + 0.001, BORE + 0.006, 0.0005), ...OPEN, s.steelCut, 44); s.inside.turn(rect(x, a, BORE, BORE + 0.001, 0.0002), ...OPEN, s.steelCut, 44); if (x > 0.3 && !near(x)) flange(s, x, 1); if (a < end && !near(a)) flange(s, a, -1); }
    x = Math.max(x, b);
  }
  for (const q of [12.65, 14.9, 15.5, 15.503]) flange(s, q, q === 15.503 ? -1 : 1);
  all.add(group("pipe", s, M));
  // what it stands on
  const f = kit("frame", "steel", "dark"), from = -0.5, to = end + 0.3;
  for (const z of [-0.2, 0.2]) { f.frame.box((from + to) / 2, -0.66, z, to - from, 0.014, 0.09); f.frame.box((from + to) / 2, -0.76, z, to - from, 0.014, 0.09); f.frame.box((from + to) / 2, -0.71, z, to - from, 0.09, 0.012); }
  for (let q = 0; q < to; q += 1.62) {
    for (const z of [-0.2, 0.2]) { f.frame.box(q, -0.99, z, 0.075, 0.45, 0.075); f.steel.box(q, FLOOR + 0.006, z, 0.17, 0.012, 0.15); }
    f.frame.box(q, -0.95, 0, 0.05, 0.05, 0.4);
  }
  for (const e of index.elements) if (e.kind !== "screen") {
    const low = { cavity: -0.2, quadrupole: -0.318, corrector: -0.15, solenoid: e.name === "SolM" ? -0.39 : e.name === "SolBF" ? -0.33 : -0.28 }[e.kind];
    for (const d of e.kind === "cavity" && e.name !== "Gun" ? [-0.32, 0.32] : [0]) { f.steel.rod([e.z_m + d, low + 0.01, 0], [e.z_m + d, -0.65, 0], e.kind === "corrector" ? 0.011 : 0.024); f.frame.box(e.z_m + d, -0.648, 0, 0.09, 0.012, 0.42); if (e.kind === "cavity") f.frame.box(e.z_m + d, -0.21, -0.03, 0.05, 0.035, 0.26); }
  }
  all.add(group("stand", f, M));
  return { all, parts, end };
}
