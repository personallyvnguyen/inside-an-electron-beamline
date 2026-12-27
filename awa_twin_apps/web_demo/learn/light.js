"use strict";

// Light on a canvas: points and threads whose brightness adds up, as it does on a screen seen by a camera, then the
// colour of the glow. In WebGL 2, summed in half floats and only then turned into colour, so a dense core is bright and
// a lone electron still shows; without it, in 2D.

const COLOR = `
vec3 glow(float v) {
  vec3 c = mix(vec3(0.0), vec3(0.06, 0.36, 0.10), smoothstep(0.0, 0.30, v));
  c = mix(c, vec3(0.45, 0.93, 0.30), smoothstep(0.22, 0.72, v));
  return mix(c, vec3(0.96, 1.0, 0.86), smoothstep(0.70, 1.0, v));
}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;

class Light {
  // How many of the display's points across are drawn for one of the page's: all of them up to 2, and fewer where the
  // graphics are too weak for that
  static most = 2;
  static sharp() { return Math.min(Light.most, devicePixelRatio || 1); }

  // Told how long each frame took [s]; true when the drawings are to be made again, with fewer points: after 45 frames
  // at under 25 a second. A display held at 30 a second to save its battery is not too weak
  static pace(dt) {
    if (dt > 0.5) return false;
    this.took = (this.took ?? 0.016) * 0.94 + dt * 0.06; this.frames = (this.frames || 0) + 1;
    if (this.frames < 45 || this.took < 0.04 || this.sharp() <= 1) return false;
    this.most = Math.max(1, this.sharp() * 0.75); this.frames = 0; this.took = 0.016;
    return true;
  }

  // `solid`: the canvas is a camera's picture, with its grain, and not a glow over what is behind it
  constructor(canvas, solid) {
    this.canvas = canvas; this.solid = solid;
    const g = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: solid });
    if (g && (g.getExtension("EXT_color_buffer_float") || g.getExtension("EXT_color_buffer_half_float"))) { this.g = g; this._build(); return; }
    // a canvas keeps the first kind of context it gave
    if (g) { const c = canvas.cloneNode(); canvas.replaceWith(c); this.canvas = c; }
    this.c = this.canvas.getContext("2d");
  }

  _program(v, f) {
    const g = this.g, p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) {
      const h = g.createShader(t); g.shaderSource(h, `#version 300 es\nprecision highp float;\n${s}`); g.compileShader(h);
      if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h));
      g.attachShader(p, h);
    }
    g.bindAttribLocation(p, 0, "a"); g.linkProgram(p);
    // a uniform's place is asked for once: the answer comes from the graphics process
    const at = {};
    return { p, u: (n) => (at[n] ??= g.getUniformLocation(p, n)) };
  }

  _build() {
    const g = this.g;
    // a: x, y [CSS px], the size [CSS px], the brightness
    this.points = this._program(`in vec4 a; uniform vec2 size; uniform float r; out float w;
      void main() { gl_Position = vec4(a.x / size.x * 2.0 - 1.0, 1.0 - a.y / size.y * 2.0, 0.0, 1.0); gl_PointSize = max(1.0, a.z * r); w = a.w; }`,
    `in float w; out vec4 o; void main() { vec2 d = gl_PointCoord * 2.0 - 1.0; float q = dot(d, d); if (q > 1.0) discard; o = vec4(w * (exp(-4.0 * q) - 0.018)); }`);
    // a: x, y [CSS px], the place on the line [m], the brightness; behind the bunch at `z0` a thread shines and fades
    this.threads = this._program(`in vec4 a; uniform vec2 size; uniform float z0; out float w;
      void main() { gl_Position = vec4(a.x / size.x * 2.0 - 1.0, 1.0 - a.y / size.y * 2.0, 0.0, 1.0); float late = z0 - a.z; w = a.w * (1.0 + (late > 0.0 ? 4.5 * exp(-late / 1.5) : 0.0)); }`,
    "in float w; out vec4 o; void main() { o = vec4(w); }");
    this.tone = this._program("in vec2 a; out vec2 at; void main() { at = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }",
      `in vec2 at; uniform sampler2D t; uniform float gain, solid; uniform vec2 px; out vec4 o; ${COLOR}
      void main() {
        float v = 1.0 - exp(-texture(t, at).r * gain);
        if (solid > 0.5) {
          vec2 p = floor(at * px); float n = hash(p) - 0.5, m = hash(floor(p / 2.0) + 71.0) - 0.5;
          v = clamp(v + (n * 0.6 + m * 0.6) * (0.012 + 0.16 * sqrt(v) * (1.0 - 0.6 * v)), 0.0, 1.0);
          vec2 q = at - 0.5;
          o = vec4(glow(v) + vec3(0.016, 0.026, 0.02) * (1.0 - dot(q, q)), 1.0);
        } else o = vec4(glow(v), v * 0.75);
      }`);
    this.buffer = g.createBuffer(); this.square = g.createBuffer(); this.order = g.createBuffer(); this.texture = g.createTexture(); this.frame = g.createFramebuffer();
    g.bindBuffer(g.ARRAY_BUFFER, this.square); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
  }

  // `points` [x, y, size, brightness]..., `threads` [x, y, place, brightness]... of `each` points a thread
  draw({ points, threads, each = 0, z0 = -9, gain = 1 }) {
    const b = this.canvas.getBoundingClientRect(), r = Light.sharp(), W = Math.max(1, Math.round(b.width * r)), H = Math.max(1, Math.round(b.height * r));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; this.fresh = false; }
    if (this.c) { this._flat(points, threads, each, z0, r, b); return; }
    const g = this.g;
    g.bindTexture(g.TEXTURE_2D, this.texture);
    if (!this.fresh) {
      g.texImage2D(g.TEXTURE_2D, 0, g.R16F, W, H, 0, g.RED, g.HALF_FLOAT, null);
      for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.NEAREST);
      for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
      g.bindFramebuffer(g.FRAMEBUFFER, this.frame); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.texture, 0);
      this.fresh = true;
    }
    g.bindFramebuffer(g.FRAMEBUFFER, this.frame); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);
    g.bindBuffer(g.ARRAY_BUFFER, this.buffer); g.vertexAttribPointer(0, 4, g.FLOAT, false, 0, 0);
    if (threads && threads.length) {
      const n = threads.length / 4 / each;
      if (this.ordered !== `${n} ${each}`) {
        const o = new Uint32Array(n * (each - 1) * 2);
        for (let i = 0, k = 0; i < n; i++) for (let j = 0; j < each - 1; j++) { o[k++] = i * each + j; o[k++] = i * each + j + 1; }
        g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.order); g.bufferData(g.ELEMENT_ARRAY_BUFFER, o, g.STATIC_DRAW); this.ordered = `${n} ${each}`;
      }
      g.useProgram(this.threads.p); g.uniform2f(this.threads.u("size"), b.width, b.height); g.uniform1f(this.threads.u("z0"), z0);
      g.bufferData(g.ARRAY_BUFFER, threads, g.STREAM_DRAW);
      g.drawElements(g.LINES, n * (each - 1) * 2, g.UNSIGNED_INT, 0);
    }
    if (points && points.length) {
      g.useProgram(this.points.p); g.uniform2f(this.points.u("size"), b.width, b.height); g.uniform1f(this.points.u("r"), r);
      g.bufferData(g.ARRAY_BUFFER, points, g.STREAM_DRAW);
      g.drawArrays(g.POINTS, 0, points.length / 4);
    }
    this.shine(gain);
  }

  // The light already summed, shown `gain` times as bright
  shine(gain) {
    const g = this.g, W = this.canvas.width, H = this.canvas.height, r = Light.sharp();
    if (!g || !this.fresh) return;
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.disable(g.BLEND);
    g.useProgram(this.tone.p); g.uniform1f(this.tone.u("gain"), gain); g.uniform1f(this.tone.u("solid"), this.solid ? 1 : 0); g.uniform2f(this.tone.u("px"), W / r, H / r);
    g.bindBuffer(g.ARRAY_BUFFER, this.square); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }

  _flat(points, threads, each, z0, r, b) {
    const c = this.c;
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, b.width, b.height);
    if (this.solid) { c.fillStyle = "#040705"; c.fillRect(0, 0, b.width, b.height); }
    c.globalCompositeOperation = "lighter"; c.lineWidth = 1;
    if (threads) for (let i = 0; i < threads.length; i += 4 * each * 3) {
      c.strokeStyle = "rgba(90,200,70,.16)"; c.beginPath();
      for (let j = 0; j < each; j++) c.lineTo(threads[i + 4 * j], threads[i + 4 * j + 1]);
      c.stroke();
    }
    if (points) for (let i = 0; i < points.length; i += 4) {
      const s = Math.min(points[i + 2], 9) * 0.6;
      c.fillStyle = points[i + 2] > 5 ? "rgba(60,170,50,.05)" : "rgba(150,240,100,.5)"; c.fillRect(points[i] - s / 2, points[i + 1] - s / 2, s, s);
    }
    c.globalCompositeOperation = "source-over";
  }
}
