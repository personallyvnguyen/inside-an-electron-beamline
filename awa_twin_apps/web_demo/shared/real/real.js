// The beamline from the gun to YAG1 in its bunker, with light computed ahead of time (path tracing in Blender Cycles) and
// laid into one texture as it is seen from one place; from other places only the reflections change, read from a round
// picture of the room. `open(canvas, { size: 4096 | 2048 })`. How the files are made: README.md.
const HERE = new URL("./data/", import.meta.url), RAD = Math.PI / 180;
export const HOME = { eye: [3.502, 1.479, 0.329], yaw: -2.281, pitch: -0.113, roll: -0.004, f: 1105, up: 192, w: 1549, h: 1155 };
export const WIDER = 2, LONGER = 30; // how much larger the bunch is drawn than it is
const PIVOT = 2.05; // metres before the eye: what a turn goes round
const VERT = `#version 300 es
layout(location=0) in vec4 p; layout(location=1) in vec2 t; layout(location=2) in vec4 n; layout(location=3) in vec2 m;
uniform mat4 view; uniform vec3 lo, size; out vec3 at; out vec2 uv; out vec3 nor; flat out vec2 mat;
void main() { at = lo + p.xyz * size; uv = t; nor = n.xyz; mat = m; gl_Position = view * vec4(at, 1.0); }`;
const FRAG = `#version 300 es
precision highp float; in vec3 at; in vec2 uv; in vec3 nor; flat in vec2 mat; uniform sampler2D light, room; uniform vec3 eye, home; uniform vec2 px; uniform float away, xray, glow; uniform int pass; uniform vec3 bunch; out vec4 o;
// what lies round the beam's axis, above the table: 0 on the axis, 1 outside
float outside() { float r = length(at.yz) + (at.x > 3.27 || at.x < -0.75 ? 1.0 : 0.0); return max(smoothstep(0.215, 0.36, r), 1.0 - smoothstep(-0.20, -0.10, at.z)); }
vec3 lin(vec3 c) { vec3 x = pow(c, vec3(2.2)); return x / max(1.0 - x, 0.004); }
vec3 look(vec3 d, float rough) { // the room as a box, so that a near wall moves as a near wall does
  vec3 a = (vec3(5.4, 3.1, 1.38) - at) / d, b = (vec3(-6.2, -1.15, -1.2) - at) / d, f = max(a, b); d = normalize(at + d * max(0.05, min(f.x, min(f.y, f.z))) - vec3(1.9, 0.85, 0.22));
  return lin(textureLod(room, vec2(0.5 + atan(d.x, d.y) * 0.15915494, acos(clamp(d.z, -1.0, 1.0)) * 0.31830989), rough * 6.5).rgb); }
void main() {
  float open = outside(); if (pass == 1 && open < 1.0) discard; if (pass == 2 && open >= 1.0) discard;
  vec3 c = lin(texture(light, uv).rgb);
  if (mat.x > 0.0 && away > 0.0) { vec3 n = normalize(nor), v0 = normalize(at - home), v1 = normalize(at - eye); float r = max(mat.y, 0.12), f0 = mat.x;
    float k0 = f0 + (1.0 - f0) * pow(1.0 - clamp(-dot(n, v0), 0.0, 1.0), 5.0) * (1.0 - r), k1 = f0 + (1.0 - f0) * pow(1.0 - clamp(-dot(n, v1), 0.0, 1.0), 5.0) * (1.0 - r);
    vec3 was = look(reflect(v0, n), r) * k0, now = look(reflect(v1, n), r) * k1, tone = f0 > 0.2 ? c / max(max(c.r, max(c.g, c.b)), 0.001) : vec3(1.0);
    c = max(c * 0.6, c + (now - was) * tone * 0.4 * smoothstep(0.0, 0.5, away) * smoothstep(0.0, 0.25, dot(c, vec3(0.333)))); }
  if (glow > 0.0) { // the bunch lights the metal round it, in that metal's own colour
    vec3 w = bunch - at; float d2 = dot(w, w), f = max(dot(normalize(nor), w * inversesqrt(d2)), 0.0) * 0.85 + 0.15; vec3 own = c / max(max(c.r, max(c.g, c.b)), 0.02); c += glow * vec3(0.50, 1.0, 0.16) * own * f * 0.034 / (d2 + 0.012); }
  // a small camera of 2012: its curve, the corner's shade, the sensor's grain
  c *= GAIN; c = c * (1.0 + c * 0.055) / (1.0 + c * 0.72 + 0.055 * c * c); c = pow(clamp(c * vec3(0.985, 1.0, 0.965), 0.0, 1.0), vec3(1.0 / 2.2)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.52);
  vec2 q = gl_FragCoord.xy / px - 0.5; c *= 1.0 - 0.16 * dot(q, q); float g = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453); float edge = 1.0 - abs(dot(normalize(nor), normalize(at - eye))); o = vec4(c + (g - 0.5) * 0.016, pass == 2 ? mix(1.0, mix(0.36 + 0.5 * edge * edge, 1.0, open), xray) : 1.0);
}`;
const DOTS = `#version 300 es
layout(location=0) in vec3 e; uniform mat4 view; uniform vec3 bunch; uniform vec2 size; uniform vec4 run; uniform float px; out float k;
void main() { vec3 p = vec3(bunch.x + e.z * run.x, bunch.y + e.x * size.x, bunch.z + e.y * size.y); float late = p.x - run.y; p.x = min(p.x, run.y); gl_Position = view * vec4(p, 1.0); float w = run.w * px / gl_Position.w; gl_PointSize = max(w, 2.0); k = run.z * min(1.0, w * w / 4.0) * step(0.0, p.x) * (late > 0.0 ? 1.3 : 1.0); }`;
const DOT = `#version 300 es
precision highp float; in float k; out vec4 o; void main() { vec2 d = gl_PointCoord * 2.0 - 1.0; float q = dot(d, d); if (q > 1.0) discard; o = vec4(vec3(0.42, 0.95, 0.12) * (exp(-3.6 * q) - 0.027) * k, 1.0); }`;
export const possible = () => { try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; } };
async function bytes(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); // a host may have unpacked it already
  return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b;
}
const picture = async (url) => createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: "none" });
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };

