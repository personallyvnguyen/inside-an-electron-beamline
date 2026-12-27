// Reads the shapes of hall.js: fetches a piece's file, unpacks it and lays out what the graphics card takes. It runs as a worker,
// so that the page never halts for it; hall.js calls `read()` itself where a browser has no such worker.
async function whole(url, got) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); if (!got || !r.body) return r.arrayBuffer();
  const list = [], from = r.body.getReader(); for (;;) { const { done, value } = await from.read(); if (done) break; list.push(value); got(value.length); } return new Blob(list).arrayBuffer();
}
async function bytes(url, got) {
  const b = await whole(url, got), h = new Uint8Array(b, 0, 2);
  return h[0] === 31 && h[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b;
}
// numbers were stored as differences from the one before, high and low bytes apart: that packs better
function undo(b, at, n, k, half) {
  const o = half ? new Int8Array(n * k) : new Uint16Array(n * k), a = new Uint8Array(b, at, n * k * (half ? 1 : 2)), m = n * k;
  for (let c = 0; c < k; c++) { let v = 0; for (let i = 0; i < n; i++) { const q = c * n + i; v += half ? a[q] : a[q] | a[m + q] << 8; o[i * k + c] = v; } }
  return o;
}
// `p` is a piece of line.json or its `fine`, `box` {lo, d} where it is, `round` whether a normal is two numbers (../real/make/smaller.py)
export async function read(url, { p: { n: N, t: T, runs }, box, round, light }, got) {
  const b = await bytes(url, got), pos = undo(b, 0, N, 3), uv = undo(b, N * 6, N, 2), k = round ? 2 : 3, nor = undo(b, N * 10, N, k, true), mr = new Uint8Array(b, N * (10 + k), N * 2).slice(), at = Math.ceil(N * (12 + k) / 4) * 4, d = new Uint8Array(b, at, T * 9), index = new Uint32Array(T * 3), m = T * 3; let v = 0;
  for (let i = 0; i < m; i++) { const z = d[i] | d[m + i] << 8 | d[2 * m + i] << 16; v += z >>> 1 ^ -(z & 1); index[i] = v; }
  // Blender's axes, turned to the page's
  const position = new Float32Array(N * 3), normal = new Int8Array(N * 4), { lo, d: size } = box;
  for (let i = 0; i < N; i++) { position[3 * i] = lo[0] + pos[3 * i] / 65535 * size[0]; position[3 * i + 1] = lo[2] + pos[3 * i + 2] / 65535 * size[2]; position[3 * i + 2] = -(lo[1] + pos[3 * i + 1] / 65535 * size[1]); }
  if (round) for (let i = 0; i < N; i++) {
    let x = nor[2 * i] / 127, y = nor[2 * i + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const q = x; x = (1 - Math.abs(y)) * (q < 0 ? -1 : 1); y = (1 - Math.abs(q)) * (y < 0 ? -1 : 1); }
    const l = 127 / Math.sqrt(x * x + y * y + z * z); normal[4 * i] = Math.round(x * l); normal[4 * i + 1] = Math.round(z * l); normal[4 * i + 2] = -Math.round(y * l);
  } else for (let i = 0; i < N; i++) { normal[4 * i] = nor[3 * i]; normal[4 * i + 1] = nor[3 * i + 2]; normal[4 * i + 2] = -nor[3 * i + 1]; }
  // the size of each run only, so that picking and leaving out what is behind the viewer are quick
  const boxes = runs.map(([, , from, count, kind]) => {
    if (light && kind === "fine") return null;
    const lo = [99, 99, 99], hi = [-99, -99, -99]; for (let i = from * 3; i < (from + count) * 3; i += Math.max(1, Math.floor(count / 400)) * 3) for (let k = 0; k < 3; k++) { const v = position[index[i] * 3 + k]; lo[k] = Math.min(lo[k], v - 0.05); hi[k] = Math.max(hi[k], v + 0.05); } return [...lo, ...hi];
  });
  return { position, normal, uv, mr, index, boxes };
}
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) self.onmessage = async ({ data: { id, url, what } }) => {
  try { const r = await read(url, what, (n) => self.postMessage({ id, got: n })); self.postMessage({ id, r }, [r.position.buffer, r.normal.buffer, r.uv.buffer, r.mr.buffer, r.index.buffer]); } catch (e) { self.postMessage({ id, error: e.message }); }
};
