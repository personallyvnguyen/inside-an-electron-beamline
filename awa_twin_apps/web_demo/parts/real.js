// Each piece alone, out of the real machine (../beam3d/hall.js, rebuilt after photographs, its light computed ahead of time).
// `real(name)` gives { scene, mid, uniforms, open(k), fine(pixels for a metre) }: the piece stands where it stands on the line,
// so that its light is right; the camera goes to it.
import * as T from "../beam3d/three.js";
import { baked } from "../beam3d/hall.js";

// {the model's name on this page: which third of the line, its parts there, how much of the pipe stays [m to each side],
// or `box`: what is cut out of the line because it has no name of its own there, [x from, to, y from, to, z from, to]}
// `mid`: where the camera looks, `size`: metres that the picture's height shows,
// `from`: what lies before this place [m] belongs to the room, not to the piece
const PIECES = {
  "steering-magnet": { of: 3, parts: ["DT8"], pipe: 0.16, mid: [12.014, -0.09, 0], size: 0.5 },
  quadrupole: { of: 4, parts: ["DQ4"], pipe: 0.22, mid: [13.592, -0.05, 0], size: 0.58 },
  solenoid: { of: 0, parts: ["SolL1"], pipe: 0.195, wide: 0.062, mid: [2.067, -0.04, 0], size: 0.66 },
  "gun-solenoids": { of: 0, parts: ["SolBF", "SolM"], pipe: 0, mid: [0.1, 0, 0], size: 0.84 },
  gun: { of: 0, parts: ["Gun"], pipe: 0, from: -0.045, mid: [0.11, 0, 0], size: 0.44 },
  cavity: { of: 0, parts: ["L1"], pipe: 0, mid: [1.19, -0.04, 0], size: 0.86 },
  screen: { of: 0, parts: [], box: [2.89, 3.09, -0.262, 0.75, -0.5, 0.5], mid: [2.99, 0.14, 0], size: 0.96 },
};
export const has = (name) => name in PIECES;

// the scene's own film curve (beam3d.js), here at the end of the piece's own colour
const TONE = `c = c * (1.0 + c * 0.055) / (1.0 + c * 0.72 + 0.055 * c * c); c = pow(clamp(c * vec3(1.045, 1.0, 1.03), 0.0, 1.0), vec3(1.0 / 2.2)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.52); gl_FragColor = vec4(c, 1.0);`;
const BOX = "uniform vec3 lo, hi; uniform float round; void main() { if (any(lessThan(at, lo)) || any(greaterThan(at, hi)) || length(at.yz) > round) discard;";
// the gun's outside lies in the shadow of its coils on the line: alone, it gets a little light there
const LIT = "if (m.x > 0.2 && length(at.yz) > 0.1) c = max(c, vec3(0.40, 0.19, 0.11) * (0.3 + 0.7 * max(dot(normalize(nor), from), 0.0)) * smoothstep(0.2, 0.02, dot(c, vec3(0.333))));";
let hall = null;
const begin = (progress) => (hall ||= (async () => { await Runs.open(); return baked(Runs.index, { ask: true, progress }); })().catch((e) => { hall = null; throw e; }));

export async function real(name, progress) {
  const p = PIECES[name], h = await begin(progress);
  const third = await h.need(p.of), scene = new T.Scene(), made = new Map(), lids = [];
  const limits = { lo: { value: new T.Vector3() }, hi: { value: new T.Vector3() }, round: { value: 9 } };
  // the same material with the film curve; `cut`: only what lies in the box
  const own = (m, cut) => {
    const key = `${m.uuid}${cut}`;
    if (!made.has(key)) {
      let f = m.fragmentShader.replace("gl_FragColor = vec4(c, 1.0);", TONE);
      if (name === "gun") f = f.replace("float far = distance", `${LIT} float far = distance`);
      if (cut) f = f.replace("void main() {", BOX);
      made.set(key, new T.ShaderMaterial({ uniforms: { ...m.uniforms, ...limits }, vertexShader: m.vertexShader, fragmentShader: f, side: m.side, transparent: m.transparent, depthWrite: m.depthWrite, blending: m.blending, blendSrc: m.blendSrc, blendDst: m.blendDst }));
    }
    return made.get(key);
  };
  const put = (o, cut) => {
    const q = new T.Mesh(o.geometry, own(o.userData.usual, cut));
    q.renderOrder = o.renderOrder; q.frustumCulled = false;
    if (o.userData.lid) lids.push(q);
    scene.add(q);
  };
  const solid = (g) => g.children.filter((o) => o.userData.usual && o.userData.thin === undefined);
  for (const n of p.parts) for (const o of solid(h.parts.get(n))) put(o, p.from !== undefined);
  const mid = new T.Vector3(...p.mid);
  if (p.box) { limits.lo.value.set(p.box[0], p.box[2], p.box[4]); limits.hi.value.set(p.box[1], p.box[3], p.box[5]); }
  else if (p.from !== undefined) { limits.lo.value.set(p.from, -1, -1); limits.hi.value.set(20, 1, 1); }
  else if (p.pipe) { limits.lo.value.set(mid.x - p.pipe, -1, -1); limits.hi.value.set(mid.x + p.pipe, 1, 1); limits.round.value = p.wide || 0.0345; }
  if (p.box || p.pipe) for (const o of solid(third.group)) put(o, true);
  return { scene, mid, size: p.size, shared: h.shared, on: (f) => { const was = h.on; h.on = () => { was?.(); f(); }; },
    // from closed (0) to cut open (1), set before each picture: all pieces share it
    open(k) { h.edge.value = (91 - 131 * k) * Math.PI / 180; for (const o of lids) o.visible = k < 0.999; },
    fine(scale) { return h.fine(p.of, scale > 620 ? 4096 : 2048); } };
}