export async function open(canvas, { size = 4096, gain = 1.7 } = {}) {
  const [bin, tex, pano] = await Promise.all([bytes(new URL("scene.bin.gz", HERE)), picture(new URL(`atlas-${size}.webp`, HERE)), picture(new URL("pano.webp", HERE))]);
  const n0 = new DataView(bin).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n0)));
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false }), P = gl.createProgram();
  for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG.replace("GAIN", (gain / info.exposure).toFixed(4))]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(P, h); }
  gl.linkProgram(P); const B = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, DOTS], [gl.FRAGMENT_SHADER, DOT]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(B, h); } gl.linkProgram(B); const V = (n) => gl.getUniformLocation(B, n), bv = Object.fromEntries(["view", "bunch", "size", "run", "px"].map((n) => [n, V(n)]));
  gl.useProgram(P); const U = (n) => gl.getUniformLocation(P, n);
  let at = 4 + n0; const part = (kind, l) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, new Uint8Array(bin, at, l), gl.STATIC_DRAW); at += l; };
  const solid = gl.createVertexArray(), dots = gl.createVertexArray(); gl.bindVertexArray(solid); const N = info.n;
  part(gl.ARRAY_BUFFER, N * 8); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 8, 0);
  part(gl.ARRAY_BUFFER, N * 4); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, 4, 0);
  part(gl.ARRAY_BUFFER, N * 4); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.BYTE, true, 4, 0);
  part(gl.ARRAY_BUFFER, N * 2); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, true, 2, 0); at += (4 - (N * 2) % 4) % 4;
  part(gl.ELEMENT_ARRAY_BUFFER, info.t * 12);
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  [tex, pano].forEach((b, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, b); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (!i) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); } });
  gl.uniform1i(U("light"), 0); gl.uniform1i(U("room"), 1); gl.uniform3fv(U("lo"), info.lo); gl.uniform3fv(U("size"), info.hi.map((v, i) => v - info.lo[i])); gl.uniform3fv(U("home"), HOME.eye);
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(0.02, 0.02, 0.02, 1);
  const fwd = [Math.cos(HOME.pitch) * Math.cos(HOME.yaw), Math.cos(HOME.pitch) * Math.sin(HOME.yaw), Math.sin(HOME.pitch)], pivot = HOME.eye.map((v, i) => v + fwd[i] * PIVOT);
  const goal = { az: 0, el: 0, near: 1, xray: 0 }, now = { ...goal }, uView = U("view"), uEye = U("eye"), uPx = U("px"), uAway = U("away"), uPass = U("pass"), uX = U("xray"), uGlow = U("glow"), uBunch = U("bunch"); let raf = 0, density = Math.min(2, devicePixelRatio || 1); const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let beam = null, count = 0; const self = { frames: 0, z: null, end: 2.9901, goal, now, triangles: info.t };
  self.draw = () => {
    const w = Math.max(1, Math.round(canvas.clientWidth * density)), h = Math.max(1, Math.round(canvas.clientHeight * density)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const yaw = HOME.yaw + now.az * RAD, pit = HOME.pitch + now.el * RAD, F = [Math.cos(pit) * Math.cos(yaw), Math.cos(pit) * Math.sin(yaw), Math.sin(pit)], away = Math.min(1, (Math.abs(now.az) + Math.abs(now.el)) / 12 + Math.abs(1 - now.near) * 2);
    const eye = pivot.map((v, i) => v - F[i] * PIVOT * now.near), R0 = unit(cross(F, [0, 0, 1])), U0 = cross(R0, F), c = Math.cos(HOME.roll), s = Math.sin(HOME.roll), R = R0.map((v, i) => v * c + U0[i] * s), V = U0.map((v, i) => v * c - R0[i] * s);
    const wide = w / h > HOME.w / HOME.h, sx = wide ? 2 * HOME.f / HOME.h * h / w : 2 * HOME.f / HOME.w, sy = sx * w / h, up = sy * HOME.up / HOME.f, a = 0.05, b = 14, z = (a + b) / (a - b), z2 = 2 * a * b / (a - b), e = (q) => -dot(q, eye);
    const M = [...R.map((v) => v * sx), e(R) * sx, ...V.map((v, i) => v * sy + F[i] * up), e(V) * sy + e(F) * up, ...F.map((v) => -v * z), -e(F) * z + z2, ...F, e(F)]; gl.useProgram(P); gl.bindVertexArray(solid); gl.uniformMatrix4fv(uView, true, M);
    gl.uniform3fv(uEye, eye); gl.uniform2f(uPx, w, h); gl.uniform1f(uAway, away); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const q = self.numbers(self.z), lit = q ? 1 : 0, all = () => gl.drawElements(gl.TRIANGLES, info.t * 3, gl.UNSIGNED_INT, 0);
    gl.uniform1f(uX, now.xray); gl.uniform1f(uGlow, lit * now.xray); const mid = q ? [q.z, q.x_mm * WIDER / 1000, q.y_mm * WIDER / 1000] : [0, 0, 0]; gl.uniform3fv(uBunch, [Math.min(mid[0], self.end), mid[1], mid[2]]);
    if (now.xray < 0.004) { gl.uniform1i(uPass, 0); all(); } else {
      gl.uniform1i(uPass, 1); all(); gl.uniform1i(uPass, 2); gl.colorMask(false, false, false, false); all(); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); all(); gl.depthFunc(gl.LESS);
      if (q && count) { gl.useProgram(B); gl.bindVertexArray(dots); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST); gl.uniformMatrix4fv(bv.view, true, M); gl.uniform3fv(bv.bunch, mid); gl.uniform2f(bv.size, q.rms_x_mm * WIDER / 1000, q.rms_y_mm * WIDER / 1000); gl.uniform1f(bv.px, h * sy / 2); for (const [k, w] of [[0.075, 0.0036], [0.0022, 0.06]]) { gl.uniform4f(bv.run, 0.00059 * LONGER, self.end, k * now.xray, w); gl.drawArrays(gl.POINTS, 0, count); } gl.enable(gl.DEPTH_TEST); }
      gl.disable(gl.BLEND); }
    self.frames++;
  };
  const step = () => { raf = 0; let rest = 0; for (const k of ["az", "el", "near", "xray"]) { const d = goal[k] - now[k], f = k === "near" || k === "xray" ? 0.0004 : 0.01; if (calm.matches || Math.abs(d) < f) now[k] = goal[k]; else { now[k] += d * 0.16; rest = 1; } } self.draw(); if (rest || self.busy) raf = requestAnimationFrame(step); };
  // the bunch of a stored run: { zone: { z, rms_x, rms_y, x, y, mev }, x, y } in m and mm; x and y are the electrons' places at the last screen
  self.show = (b) => { beam = b; count = b.x.length; const norm = (a) => { const m = a.reduce((s, v) => s + v, 0) / count, r = Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / count); return a.map((v) => (v - m) / r); }, x = norm(b.x), y = norm(b.y), a = new Float32Array(count * 3); let u = 1; const next = () => { u = (u * 16807) % 2147483647; return u / 2147483647; }; for (let i = 0; i < count; i++) { a[3 * i] = x[i]; a[3 * i + 1] = y[i]; a[3 * i + 2] = Math.sqrt(-2 * Math.log(next())) * Math.cos(6.2831853 * next()); } gl.bindVertexArray(dots); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); self.wake(); return self; };
  self.numbers = (z) => { if (z === null || !beam) return null; const w = beam.zone; let i = 0; while (i < w.z.length - 2 && w.z[i + 1] < z) i++; const t = Math.min(1, Math.max(0, (z - w.z[i]) / (w.z[i + 1] - w.z[i]))), m = (a) => a[i] + (a[i + 1] - a[i]) * t; return { z, rms_x_mm: m(w.rms_x), rms_y_mm: m(w.rms_y), x_mm: m(w.x), y_mm: m(w.y), energy_mev: m(w.mev) }; };
  self.at = (z) => { self.z = z; self.wake(); return self; };
  self.inside = (k) => { goal.xray = Math.min(1, Math.max(0, k)); self.wake(); return self; };
  self.play = (speed = 0.75, each) => { let t0 = null; const z0 = self.z === null || self.z >= self.end ? 0 : self.z, f = (t) => { if (!self.busy) return; t0 ??= t; self.at(Math.min(self.end + 0.04, z0 + (t - t0) / 1000 * speed)); each?.(self.z); if (self.z < self.end + 0.04) requestAnimationFrame(f); else self.pause(); }; self.busy = true; requestAnimationFrame(f); return self; };
  self.pause = () => { self.busy = false; self.ended?.(); return self; };
  self.wake = () => { raf ||= requestAnimationFrame(step); };
  self.to = (az, el, near) => { goal.az = Math.min(30, Math.max(-30, az)); goal.el = Math.min(5, Math.max(-9, el)); goal.near = Math.min(1.12, Math.max(0.5, near)); self.wake(); };
  self.home = () => self.to(0, 0, 1); self.density = (v) => { density = v; self.wake(); };
  new ResizeObserver(self.wake).observe(canvas); self.draw(); return self;
}
