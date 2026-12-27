// The beamline from the gun to YAG1 in its bunker, with light computed ahead of time (path tracing in Blender Cycles) and
// laid into one texture as it is seen from one place; from other places only the reflections change, read from a round
// picture of the room. `open(canvas, { size: 4096 | 2048 })`. How the files are made: README.md.
const HERE = new URL("./data/", import.meta.url), RAD = Math.PI / 180;
export const HOME = { eye: [3.502, 1.479, 0.329], yaw: -2.281, pitch: -0.113, roll: -0.004, f: 1105, up: 192, w: 1549, h: 1155 };
const PIVOT = 2.05; // metres before the eye: what a turn goes round
const VERT = `#version 300 es
layout(location=0) in vec4 p; layout(location=1) in vec2 t; layout(location=2) in vec4 n; layout(location=3) in vec2 m;
uniform mat4 view; uniform vec3 lo, size; out vec3 at; out vec2 uv; out vec3 nor; flat out vec2 mat;
void main() { at = lo + p.xyz * size; uv = t; nor = n.xyz; mat = m; gl_Position = view * vec4(at, 1.0); }`;
const FRAG = `#version 300 es
precision highp float; in vec3 at; in vec2 uv; in vec3 nor; flat in vec2 mat; uniform sampler2D light, room; uniform vec3 eye, home; uniform vec2 px; uniform float away; out vec4 o;
vec3 lin(vec3 c) { vec3 x = pow(c, vec3(2.2)); return x / max(1.0 - x, 0.004); }
vec3 look(vec3 d, float rough) { // the room as a box, so that a near wall moves as a near wall does
  vec3 a = (vec3(5.4, 3.1, 1.38) - at) / d, b = (vec3(-6.2, -1.15, -1.2) - at) / d, f = max(a, b); d = normalize(at + d * max(0.05, min(f.x, min(f.y, f.z))) - vec3(1.9, 0.85, 0.22));
  return lin(textureLod(room, vec2(0.5 + atan(d.x, d.y) * 0.15915494, acos(clamp(d.z, -1.0, 1.0)) * 0.31830989), rough * 6.5).rgb); }
void main() {
  vec3 c = lin(texture(light, uv).rgb);
  if (mat.x > 0.0 && away > 0.0) { vec3 n = normalize(nor), v0 = normalize(at - home), v1 = normalize(at - eye); float r = max(mat.y, 0.12), f0 = mat.x;
    float k0 = f0 + (1.0 - f0) * pow(1.0 - clamp(-dot(n, v0), 0.0, 1.0), 5.0) * (1.0 - r), k1 = f0 + (1.0 - f0) * pow(1.0 - clamp(-dot(n, v1), 0.0, 1.0), 5.0) * (1.0 - r);
    vec3 was = look(reflect(v0, n), r) * k0, now = look(reflect(v1, n), r) * k1, tone = f0 > 0.2 ? c / max(max(c.r, max(c.g, c.b)), 0.001) : vec3(1.0);
    c = max(c * 0.6, c + (now - was) * tone * 0.4 * smoothstep(0.0, 0.5, away) * smoothstep(0.0, 0.25, dot(c, vec3(0.333)))); }
  // a small camera of 2012: its curve, the corner's shade, the sensor's grain
  c *= GAIN; c = c * (1.0 + c * 0.055) / (1.0 + c * 0.72 + 0.055 * c * c); c = pow(clamp(c * vec3(0.985, 1.0, 0.965), 0.0, 1.0), vec3(1.0 / 2.2)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.42);
  vec2 q = gl_FragCoord.xy / px - 0.5; c *= 1.0 - 0.16 * dot(q, q); float g = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453); o = vec4(c + (g - 0.5) * 0.016, 1.0);
}`;
export const possible = () => { try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; } };
async function bytes(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const b = await r.arrayBuffer(), h = new Uint8Array(b, 0, 2); // a host may have unpacked it already
  return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b;
}
const picture = async (url) => createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: "none" });
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };

