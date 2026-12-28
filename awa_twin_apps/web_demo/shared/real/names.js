// The name of everything in the photorealistic room: a thin dashed line goes from each thing to its name, which stands in the
// free space beside it. The names go with the machine, never lie on one another, and more of them come when one comes nearer.
//
//   import { names } from "../real/names.js";                      // brings names.css; the box needs a position of its own
//   const n = await names(scene, box, { root: "../", fly });      // `scene` from ../beam3d/beam3d.js with `real`
//   n.mode("all")                                                  // or "hover": only what one points at; or "off". n.now
//   n.touch(x, y)                                                  // the card of what is at this place of the box, true if something is
//   switcher((mode) => ...)                                        // the row of buttons All, On hover, Off; its set(mode); its now is remembered
//   n.words(element)                                               // {title, text} for a part of the machine
//   n.open(element), n.close()                                     // its card, without flying there
//   n.few(true)                                                    // only the main parts, where something else is shown too
//   n.end()                                                        // before the scene goes
//
// `cut(1)` opens the machine for what is inside it. `fly(camera, element)` takes the camera to a thing, or to a part of the machine (default: scene.camera); `free()` may give what covers the box, as elements, and `taken()` as {x, y, w, h};
// `onopen(element or null)` tells which part of the machine a card is for.
//
// What the things are called, and how sure we are, stands in names.json: `sure` is photo, paper, probably or ours. A name that is
// not proved says "probably" itself. The places of the machine's parts come from the run's index.json, all others from make/line.py.
import * as T from "../beam3d/three.js";

const HERE = import.meta.url, REACH = 8; // metres from the eye: nothing further away has a name
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const OWN = { Gun: "gun", SolBF: "around-gun", SolM: "behind-gun" };
// Where a name may stand, from its thing [CSS px]: straight above first, then aside and further away
const WAYS = []; for (const h of [38, 62, 88, 116, 148, 184, 224, 268]) for (const x of [0, -46, 46, -100, 100, -160, 160]) WAYS.push([x, h, h + Math.abs(x) * 0.55]);
WAYS.sort((a, b) => a[2] - b[2]);

const RAD = Math.PI / 180;

// The three positions of "Names". The visitor's choice is remembered for all pages
const TAP = matchMedia("(hover: none)").matches, MODES = [["all", "All"], ["hover", TAP ? "On tap" : "On hover"], ["off", "Off"]];
// `kept` is where the choice is remembered: the room and the simulator each have their own, so that names switched on in
// the room do not follow into the simulator
export function switcher(change, first = "all", kept = "names-mode") {
  let now = first; try { const k = localStorage.getItem(kept); if (MODES.some((m) => m[0] === k)) now = k; } catch { /* a browser that keeps nothing */ }
  const e = document.createElement("div"), word = document.createElement("span"); e.className = "names-switch"; e.setAttribute("role", "group"); e.setAttribute("aria-label", "Names of the things"); word.textContent = "Names"; e.append(word);
  const set = (m) => { now = m; buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(MODES[i][0] === now))); };
  const buttons = MODES.map(([id, text]) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.addEventListener("click", () => { set(id); try { localStorage.setItem(kept, id); } catch { /* as above */ } change(id); }); e.append(b); return b; }); set(now);
  return { element: e, set, get now() { return now; } };
}

