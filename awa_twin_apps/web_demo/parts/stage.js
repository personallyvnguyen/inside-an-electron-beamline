// One drawing machine for every piece on the page: it draws a piece into its own canvas when that is in view and
// something changed. Without WebGL 2 the still pictures in the page stay.
import * as T from "../beam3d/three.js";
import { piece, apart, open } from "../models/models.js";

const LIGHT = { dark: [2.1, 0.35, 0.62, 1], light: [2.6, 1.3, 1.0, 0.9] };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
let R, scene, key, fill, eye, off;

function begin() {
  off = document.createElement("canvas");
  R = new T.WebGLRenderer({ canvas: off, antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.setPixelRatio(1); R.toneMapping = T.NoToneMapping;
  scene = new T.Scene(); eye = new T.PerspectiveCamera(24, 1, 0.05, 60);
  key = new T.DirectionalLight(0xfff0dc, 1); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.0012; scene.add(key, key.target);
  fill = new T.HemisphereLight(0xe6eeff, 0x5a4a38, 1); scene.add(fill);
  // what the metal mirrors: long lamps, a bright side, dark between
  const e = new T.Scene(), add = (c, w, h, d, x, y, z, side) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c, c * 0.96, c * 0.9), side: side ?? T.FrontSide })); m.position.set(x, y, z); e.add(m); };
  add(0.2, 24, 12, 24, 0, 0, 0, T.BackSide); add(9, 18, 0.2, 1.6, 0, 5.6, 3); add(6, 18, 0.2, 1, 0, 5.6, -4); add(4.5, 0.3, 7, 4, -11, 1, 5); add(4, 0.3, 5, 3, 11, 2, 6); add(2.2, 12, 1.2, 0.2, 0, 1, 11.6); add(0.5, 20, 0.2, 14, 0, -5.8, 2);
  const p = new T.PMREMGenerator(R); scene.environment = p.fromScene(e, 0.015).texture; p.dispose();
}

export function possible() { try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; } }