export async function open(canvas, { size = 4096, gain = 1.44 } = {}) {
  const [bin, tex, pano] = await Promise.all([bytes(new URL("scene.bin.gz", HERE)), picture(new URL(`atlas-${size}.webp`, HERE)), picture(new URL("pano.webp", HERE))]);
  const n0 = new DataView(bin).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n0)));
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false }), P = gl.createProgram();
  for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG.replace("GAIN", (gain / info.exposure).toFixed(4))]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(P, h); }
  gl.linkProgram(P); gl.useProgram(P); const U = (n) => gl.getUniformLocation(P, n);
  let at = 4 + n0; const part = (kind, l) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, new Uint8Array(bin, at, l), gl.STATIC_DRAW); at += l; };
  gl.bindVertexArray(gl.createVertexArray()); const N = info.n;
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
  const goal = { az: 0, el: 0, near: 1 }, now = { ...goal }, uView = U("view"), uEye = U("eye"), uPx = U("px"), uAway = U("away"); let raf = 0, density = Math.min(2, devicePixelRatio || 1); const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const self = { frames: 0, goal, now, triangles: info.t };
  self.draw = () => {
    const w = Math.max(1, Math.round(canvas.clientWidth * density)), h = Math.max(1, Math.round(canvas.clientHeight * density)); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const yaw = HOME.yaw + now.az * RAD, pit = HOME.pitch + now.el * RAD, F = [Math.cos(pit) * Math.cos(yaw), Math.cos(pit) * Math.sin(yaw), Math.sin(pit)], away = Math.min(1, (Math.abs(now.az) + Math.abs(now.el)) / 12 + Math.abs(1 - now.near) * 2);
    const eye = pivot.map((v, i) => v - F[i] * PIVOT * now.near), R0 = unit(cross(F, [0, 0, 1])), U0 = cross(R0, F), c = Math.cos(HOME.roll), s = Math.sin(HOME.roll), R = R0.map((v, i) => v * c + U0[i] * s), V = U0.map((v, i) => v * c - R0[i] * s);
    const wide = w / h > HOME.w / HOME.h, sx = wide ? 2 * HOME.f / HOME.h * h / w : 2 * HOME.f / HOME.w, sy = sx * w / h, up = sy * HOME.up / HOME.f, a = 0.05, b = 14, z = (a + b) / (a - b), z2 = 2 * a * b / (a - b), e = (q) => -dot(q, eye);
    gl.uniformMatrix4fv(uView, true, [...R.map((v) => v * sx), e(R) * sx, ...V.map((v, i) => v * sy + F[i] * up), e(V) * sy + e(F) * up, ...F.map((v) => -v * z), -e(F) * z + z2, ...F, e(F)]);
    gl.uniform3fv(uEye, eye); gl.uniform2f(uPx, w, h); gl.uniform1f(uAway, away); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, info.t * 3, gl.UNSIGNED_INT, 0); self.frames++;
  };
  const step = () => { raf = 0; let rest = 0; for (const k of ["az", "el", "near"]) { const d = goal[k] - now[k], f = k === "near" ? 0.0004 : 0.01; if (calm.matches || Math.abs(d) < f) now[k] = goal[k]; else { now[k] += d * 0.16; rest = 1; } } self.draw(); if (rest || self.busy) raf = requestAnimationFrame(step); };
  self.wake = () => { raf ||= requestAnimationFrame(step); };
  self.to = (az, el, near) => { goal.az = Math.min(30, Math.max(-30, az)); goal.el = Math.min(5, Math.max(-9, el)); goal.near = Math.min(1.12, Math.max(0.5, near)); self.wake(); };
  self.home = () => self.to(0, 0, 1); self.density = (v) => { density = v; self.wake(); };
  new ResizeObserver(self.wake).observe(canvas); self.draw(); return self;
}
