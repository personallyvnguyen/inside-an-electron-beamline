// Several bunches in 3D in one canvas, each in the hole that an element of the page leaves for it: all at the same place
// of the line, from the same side and at the same scale. WebGL 2, without a library: there is only light to draw.
//
//   const b = new Bunches(canvas); if (!b.ok) ...
//   b.set([{ hole: element, way: Way }, ...]); b.draw(z, { half, ring, az, el, near });
//
// Axes: X along the beam, Y up, Z to the viewer; millimetres. Along the line a bunch is drawn LONGER times longer.

export const LONGER = 6;
const LIGHT_MM_PS = 0.299792458, RAD = Math.PI / 180, FOV = 26, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const DOTS = [`#version 300 es
in float ax, bx, ay, by, as_, bs; uniform vec2 wx, wy, size, mid; uniform float t, px, k; uniform mat4 m; out float a;
void main() { vec3 p = vec3(mix(as_, bs, t), (ay * wy.x + by * wy.y) * size.y + mid.y, -(ax * wx.x + bx * wx.y) * size.x - mid.x); gl_Position = m * vec4(p, 1.0); float near = clamp(gl_Position.w, 0.55, 1.6); gl_PointSize = px / near; a = k / (near * near); }`, `#version 300 es
precision highp float; in float a; out vec4 c;
void main() { vec2 d = gl_PointCoord * 2.0 - 1.0; float q = dot(d, d); if (q > 1.0) discard; float wide = exp(-3.2 * q) - 0.04, core = exp(-11.0 * q); c = vec4((vec3(0.07, 0.56, 0.17) * wide + vec3(0.45, 0.95, 0.35) * core) * a, 1.0); }`];
const LINES = [`#version 300 es
in vec3 p; uniform mat4 m; out float w; void main() { gl_Position = m * vec4(p, 1.0); w = gl_Position.w; }`, `#version 300 es
precision highp float; in float w; uniform vec4 ink; out vec4 c; void main() { c = vec4(ink.rgb * ink.a * clamp(2.2 - 1.2 * w, 0.35, 1.4), 1.0); }`];

