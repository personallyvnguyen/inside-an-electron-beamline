// What /lab/ adds to the scene of ../beam3d/: the machine closed, half open, cut open or only the beam; x-ray; a camera
// that can be moved as well as turned; other rooms. The scene's own files are not changed.
import * as T from "../beam3d/three.js";
import { open } from "../beam3d/beam3d.js";

const RAD = Math.PI / 180, CUT = [25, 140], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const CLOSED = 0, HALF = 1 / 3, OPEN = 2 / 3, BEAM = 1;

export async function hall(canvas, index, options = {}) {
  const s = await open(canvas, { index, mode: "light", hands: false, ...options }); s.blur = false;
  cover(s); free(s, options); return s;
}

// The closed machine is the cut one with its missing side put on again. That side is cut by a plane through the beam's
// axis, which turns from the one edge of the opening to the other
function cover(s) {
  const plane = new T.Plane(new T.Vector3(0, 0, 1), 0), made = new Map(), outer = [], inner = [], shell = [];
  const over = (m) => {
    if (made.has(m)) return made.get(m); const c = m.clone(); c.clippingPlanes = [plane]; c.side = T.DoubleSide;
    // where the plane has cut a solid one sees the inside of its far wall: painted flat, it is the face of the cut
    const cap = m.color.clone().multiplyScalar(m.metalness > 0.5 ? 0.75 : 1); c.onBeforeCompile = (p) => { p.uniforms.cap = { value: cap }; p.fragmentShader = `uniform vec3 cap;\n${p.fragmentShader.replace("#include <dithering_fragment>", "#include <dithering_fragment>\n if (!gl_FrontFacing) gl_FragColor = vec4(cap * 0.8, 1.0);")}`; }; c.customProgramCacheKey = () => "cap"; made.set(m, c); return c;
  };
  for (const g of s.machine.parts.values()) for (const c of [...g.children]) {
    if (!c.visible) { c.traverse((o) => { if (o.material) o.material = over(o.material); }); outer.push(c); } else if (c.userData.show === "cut") inner.push(c);
    if (c.name === "frame_top") { const f = c.clone(true); f.traverse((o) => { if (o.material) { const m = o.material.clone(); m.clippingPlanes = null; o.material = over(m); } }); f.userData = { ...c.userData }; g.add(f); outer.push(f); }
  }
  // the pipe's missing side: its other side, turned round the axis
  const pipe = s.machine.all.children.find((c) => c.name === "pipe");
  for (const m of pipe.children) if (m.name === "steel") {
    const p = m.geometry.attributes.position.array, n = m.geometry.attributes.normal.array, ix = m.geometry.index.array, P = [], N = [];
    for (const [lo, hi, by] of [[139.9, 255.1, 115], [269.9, 385.1, 245]]) { const c = Math.cos(-by * RAD), q = Math.sin(-by * RAD); for (let i = 0; i < ix.length; i += 3) { let ok = true; for (let k = 0; k < 3 && ok; k++) { const v = ix[i + k] * 3, y = p[v + 1], z = p[v + 2], r = Math.hypot(y, z); let a = Math.atan2(z, y) / RAD; while (a < 25.5) a += 360; ok = r > 0.02 && r < 0.08 && a >= lo && a <= hi; } if (ok) for (let k = 0; k < 3; k++) { const v = ix[i + k] * 3; for (const [src, to] of [[p, P], [n, N]]) to.push(src[v], src[v + 1] * c - src[v + 2] * q, src[v + 1] * q + src[v + 2] * c); } } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); const o = new T.Mesh(g, over(m.material)); o.castShadow = true; pipe.add(o); outer.push(o);
  }
  for (const o of inner) shell.push(o);
  const glass = new Map(), ghost = { value: 1 }, dark = { value: 0 }, seen = [], all = [...s.machine.parts.values(), pipe, ...s.machine.all.children.filter((c) => c.name === "tables")];
  const xray = (m, far) => { const key = `${(Array.isArray(m) ? m[0] : m).color?.getHexString() || "888888"}${far ? "far" : ""}`; if (!glass.has(key)) glass.set(key, new T.ShaderMaterial({ uniforms: { c: { value: new T.Color(`#${key.slice(0, 6)}`) }, k: ghost, dark, w: { value: far ? 0.3 : 1 } }, vertexShader: "varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: "uniform vec3 c; uniform float k, dark, w; varying vec3 n, v; void main() { float f = 1.0 - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(mix(c * 0.55, c * 1.6 + 0.12, dark), min(1.0, (0.05 + 0.5 * f * f) * k * w)); }", transparent: true, depthWrite: false, side: T.FrontSide })); return glass.get(key); };
  for (const g of all) g.traverse((o) => { if (o.isMesh) seen.push([o, o.material, o.castShadow, g.name === "tables"]); });
  const things = s.machine.all.children.find((c) => c.name === "hall"); s.opened = null; s.rayed = false;
  // `k`: 0 closed, 1/3 half open, 2/3 cut open, 1 only the beam
  s.unveil = (k, ray = s.rayed) => {
    k = clamp(k, 0, 1); s.opened = k; const t = clamp(k / OPEN, 0, 1), a = (mix(CUT[0], CUT[1], t) + 90) * RAD, was = s.ghosted, thin = clamp((k - OPEN) / (BEAM - OPEN), 0, 1); s.rayed = ray; s.ghosted = ray || thin > 0.01;
    plane.normal.set(0, Math.cos(a), Math.sin(a)); plane.constant = t > 0.005 ? 0 : 9; for (const o of outer) o.visible = t < 0.995; for (const o of inner) o.visible = t > 0.005; ghost.value = 2.2 * mix(1, 0.14, thin); if (things) things.visible = !s.bare && thin < 0.5; dark.value = s.mode === "dark" ? 1 : 0;
    if (was !== s.ghosted) for (const [o, m, c, far] of seen) { o.material = s.ghosted ? xray(m, far) : m; o.castShadow = s.ghosted ? false : c; } s.tube.material.uniforms.k.value = mix(0.5, 2.6, Math.max(thin, ray ? 0.4 : 0)); s.tube.material.uniforms.all.value = Math.max(thin, ray ? 0.5 : 0);
    // the lamps go down with the machine, so that the beam's own light is seen
    s.lamps ??= s.tone; s.key.shadow.intensity = 1 - thin; s.tone = { ...s.lamps, exposure: s.lamps.exposure * mix(1, 0.17, thin) }; s.renderer.shadowMap.needsUpdate = true; s.dirty = true; return s;
  };
  s.unveil(OPEN);
}

// A camera one moves, turns and brings nearer: mouse, trackpad, one finger and two, keys
function free(s, options) {
  const c = s.canvas, held = new Map(); s.grip = "move"; let gap = 0, mid = null, moved = 0, turning = false;
  const fold = () => { const v = s.view, t = s.turned; s.view = { ...v, az: v.az + t.az, el: clamp(v.el + t.el, -20, 89), d: v.d * t.d }; s.turned = { az: 0, el: 0, d: 1 }; s.fly = null; s.dirty = true; return s.view; };
  s.now = () => { const v = s.fly ? s.fly.to : s.view, t = s.turned; return { ...v, az: v.az + t.az, el: v.el + t.el, d: v.d * t.d }; };
// across: along the line, so that the machine cannot be lost; up and down: higher and lower, or nearer when seen from above
  s.pan = (dx, dy) => { const v = fold(), k = 2 * v.d * Math.tan(v.fov * RAD / 2) / s.cssh * clamp(1.25 / s.eye.aspect, 1, 1.5), a = v.az * RAD, e = v.el * RAD, c = Math.cos(a); v.x = clamp(v.x - dx * k * (c < 0 ? -1 : 1) / Math.max(0.5, Math.abs(c)), -0.8, 18.8); v.z = clamp(v.z - dy * k * c * Math.sin(e), -1.1, 1.6); v.y = clamp(v.y + dy * k * Math.cos(e), -1, 0.9); s.emit("turn"); };
  s.spin = (az, el) => { const v = fold(); v.az += az; v.el = clamp(v.el + el, -14, 88); s.emit("turn"); };
  s.zoom = (f) => { const v = fold(); v.d = clamp(v.d * f, 0.16, 32); s.emit("turn"); };
  c.addEventListener("contextmenu", (e) => e.preventDefault());
  c.addEventListener("pointerdown", (e) => { held.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; mid = null; if (held.size === 1) moved = 0; c.setPointerCapture(e.pointerId); turning = (e.button === 2 || e.shiftKey || e.altKey) !== (s.grip === "turn"); c.classList.add("held"); });
  c.addEventListener("pointermove", (e) => {
    const p = held.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved < 5) return; held.set(e.pointerId, [e.clientX, e.clientY]);
    if (held.size === 1) turning ? s.spin(-dx * 0.3, dy * 0.24) : s.pan(dx, dy);
    else { const [a, b] = [...held.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (gap) { s.zoom(gap / g); s.pan(m[0] - mid[0], m[1] - mid[1]); } gap = g; mid = m; }
  });
  const end = (e) => { if (held.delete(e.pointerId) && e.type === "pointerup" && moved < 5) s.emit("press", s.pick(e.offsetX, e.offsetY)); gap = 0; if (!held.size) c.classList.remove("held"); };
  c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
  // across: along the line; up and down, or a pinch on a trackpad: nearer and away
  c.addEventListener("wheel", (e) => { e.preventDefault(); const u = e.deltaMode ? 16 : 1; if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) s.pan(-(e.deltaX || e.deltaY) * u, 0); else s.zoom(Math.exp(clamp(e.deltaY * u, -90, 90) * (e.ctrlKey ? 0.01 : 0.0022))); }, { passive: false });
  const picked = s.pick.bind(s); s.pick = (x, y) => { const hidden = []; for (const g of s.machine.parts.values()) for (const k of g.children) if (!k.visible) { hidden.push(k); g.remove(k); k.userData.of = g; } const r = picked(x, y); for (const k of hidden) k.userData.of.add(k); return r; };
}

// The room: "hall" as it is, or a plain ground of one colour without it
export function room(s, look) {
  const at = (n) => s.machine.all.children.find((c) => c.name === n), plain = Boolean(look?.plain); s.bare = plain; if (at("hall")) at("hall").visible = !plain; if (s.machine.roof) s.machine.roof.traverse((o) => { if (o.isMesh) o.visible = !plain; }); if (at("tables")) at("tables").visible = !look?.floating; s.wall.visible = !plain; s.rule.visible = !look?.floating && !plain;
  if (look?.tone) { s.tone = s.lamps = { ...s.tone, ...look.tone }; s.floor.material.color.setHex(s.tone.floor, T.SRGBColorSpace); s.wall.material.color.setHex(s.tone.wall, T.SRGBColorSpace); s.scene.fog.color.setHex(s.tone.room, T.SRGBColorSpace); if (look.floating) s.floor.visible = false; } s.dirty = true;
}
