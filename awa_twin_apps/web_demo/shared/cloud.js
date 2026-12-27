// Many points on a 2D canvas, drawn by the graphics chip in one go instead of one by one: the same small pictures, added in
// the same way, so that the result looks the same. A page has two hidden WebGL
// canvases, one for large pictures and one for small ones: handing one over copies all of it.
//
//   cloud(g, [X, Y, w, h], at, n, { sprite })            // at: x, y [CSS px] of each point; `sprite` a canvas, light is added up
//   cloud(g, box, at, n, { r, color: [r, g, b, a] })     // discs of radius r, one over the other; `colors`: r, g, b of each
//
// `g` has its transform for CSS px. False when it was not drawn (no WebGL, or no graphics chip): the page then draws itself.

const VERTEX = `#version 300 es
layout(location = 0) in vec2 p; layout(location = 1) in vec3 c; uniform vec2 view; uniform float size; out vec2 at; out vec3 tone;
void main() { at = vec2(gl_VertexID & 1, gl_VertexID >> 1); tone = c; vec2 q = (p + (at - 0.5) * size) / view * 2.0 - 1.0; gl_Position = vec4(q.x, -q.y, 0.0, 1.0); }`;
const LIGHT = `#version 300 es
precision highp float; in vec2 at; in vec3 tone; uniform sampler2D t; out vec4 o; void main() { o = texture(t, at); }`;
const DISC = `#version 300 es
precision highp float; in vec2 at; in vec3 tone; uniform float size, r, a; uniform vec3 color; out vec4 o;
void main() { float k = a * clamp(r + 0.5 - length(at - 0.5) * size, 0.0, 1.0); o = vec4(tone * color * k, k); }`;

const kept = [undefined, undefined];
function open(size) {
  const canvas = document.createElement("canvas"), g = canvas.getContext("webgl2", { antialias: false, depth: false, failIfMajorPerformanceCaveat: true }); if (!g) return null;
  const build = (f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, VERTEX], [g.FRAGMENT_SHADER, f]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); g.attachShader(p, o); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); return { p, u: Object.fromEntries(["view", "size", "r", "a", "color"].map((n) => [n, g.getUniformLocation(p, n)])) }; };
  const light = build(LIGHT), disc = build(DISC), places = g.createBuffer(), colors = g.createBuffer(); g.bindVertexArray(g.createVertexArray());
  g.bindBuffer(g.ARRAY_BUFFER, places); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.vertexAttribDivisor(0, 1); g.bindBuffer(g.ARRAY_BUFFER, colors); g.vertexAttribPointer(1, 3, g.FLOAT, false, 0, 0); g.vertexAttribDivisor(1, 1); g.vertexAttrib3f(1, 1, 1, 1);
  g.enable(g.BLEND); g.enable(g.SCISSOR_TEST); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); canvas.addEventListener("webglcontextlost", () => { kept[size] = null; }); return { canvas, g, light, disc, places, colors, textures: new WeakMap() };
}
function texture(o, sprite) {
  let t = o.textures.get(sprite); const { g } = o; if (t) { g.bindTexture(g.TEXTURE_2D, t); return; } t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, sprite);
  for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); o.textures.set(sprite, t);
}
export function cloud(to, [X, Y, w, h], at, n, { sprite, r = 1, color = [1, 1, 1, 1], colors }) {
  const k = to.getTransform().a, W = Math.ceil(w * k), H = Math.ceil(h * k), size = W * H > 2e5 ? 1 : 0; if (kept[size] === undefined) { try { kept[size] = open(size); } catch (e) { console.warn(e); kept[size] = null; } } const one = kept[size]; if (!one || !(n > 0) || w < 1 || h < 1) return Boolean(one);
  const { canvas, g } = one; if (canvas.width < W || canvas.height < H) { canvas.width = Math.max(W, canvas.width); canvas.height = Math.max(H, canvas.height); }
  // the picture stands in the canvas's upper left corner
  g.viewport(0, canvas.height - H, W, H); g.scissor(0, canvas.height - H, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); const { p, u } = sprite ? one.light : one.disc, p2 = new Float32Array(2 * n); g.useProgram(p); for (let i = 0; i < n; i++) { p2[2 * i] = (at[2 * i] - X) * k; p2[2 * i + 1] = (at[2 * i + 1] - Y) * k; }
  g.bindBuffer(g.ARRAY_BUFFER, one.places); g.bufferData(g.ARRAY_BUFFER, p2, g.STREAM_DRAW); g.uniform2f(u.view, W, H);
  if (sprite) { texture(one, sprite); g.uniform1f(u.size, sprite.width * k); g.blendFunc(g.ONE, g.ONE); }
  else { g.uniform1f(u.size, 2 * r * k + 2); g.uniform1f(u.r, r * k); g.uniform1f(u.a, color[3]); g.uniform3f(u.color, color[0], color[1], color[2]); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); }
  if (colors) { g.bindBuffer(g.ARRAY_BUFFER, one.colors); g.bufferData(g.ARRAY_BUFFER, colors.subarray(0, 3 * n), g.STREAM_DRAW); g.enableVertexAttribArray(1); } else g.disableVertexAttribArray(1);
  g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n);
  to.save(); to.globalAlpha = 1; to.globalCompositeOperation = sprite ? "lighter" : "source-over"; to.drawImage(canvas, 0, 0, W, H, X, Y, W / k, H / k); to.restore(); return true;
}
// spot.js is a plain script and finds it here
globalThis.Cloud = cloud;
