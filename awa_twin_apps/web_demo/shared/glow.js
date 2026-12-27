"use strict";

// The glow's colour from dark to the brightest, as one number a point: worked out once and not for every point
const SHADES = (() => {
  const o = new Uint8ClampedArray(4 * 4096);
  for (let i = 0; i < 4096; i++) { const v = (i / 4095) ** 0.8, q = Math.max(0, v - 0.7) / 0.3; o.set([4 + 122 * v * v + 110 * q, 6 + 225 * v + 24 * q, 5 + 80 * v + 130 * q, 255], 4 * i); }
  return new Uint32Array(o.buffer);
})();

// `b` {x, y} [mm] as a camera sees it on a canvas, `mm` from its middle to its top: smoothed over the macroparticles'
// spacing
function drawGlow(canvas, b, mm, rms) {
  const w = canvas.width, n = canvas.height, h = new Float32Array(w * n), k = n / 2 / mm;
  for (let i = 0; i < b.x.length; i++) {
    const x = Math.floor(b.x[i] * k + w / 2), y = Math.floor(n / 2 - b.y[i] * k);
    if (x >= 0 && x < w && y >= 0 && y < n) h[y * w + x] += 1;
  }
  const s = [0, 1].map((a) => Math.max(0.9, Math.min(n / 12, rms[a] * k * 0.18)));
  const g = blur(blur(h, w, n, s[0], true), w, n, s[1], false);
  let top = 0;
  for (const v of g) top = Math.max(top, v);
  const c = canvas.getContext("2d"), im = c.createImageData(w, n), o = new Uint32Array(im.data.buffer), per = top ? (SHADES.length - 1) / top : 0;
  for (let i = 0; i < g.length; i++) o[i] = SHADES[Math.round(g[i] * per)];
  c.putImageData(im, 0, 0);
}

// `h`, `w` by `n` cells, smoothed along its rows or its columns
function blur(h, w, n, sigma, rows) {
  const r = Math.ceil(3 * sigma), f = Array.from({ length: r + 1 }, (_, i) => Math.exp(-(i * i) / (2 * sigma * sigma))), o = new Float32Array(h.length);
  const [lines, length, step, next] = rows ? [n, w, 1, w] : [w, n, w, 1];
  for (let a = 0; a < lines; a++) {
    for (let i = 0; i < length; i++) {
      const v = h[a * next + i * step];
      if (!v) continue;
      const to = Math.min(length - 1, i + r);
      for (let j = Math.max(0, i - r), q = a * next + j * step; j <= to; j++, q += step) o[q] += v * f[j < i ? i - j : j - i];
    }
  }
  return o;
}
