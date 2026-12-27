// Two flat pictures on a canvas: what a screen shows (or two other values of each macroparticle against each other), and
// the beam's width along the whole line.

// {kind: [its name, what goes across, what goes up, one sentence]}, each value [key, sign, unit]
export const KINDS = {
  shape: ["Shape", ["x", "x", "mm"], ["y", "y", "mm"], "What a screen here would show: the bunch seen along the pipe. The thin ring is one rms, which holds the middle of the bunch."],
  x: ["Phase space x", ["x", "x", "mm"], ["xp", "x\u2032", "mrad"], "Each electron: how far left or right it is, and which way it is heading. A thin line is an orderly beam that a lens can focus."],
  y: ["Phase space y", ["y", "y", "mm"], ["yp", "y\u2032", "mrad"], "Each electron: how high it is, and which way it is heading. A thin line is an orderly beam that a lens can focus."],
  energy: ["Energy and time", ["dt", "t", "ps"], ["dk", "\u0394E", "keV"], "Early electrons are at the left. A slope means that early and late electrons differ in energy: a chirp."],
};
const STEPS = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 60], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), minus = (t) => String(t).replace("-", "\u2212");
export const step = (mm) => STEPS.find((s) => s >= mm) || 60;
const round = (span, n) => { const q = span / n, p = 10 ** Math.floor(Math.log10(q)), r = q / p; return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * p; };

function fit(canvas) {
  const k = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return null;
  if (canvas.width !== Math.round(W * k)) canvas.width = Math.round(W * k); if (canvas.height !== Math.round(H * k)) canvas.height = Math.round(H * k);
  const g = canvas.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; return { g, W, H };
}
const sprites = new Map();
function sprite(css, r) {
  const key = `${css}${r}`; if (sprites.has(key)) return sprites.get(key); const c = document.createElement("canvas"), n = c.width = c.height = Math.ceil(r * 4), g = c.getContext("2d"), f = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  f.addColorStop(0, `rgba(${css},1)`); f.addColorStop(0.35, `rgba(${css},.42)`); f.addColorStop(1, `rgba(${css},0)`); g.fillStyle = f; g.fillRect(0, 0, n, n); sprites.set(key, c); return c;
}

// `at`: Way.at(z); `half`: mm from the middle to the edge, for the shape
export function dots(canvas, at, kind, half, numbers) {
  const c = fit(canvas); if (!c) return; const { g, W, H } = c, [, across, up] = KINDS[kind], shape = kind === "shape", a = shape ? at.x : at.raw[across[0]], b = shape ? at.y : at.raw[up[0]], font = clamp(W / 28, 14, 19);
  const L = shape ? 0 : font * 3.2, B = font * 1.75, w = W - L, h = H - B, m = Math.min(w, h), range = (v) => { const s = Array.from(v).filter((x) => x === x).sort((p, q) => p - q), lo = s[Math.floor(s.length * 0.004)], hi = s[Math.ceil(s.length * 0.996) - 1], p = (hi - lo || 1) * 0.1; return [lo - p, hi + p]; };
  const [x0, x1] = shape ? [-half * w / m, half * w / m] : range(a), [y0, y1] = shape ? [-half * h / m, half * h / m] : range(b), X = (x) => L + (x - x0) / (x1 - x0) * w, Y = (y) => h - (y - y0) / (y1 - y0) * h;
  g.fillStyle = "#050807"; g.fillRect(0, 0, W, H); g.font = `${font}px Barlow, sans-serif`; g.lineWidth = 1; g.fillStyle = "#c9d3cb"; g.strokeStyle = "rgba(190,215,200,.14)"; g.beginPath();
  const sx = round(x1 - x0, w / (font * 4.6)), sy = shape ? sx : round(y1 - y0, h / (font * 3)), digits = (s) => Math.max(0, -Math.floor(Math.log10(s) + 1e-9));
  for (let i = Math.ceil(x0 / sx); i * sx <= x1; i++) { const p = Math.round(X(i * sx)) + 0.5; g.moveTo(p, 0); g.lineTo(p, h); const t = minus((i * sx).toFixed(digits(sx))); g.textAlign = "center"; if (p > L + font && p < W - font * 3.6) g.fillText(t, p, H - font * 0.5); }
  for (let i = Math.ceil(y0 / sy); i * sy <= y1; i++) { const p = Math.round(Y(i * sy)) + 0.5; g.moveTo(L, p); g.lineTo(W, p); if (!shape && p > font * 1.9 && p < h - 4) { g.textAlign = "right"; g.fillText(minus((i * sy).toFixed(digits(sy))), L - 6, p + font * 0.35); } }
  g.stroke(); g.textAlign = "right"; g.fillText(`${across[1]}, ${across[2]}`, W - 6, H - font * 0.5); g.textAlign = "left"; if (!shape) g.fillText(`${up[1]}, ${up[2]}`, 6, font * 1.2);
  g.strokeStyle = "rgba(200,225,210,.36)"; g.beginPath(); if (x0 < 0 && x1 > 0) { g.moveTo(Math.round(X(0)) + 0.5, 0); g.lineTo(Math.round(X(0)) + 0.5, h); } if (y0 < 0 && y1 > 0) { g.moveTo(L, Math.round(Y(0)) + 0.5); g.lineTo(W, Math.round(Y(0)) + 0.5); } g.stroke();
  // as bright as they are crowded
  g.save(); g.beginPath(); g.rect(L, 0, w, h); g.clip(); g.globalCompositeOperation = "lighter"; const n = a.length, r = clamp(m / 150, 1.8, 3.6); let q = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0; for (let i = 0; i < n; i++) if (a[i] === a[i] && b[i] === b[i]) { const x = X(a[i]), y = Y(b[i]); q++; mx += x; my += y; xx += x * x; yy += y * y; xy += x * y; }
  mx /= q; my /= q; xx = xx / q - mx * mx + 4 * r * r; yy = yy / q - my * my + 4 * r * r; xy = xy / q - mx * my; const area = 4 * Math.PI * Math.sqrt(Math.max(1, xx * yy - xy * xy)), crowd = q * r * r * 4 / area;
  for (const [css, size, alpha] of [["26,150,48", r * 2.8, clamp(1.5 / crowd, 0.022, 0.9)], ["120,235,84", r, clamp(3.2 / crowd, 0.05, 1)]]) { const s = sprite(css, size); g.globalAlpha = alpha; for (let i = 0; i < n; i++) if (a[i] === a[i] && b[i] === b[i]) g.drawImage(s, X(a[i]) - size, Y(b[i]) - size, size * 2, size * 2); }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; if (shape) { g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 1.5; g.beginPath(); g.ellipse(X(numbers.x_mm), Y(numbers.y_mm), numbers.rms_x_mm / (2 * half) * m, numbers.rms_y_mm / (2 * half) * m, 0, 0, 7); g.stroke(); } g.restore();
}