export async function names(scene, box, { root = "../", taken = () => [], fly = (to) => scene.camera(to, 1.4), free = () => [], cut = (k) => scene.cut(k), onopen = () => {} } = {}) {
  if (!document.querySelector("link[data-names]")) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = new URL("./names.css", HERE).href; l.dataset.names = ""; document.head.append(l); await new Promise((ok) => { l.onload = l.onerror = ok; }); }
  const [kinds, terms] = await Promise.all([new URL("./names.json", HERE).href, `${root}terms.json`].map(async (u) => (await fetch(u)).json()));
  const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
  const layer = make("div", { className: "names", hidden: true }), lines = make("canvas"), pen = lines.getContext("2d"), card = make("section", { className: "name-card", hidden: true });
  lines.setAttribute("aria-hidden", "true"); card.setAttribute("aria-label", "What this is"); card.setAttribute("aria-live", "polite"); layer.append(lines);
  const tip = make("div", { className: "name-tip", hidden: true }); tip.setAttribute("role", "tooltip"); box.append(layer, card, tip);

  const things = [];
  for (const [id, k] of Object.entries(kinds)) for (const at of k.at) things.push({ id, k, at, text: k.name, own: k.own?.[k.at.indexOf(at)] });
  for (const e of scene.index.elements) { const id = OWN[e.name] || e.kind, k = kinds[id]; if (k) things.push({ id, k, element: e, at: [e.z_m, k.top, 0], text: ["Gun", "SolBF"].includes(e.name) ? k.name : `${k.name} ${e.name}`, own: k.own[0], from: [e.z_m, 0, 0] }); }
  const eye = scene.eye.position;
  let mode = "off", kept = false, on = false, few = false, seen = "", chosen = null, pixels = 1;

  const size = () => { pixels = Math.min(2, devicePixelRatio || 1); lines.width = Math.round(scene.cssw * pixels); lines.height = Math.round(scene.cssh * pixels); };
  // all names are measured together: one after the other the browser would lay out the page anew for each
  const wide = (t) => { if (!t.w) { const all = things.filter((o) => !o.w); for (const o of all) { o.b ||= button(o); o.b.style.visibility = "hidden"; layer.append(o.b); } for (const o of all) { o.w = o.b.offsetWidth; o.h = o.b.offsetHeight; } for (const o of all) { if (!o.is && !o.was) o.b.remove(); o.b.style.visibility = ""; } } return t.w; };
  function button(t) {
    const b = make("button", { type: "button", className: "name", textContent: t.text }); b.addEventListener("click", () => press(t));
    // pointed at, or reached by keyboard: its description beside it
    const tell = () => { const a = b.getBoundingClientRect(), c = box.getBoundingClientRect(), q = { x: a.left - c.left, y: a.top - c.top, w: a.width, h: a.height }; if (t === chosen) return; shine(t); hint(t, q.x + q.w / 2, q.y + q.h / 2, q); };
    b.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") tell(); }); b.addEventListener("pointerleave", () => hint(null)); b.addEventListener("focus", () => { if (b.matches(":focus-visible")) tell(); }); b.addEventListener("blur", () => hint(null));
    // the wheel turns the scene also where a name lies over it
    b.addEventListener("wheel", (e) => { e.preventDefault(); scene.canvas.dispatchEvent(new WheelEvent("wheel", e)); }, { passive: false }); return b;
  }
  const hits = (a, b, gap) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
  const inside = (p, r) => p[0] > r.x - 5 && p[0] < r.x + r.w + 5 && p[1] > r.y - 5 && p[1] < r.y + r.h + 5;
  // where a line meets its name
  const foot = (r, p) => [clamp(p[0], r.x + 6, r.x + r.w - 6), p[1] > r.y + r.h / 2 ? r.y + r.h : r.y];
  const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const crosses = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  const through = (a, b, r) => { for (let i = 1; i < 12; i++) { const x = a[0] + (b[0] - a[0]) * i / 12, y = a[1] + (b[1] - a[1]) * i / 12; if (x > r.x - 2 && x < r.x + r.w + 2 && y > r.y - 2 && y < r.y + r.h + 2) return true; } return false; };

  // --- what stands where in the picture: a small picture of the distances (red and green: metres / 32; blue: a cable or hose), read back
  // without halting. From it follows which things are hidden behind others, and what the pointer is on
  const WIDE = 480, HIGH = 300, far = new T.WebGLRenderTarget(WIDE, HIGH), small = new T.WebGLRenderTarget(160, 100);
  const depths = new T.ShaderMaterial({ uniforms: { wire: { value: 0 } }, side: T.DoubleSide, vertexShader: "varying float d; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); d = length(v.xyz); gl_Position = projectionMatrix * v; }", fragmentShader: "uniform float wire; varying float d; void main() { float k = clamp(d / 32.0, 0.0, 0.999) * 255.0; gl_FragColor = vec4(floor(k) / 255.0, floor(fract(k) * 255.0) / 255.0, wire, 1.0); }" });
  const mark = function (R, s, c, g, m) { if (m === depths) { m.uniforms.wire.value = this.userData.thin ? 1 : 0; m.uniformsNeedUpdate = true; } };
  let looking = false, looked = 0, stale = true, loaded = 0, snap = null, bytes = [new Uint8Array(WIDE * HIGH * 4), new Uint8Array(WIDE * HIGH * 4)];
  // draws the distances into `to`, as the scene's camera sees them now
  function draw(to) {
    const s = scene.scene, R = scene.renderer, was = [s.background, s.overrideMaterial, R.getRenderTarget(), R.getClearColor(new T.Color()), R.getClearAlpha()], away = s.children.filter((c) => c !== scene.machine.all && c.visible);
    scene.machine.all.traverse((o) => { if (o.isMesh && o.onBeforeRender !== mark) o.onBeforeRender = mark; });
    for (const c of away) c.visible = false; s.background = null; s.overrideMaterial = depths; R.setClearColor(0xffffff, 1);
    try { R.setRenderTarget(to); R.clear(); R.render(s, scene.eye); } finally { R.setRenderTarget(was[2]); s.background = was[0]; s.overrideMaterial = was[1]; R.setClearColor(was[3], was[4]); for (const c of away) c.visible = true; }
    return { w: to.width, h: to.height, eye: eye.clone(), back: new T.Matrix4().multiplyMatrices(scene.eye.matrixWorld, scene.eye.projectionMatrixInverse) };
  }
  const deep = (b, k) => (b[k] + b[k + 1] / 255) / 255 * 32;
  // the place in the room [m] behind the dot x, y of such a picture, or null; `at` keeps the numbers
  const ray = new T.Vector3();
  function spot(q, b, x, y) { const k = 4 * (y * q.w + x), d = deep(b, k); if (d > 31.8) return null; ray.set((x + 0.5) / q.w * 2 - 1, (y + 0.5) / q.h * 2 - 1, 0.5).applyMatrix4(q.back).sub(q.eye).normalize().multiplyScalar(d).add(q.eye); return [ray.x, ray.y, ray.z, b[k + 2] > 100]; }
  async function look() {
    looking = true; stale = false;
    const list = things.map((t) => { const p = new T.Vector3(...t.at), d = p.distanceTo(eye); p.project(scene.eye); return p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 ? [Math.floor((p.x + 1) * WIDE / 2), Math.floor((p.y + 1) * HIGH / 2), d] : null; });
    const q = draw(far), read = bytes[0]; await scene.renderer.readRenderTargetPixelsAsync(far, 0, 0, WIDE, HIGH, read);
    bytes.reverse(); q.bytes = read; snap = q;
    let changed = false; things.forEach((t, i) => {
      const q = list[i]; if (!q) return; let seen = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (deep(read, 4 * (clamp(q[1] + y, 0, HIGH - 1) * WIDE + clamp(q[0] + x, 0, WIDE - 1))) > q[2] - 0.08 - 0.12 * t.k.size) seen++;
      const hid = seen < (t.was ? 1 : 3) && t.id !== "gun"; if (hid !== Boolean(t.hid)) { t.hid = hid; changed = true; }
    });
    looked = performance.now(); looking = false; if (changed && on) { seen = ""; scene.dirty = true; } if (pointer) point();
  }

  // --- what a place belongs to: the smallest thing that reaches there
  const reach = (t) => { const o = t.from || t.at, b = t.own; return [o[0] + b[0], o[0] + b[1], o[1] + b[2], o[1] + b[3], o[2] + b[4], o[2] + b[5]]; };
  const within = (p, b) => p[0] >= b[0] && p[0] <= b[1] && p[1] >= b[2] && p[1] <= b[3] && p[2] >= b[4] && p[2] <= b[5], volume = (b) => (b[1] - b[0]) * (b[3] - b[2]) * (b[5] - b[4]);
  const boxes = things.filter((t) => t.own).map((t) => ({ t, k: t.k, b: reach(t) })); for (const [id, k] of Object.entries(kinds)) for (const b of k.zone || []) boxes.push({ id, k, b });
  boxes.sort((a, b) => volume(a.b) - volume(b.b));
  const gap = (t, p) => Math.hypot(t.at[0] - p[0], t.at[1] - p[1], t.at[2] - p[2]);
  function belongs(p) { const b = p && boxes.find((q) => Boolean(q.k.wire) === p[3] && within(p, q.b)); return b ? b.t || things.filter((t) => t.id === b.id).reduce((a, c) => (gap(c, p) < gap(a, p) ? c : a)) : null; }
  // the thing at a place of the box [CSS px], and that place in the room
  function under(x, y) {
    if (!snap) return null; const u = scene.mirrored ? 1 - x / scene.cssw : x / scene.cssw, p = spot(snap, snap.bytes, clamp(Math.floor(u * WIDE), 0, WIDE - 1), clamp(Math.floor((1 - y / scene.cssh) * HIGH), 0, HIGH - 1)), t = belongs(p); return t && { t, p };
  }

  // --- the soft light on one thing (../beam3d/hall.js)
  const light = scene.machine.shared; let lit = null;
  function shine(t, p) {
    lit = t; scene.dirty = true; if (!t) return; p ||= t.at; const w = t.k.wire && !t.own ? 0.22 : 0, b = t.own ? reach(t) : [p[0] - 1, p[0] + 1, p[1] - 1, p[1] + 1, p[2] - 1, p[2] + 1], z = !t.own && !w && t.k.zone.find((q) => within(p, q)) || t.k.zone?.[0];
    if (w) for (let i = 0; i < 6; i++) b[i] = p[i >> 1] + (i % 2 ? w : -w); else if (z && !t.own) for (let i = 0; i < 6; i++) b[i] = i % 2 ? Math.min(b[i], z[i]) : Math.max(b[i], z[i]);
    light.litLo.value.set(b[0], b[2], b[4]); light.litHi.value.set(b[1], b[3], b[5]); light.litAt.value.set(...(t.own ? [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2] : p)); light.litR.value = t.own ? 99 : w || 1;
  }

  // --- the card beside the pointer. The card of a thing that was pressed stays where it is; another way of showing names closes it
  let pointer = null, shown = null;
  function hint(t, x, y, also = null) {
    if (!t) { if (!tip.hidden) { tip.hidden = true; shown = null; } if (lit !== chosen) shine(chosen); return; }
    if (shown !== t) { shown = t; const h = make("b", { textContent: title(t.k, t.element) }); tip.replaceChildren(h, make("span", { textContent: t.k.say })); }
    tip.hidden = false; const W = scene.cssw, H = scene.cssh, w = tip.offsetWidth, h = tip.offsetHeight, over = also ? [also] : [];
    if (t.own) { // the part of the picture that the thing takes
      const b = reach(t), c = scene.projects([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [b[i & 1], b[2 + (i >> 1 & 1)], b[4 + (i >> 2)]])); if (c.every(Boolean)) { const X = c.map((p) => p[0]), Y = c.map((p) => p[1]), r = { x: Math.max(0, Math.min(...X)), y: Math.max(0, Math.min(...Y)) }; r.w = Math.min(W, Math.max(...X)) - r.x; r.h = Math.min(H, Math.max(...Y)) - r.y; over.push(r); }
    }
    let best = null, least = 1e9; const X = [x + 20, x - w - 20, x - w / 2], Y = [y + 22, y - h - 18, y - h / 2]; for (const r of over) { X.push(r.x + r.w + 10, r.x - w - 10); Y.push(r.y + r.h + 10, r.y - h - 10); }
    for (const a of X) for (const b of Y) {
      const q = { x: clamp(a, 8, W - w - 8), y: clamp(b, 8, H - h - 8), w, h }; if (x > q.x - 10 && x < q.x + w + 10 && y > q.y - 10 && y < q.y + h + 10) continue;
      const hide = over.reduce((s, r) => s + Math.max(0, Math.min(q.x + w, r.x + r.w) - Math.max(q.x, r.x)) * Math.max(0, Math.min(q.y + h, r.y + r.h) - Math.max(q.y, r.y)), 0) / (w * h), off = Math.hypot(Math.max(q.x - x, 0, x - q.x - w), Math.max(q.y - y, 0, y - q.y - h)), cost = off + 420 * hide; if (cost < least) { least = cost; best = q; }
    }
    best ||= { x: 8, y: 8 }; tip.style.transform = `translate(${Math.round(best.x)}px, ${Math.round(best.y)}px)`;
  }
  function point() { if (mode !== "hover" || !pointer) return; const u = under(...pointer); if (u) { if (lit !== u.t || !u.t.own) shine(u.t, u.p); hint(u.t, ...pointer); } else hint(null); }
  let asked = false; const spotOf = (e) => { const r = scene.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const move = (e) => { if (mode !== "hover" || e.pointerType === "touch") return; if (e.buttons) { pointer = null; hint(null); return; } pointer = spotOf(e); if (!asked) { asked = true; requestAnimationFrame(() => { asked = false; point(); }); } };
  const gone = () => { if (pointer) { pointer = null; hint(null); } };
  scene.canvas.addEventListener("pointermove", move); scene.canvas.addEventListener("pointerdown", gone); scene.canvas.addEventListener("pointerleave", gone);

  function place() {
    const W = scene.cssw, H = scene.cssh, spots = scene.projects(things.map((t) => t.at)), f = H / 2 / Math.tan(scene.eye.fov * Math.PI / 360), me = box.getBoundingClientRect();
    const covered = [card, box.querySelector(".inventory"), document.querySelector(".whatis"), ...free()].filter((e) => e && !e.hidden).map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ x: r.left - me.left, y: r.top - me.top, w: r.width, h: r.height })).concat(taken());
    const near = []; things.forEach((t, i) => {
      const p = spots[i], d = Math.hypot(t.at[0] - eye.x, t.at[1] - eye.y, t.at[2] - eye.z); t.p = p; t.is = false;
      if (!p || t.hid || few && t.k.rank < 0.85 && t !== chosen || d > REACH || p[0] < 6 || p[0] > W - 6 || p[1] < 6 || p[1] > H - 6 || covered.some((r) => p[0] > r.x && p[0] < r.x + r.w && p[1] > r.y && p[1] < r.y + r.h)) return;
      const px = t.k.size * f / d; if (px < 22) return;
      // large and near things first; one that has its name keeps it when another is only a little nearer
      t.score = t.k.rank * Math.min(1, px / 170) ** 0.55 * (1 - 0.35 * Math.abs(p[0] / W - 0.5)) * (t.was ? 1.3 : 1) * (t === chosen ? 9 : 1); near.push(t);
    });
    const most = Math.round(clamp(W * H / 34000, 7, 34)), put = [], count = {};
    while (near.length && put.length < most) {
      let best = 0; for (let i = 1; i < near.length; i++) if (near[i].score > near[best].score) best = i;
      const t = near.splice(best, 1)[0], n = count[t.id] || 0; if (n >= t.k.most) continue;
      if (put.some((o) => inside(t.p, o.r))) continue;
      const w = wide(t), h = t.h, s = t.k.side === "down" ? 1 : -1, tried = t.off ? [[t.off[0], t.off[1], -40, true]] : []; let r = null, least = 1e9;
      for (const [dx, dy, cost, kept] of [...tried, ...WAYS, ...WAYS.map(([a, b, c]) => [a, -b, c + 90])]) {
        if (cost >= least) break; const y = kept ? t.p[1] + dy : t.p[1] + (s > 0 ? dy : -dy), q = { x: t.p[0] + dx - w / 2, y: y - h / 2, w, h };
        if (q.x < 6 || q.y < 6 || q.x + w > W - 6 || q.y + h > H - 6 || covered.some((o) => hits(q, o, 6)) || put.some((o) => hits(q, o.r, 5) || inside(o.p, q))) continue;
        const a = foot(q, t.p); if (covered.some((o) => through(t.p, a, o)) || put.some((o) => crosses(t.p, a, o.p, o.foot) || through(t.p, a, o.r) || through(o.p, o.foot, q))) continue;
        // not over another thing's own place, if there is another way
        const c = cost + 26 * near.filter((o) => o.k.rank > 0.6 && o.p[0] > q.x && o.p[0] < q.x + w && o.p[1] > q.y && o.p[1] < q.y + h).length; if (c < least) { least = c; r = q; r.off = [dx, y - t.p[1]]; }
      }
      if (!r) continue;
      if (!t.off || Math.hypot(t.off[0] - r.off[0], t.off[1] - r.off[1]) > 1) { t.off = r.off; if (t.b.isConnected) t.b.remove(); }
      t.r = r; t.foot = foot(r, t.p); t.is = true; put.push(t); count[t.id] = n + 1; for (const o of near) if (o.id === t.id) o.score *= 0.72;
    }
    for (const t of things) { if (t.is) { t.b.style.transform = `translate(${t.r.x.toFixed(1)}px, ${t.r.y.toFixed(1)}px)`; if (!t.b.isConnected) layer.append(t.b); } else if (t.was) { if (shown === t) hint(null); t.b.remove(); t.off = null; } t.was = t.is; }
    if (lines.width !== Math.round(W * pixels) || lines.height !== Math.round(H * pixels)) size();
    const dark = document.documentElement.dataset.mode === "dark", under = dark ? "rgba(10,14,14,.75)" : "rgba(255,255,255,.8)", over = dark ? "#f2f4ef" : "#14181a";
    pen.setTransform(pixels, 0, 0, pixels, 0, 0); pen.clearRect(0, 0, W, H); pen.lineCap = "butt";
    for (const [colour, width, dash, dot] of [[under, 3.4, [], 4.4], [over, 1.4, [5, 4], 2.7]]) {
      pen.strokeStyle = pen.fillStyle = colour; pen.lineWidth = width; pen.setLineDash(dash); pen.beginPath(); for (const t of put) { pen.moveTo(...t.p); pen.lineTo(...t.foot); } pen.stroke();
      for (const t of put) { pen.beginPath(); pen.arc(t.p[0], t.p[1], dot, 0, 7); pen.fill(); }
    }
  }
  const watch = () => {
    const to = lit ? 1 : 0; if (light.lit.value !== to) { const v = light.lit.value + (to - light.lit.value) * 0.3; light.lit.value = Math.abs(v - to) < 0.02 ? to : v; scene.dirty = true; }
    if (mode === "off" && !kept) return; scene._place(); const m = scene.eye.matrixWorld.elements, now = `${scene.hand} ${scene.cssw} ${scene.cssh} ${scene.eye.projectionMatrix.elements[0].toFixed(4)} ${scene.eye.projectionMatrix.elements[8].toFixed(4)} ${scene.eye.projectionMatrix.elements[9].toFixed(4)} ${m.map((v) => v.toFixed(4))} ${scene.opened} ${document.documentElement.dataset.mode}`;
    if (now !== seen) { if (seen) stale = true; seen = now; if (on) place(); }
    const there = scene.machine.pieces?.filter((p) => p.size).length || 0; if (there !== loaded) { loaded = there; stale = true; }
    if (stale && !looking && performance.now() - looked > (on || pointer ? 220 : 500)) look().catch((e) => { console.error(e); looking = false; stale = false; looked = Infinity; });
  };

  const words = (e) => { const id = OWN[e.name] || e.kind, k = kinds[id]; return { title: title(k, e), text: k.say }; };
  const title = (k, e) => { const t = terms[k.term]?.term, name = e && !["Gun", "SolBF"].includes(e.name) ? `${k.name} ${e.name}` : k.name; return t && !name.toLowerCase().includes(t.toLowerCase()) ? `${name} (${t})` : name; };
  // the others of its kind that stand by themselves, along the beam; what runs on through the room is one thing
  const same = (t) => (t.own ? things.filter((q) => q.id === t.id).sort((a, b) => a.at[0] - b.at[0]) : [t]), heard = new Set();
  function open(t) {
    hint(null); chosen?.b?.setAttribute("aria-pressed", "false"); chosen = t; shine(t); layer.dispatchEvent(new CustomEvent("names", { bubbles: true, detail: t.text })); t.b ||= button(t); t.b.setAttribute("aria-pressed", "true"); const k = t.k, h = make("h2", { textContent: title(k, t.element) }), text = make("div", {}, h, make("p", { textContent: k.say })), row = make("div", { className: "more" });
    if (k.more) { const a = make("a", { href: `${root}parts/#${k.more}`, textContent: "More about it" }); row.append(a); }
    const all = same(t); if (all.length > 1) { const i = all.indexOf(t), step = (d, text) => make("button", { type: "button", textContent: text, onclick: () => { press(all[(i + d + all.length) % all.length]); [...card.querySelectorAll("button")].find((b) => b.textContent === text)?.focus({ preventScroll: true }); } }); row.append(make("span", { className: "step" }, step(-1, "Before"), ` ${i + 1} of ${all.length} `, step(1, "Next"))); }
    row.append(make("button", { type: "button", textContent: "Close", onclick: () => { close(); scene.canvas.focus({ preventScroll: true }); } })); text.append(row);
    // its picture out of this room (make/pictures.mjs)
    const pic = [make("img", { src: new URL(`./pictures/${t.id}.webp`, HERE).href, alt: `${k.name} in our 3D room`, width: 400, height: 300, onerror() { this.remove(); } })];
    card.replaceChildren(...pic, text); card.hidden = false; seen = ""; onopen(t.element || null); for (const f of heard) f(t); scene.dirty = true;
  }
  function close() { chosen?.b?.setAttribute("aria-pressed", "false"); chosen = null; card.hidden = true; shine(null); seen = ""; scene.dirty = true; onopen(null); for (const f of heard) f(null); }
  // The view of a thing: from where one stands now, or from another side where something stands before it. Each of these views is drawn
  // small and one looks how much of the thing is in it
  async function view(t, only = null) {
    const [x, y, z] = t.element ? [t.at[0], 0.02, 0] : t.at, big = t.element ? Math.max(0.45, t.element.width_m) : t.k.size, to = [eye.x - x, eye.y - y, eye.z - z], long = Math.hypot(...to) || 1, back = t.k.back;
    const from = (turn, el) => { const out = Math.abs(Math.cos(turn * RAD) * Math.cos(el * RAD)), d = Math.max(clamp(big * 1.7 + 0.5, 0.8, 2.1), back ? 2.3 : z > 0.2 ? (z + 0.62) / out : 0); return { x, y, z, az: 180 - turn, el, d, fov: clamp(2 * Math.atan((big * 0.8 + 0.22) / d) / RAD, 24, 46) }; };
    const off = clamp(((Math.atan2(to[0], to[2]) / RAD - (back ? 0 : 180)) % 360 + 540) % 360 - 180, -50, 50), up = clamp(Math.asin(to[1] / long) / RAD, -25, 38), straight = back ? 0 : 180, tries = [[straight + off, back ? 14 : up]];
    for (const a of back ? [0, -30, 30] : [0, -28, 28, -50, 50]) for (const e of back ? [14, 4] : y < -0.3 ? [2, 24] : [9, 28]) tries.push([straight + a, e]);
    const b = only || (t.own ? reach(t) : null), buffer = new Uint8Array(160 * 100 * 4); let best = null, most = -1;
    for (const [i, [turn, el]] of tries.entries()) {
      const v = from(turn, el), keep = [scene.view, scene.turned, scene.shift]; Object.assign(scene, { view: { ...scene.view, ...v }, turned: { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }, shift: 0 }); scene._place(); const q = draw(small); [scene.view, scene.turned, scene.shift] = keep; scene._place();
      await scene.renderer.readRenderTargetPixelsAsync(small, 0, 0, 160, 100, buffer); let n = 0; for (let Y = 4; Y < 96; Y += 2) for (let X = 6; X < 154; X += 2) { const p = spot(q, buffer, X, Y); if (p && (b ? within(p, b) && (t.k.wire || belongs(p)?.id === t.id) : belongs(p)?.id === t.id)) n++; }
      const c = n * (i ? 1 : 1.35); if (c > most) { most = c; best = v; } if (!i && n > 260 && !only) break;
    }
    return [best, most];
  }
  let going = 0;
  async function press(t) {
    const mine = ++going; if (t.k.inside && scene.opened < 0.95) cut(1); open(t); const [to] = await view(t).catch((e) => { console.error(e); return []; }); if (mine === going && to) { fly(to, t.element); shine(t); }
  }
  const keys = (e) => { if (e.key !== "Escape") return; if (!tip.hidden) hint(null); else if (!card.hidden) close(); }; document.addEventListener("keydown", keys);
  scene.on("frame", watch);
  const api = {
    get on() { return on; }, get now() { return mode; }, show(yes) { return api.mode(yes ? "all" : "off"); },
    mode(m) { mode = m; on = m === "all"; layer.hidden = !on; seen = ""; pointer = null; hint(null); if (!on) for (const t of things) { t.b?.remove(); t.was = t.is = false; t.off = null; } if (!card.hidden) close(); stale = true; scene.dirty = true; return api; },
    // for the list (inventory.js): the groups in their order, the thing of a kind that is nearest and in view, the light on one thing
    groups: [...new Set(["Makes and speeds up the beam", "Steers and focuses it", "Watches it", ...Object.values(kinds).map((k) => k.group)])].map((g) => [g, Object.entries(kinds).filter(([, k]) => k.group === g).sort((a, b) => a[1].order - b[1].order).map(([id, k]) => { const all = same(things.find((t) => t.id === id)); return { id, place: Object.keys(kinds).indexOf(id), name: k.name, expert: terms[k.term] && !k.name.toLowerCase().includes(terms[k.term].term.toLowerCase()) ? terms[k.term].term : "", say: k.say, things: all, count: all.length }; })]),
    nearest(id) { const l = things.filter((t) => t.id === id), p = scene.projects(l.map((t) => t.at)), cost = (t, i) => Math.hypot(t.at[0] - eye.x, t.at[1] - eye.y, t.at[2] - eye.z) + (chosen === t ? -99 : 0) + (t.hid ? 6 : 0) + (p[i] && p[i][0] > 0 && p[i][0] < scene.cssw && p[i][1] > 0 && p[i][1] < scene.cssh ? 0 : 20); return l.map((t, i) => [cost(t, i), t]).reduce((a, b) => (b[0] < a[0] ? b : a))[1]; },
    point(t) { shine(t || chosen); }, // for make/pictures.mjs
    view, all: (id) => things.filter((t) => t.id === id), reach: (t) => (t.own ? reach(t) : null), get current() { return chosen; }, follow(f) { heard.add(f); return () => heard.delete(f); }, keep(yes) { kept = yes; stale = true; },
    touch(x, y) { const u = under(x, y); if (!u) { if (!card.hidden) close(); return false; } open(u.t); shine(u.t, u.p); return true; }, at: (x, y) => under(x, y)?.t.text || null,
    words, close, open: (e) => { const t = things.find((q) => q.element === e); if (t) open(t); }, again() { seen = ""; stale = true; }, redraw() { seen = ""; }, few(yes) { few = Boolean(yes); seen = ""; }, press: (id) => { const t = typeof id === "object" ? id : things.find((q) => q.id === id || q.element?.name === id); if (t) press(t); }, end() { mode = "off"; on = false; lit = null; light.lit.value = 0; layer.remove(); card.remove(); tip.remove(); far.dispose(); small.dispose(); document.removeEventListener("keydown", keys); scene.canvas.removeEventListener("pointermove", move); }, get shown() { return things.filter((t) => t.is).map((t) => t.text); } };
  return api;
}
