// The machine and its bunker with light computed ahead of time (path tracing; how: ../real/README.md), in six pieces along the
// beam that are loaded one after the other, the nearest first, and only those that somebody can see (`near()`). It takes the place of parts.js's machine() and of the hall:
// `await baked(index, renderer, { light })` gives { all, parts, sawn, shown, near(x), size, uniforms }.
// `shared.end`: what is round the beam beyond this place [m] is not drawn, so that one can look at the last screen from behind.
// The light in the texture is right from one direction (`from`); from others the change of the reflections is added, read from a
// round picture of the room taken in the middle of each piece.
import * as T from "./three.js";

const DATA = new URL("../real/line/", import.meta.url);
const VERT = `attribute vec2 mr; varying vec3 at, nor; varying vec2 u, m; void main() { at = position; nor = normal; u = uv; m = mr; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); at = (modelMatrix * vec4(position, 1.0)).xyz; }`;
// a wire that is followed is drawn a little thicker, so that it is found among the others
const WIDER = VERT.replaceAll("vec4(position, 1.0)", "vec4(position + normalize(normal) * 0.006, 1.0)");
const FRAG = `uniform sampler2D light, room; uniform vec3 mid, from, bunch, tint; uniform float gain, glow, ghost, end, lit, litR; uniform vec3 hot, litLo, litHi, litAt; varying vec3 at, nor; varying vec2 u, m;
vec3 lin(vec3 c) { vec3 x = pow(c, vec3(2.2)); return x / max(1.0 - x, 0.004); }
vec3 look(vec3 d, float rough) { vec3 a = (vec3(20.6, 1.38, 1.15) - at) / d, b = (vec3(-6.2, -1.2, -3.1) - at) / d, f = max(a, b); d = normalize(at + d * clamp(min(f.x, min(f.y, f.z)), 0.05, 9.0) - mid);
  return lin(textureLod(room, vec2(0.5 + atan(d.x, -d.z) * 0.15915494, 1.0 - acos(clamp(d.y, -1.0, 1.0)) * 0.31830989), rough * 6.5).rgb); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  if (at.x > end - (at.z > 0.09 ? 0.16 : 0.0) && abs(at.y) < 0.3 && abs(at.z) < 0.9) discard;
  vec3 c = lin(texture2D(light, u).rgb), n = normalize(nor), v1 = normalize(at - cameraPosition); float far = distance(at, cameraPosition), metal = smoothstep(0.2, 0.45, m.x);
  // near by, the texture's grains are larger than the screen's: the grain of the turned or milled metal is drawn here
  float close = 1.0 - smoothstep(0.35, 1.1, far), r = length(at.yz), turned = noise(vec2(at.x * 1400.0, r * 1500.0)) - 0.5, spots = noise(vec2(at.x * 160.0, atan(at.y, at.z) * 24.0)) - 0.5;
  if (m.x > 0.0) { float facing = dot(n, from), w = smoothstep(0.0, 0.3, facing); vec3 v0 = -normalize(mix(n, from, w)); float ro = clamp(m.y + turned * 0.10 * close, 0.07, 1.0), f0 = m.x;
    float k0 = f0 + (1.0 - f0) * pow(1.0 - clamp(-dot(n, v0), 0.0, 1.0), 5.0) * (1.0 - ro), k1 = f0 + (1.0 - f0) * pow(1.0 - clamp(-dot(n, v1), 0.0, 1.0), 5.0) * (1.0 - ro), off = smoothstep(0.0, 0.35, 1.0 - dot(v0, v1));
    vec3 was = look(reflect(v0, n), ro) * k0, now = look(reflect(v1, n), ro) * k1, tone = f0 > 0.2 ? c / max(max(c.r, max(c.g, c.b)), 0.001) : vec3(1.0);
    float open = smoothstep(0.0, 0.25, dot(c, vec3(0.333)));                      // no reflection of the lamps where none reaches
    c = max(c * 0.55, c + (now - was) * tone * 0.55 * off * open); c *= 1.0 + close * metal * (turned * 0.20 + spots * 0.10); }
  if (glow > 0.0) { vec3 w = bunch - at; float d2 = dot(w, w), f = max(dot(n, w * inversesqrt(d2)), 0.0) * 0.85 + 0.15; c += glow * vec3(0.50, 1.0, 0.16) * c / max(max(c.r, max(c.g, c.b)), 0.02) * f * 0.03 / (d2 + 0.010); }
  c = c * gain * tint + hot * (0.45 + 0.55 * max(0.0, -dot(n, v1)));
  // what the pointer is on (../real/names.js), lit softly
  if (lit > 0.0) { vec3 q = step(litLo, at) * step(at, litHi); c += lit * q.x * q.y * q.z * (1.0 - smoothstep(0.55, 1.0, distance(at, litAt) / litR)) * (c * 0.75 + vec3(0.045, 0.085, 0.02)); }
  if (ghost > 0.0) { float e = 1.0 - abs(dot(n, v1)); c = (c * 0.05 + vec3(0.16, 0.22, 0.26) * e * e * e * 0.22) * ghost; }
  gl_FragColor = vec4(c, 1.0);
}`;
const GLASS = `uniform sampler2D room; uniform vec3 mid; uniform float gain, end; varying vec3 at, nor; varying vec2 u, m; void main() { if (at.x > end - (at.z > 0.09 ? 0.16 : 0.0) && abs(at.y) < 0.3 && abs(at.z) < 0.9) discard; vec3 n = normalize(nor), v = normalize(at - cameraPosition); if (dot(n, v) > 0.0) n = -n; vec3 d = reflect(v, n); float k = 0.05 + 0.95 * pow(1.0 - abs(dot(n, v)), 5.0); vec3 x = pow(textureLod(room, vec2(0.5 + atan(d.x, -d.z) * 0.15915494, 1.0 - acos(clamp(d.y, -1.0, 1.0)) * 0.31830989), 0.5).rgb, vec3(2.2)); gl_FragColor = vec4(x / max(1.0 - x, 0.004) * k * gain * 0.8, k * 0.8); }`;

