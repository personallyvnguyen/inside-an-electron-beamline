// The same tube and bunches in 3D: the upper half of the tube is taken away. True to scale, along as across.
import * as T from "../beam3d/three.js";

const LONG = 4200;
export function open(box, ask) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true }), scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 400), turn = { a: -0.3, b: 0.52, far: 1 };
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.outputColorSpace = T.SRGBColorSpace; r.domElement.dataset.flies = "ltr"; /* turned by site.css (../direction.js) */ box.append(r.domElement);
  const sun = new T.DirectionalLight(0xffffff, 2.6); sun.position.set(3, 8, 6); scene.add(sun, new T.HemisphereLight(0xffffff, 0x554433, 1.5));
  let made = "", parts = new T.Group(), moving = new T.Group(), length = 10, period = 1; scene.add(parts, moving);
  const mat = (color, rough = 0.5, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: T.DoubleSide });
  // half a ring, `d` long, its axis along x
  const half = (r0, r1, d, m) => { const s = new T.Shape(); s.absarc(0, 0, r1, Math.PI, 2 * Math.PI, false); s.absarc(0, 0, r0, 2 * Math.PI, Math.PI, true); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 40 }); g.rotateY(Math.PI / 2); return new T.Mesh(g, m); };
  // dots, one size on the screen
  const cloud = (n) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(3 * n), 3)); const p = new T.Points(g, new T.ShaderMaterial({ transparent: true, uniforms: { size: { value: 5 }, color: { value: new T.Color().setRGB(0.635, 0.925, 0.408) } }, vertexShader: "uniform float size; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = size; }", fragmentShader: "uniform vec3 color; void main() { if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4(color, .9); }" })); p.frustumCulled = false; scene.add(p); return p; };
  const one = cloud(1100), two = cloud(160);
  // the push at each place: painted on the inside of the hole, and as a curve standing behind the tube
  const N = 700, A = 20, skin = new T.BufferGeometry(), wall = new T.BufferGeometry(), ix = []; for (let i = 0; i < N - 1; i++) for (let j = 0; j < A; j++) { const k = i * (A + 1) + j; ix.push(k, k + 1, k + A + 1, k + 1, k + A + 2, k + A + 1); }
  for (const [g, n] of [[skin, N * (A + 1)], [wall, N * 2]]) for (const k of ["position", "color"]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(3 * n), 3));
  skin.setIndex(ix); const iw = []; for (let i = 0; i < N - 1; i++) iw.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); wall.setIndex(iw);
  for (const g of [skin, wall]) { const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); m.frustumCulled = false; scene.add(m); }

  function build(s, css, L) {
    for (const g of [parts, moving]) { for (const m of [...g.children]) { m.geometry.dispose(); g.remove(m); } }
    const b = 1 + s.wake.t / s.wake.a, m = 0.1, copper = mat(css("--copper"), 0.35, 0.3);
    if (s.v.wall === "ridged") {
      period = s.wake.t / s.wake.a; const shell = half(b, b + m, L, copper); shell.position.x = -L; parts.add(shell);
      const n = Math.min(150, Math.ceil(L / period) + 1), first = half(1.03, b, period / 2, copper); for (let i = 0; i < n; i++) { const x = first.clone(); x.position.x = -L + i * period; moving.add(x); }
    } else {
      period = 1.5; const body = { quartz: "#a9c6cf", cordierite: "#d8c9a8", forsterite: "#c3cdb0", alumina: "#e8e6de", dense: "#b9a58c" }[s.v.wall];
      for (const [r0, r1, c] of [[1.004, b, mat(body, 0.25)], [b, b + m, mat("#8b9196", 0.4, 0.4)]]) { const x = half(r0, r1, L, c); x.position.x = -L; parts.add(x); }
      const dark = mat("#4a5056"), first = half(b + m, b + m + 0.04, 0.05, dark); for (let i = 0; i < Math.ceil(L / period) + 1; i++) { const x = first.clone(); x.position.x = -L + i * period; moving.add(x); }
    }
  }
  function draw(s) {
    const w = box.clientWidth, h = box.clientHeight, { wake, v, at, css } = s, a = wake.a; if (!w || !h) return;
    const b = 1 + wake.t / a, ahead = Math.min(4, Math.max(1, 3 * wake.s / a)), L = Math.min(26, Math.max(4, (w < 700 ? 1.6 : 3.4) * wake.wave / a + ahead)); length = L;
    const key = [v.wall, a, wake.t, L.toFixed(3), document.documentElement.dataset.mode].join(); if (key !== made) { build(s, css, L); made = key; }
    r.setSize(w, h, false);
    moving.position.x = -((s.flown / a) % period); moving.children.forEach((m) => { const x = m.position.x + moving.position.x; m.visible = x > -L - 0.01 && x < -0.02; });
    // x = 0 is the right end; the first bunch flies `ahead` before it
    const place = (z) => -ahead - z / a, pos = skin.attributes.position, col = skin.attributes.color, p2 = wall.attributes.position, c2 = wall.attributes.color, up = new T.Color(css("--push")), down = new T.Color(css("--brake")), none = new T.Color("#0a0c10"), c = new T.Color(), high = 0.6 * b, base = b * 0.35, back = -b - 0.7;
    for (let i = 0; i < N; i++) {
      const x = -L + i / (N - 1) * L, p = at((-ahead - x) * a) / wake.most; c.copy(none).lerp(p > 0 ? up : down, Math.min(1, Math.abs(p) * (p > 0 ? 1 : 0.7)));
      for (let j = 0; j <= A; j++) { const k = i * (A + 1) + j, t = Math.PI + j / A * Math.PI; pos.setXYZ(k, x, Math.sin(t), Math.cos(t)); col.setXYZ(k, c.r, c.g, c.b); }
      const q = p > 0 ? up : down; p2.setXYZ(2 * i, x, base, back); p2.setXYZ(2 * i + 1, x, base + p * high, back); for (const k of [0, 1]) c2.setXYZ(2 * i + k, q.r, q.g, q.b);
    }
    for (const x of [pos, col, p2, c2]) x.needsUpdate = true;
    const put = (cl, list, x0, sx, sy, ramp) => { const p = cl.geometry.attributes.position; list.forEach(([l, y, z, u], i) => { const R = Math.hypot(y, z ?? 0) * sy; if (ramp) l = Math.sqrt(8) - Math.sqrt(18 * u); p.setXYZ(i, R > 1 ? LONG : x0 + l * sx, y * sy, (z ?? list[(i + 7) % list.length][1]) * sy); }); p.needsUpdate = true; cl.material.uniforms.size.value = (w < 700 ? 3.4 : 5) * r.getPixelRatio(); };
    put(one, s.dots, place(0), wake.s / a, v.r / 1000 / a, v.ramp); put(two, s.light, place(s.x2), s.l2 / a, Math.min(0.16, v.r / 1000 / a * 0.6));
    cam.aspect = w / h; const wide = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), d = Math.max(L / 2 / Math.tan(wide / 2) * 1.22, 6.4 * b) * turn.far;
    cam.position.set(-L / 2 + d * Math.sin(turn.a) * Math.cos(turn.b), d * Math.sin(turn.b), d * Math.cos(turn.a) * Math.cos(turn.b)); cam.lookAt(-L / 2, -0.35 * b, -0.45 * b); cam.updateProjectionMatrix(); r.render(scene, cam);
  }
  let from = null; const c = r.domElement;
  c.addEventListener("pointerdown", (e) => { from = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); });
  c.addEventListener("pointermove", (e) => { if (!from) return; turn.a = Math.max(-1.45, Math.min(1.45, turn.a - (e.clientX - from[0]) * 0.006 * Direction.say(-1, 1))); turn.b = Math.max(0.12, Math.min(1.5, turn.b + (e.clientY - from[1]) * 0.006)); from = [e.clientX, e.clientY]; ask(); });
  for (const t of ["pointerup", "pointercancel"]) c.addEventListener(t, () => { from = null; });
  new ResizeObserver(ask).observe(box);
  return { draw };
}
