// Several bunches in 3D in one canvas, each in the hole that an element of the page leaves for it: all at the same place
// of the line, from the same side and at the same scale. WebGL 2, without a library: there is only light to draw.
//
//   const b = new Bunches(canvas); if (!b.ok) ...
//   b.set([element, ...]); b.draw([what Beam.at() gives, or null, ...], { half, ring, az, el, near });
// `half` and `ring` may be lists, one for each bunch. `phase: { x, xp, dk }`: instead of the bunch its phase space, where
// these three reach the edge of a cube [mm, mrad, keV]: x to the viewer's side, x′ up, the energy along.
// `start`: for each bunch half the axes [mm; along, up, across] of an outline round the middle, or null.
//
// Axes: X along the beam, Y up, Z to the viewer; millimetres. Along the line a bunch is drawn LONGER times longer.

export const LONGER = 6;
const LIGHT_MM_PS = 0.299792458, RAD = Math.PI / 180, FOV = 26, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const DOTS = [`#version 300 es
in vec3 p; uniform float px, k; uniform mat4 m; out float a;
void main() { gl_Position = m * vec4(p, 1.0); float near = clamp(gl_Position.w, 0.55, 1.6); gl_PointSize = px / near; a = k / (near * near); }`, `#version 300 es
precision highp float; in float a; out vec4 c;
void main() { vec2 d = gl_PointCoord * 2.0 - 1.0; float q = dot(d, d); if (q > 1.0) discard; float wide = exp(-3.2 * q) - 0.04, core = exp(-11.0 * q); c = vec4((vec3(0.07, 0.56, 0.17) * wide + vec3(0.45, 0.95, 0.35) * core) * a, 1.0); }`];
const LINES = [`#version 300 es
in vec3 p; uniform mat4 m; out float w; void main() { gl_Position = m * vec4(p, 1.0); w = gl_Position.w; }`, `#version 300 es
precision highp float; in float w; uniform vec4 ink; out vec4 c; void main() { c = vec4(ink.rgb * ink.a * clamp(2.2 - 1.2 * w, 0.35, 1.4), 1.0); }`];

