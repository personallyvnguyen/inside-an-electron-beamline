// The name of everything in the photorealistic room: a thin dashed line goes from each thing to its name, which stands in the
// free space beside it. The names go with the machine, never lie on one another, and more of them come when one comes nearer.
//
//   import { names } from "../real/names.js";                      // brings names.css; the box needs a position of its own
//   const n = await names(scene, box, { root: "../", fly });      // `scene` from ../beam3d/beam3d.js with `real`
//   n.show(true);  n.on                                            // all names, or none
//   n.words(element)                                               // {title, text} for a part of the machine
//   n.open(element), n.close()                                     // its card, without flying there
//   n.few(true)                                                    // only the main parts, where something else is shown too
//   n.end()                                                        // before the scene goes
//
// `fly(camera, element)` takes the camera to a thing, or to a part of the machine (default: scene.camera); `free()` may give what covers the box, as elements, and `taken()` as {x, y, w, h};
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

export async function names(scene, box, { root = "../", taken = () => [], fly = (to) => scene.camera(to, 1.4), free = () => [], onopen = () => {} } = {}) {
  if (!document.querySelector("link[data-names]")) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = new URL("./names.css", HERE).href; l.dataset.names = ""; document.head.append(l); await new Promise((ok) => { l.onload = l.onerror = ok; }); }
  const [kinds, terms] = await Promise.all([new URL("./names.json", HERE).href, `${root}terms.json`].map(async (u) => (await fetch(u)).json()));
  const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
  const layer = make("div", { className: "names", hidden: true }), lines = make("canvas"), pen = lines.getContext("2d"), card = make("section", { className: "name-card", hidden: true });
  lines.setAttribute("aria-hidden", "true"); card.setAttribute("aria-label", "What this is"); card.setAttribute("aria-live", "polite"); layer.append(lines); box.append(layer, card);

  const things = [];
  for (const [id, k] of Object.entries(kinds)) for (const at of k.at) things.push({ id, k, at, text: k.name });
  for (const e of scene.index.elements) { const id = OWN[e.name] || e.kind, k = kinds[id]; if (k) things.push({ id, k, element: e, at: [e.z_m, k.top, 0], text: ["Gun", "SolBF"].includes(e.name) ? k.name : `${k.name} ${e.name}` }); }
  const eye = scene.eye.position;
  let on = false, few = false, seen = "", chosen = null, pixels = 1;

  const size = () => { pixels = Math.min(2, devicePixelRatio || 1); lines.width = Math.round(scene.cssw * pixels); lines.height = Math.round(scene.cssh * pixels); };
  const wide = (t) => { if (!t.w) { t.b ||= button(t); t.b.style.visibility = "hidden"; layer.append(t.b); t.w = t.b.offsetWidth; t.h = t.b.offsetHeight; t.b.remove(); t.b.style.visibility = ""; } return t.w; };
  function button(t) {
    const b = make("button", { type: "button", className: "name", textContent: t.text }); b.addEventListener("click", () => press(t));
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

  // What is hidden behind something else has no name: a small picture of the distances (rgb: metres / 16), read back without halting
  const far = new T.WebGLRenderTarget(320, 200), depths = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: "varying float d; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); d = length(v.xyz); gl_Position = projectionMatrix * v; }", fragmentShader: "varying float d; void main() { float k = clamp(d / 16.0, 0.0, 0.999) * 255.0; gl_FragColor = vec4(floor(k) / 255.0, floor(fract(k) * 255.0) / 255.0, 0.0, 1.0); }" }), read = new Uint8Array(320 * 200 * 4);
  let looking = false, looked = 0, stale = true, loaded = 0;
  async function look() {
    looking = true; stale = false; const s = scene.scene, R = scene.renderer, was = [s.background, s.overrideMaterial, R.getRenderTarget(), R.getClearColor(new T.Color()), R.getClearAlpha()], away = s.children.filter((c) => c !== scene.machine.all && c.visible);
    const list = things.map((t) => { const p = new T.Vector3(...t.at), d = p.distanceTo(eye); p.project(scene.eye); return p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 ? [Math.floor((p.x + 1) * 160), Math.floor((p.y + 1) * 100), d] : null; });
    for (const c of away) c.visible = false; s.background = null; s.overrideMaterial = depths; R.setClearColor(0xffffff, 1);
    try { R.setRenderTarget(far); R.clear(); R.render(s, scene.eye); } finally { R.setRenderTarget(was[2]); s.background = was[0]; s.overrideMaterial = was[1]; R.setClearColor(was[3], was[4]); for (const c of away) c.visible = true; }
    await R.readRenderTargetPixelsAsync(far, 0, 0, 320, 200, read);
    let changed = false; things.forEach((t, i) => {
      const q = list[i]; if (!q) return; let seen = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const k = 4 * (clamp(q[1] + y, 0, 199) * 320 + clamp(q[0] + x, 0, 319)); if ((read[k] + read[k + 1] / 255) / 255 * 16 > q[2] - 0.05 - 0.12 * t.k.size) seen++; }
      const hid = seen < (t.was ? 1 : 3) && t.id !== "gun"; if (hid !== Boolean(t.hid)) { t.hid = hid; changed = true; }
    });
    looked = performance.now(); looking = false; if (changed) { seen = ""; scene.dirty = true; }
  }

  function place() {
    const W = scene.cssw, H = scene.cssh, spots = scene.projects(things.map((t) => t.at)), f = H / 2 / Math.tan(scene.eye.fov * Math.PI / 360), me = box.getBoundingClientRect();
    const covered = [card, ...free()].filter((e) => e && !e.hidden).map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ x: r.left - me.left, y: r.top - me.top, w: r.width, h: r.height })).concat(taken());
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
    for (const t of things) { if (t.is) { t.b.style.transform = `translate(${t.r.x.toFixed(1)}px, ${t.r.y.toFixed(1)}px)`; if (!t.b.isConnected) layer.append(t.b); } else if (t.was) { t.b.remove(); t.off = null; } t.was = t.is; }
    if (lines.width !== Math.round(W * pixels) || lines.height !== Math.round(H * pixels)) size();
    const dark = document.documentElement.dataset.mode === "dark", under = dark ? "rgba(10,14,14,.75)" : "rgba(255,255,255,.8)", over = dark ? "#f2f4ef" : "#14181a";
    pen.setTransform(pixels, 0, 0, pixels, 0, 0); pen.clearRect(0, 0, W, H); pen.lineCap = "butt";
    for (const [colour, width, dash, dot] of [[under, 3.4, [], 4.4], [over, 1.4, [5, 4], 2.7]]) {
      pen.strokeStyle = pen.fillStyle = colour; pen.lineWidth = width; pen.setLineDash(dash); pen.beginPath(); for (const t of put) { pen.moveTo(...t.p); pen.lineTo(...t.foot); } pen.stroke();
      for (const t of put) { pen.beginPath(); pen.arc(t.p[0], t.p[1], dot, 0, 7); pen.fill(); }
    }
  }
  const watch = () => {
    if (!on) return; scene._place(); const m = scene.eye.matrixWorld.elements, now = `${scene.cssw} ${scene.cssh} ${scene.eye.projectionMatrix.elements[0].toFixed(4)} ${scene.eye.projectionMatrix.elements[8].toFixed(4)} ${scene.eye.projectionMatrix.elements[9].toFixed(4)} ${m.map((v) => v.toFixed(4))} ${document.documentElement.dataset.mode}`;
    if (now !== seen) { if (seen) stale = true; seen = now; place(); }
    const there = scene.machine.pieces?.filter((p) => p.size).length || 0; if (there !== loaded) { loaded = there; stale = true; }
    if (stale && !looking && performance.now() - looked > 220) look().catch((e) => { console.error(e); looking = false; stale = false; looked = Infinity; });
  };

  const words = (e) => { const id = OWN[e.name] || e.kind, k = kinds[id]; return { title: title(k, e), text: k.say }; };
  const title = (k, e) => { const t = terms[k.term]?.term, name = e && !["Gun", "SolBF"].includes(e.name) ? `${k.name} ${e.name}` : k.name; return t && !name.toLowerCase().includes(t.toLowerCase()) ? `${name} (${t})` : name; };
  function open(t) {
    chosen?.b?.setAttribute("aria-pressed", "false"); chosen = t; layer.dispatchEvent(new CustomEvent("names", { bubbles: true, detail: t.text })); t.b ||= button(t); t.b.setAttribute("aria-pressed", "true"); const k = t.k, h = make("h2", { textContent: title(k, t.element) }), text = make("div", {}, h, make("p", { textContent: k.say })), row = make("div", { className: "more" });
    if (k.more) { const a = make("a", { href: `${root}parts/#${k.more}`, textContent: "More about it" }); row.append(a); }
    row.append(make("button", { type: "button", textContent: "Close", onclick: () => { close(); scene.canvas.focus({ preventScroll: true }); } })); text.append(row);
    const photo = k.pic.endsWith(".jpg"), pic = k.pic ? [make("img", { src: `${root}parts/pictures/${k.pic}${photo ? "" : ".webp"}`, alt: photo ? "A photograph that shows it, mirrored" : "Our model of it", className: photo ? "photo" : "" })] : [];
    card.replaceChildren(...pic, text); card.hidden = false; seen = ""; onopen(t.element || null); scene.dirty = true;
  }
  function close() { chosen?.b?.setAttribute("aria-pressed", "false"); chosen = null; card.hidden = true; seen = ""; scene.dirty = true; onopen(null); }
  function press(t) {
    // from where one stands now, so that nothing comes between; nearer by a narrower view where the machine is in the way
    const [x, y, z] = t.element ? [t.at[0], 0.02, 0] : t.at, big = t.element ? Math.max(0.45, t.element.width_m) : t.k.size, to = [eye.x - x, eye.y - y, eye.z - z], long = Math.hypot(...to) || 1;
    let el = clamp(Math.asin(to[1] / long) / RAD, -25, 38), turn = Math.atan2(to[0], to[2]) / RAD; if (t.k.back) { turn = clamp(turn, -35, 35); el = 14; } else { const off = ((turn - 180) % 360 + 540) % 360 - 180; turn = 180 + clamp(off, -50, 50); }
    const out = Math.abs(Math.cos(turn * RAD) * Math.cos(el * RAD)), d = Math.max(clamp(big * 1.7 + 0.5, 0.8, 2.1), t.k.back ? 2.3 : z > 0.2 ? (z + 0.62) / out : 0);
    fly({ x, y, z, az: 180 - turn, el, d, fov: clamp(2 * Math.atan((big * 0.8 + 0.22) / d) / RAD, 24, 46) }, t.element); open(t);
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !card.hidden) close(); });
  scene.on("frame", watch);
  const api = { get on() { return on; }, show(yes) { on = Boolean(yes); layer.hidden = !on; seen = ""; if (!on) for (const t of things) { t.b?.remove(); t.was = false; t.off = null; } stale = true; scene.dirty = true; return api; }, words, close, open: (e) => { const t = things.find((q) => q.element === e); if (t) open(t); }, again() { seen = ""; stale = true; }, redraw() { seen = ""; }, few(yes) { few = Boolean(yes); seen = ""; }, press: (id) => { const t = things.find((q) => q.id === id || q.element?.name === id); if (t) press(t); }, end() { on = false; layer.remove(); card.remove(); far.dispose(); }, get shown() { return things.filter((t) => t.is).map((t) => t.text); } };
  return api;
}