export class Stage {
  // `canvas` shows the model `name`; `view` {az, el [deg], size: metres the picture's height shows}
  constructor(canvas, name, view, after) {
    Object.assign(this, { canvas, name, home: { ...view }, view: { ...view }, t: 0, goal: 0, cut: false, seen: false, after });
    new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; this.ask(); }, { rootMargin: "150px" }).observe(canvas);
    // its model is fetched when it is two windows away
    this.near = new Promise((ok) => { const o = new IntersectionObserver((e) => { if (e[e.length - 1].isIntersecting) { o.disconnect(); ok(); } }, { rootMargin: "200%" }); o.observe(canvas); });
    new ResizeObserver(() => this.ask()).observe(canvas); document.addEventListener("mode", () => this.ask());
    this._hand();
  }
  async load() {
    await this.near;
    if (this.model) return;
    this.model = await piece(T, this.name, "../models/"); if (this.cut) open(this.model, true); this.group = new T.Group(); this.group.add(this.model);
    // a length of the pipe through it
    if (this.home.pipe) { const m = new T.Mesh(new T.CylinderGeometry(0.0254, 0.0254, this.home.pipe, 48, 1, true), new T.MeshStandardMaterial({ color: 0xa3a9ae, metalness: 1, roughness: 0.3, side: T.DoubleSide })); m.rotation.z = Math.PI / 2; m.castShadow = m.receiveShadow = true; this.pipe = m; this.group.add(m); }
    this.ask();
  }
  // The piece out of the real machine (real.js), or null for the drawing
  show(real) {
    this.real = real;
    if (real) { this.wide = 0; real.on(() => this.ask()); }
    this.ask();
  }
  // How far the real piece is cut open: 0 closed, 1 open
  saw(k) { this.sawn = k; this.ask(); }
  apart(t) { this.goal = t; this.ask(); }
  open(yes) { this.cut = yes; if (this.model) open(this.model, yes); this.ask(); }
  ask() { if (this.seen && (this.model || this.real) && !this.asked) { this.asked = true; requestAnimationFrame((q) => { this.asked = false; this.draw(q); }); } }
  // Pixels of the page for one metre at the piece
  scale() { return this.canvas.clientHeight / this.size(); }
  size() { return this.real ? this.real.size * this.view.size / this.home.size * (this.narrow || 1) : this.view.size * (1 + 0.24 * this.t); }

  draw(now, still) {
    if (!R) begin();
    const c = this.canvas, k = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k); if (!w || !h) return;
    const dt = Math.min(0.05, (now - (this.last || now - 16)) / 1000); this.last = now;
    this.t = still || matchMedia("(prefers-reduced-motion: reduce)").matches ? this.goal : this.t + (this.goal - this.t) * (1 - Math.exp(-dt * 7)); if (Math.abs(this.t - this.goal) < 0.002) this.t = this.goal; else this.ask();
    if (this.real) { this._real(w, h, k, dt, still); return; }
    apart(this.model, this.t); if (this.pipe) this.pipe.visible = true;
    if (off.width < w || off.height < h) R.setSize(Math.max(off.width, w), Math.max(off.height, h), false);
    const l = LIGHT[document.documentElement.dataset.mode] || LIGHT.dark, v = { ...this.view, size: this.size() }, a = v.az * Math.PI / 180, b = v.el * Math.PI / 180, d = v.size / 2 / Math.tan(12 * Math.PI / 180);
    key.intensity = l[0]; fill.intensity = l[1]; scene.environmentIntensity = l[2];
    eye.aspect = w / h; eye.position.set(d * Math.cos(b) * Math.sin(a), d * Math.sin(b), d * Math.cos(b) * Math.cos(a)); eye.near = d * 0.2; eye.far = d * 4; eye.lookAt(0, 0, 0); eye.updateProjectionMatrix();
    const s = v.size * 0.8; key.position.set(eye.position.x * 0.35 + s * 0.5, s * 1.6, eye.position.z * 0.35 + s); Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.01, far: s * 5 }); key.shadow.camera.updateProjectionMatrix();
    scene.add(this.group); R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.setClearColor(0, 0); R.clear(); R.render(scene, eye); scene.remove(this.group);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); if (Direction.rtl) g.setTransform(-1, 0, 0, 1, w, 0); g.drawImage(off, 0, off.height - h, w, h, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0);
    c.classList.add("drawn"); this.after?.(this, g, k);
  }

  // The real one is open towards the aisle, on the other side of the beam, where the beam flies from right to left; for the other
  // direction (../direction.js) it is shown mirrored, and the drawing for this one: the same angles in all four
  _real(w, h, k, dt, still) {
    const c = this.canvas, q = this.real, v = { ...this.view, size: this.size() }, a = Math.PI - v.az * Math.PI / 180, b = v.el * Math.PI / 180, d = v.size / 2 / Math.tan(12 * Math.PI / 180), to = this.sawn || 0;
    this.wide = still || matchMedia("(prefers-reduced-motion: reduce)").matches ? to : this.wide + (to - this.wide) * (1 - Math.exp(-dt * 5)); if (Math.abs(this.wide - to) < 0.002) this.wide = to; else this.ask();
    if (off.width < w || off.height < h) R.setSize(Math.max(off.width, w), Math.max(off.height, h), false);
    q.open(this.wide); const tint = document.documentElement.dataset.mode === "light" ? 1 : 0.8; q.shared.tint.value.setRGB(tint, tint, tint); q.shared.glow.value = 0;
    eye.aspect = w / h; eye.position.set(d * Math.cos(b) * Math.sin(a), d * Math.sin(b), d * Math.cos(b) * Math.cos(a)).add(q.mid); eye.near = d * 0.2; eye.far = d * 4; eye.lookAt(q.mid); eye.updateProjectionMatrix();
    R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); R.setClearColor(0, 0); R.clear(); R.render(q.scene, eye);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); if (!Direction.rtl) g.setTransform(-1, 0, 0, 1, w, 0); g.drawImage(off, 0, off.height - h, w, h, 0, 0, w, h); g.setTransform(1, 0, 0, 1, 0, 0);
    c.classList.add("drawn"); this.after?.(this, g, k); q.fine(h / v.size);
  }

  _hand() {
    const c = this.canvas, v = this.view; let at = null;
    c.addEventListener("pointerdown", (e) => { at = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", (e) => { if (!at) return; v.az -= (e.clientX - at[0]) * 0.4 * Direction.say(-1, 1); if (e.pointerType === "mouse") v.el = clamp(v.el + (e.clientY - at[1]) * 0.3, -35, 80); at = [e.clientX, e.clientY]; this.ask(); });
    for (const n of ["pointerup", "pointercancel"]) c.addEventListener(n, () => { at = null; });
    c.addEventListener("keydown", (e) => { const m = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key]; if (!m) return; e.preventDefault(); v.az += m[0] * Direction.say(-1, 1); v.el = clamp(v.el + m[1], -35, 80); this.ask(); });
  }
}