export class Bunches {
  constructor(canvas) {
    this.canvas = canvas; this.holes = []; const g = this.g = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); this.ok = Boolean(g); if (!g) return;
    this._make(); canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.ok = false; }); canvas.addEventListener("webglcontextrestored", () => { this.ok = true; this._make(); this.again?.(); });
  }
  _make() {
    const g = this.g, build = ([v, f]) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o); } g.linkProgram(p); return p; };
    this.dots = build(DOTS); this.lines = build(LINES); const names = (p) => Object.fromEntries(Array.from({ length: g.getProgramParameter(p, g.ACTIVE_UNIFORMS) }, (_, i) => { const n = g.getActiveUniform(p, i).name; return [n, g.getUniformLocation(p, n)]; }));
    this.u = names(this.dots); this.v = names(this.lines); this.cage = { vao: g.createVertexArray(), buffer: g.createBuffer(), of: 0 }; this.cloud = { vao: g.createVertexArray(), buffer: g.createBuffer() }; g.bindVertexArray(this.cloud.vao); g.bindBuffer(g.ARRAY_BUFFER, this.cloud.buffer); const at = g.getAttribLocation(this.dots, "p"); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 3, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
  }
  set(holes) { this.holes = holes; }
  // The scale: three rings, 1 across, round the pipe's middle, and the middle itself; then the edges of a cube, 2 across
  _cage() {
    const g = this.g, c = this.cage; if (c.of) return; c.of = 1; const ring = 1, r = ring / 2, p = [], N = 72;
    for (const x of [-ring, 0, ring]) for (let i = 0; i < N; i++) for (const j of [i, i + 1]) p.push(x, r * Math.cos(j / N * 2 * Math.PI), r * Math.sin(j / N * 2 * Math.PI));
    c.rings = N * 2; for (let i = 0; i < 4; i++) { const a = (i / 2 + 0.25) * Math.PI; p.push(-ring, r * Math.cos(a), r * Math.sin(a), ring, r * Math.cos(a), r * Math.sin(a)); } c.sides = 8; p.push(-ring * 9, 0, 0, ring * 9, 0, 0);
    c.cube = p.length / 3;
    for (const u of [-1, 1]) for (const v of [-1, 1]) p.push(-1, u, v, 1, u, v, u, -1, v, u, 1, v, u, v, -1, u, v, 1);
    // three axes through the middle: energy, x′, x
    p.push(-1, 0, 0, 1, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, -1, 0, 0, 1);
    // a ball, 2 across, as three circles: the outline of a bunch
    c.ball = p.length / 3;
    for (const [u, v] of [[0, 1], [1, 2], [0, 2]]) for (let i = 0; i < N; i++) for (const j of [i, i + 1]) { const q = [0, 0, 0]; q[u] = Math.cos(j / N * 2 * Math.PI); q[v] = Math.sin(j / N * 2 * Math.PI); p.push(...q); }
    g.bindVertexArray(c.vao); g.bindBuffer(g.ARRAY_BUFFER, c.buffer); g.bufferData(g.ARRAY_BUFFER, new Float32Array(p), g.STATIC_DRAW); const at = g.getAttribLocation(this.lines, "p"); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 3, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
  }
  draw(beams, { half: halves, ring: rings, az, el, near = 1, phase, start }) {
    const g = this.g, canvas = this.canvas, box = canvas.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); if (!this.ok || !box.width) return;
    const W = Math.round(box.width * k), H = Math.round(box.height * k); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    g.disable(g.SCISSOR_TEST); g.clearColor(0.043, 0.063, 0.055, 1); g.viewport(0, 0, W, H); g.clear(g.COLOR_BUFFER_BIT); g.enable(g.SCISSOR_TEST); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); this._cage();
    for (let i = 0; i < this.holes.length; i++) {
      const o = beams[i], r = this.holes[i].getBoundingClientRect(), w = r.width * k, h = r.height * k, x = (r.left - box.left) * k, y = H - (r.bottom - box.top) * k; if (w < 4 || h < 4) continue;
      g.viewport(x, y, w, h); g.scissor(x, y, w, h); g.clearColor(0.02, 0.031, 0.027, 1); g.clear(g.COLOR_BUFFER_BIT); if (!o) continue;
      const small = Math.min(w, h); if (phase) { this._phase(o, phase, camera(az, el, 1.45 / near, w, h, small), small, k); continue; }
      const half = halves[i] ?? halves, ring = rings[i] ?? rings, m = camera(az, el, half / near, w, h, small);
      g.useProgram(this.lines); g.uniformMatrix4fv(this.v.m, false, grown(m, ring)); g.bindVertexArray(this.cage.vao);
      for (const [first, n, a] of [[0, this.cage.rings, 0.2], [this.cage.rings, this.cage.rings, 0.55], [2 * this.cage.rings, this.cage.rings, 0.2], [3 * this.cage.rings, this.cage.sides, 0.13], [3 * this.cage.rings + this.cage.sides, 2, 0.26]]) { g.uniform4f(this.v.ink, 0.78, 0.9, 0.84, a); g.drawArrays(g.LINES, first, n); }
      if (start?.[i]) {
        const size = start[i];
        g.uniformMatrix4fv(this.v.m, false, m.map((v, j) => (j < 12 ? v * size[j >> 2] : v)));
        g.uniform4f(this.v.ink, 1, 0.62, 0.25, 0.75);
        g.drawArrays(g.LINES, this.cage.ball, 432);
      }
      const q = o.numbers, n = o.x.length; if (!this.room || this.room.length < 3 * n) this.room = new Float32Array(3 * n); const P = this.room; let c = 0; for (let j = 0; j < n; j++) if (o.x[j] === o.x[j] && o.dt[j] === o.dt[j]) { P[c++] = -o.dt[j] * LIGHT_MM_PS * LONGER; P[c++] = o.y[j]; P[c++] = -o.x[j]; } const count = c / 3; if (!count) continue;
      // as bright as it is crowded, so that a wide thin bunch and a small dense one can both be seen
      const mm = small / 2 / (half / near), dot = clamp(small / 24, 9 * k, 30 * k) * clamp((600 / count) ** 0.28, 0.6, 1), long = (q.length_ps || 2) * LIGHT_MM_PS * LONGER, area = 12 * Math.max(q.rms_y_mm * mm, 1) * Math.max(Math.hypot(q.rms_x_mm * Math.cos(az * RAD), long * Math.sin(az * RAD)) * mm, 1) + 4 * dot * dot;
      g.useProgram(this.dots); g.uniformMatrix4fv(this.u.m, false, m); g.uniform1f(this.u.px, dot); g.uniform1f(this.u.k, clamp(4.2 * area / (count * dot * dot), 0.035, 0.95));
      g.bindVertexArray(this.cloud.vao); g.bindBuffer(g.ARRAY_BUFFER, this.cloud.buffer); g.bufferData(g.ARRAY_BUFFER, P.subarray(0, c), g.STREAM_DRAW); g.drawArrays(g.POINTS, 0, count);
    }
    g.bindVertexArray(null);
  }
  // Each macroparticle at its place x, its direction x′ and its energy
  _phase(o, reach, m, small, k) {
    const g = this.g, n = o.x.length, mean = (v) => { let s = 0, c = 0; for (const a of v) if (a === a) { s += a; c++; } return s / (c || 1); };
    g.useProgram(this.lines);
    g.uniformMatrix4fv(this.v.m, false, m);
    g.bindVertexArray(this.cage.vao);
    g.uniform4f(this.v.ink, 0.78, 0.9, 0.84, 0.22);
    g.drawArrays(g.LINES, this.cage.cube, 24);
    AXES.forEach((ink, i) => { g.uniform4f(this.v.ink, ...ink, 0.75); g.drawArrays(g.LINES, this.cage.cube + 24 + 2 * i, 2); });
    if (!this.room || this.room.length < 3 * n) this.room = new Float32Array(3 * n);
    const P = this.room, dk = mean(o.dk);
    let c = 0;
    for (let j = 0; j < n; j++) {
      const a = (o.dk[j] - dk) / reach.dk, b = o.xp[j] / reach.xp, d = o.x[j] / reach.x;
      if (a + b + d === a + b + d) { P[c++] = a; P[c++] = b; P[c++] = d; }
    }
    if (!c) return;
    g.useProgram(this.dots);
    g.uniformMatrix4fv(this.u.m, false, m);
    g.uniform1f(this.u.px, clamp(small / 55, 4 * k, 9 * k));
    g.uniform1f(this.u.k, 0.8);
    g.bindVertexArray(this.cloud.vao);
    g.bindBuffer(g.ARRAY_BUFFER, this.cloud.buffer);
    g.bufferData(g.ARRAY_BUFFER, P.subarray(0, c), g.STREAM_DRAW);
    g.drawArrays(g.POINTS, 0, c / 3);
  }
}
// The colors of the axes of the phase space: energy, x′, x
const AXES = [[0.95, 0.75, 0.2], [0.45, 0.68, 1], [1, 0.5, 0.4]];
// The matrix `m` for a drawing that is `k` times larger
const grown = (m, k) => m.map((v, i) => (i < 12 ? v * k : v));

// The camera's matrix: `half` mm fit in half of the smaller side; w is 1 at the middle
function camera(az, el, half, w, h, small) {
  const a = az * RAD, e = el * RAD, f = 1 / Math.tan(FOV / 2 * RAD), d = half * f, X = [Math.cos(a), 0, -Math.sin(a)], B = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], U = [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)], sx = f * small / w / d, sy = f * small / h / d, o = [];
  for (let i = 0; i < 3; i++) o.push(X[i] * sx, U[i] * sy, -B[i] / d * 0.05, -B[i] / d); o.push(0, 0, 0, 1); return new Float32Array(o);
}