export class Bunches {
  constructor(canvas) {
    this.canvas = canvas; this.list = []; const g = this.g = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); this.ok = Boolean(g); if (!g) return;
    this._make(); canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.ok = false; }); canvas.addEventListener("webglcontextrestored", () => { this.ok = true; this._make(); this.set(this.list.map(({ hole, way }) => ({ hole, way }))); this.again?.(); });
  }
  _make() {
    const g = this.g, build = ([v, f]) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o); } g.linkProgram(p); return p; };
    this.dots = build(DOTS); this.lines = build(LINES); const names = (p) => Object.fromEntries(Array.from({ length: g.getProgramParameter(p, g.ACTIVE_UNIFORMS) }, (_, i) => { const n = g.getActiveUniform(p, i).name; return [n, g.getUniformLocation(p, n)]; }));
    this.u = names(this.dots); this.v = names(this.lines); this.cage = { vao: g.createVertexArray(), buffer: g.createBuffer(), of: 0 };
  }
  set(list) {
    const g = this.g; if (!this.ok) return; for (const o of this.list) for (const s of o.steps || []) { g.deleteVertexArray(s.vao); s.buffers.forEach((b) => g.deleteBuffer(b)); }
    this.list = list.map((o) => ({ ...o, steps: o.way ? this._load(o.way) : [] }));
  }
  // For each way from one screen to the next the macroparticles that have an arrival time
  _load(way) {
    const g = this.g, S = way.stops, has = []; for (let i = 0; i < S[0].dt.length; i++) if (S.every((s) => s.dt[i] === s.dt[i])) has.push(i);
    return S.slice(1).map((b, n) => {
      const a = S[n], vao = g.createVertexArray(), buffers = []; g.bindVertexArray(vao);
      for (const [name, v, k] of [["ax", a.ux, 1], ["bx", b.ux, 1], ["ay", a.uy, 1], ["by", b.uy, 1], ["as_", a.dt, -LIGHT_MM_PS * LONGER], ["bs", b.dt, -LIGHT_MM_PS * LONGER]]) {
        const at = g.getAttribLocation(this.dots, name), q = g.createBuffer(); buffers.push(q); g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, Float32Array.from(has, (i) => v[i] * k), g.STATIC_DRAW); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 1, g.FLOAT, false, 0, 0);
      }
      g.bindVertexArray(null); return { vao, buffers, count: has.length, a, b, o: way.angle[n] };
    });
  }
  // The scale: three rings of `ring` mm across round the pipe's middle, and the middle itself
  _cage(ring) {
    const g = this.g, c = this.cage; if (c.of === ring) return; c.of = ring; const r = ring / 2, p = [], N = 72;
    for (const x of [-ring, 0, ring]) for (let i = 0; i < N; i++) for (const j of [i, i + 1]) p.push(x, r * Math.cos(j / N * 2 * Math.PI), r * Math.sin(j / N * 2 * Math.PI));
    c.rings = N * 2; for (let i = 0; i < 4; i++) { const a = (i / 2 + 0.25) * Math.PI; p.push(-ring, r * Math.cos(a), r * Math.sin(a), ring, r * Math.cos(a), r * Math.sin(a)); } c.sides = 8; p.push(-ring * 9, 0, 0, ring * 9, 0, 0);
    g.bindVertexArray(c.vao); g.bindBuffer(g.ARRAY_BUFFER, c.buffer); g.bufferData(g.ARRAY_BUFFER, new Float32Array(p), g.STATIC_DRAW); const at = g.getAttribLocation(this.lines, "p"); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 3, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
  }
  draw(z, { half, ring, az, el, near = 1 }) {
    const g = this.g, c = this.canvas, box = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); if (!this.ok || !box.width) return;
    const W = Math.round(box.width * k), H = Math.round(box.height * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    g.disable(g.SCISSOR_TEST); g.clearColor(0.043, 0.063, 0.055, 1); g.viewport(0, 0, W, H); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.SCISSOR_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); this._cage(ring);
    for (const o of this.list) {
      const r = o.hole.getBoundingClientRect(), w = r.width * k, h = r.height * k, x = (r.left - box.left) * k, y = H - (r.bottom - box.top) * k; if (w < 4 || h < 4) continue;
      g.viewport(x, y, w, h); g.scissor(x, y, w, h); g.clearColor(0.02, 0.031, 0.027, 1); g.clear(g.COLOR_BUFFER_BIT); if (!o.way) continue;
      const small = Math.min(w, h), m = camera(az, el, half / near, w, h, small);
      g.useProgram(this.lines); g.uniformMatrix4fv(this.v.m, false, m); g.bindVertexArray(this.cage.vao);
      for (const [first, n, a] of [[0, this.cage.rings, 0.2], [this.cage.rings, this.cage.rings, 0.55], [2 * this.cage.rings, this.cage.rings, 0.2], [3 * this.cage.rings, this.cage.sides, 0.13], [3 * this.cage.rings + this.cage.sides, 2, 0.26]]) { g.uniform4f(this.v.ink, 0.78, 0.9, 0.84, a); g.drawArrays(g.LINES, first, n); }
      const S = o.steps; let i = 0; while (i < S.length - 1 && z > S[i + 1].a.z) i++; const s = S[i], q = o.way.numbers(z), t = clamp((z - s.a.z) / (s.b.z - s.a.z), 0, 1), f = (a) => (a < 0.02 ? [1 - t, t] : [Math.sin((1 - t) * a) / Math.sin(a), Math.sin(t * a) / Math.sin(a)]);
      // as bright as it is crowded, so that a wide thin bunch and a small dense one can both be seen
      const mm = small / 2 / (half / near), dot = clamp(small / 24, 9 * k, 30 * k), long = (q.length_ps || 2) * LIGHT_MM_PS * LONGER, area = 12 * Math.max(q.rms_y_mm * mm, 1) * Math.max(Math.hypot(q.rms_x_mm * Math.cos(az * RAD), long * Math.sin(az * RAD)) * mm, 1) + 4 * dot * dot;
      g.useProgram(this.dots); g.uniformMatrix4fv(this.u.m, false, m); g.uniform2f(this.u.wx, ...f(s.o[0])); g.uniform2f(this.u.wy, ...f(s.o[1])); g.uniform2f(this.u.size, q.rms_x_mm, q.rms_y_mm); g.uniform2f(this.u.mid, q.x_mm, q.y_mm); g.uniform1f(this.u.t, t); g.uniform1f(this.u.px, dot); g.uniform1f(this.u.k, clamp(4.2 * area / (s.count * dot * dot), 0.035, 0.95));
      g.bindVertexArray(s.vao); g.drawArrays(g.POINTS, 0, s.count);
    }
    g.bindVertexArray(null);
  }
}

// The camera's matrix: `half` mm fit in half of the smaller side; w is 1 at the middle
function camera(az, el, half, w, h, small) {
  const a = az * RAD, e = el * RAD, f = 1 / Math.tan(FOV / 2 * RAD), d = half * f, X = [Math.cos(a), 0, -Math.sin(a)], B = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], U = [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)], sx = f * small / w / d, sy = f * small / h / d, o = [];
  for (let i = 0; i < 3; i++) o.push(X[i] * sx, U[i] * sy, -B[i] / d * 0.05, -B[i] / d); o.push(0, 0, 0, 1); return new Float32Array(o);
}