// The beam from above along the line: `ways` [{way, name}], the one of `lit` filled, the others as outlines; `start` dashed.
// `X(z)` gives the place of z metres [px], `half` the mm from the middle to the edge, `focus` [[z, width, color], ...]
export function along(canvas, { ways, lit = 0, start, X, half, focus, screens, end }) {
  const c = fit(canvas); if (!c) return; const { g, W, H } = c, font = clamp(W / 100, 14, 19), h = H - font * 1.6, mid = h / 2, k = h / 2 / half;
  g.clearRect(0, 0, W, H); g.fillStyle = "#050807"; g.fillRect(X(0), 0, X(end) - X(0), h);
  // where a magnet squeezes: its color, over the whole height
  for (const [z, wide, css] of focus) { const x = X(z - wide / 2), w = Math.max(2, X(z + wide / 2) - x); g.globalAlpha = 0.34; g.fillStyle = css; g.fillRect(x, 0, w, h); } g.globalAlpha = 1;
  g.save(); g.beginPath(); g.rect(X(0), 0, X(end) - X(0), h); g.clip();
  const edge = (w, m, s) => { const l = w.line; for (let j = 0; j < l.z.length; j++) { const i = s < 0 ? l.z.length - 1 - j : j; g.lineTo(X(l.z[i]), mid - (l.x_mm[i] + s * m * l.rms_x_mm[i]) * k); } };
  ways.forEach(({ way }, i) => { if (i !== lit) return; for (const [m, a] of [[2.1, 0.26], [1.5, 0.3], [0.9, 0.44]]) { g.beginPath(); edge(way, m, 1); edge(way, m, -1); g.closePath(); g.fillStyle = `rgba(84,224,88,${a})`; g.fill(); } });
  const outline = (way) => { for (const s of [1, -1]) { g.beginPath(); edge(way, 2.1, s); g.stroke(); } };
  g.lineWidth = 1.5; g.strokeStyle = "rgba(190,240,180,.75)"; ways.forEach(({ way }, i) => { if (i !== lit) outline(way); }); if (start) { g.setLineDash([5, 5]); g.strokeStyle = "rgba(255,255,255,.7)"; outline(start); g.setLineDash([]); }
  g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 1; g.beginPath(); g.moveTo(X(0), Math.round(mid) + 0.5); g.lineTo(X(end), Math.round(mid) + 0.5); g.stroke(); g.restore();
  const ink = getComputedStyle(canvas).color; g.font = `${font}px Barlow, sans-serif`; g.fillStyle = ink; let last = -99;
  for (const [n, z] of screens) { const x = X(z), w = g.measureText(n).width; g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(Math.round(x), 0, 1, h); g.fillStyle = ink; const at = clamp(x, w / 2 + 4, W - w / 2 - 4); if (at - w / 2 < last + 6) continue; last = at + w / 2; g.textAlign = "center"; g.fillText(n, at, H - font * 0.35); }
}