// a file, told to `got` as it comes in
async function whole(url, got) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); if (!got || !r.body) return r.arrayBuffer();
  const list = [], from = r.body.getReader(); for (;;) { const { done, value } = await from.read(); if (done) break; list.push(value); got(value.length); } return new Blob(list).arrayBuffer();
}
// the shapes are read in a worker (hall-read.js), or here where the browser has none
let hand, asks = 0; const asked = new Map();
async function shapes(name, what, got) {
  const url = new URL(name, DATA).href, here = async () => (await import("./hall-read.js")).read(url, what, got);
  if (hand === undefined) try { hand = new Worker(new URL("./hall-read.js", import.meta.url), { type: "module" }); hand.onmessage = ({ data: d }) => { const q = asked.get(d.id); if (!q) return; if (d.got) return q.got?.(d.got); asked.delete(d.id); d.error ? q.no(new Error(d.error)) : q.ok(d.r); }; hand.onerror = () => { hand = null; for (const q of asked.values()) q.here(); asked.clear(); }; } catch { hand = null; }
  if (!hand) return here();
  return new Promise((ok, no) => { const id = ++asks; asked.set(id, { ok, no, got, here: () => here().then(ok, no) }); hand.postMessage({ id, url, what }); });
}
async function picture(name, levels = 3, got) {
  const b = await createImageBitmap(new Blob([await whole(new URL(name, DATA), got)]), { colorSpaceConversion: "none", imageOrientation: "flipY" }), t = new T.CanvasTexture(b);
  t.flipY = false; t.generateMipmaps = true; t.minFilter = 1008 /* linear, between its smaller copies too */; t.anisotropy = levels; t.needsUpdate = true; return t;
}
export async function baked(index, options = {}) {
  const info = await (await fetch(new URL("line.json", DATA))).json(), all = new T.Group(), parts = new Map(), light = Boolean(options.light);
  const shared = { from: { value: new T.Vector3(...info.from) }, bunch: { value: new T.Vector3() }, glow: { value: 0 }, ghost: { value: 0 }, end: { value: 99 }, hot: { value: new T.Color(0, 0, 0) }, gain: { value: 1.7 }, tint: { value: new T.Color(1, 1, 1) }, lit: { value: 0 }, litR: { value: 1 }, litLo: { value: new T.Vector3() }, litHi: { value: new T.Vector3() }, litAt: { value: new T.Vector3() } };
  const lids = [], cables = [], wires = new Map(), glassy = [], hot = { value: new T.Color(1.5, 0.62, 0.08) }, through = { value: new T.Color(0.42, 0.17, 0.02) };
  const start = options.first ?? 1.5;
  const bundle = (name) => { const q = new T.Group(); q.userData.way = info.wires?.[name]; wires.set(name, q); all.add(q); };
  for (const p of info.pieces) for (const [name] of [...p.runs, ...(p.fine?.runs || [])]) if (name.startsWith("W:") && !wires.has(name.slice(2))) bundle(name.slice(2));
  for (const e of index.elements) { const g = new T.Group(); g.name = e.name; g.userData = { element: e }; parts.set(e.name, g); all.add(g); }
  const pieces = info.pieces.map((p, i) => ({ ...p, i: p.id ?? i, size: 0, group: new T.Group() })); for (const p of pieces) all.add(p.group);
  // how far what the page waits for is: the sizes stand in line.json
  let come = 0, awaited = 0, far = 0; const got = (n) => { come += n; if (!options.progress || api?.shown) return; far = Math.max(far, Math.min(1, come / Math.max(awaited, 1))); options.progress(far); }, weigh = (p, ...names) => { for (const n of names) awaited += n === "main" ? p.bytes || 7e5 : n === "fine" ? p.fine?.bytes || 0 : p.pictures?.[n] || 2e5; };
  const box = (p) => ({ lo: p.lo, d: p.d }), read = (p, fine) => shapes(fine ? `${p.i}-fine.bin.gz` : `${p.i}.bin.gz`, { p: fine ? p.fine : { n: p.n, t: p.t, runs: p.runs }, box: box(p), round: Boolean(p.fine), light }, got);
  const load = async (p) => {
    const first = 1024; weigh(p, "main", first, "room"); const [g, tex, room] = await Promise.all([read(p), picture(`${p.i}-${first}.webp`, 8, got), picture(`${p.i}-room.webp`, 1, got)]);
    p.uniforms = { ...shared, light: { value: tex }, room: { value: room }, mid: { value: new T.Vector3(...p.mid) } }; p.size = first;
    const M = new T.ShaderMaterial({ uniforms: p.uniforms, vertexShader: VERT, fragmentShader: FRAG }), G = new T.ShaderMaterial({ uniforms: p.uniforms, vertexShader: VERT, fragmentShader: GLASS, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    const ghosts = new T.ShaderMaterial({ uniforms: { ...p.uniforms, ghost: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor }), lit = new T.ShaderMaterial({ uniforms: { ...p.uniforms, hot }, vertexShader: WIDER, fragmentShader: FRAG }), behind = new T.ShaderMaterial({ uniforms: { hot: through }, vertexShader: WIDER, fragmentShader: "uniform vec3 hot; void main() { gl_FragColor = vec4(hot, 1.0); }", transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor }); p.more = [ghosts, lit]; ghosts.uniforms.ghost.value = api.thick ?? 1;
    p.looks = { M, G, ghosts, lit, behind }; build(p, g, p.runs); api.on?.();
  };
  // the small things of a piece (screws, clamps), only where one is near enough to see them
  const small = async (p, main) => { if (!p.fine || light || p.small) return p.small; weigh(p, "fine"); return p.small = Promise.all([read(p, true), main]).then(([g]) => { build(p, g, p.fine.runs); api.on?.(); }, (e) => { p.small = null; throw e; }); };
  const build = (p, g3, runs) => {
    const { M, G, ghosts, lit, behind } = p.looks, A = { position: new T.BufferAttribute(g3.position, 3), normal: new T.BufferAttribute(g3.normal, 4, true), uv: new T.BufferAttribute(g3.uv, 2, true), mr: new T.BufferAttribute(g3.mr, 2, true) }, ix = new T.BufferAttribute(g3.index, 1);
    for (const [k, [name, lid, from, count, kind]] of runs.entries()) {
      if (light && kind === "fine") continue; const g = new T.BufferGeometry(); for (const [n, a] of Object.entries(A)) g.setAttribute(n, a); g.setIndex(ix); g.setDrawRange(from * 3, count * 3);
      const ends = new T.BufferGeometry(); ends.setAttribute("position", new T.Float32BufferAttribute(g3.boxes[k], 3)); ends.computeBoundingBox(); ends.computeBoundingSphere(); g.boundingBox = ends.boundingBox; g.boundingSphere = ends.boundingSphere;
      const mine = name.startsWith("W:");
      const o = new T.Mesh(g, kind === "glass" ? G : M); o.renderOrder = kind === "glass" ? 5 : 0; o.userData.fine = kind === "fine"; if (lid) { o.userData.lid = true; o.visible = api.closed > 0.001; lids.push(o); } if (lid) o.material = lidded(M, p); o.userData.usual = o.material;
      if (kind !== "wire") { o.userData.ghost = lid ? null : ghosts; glassy.push(o); }
      if (kind === "wire") { o.userData.thin = ghosts; cables.push(o); if (api.veiled) o.material = ghosts; }
      if (mine) { o.userData.lit = lit; o.userData.behind = new T.Mesh(g, behind); o.userData.behind.visible = false; o.userData.behind.renderOrder = 8; wires.get(name.slice(2)).add(o, o.userData.behind); } else (parts.get(name) || p.group).add(o);
      api.dress(o);
    }
  };
  // the lid is taken off round the beam: what lies beyond the angle `edge` is not drawn
  const edge = { value: 9 }, made = new Map(), lidded = (M, p) => { if (!made.has(p.i)) made.set(p.i, new T.ShaderMaterial({ uniforms: { ...p.uniforms, edge }, vertexShader: VERT, fragmentShader: FRAG.replace("void main() {", "uniform float edge; void main() { if (atan(at.y, -at.z) > edge) discard;"), side: T.DoubleSide })); return made.get(p.i); };
  const api = { all, parts, pieces, shared, closed: 0, roof: new T.Group(), end: 17.95, lids, edge, light, wires, only: false, followed: null,
    // "Only the wiring": all else as thin glass. And one part's own wires alight, faintly also where something hides them
    dress(o) { if (o.userData.ghost !== undefined) { o.material = (api.only || api.veiled) && o.userData.ghost ? o.userData.ghost : o.userData.usual; if (o.userData.lid) o.visible = !api.only && !api.veiled && api.closed > 0.001; } if (o.userData.lit) { const on = api.followed && o.parent === wires.get(api.followed); o.material = on ? o.userData.lit : o.userData.usual; o.userData.behind.visible = Boolean(on); } },
    // the whole machine as glass, `k` thick (1) to nearly gone (0); null gives it back
    veil(k) { const on = k !== null; for (const p of pieces) if (p.more) p.more[0].uniforms.ghost.value = on ? k : 1; if (on === Boolean(api.veiled)) return; api.veiled = on; for (const o of glassy) api.dress(o); for (const o of cables) o.material = on ? o.userData.thin : o.userData.usual; },
    wiring(yes) { api.only = Boolean(yes); for (const o of glassy) api.dress(o); }, follow(name) { api.followed = name; for (const g of wires.values()) for (const o of g.children) if (o.userData.lit) api.dress(o); return wires.get(name)?.userData.way || null; },
    // Called for each picture: `x` where one looks, `fine` the canvas's points for a metre there, `view` the camera's matrix. It
    // loads the pieces that are in the picture or not far along the line, the rest once somebody takes hold of the scene (`whole()`);
    // small things and finer textures only near by, as fine as the window can show. The finest, which take 90 MB each on the
    // graphics card, only where one stays for a moment, two at once; the coarser ones stay for the rest
    near(x, fine = 9999, view) {
      const now = performance.now(); if (now < (api.held || 0)) return; const off = (p) => (x > p.from && x < p.to ? 0 : Math.min(Math.abs(x - p.from), Math.abs(x - p.to)));
      if (view) for (const p of pieces.filter((p) => !p.asked && (api.all_ || off(p) < 3.5 || inside(p, view))).sort((a, b) => off(a) - off(b))) want(p);
      if (Math.abs(x - (api.x ?? 99)) > 0.15) { api.x = x; api.since = now; }
      if (light || fine < 350) return; const close = pieces.filter((p) => p.size && off(p) < 1.2); for (const p of close) if (!p.small) work(small(p));
      if (api.busy) return; let size = fine < 1500 ? 2048 : 4096; if (size === 4096 && now - api.since < 1000) { size = 2048; clearTimeout(api.later); api.later = setTimeout(() => api.on?.(), 1050); }
      const p = close.find((q) => q.size < size); if (p) work(finer(p, size));
    },
    whole() { if (!api.all_) { api.all_ = true; api.on?.(); } },
    // when all that `near()` has asked for so far is there
    async settled() { while (at.size) await Promise.allSettled([...at]); api.shown = true; },
    sawn: { lit: { value: 1 } } };
  api.close = (k) => { api.closed = k; edge.value = (-40 + 131 * k) * Math.PI / 180; for (const o of lids) o.visible = k > 0.001 || (o.parent?.userData.apart > 0); };
  const at = new Set(), work = (q) => { const o = q.catch((e) => { console.error(e); api.held = performance.now() + 5000; }).finally(() => { at.delete(o); api.on?.(); }); at.add(o); return q; };
  // one piece after the other, the nearest first
  let turn = Promise.resolve(); const want = (p) => { p.asked = true; const q = turn.then(() => load(p)); turn = q.catch(() => { p.asked = false; }); return work(q); };
  // is a piece's box in the picture? Not if all its corners lie beyond one of the picture's sides
  const inside = (p, { elements: m }) => {
    const out = [0, 0, 0, 0, 0]; for (let c = 0; c < 8; c++) { const X = p.lo[0] + (c & 1) * p.d[0], Y = p.lo[2] + (c >> 1 & 1) * p.d[2], Z = -(p.lo[1] + (c >> 2) * p.d[1]), f = (i) => m[i] * X + m[4 + i] * Y + m[8 + i] * Z + m[12 + i], a = f(0), b = f(1), w = f(3); out[0] += a > w; out[1] += a < -w; out[2] += b > w; out[3] += b < -w; out[4] += w < 0; } return !out.includes(8);
  };
  const finer = async (p, size) => {
    api.busy = true; weigh(p, size);
    try { const t = await picture(`${p.i}-${size}.webp`, 8, got), old = p.uniforms.light.value, put = (q, t) => { q.uniforms.light.value = t; for (const m of q.more) m.uniforms.light.value = t; if (made.has(q.i)) made.get(q.i).uniforms.light.value = t; };
      put(p, t); if (size === 4096) { p.low = old; p.lowSize = p.size; } else old.dispose(); p.size = size; p.used = performance.now();
      const big = pieces.filter((q) => q.size === 4096).sort((a, b) => a.used - b.used); if (big.length > 2) { const q = big[0]; q.uniforms.light.value.dispose(); put(q, q.low); q.size = q.lowSize; }
    } finally { api.busy = false; }
  };
  const line = [...pieces].sort((a, b) => Math.abs((a.from + a.to) / 2 - start) - Math.abs((b.from + b.to) / 2 - start)); 
  // `ask`: a page that shows single parts loads only the pieces it needs, api.need(0 to 5), and their finer textures, api.fine(id, 2048 or 4096)
  if (options.ask) {
    const asked = new Map(), of = (id) => pieces.find((p) => p.i === id);
    api.need = (id) => { if (!asked.has(id)) { const main = load(of(id)); asked.set(id, Promise.all([main, light || small(of(id), main)]).then(() => of(id), (e) => { asked.delete(id); throw e; })); } return asked.get(id); };
    api.fine = async (id, size) => { const p = await api.need(id); if (light || p.want >= size || p.size >= size) return; p.want = size; const t = await picture(`${id}-${size}.webp`, 8), u = p.uniforms.light; if (p.size > size) { t.dispose(); return; } u.value.dispose(); u.value = t; p.size = size; api.on?.(); };
    return api;
  }
  await want(line[0]);
  return api;
}
