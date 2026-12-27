"use strict";

// What the front page and the lessons draw of the real machine: its parts at their places, the beam of a stored run in it, and a
// screen's picture. The same drawing as the simulator's (new/app.js), for any canvas and any stretch of the line.

const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const PIPE_MM = 15, EACH = 130;

function shade(c, y0, y1, ...stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}

// The line on a canvas `w` by `h`: from `lo` to `hi` [m]
class Line {
  constructor(d, w, h, lo = -0.5, hi = 18.3, magnets = 0.21) {
    Object.assign(this, { d, w, h, lo, hi });
    const t = this.small = w <= 860; this.t = t ? 3 : 5; this.m = Math.round(h * magnets);
    this.ph = h - 2 * this.m - 2 * this.t; this.top = this.m + this.t; this.y = h / 2; this.mm = this.ph / 2 / PIPE_MM;
    this.end = d.range_m.z2[1];
  }
  px(z) { return (z - this.lo) / (this.hi - this.lo) * this.w; }

  half(c, e) {
    const { d, small, m, t } = this, px = (z) => this.px(z), w0 = px(e.width_m) - px(0), x = px(e.z_m);
    if (e.kind === "cavity") {
      // copper, cut open: thin discs stand between the cells, and the cells are open to the beam
      const h = m * 0.74, off = d.base[`${e.name}_P_actual`] === 0, n = e.name === "Gun" ? (small ? 1 : 2) : Math.max(4, Math.round(w0 / (small ? 6.5 : 10.5))), w = Math.max(w0, 8), x0 = x - w / 2, cell = w / n, disc = small ? 1.6 : 2.8;
      c.globalAlpha = off ? 0.38 : 1;
      c.fillStyle = shade(c, -h, t, "#f3b283", "#c36f3a", "#8a4823", "#6b3417"); c.beginPath(); c.roundRect(x0 - 1, -h, w + 2, h + t, [4, 4, 0, 0]); c.fill();
      for (let i = 0; i < n; i++) {
        c.fillStyle = shade(c, -h + 4, t, "#6d3517", "#3a1a0a", "#120804");
        c.beginPath(); c.roundRect(x0 + i * cell + disc / 2, -h + (small ? 3 : 5), cell - disc, h + t, [Math.min(4, cell / 3), Math.min(4, cell / 3), 0, 0]); c.fill();
        // the light on the far wall of the cell
        if (!small) { c.fillStyle = "rgba(255,190,140,.28)"; c.fillRect(x0 + i * cell + disc / 2 + 1.5, -h + 9, 1.2, h - 12); }
      }
      c.fillStyle = "rgba(255,225,200,.6)"; c.fillRect(x0 + 2, -h + 1, w - 4, 1);
    } else if (e.kind === "solenoid") {
      // a coil cut open: its iron and the ends of its windings
      const w = Math.max(w0, 8), x0 = x - w / 2, h = m - 3, r = small ? 1.3 : 2.1, s = small ? 3.6 : 5.4, nx = Math.max(1, Math.floor((w - 4) / s)), ny = Math.floor((h - 5) / s);
      c.fillStyle = shade(c, -h, 0, "#7fb0ff", "#2f62c4", "#1b3c80", "#122a5c"); c.beginPath(); c.roundRect(x0, -h, w, h, 2); c.fill();
      c.fillStyle = "#0c1c40"; c.fillRect(x0 + 2, -h + 3, w - 4, h - 5);
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const cx = x0 + w / 2 + (i - (nx - 1) / 2) * s, cy = -h + 3 + (h - 5) / 2 + (j - (ny - 1) / 2) * s;
        c.fillStyle = "#4a86ec"; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
        if (!small) { c.fillStyle = "rgba(255,255,255,.65)"; c.fillRect(cx - 1, cy - 1.4, 1.2, 1.2); }
      }
    } else if (e.kind === "quadrupole") {
      // an iron pole with a rounded tip, its coil around the neck
      const w = Math.max(w0, small ? 4 : 10), x0 = x - w / 2, h = m * 0.94, g = c.createLinearGradient(x0, 0, x0 + w, 0);
      g.addColorStop(0, "#ff8d7c"); g.addColorStop(0.35, "#dd4b3a"); g.addColorStop(1, "#7d1f15");
      c.fillStyle = g; c.beginPath(); c.moveTo(x0, -h); c.lineTo(x0 + w, -h); c.lineTo(x0 + w, -h * 0.72); c.lineTo(x0 + w * 0.82, -h * 0.62); c.lineTo(x0 + w * 0.82, -w * 0.35); c.quadraticCurveTo(x0 + w / 2, w * 0.2, x0 + w * 0.18, -w * 0.35); c.lineTo(x0 + w * 0.18, -h * 0.62); c.lineTo(x0, -h * 0.72); c.fill();
      c.fillStyle = "#8f4a22"; c.fillRect(x0 - 1, -h * 0.56, w + 2, h * 0.3);
      c.fillStyle = "#e09460"; for (let y = 1; y < h * 0.3; y += small ? 2.5 : 3) c.fillRect(x0 - 1, -h * 0.56 + y, w + 2, 1);
    } else if (e.kind === "corrector") {
      const w = Math.max(w0, small ? 3 : 7), x0 = x - w / 2, h = m * 0.42;
      c.fillStyle = shade(c, -h, 0, "#ffe07a", "#e0ab1d", "#7e5c08"); c.beginPath(); c.roundRect(x0, -h, w, h, 1.5); c.fill();
      c.fillStyle = "rgba(60,40,0,.5)"; for (let y = 3; y < h - 1; y += 3) c.fillRect(x0, -h + y, w, 1);
    }
    c.globalAlpha = 1;
  }

  draw(c, dim = () => false) {
    const { w, h, m, t, top, ph, y, small, d } = this, W0 = (e) => this.px(e.width_m) - this.px(0);
    c.fillStyle = shade(c, top, h - top, "#4b4f51", "#1d2022", "#0a0c0d", "#040605", "#040605", "#070909", "#0e1011", "#1a1c1d", "#33373a"); c.fillRect(0, top, w, ph);
    for (const q of [top - t, h - top]) { c.fillStyle = shade(c, q, q + t, "#eef2f4", "#8b9196", "#4c5155"); c.fillRect(0, q, w, t); }
    const a = small ? 2 : 4;
    for (const e of d.elements.filter((x) => x.kind === "cavity" || x.kind === "screen")) for (const s of e.kind === "screen" ? [0] : [-1, 1]) {
      const x = this.px(e.z_m + s * (e.width_m / 2 + 0.05));
      c.fillStyle = shade(c, m - a, top, "#f4f7f8", "#7d8388"); c.fillRect(x - a / 2 - 0.5, m - a, a + 1, t + a);
      c.fillStyle = shade(c, h - top, h - m + a, "#7d8388", "#3b3f42"); c.fillRect(x - a / 2 - 0.5, h - top, a + 1, t + a);
    }
    for (const e of [...d.elements].sort((p, q) => (p.kind === "cavity") - (q.kind === "cavity"))) {
      if (e.kind === "screen") continue;
      const foot = e.kind === "cavity" ? top : top - t;
      c.save(); c.translate(0, foot); this.half(c, e); c.restore();
      c.save(); c.translate(0, h - foot); c.scale(1, -1); this.half(c, e); c.restore();
      if (dim(e)) { c.fillStyle = css("--veil"); const x = this.px(e.z_m), q = Math.max(W0(e), 10) + 3; for (const s of [0, h - m]) c.fillRect(x - q / 2, s, q, m); }
    }
    c.strokeStyle = "rgba(205,215,220,.5)"; c.lineWidth = 1.75;
    for (const e of d.elements) if (e.kind === "screen") { const x = this.px(e.z_m); c.beginPath(); c.moveTo(x - ph * 0.045, h - top); c.lineTo(x + ph * 0.045, top); c.stroke(); }
  }

  // The ways of `n` macroparticles of the run `b`, for Light.draw(): between two screens a dot keeps its place in the
  // beam, and the beam's size and middle are the run's own
  threads(b, n = 420) {
    const at = this._places(b), o = new Float32Array(n * EACH * 4);
    for (let k = 0; k < n; k++) for (let j = 0; j < EACH; j++) {
      const z = this.end * (j / (EACH - 1)) ** 1.25, q = (k * EACH + j) * 4, v = at(z, k);
      o[q] = this.px(z); o[q + 1] = this.y - v * this.mm; o[q + 2] = z; o[q + 3] = Math.abs(v) > PIPE_MM ? 0 : 0.045;
    }
    return o;
  }

  bunch(b, z0) {
    const at = this._places(b), o = [], N = this.d.particles;
    this.spread ||= Array.from({ length: N }, (_, i) => Math.sqrt(-2 * Math.log((i + 0.5) / N)) * Math.cos(i * 2.399963));
    for (let k = 0; k < at.n; k++) {
      const z = z0 + this.spread[k] * (this.small ? 0.14 : 0.085);
      if (z < 0 || z > this.end) continue;
      const v = at(z, k); if (Math.abs(v) > PIPE_MM) continue;
      const x = this.px(z), y = this.y - v * this.mm;
      o.push(x, y, this.small ? 2.2 : 3, this.small ? 0.2 : 0.3); if (k < at.n / 6) o.push(x, y, this.small ? 14 : 30, this.small ? 0.012 : 0.022);
    }
    return new Float32Array(o);
  }

  _places(b) {
    if (b.at_) return b.at_;
    const names = [...this.d.screens.z1, ...this.d.screens.z2], at = names.map((s) => this.d.positions[s]);
    const u = names.map((s) => { const x = b.screens[s].x, m = x.reduce((p, v) => p + v, 0) / (x.length || 1), r = Math.sqrt(x.reduce((p, v) => p + (v - m) ** 2, 0) / (x.length || 1)) || 1; return x.map((v) => (v - m) / r); });
    const along = (key, z) => { const e = z <= b.z1.z[b.z1.z.length - 1] ? b.z1 : b.z2, n = e.z.length, f = Math.max(0, Math.min(n - 1.001, (z - e.z[0]) / (e.z[n - 1] - e.z[0]) * (n - 1))), i = Math.floor(f); return e[key][i] + (e[key][i + 1] - e[key][i]) * (f - i); };
    const f = (z, k) => {
      let i = 0; while (i < at.length - 1 && z > at[i + 1]) i++;
      const g = z <= at[0] ? 0 : Math.min(1, (z - at[i]) / ((at[i + 1] ?? this.end) - at[i] || 1));
      return along("x_mm", z) + along("rms_x_mm", z) * (u[i][k] * (1 - g) + u[Math.min(i + 1, at.length - 1)][k] * g);
    };
    f.n = Math.min(...u.map((x) => x.length)); f.energy = (z) => along("energy_mev", z);
    return (b.at_ = f);
  }
}

// The glow's colour from dark to the brightest, as one number a point: worked out once and not for every point
const SHADES = (() => {
  const o = new Uint8ClampedArray(4 * 4096);
  for (let i = 0; i < 4096; i++) { const v = (i / 4095) ** 0.8, q = Math.max(0, v - 0.7) / 0.3; o.set([4 + 122 * v * v + 110 * q, 6 + 225 * v + 24 * q, 5 + 80 * v + 130 * q, 255], 4 * i); }
  return new Uint32Array(o.buffer);
})();

// A screen's picture of a run: `mm` from the middle to the edge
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

// --- for a page of drawings

const $ = (id) => document.getElementById(id);
const TAU = 2 * Math.PI, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f, ease = (f) => f * f * (3 - 2 * f);
const GLOW = "#a2ec68";
const num = (v, n = 0) => (Math.abs(v) < 0.5 / 10 ** n ? 0 : v).toFixed(n).replace("-", "\u2212");
let d, moving = !calm;

// --- the clock: one for the page. {el, draw(t, dt)}, drawn while in view; once more after a change when all stands still
const acts = [];
function act(el, draw) {
  const a = { el, draw, seen: false, stale: true, t: 0 };
  acts.push(a);
  new IntersectionObserver((es) => { a.seen = es[es.length - 1].isIntersecting; }, { rootMargin: "80px" }).observe(el);
  new ResizeObserver(() => { a.stale = true; a.resized = true; }).observe(el);
  return a;
}
let last = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (moving && typeof Light !== "undefined" && Light.pace(dt)) again();
  for (const a of acts) if (a.seen && a.el.clientWidth && (moving || a.stale)) { a.stale = false; if (moving) a.t += dt; a.draw(a.t, moving ? dt : 0, a); a.resized = false; }
  requestAnimationFrame(tick);
}
const again = () => { for (const a of acts) { a.stale = true; a.resized = true; } };

// A page without a glow has no light.js, and draws with all the display's points up to 2
const sharp = () => (typeof Light === "undefined" ? Math.min(2, devicePixelRatio || 1) : Light.sharp());
function size(canvas) {
  const r = sharp(), w = canvas.clientWidth, h = canvas.clientHeight, W = Math.round(w * r), H = Math.round(h * r);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const c = canvas.getContext("2d");
  c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = "round"; c.lineJoin = "round";
  return { c, w, h };
}
function text(c, s, x, y, { px = 16, color = css("--ink"), align = "left", bold = false } = {}) { c.font = `${bold ? 600 : 400} ${px}px Barlow, sans-serif`; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); }
function path(c, pts, color, width = 2, dash = []) { c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.setLineDash([]); }
function dot(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
function arrow(c, x0, y0, x1, y1, color, width = 3) {
  const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0), k = Math.min(9 + width, l * 0.6);
  if (l < 3) return;
  path(c, [[x0, y0], [x1, y1]], color, width); path(c, [[x1 - k * Math.cos(a - 0.5), y1 - k * Math.sin(a - 0.5)], [x1, y1], [x1 - k * Math.cos(a + 0.5), y1 - k * Math.sin(a + 0.5)]], color, width);
}
// an electron: a grain of light with its glow
const sprite = (() => { const s = document.createElement("canvas"); s.width = s.height = 64; const c = s.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fbffe8"); g.addColorStop(0.16, "#c8fb95"); g.addColorStop(0.32, "rgba(120,225,70,.5)"); g.addColorStop(1, "rgba(60,180,40,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return s; })();
const electron = (c, x, y, r) => c.drawImage(sprite, x - r * 3, y - r * 3, r * 6, r * 6);

// --- the stored runs' pictures: a round window, `mm` from its middle to its edge
const windows = new Map();
async function look(values, screen, mm = 9.5, px = 300) {
  const at = Runs.find(values), k = `${at} ${screen} ${mm} ${px}`;
  if (!windows.has(k)) windows.set(k, Runs.beam(at).then((b) => { const e = document.createElement("canvas"); e.width = e.height = px; const s = Runs.stats(at, screen); drawGlow(e, b.screens[screen], mm, [s[4] || 1, s[5] || 1]); return { picture: e, stats: s }; }));
  return windows.get(k);
}
// the same, for a drawing that cannot wait: the last one until the asked one is there
function shelf(a) { let shown = null, asked = ""; return (values, screen, mm) => { const k = JSON.stringify([values, screen, mm]); if (k !== asked) { asked = k; look(values, screen, mm).then((v) => { if (asked === k) { shown = v; a().stale = true; } }).catch(() => {}); } return shown; }; }
function plate(c, spot, x, y, r, flash = 0) {
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.fillStyle = "#040605"; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  if (spot) { if (flash) c.filter = `brightness(${1 + 0.5 * flash})`; c.drawImage(spot.picture, x - r, y - r, 2 * r, 2 * r); c.filter = "none"; }
  c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 5, y); c.moveTo(x, y - 5); c.lineTo(x, y + 5); c.stroke();
  c.restore(); c.strokeStyle = css("--steel"); c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
}

// a control: it plays by itself until a hand is on it
function control(id, say) {
  const input = $(id), out = $(id.startsWith("turn-") ? `now-${id.slice(5)}` : `${id}-now`), k = { input, free: !calm, touch: () => {}, get v() { return Number(input.value); }, set(v) { v = Math.round(v); if (v !== k.v) { input.value = v; k.write(); } }, write() { out.textContent = say(k.v); input.setAttribute("aria-valuetext", out.textContent); } };
  for (const e of ["pointerdown", "keydown", "input"]) input.addEventListener(e, (ev) => { if (ev.key === "Tab") return; k.free = false; k.write(); for (const a of acts) a.stale = true; k.touch(); });
  k.write();
  return k;
}


// --- things to draw with

function tube(c, x0, x1, y, r) { c.fillStyle = shade(c, y - r, y + r, "#4b4f51", "#15181a", "#050706", "#050706", "#121415", "#33373a"); c.fillRect(x0, y - r, x1 - x0, 2 * r); for (const q of [y - r - 6, y + r]) { c.fillStyle = shade(c, q, q + 6, "#eef2f4", "#8b9196", "#4c5155"); c.fillRect(x0, q, x1 - x0, 6); } }

// A measuring staff standing on the floor, `H` metres high, `k` pixels a metre: a band every 10 cm, a number every half metre
function staff(c, x, y, k, H = 2) {
  const w = Math.max(3, 0.05 * k), ink = css("--ink"), paper = css("--room"); c.save(); c.fillStyle = paper; c.fillRect(x - w / 2, y - H * k, w, H * k); c.fillStyle = ink;
  for (let i = 0; i < H * 10; i += 2) c.fillRect(x - w / 2, y - (i + 1) * 0.1 * k, w, 0.1 * k);
  c.strokeStyle = ink; c.lineWidth = 1; c.strokeRect(x - w / 2, y - H * k, w, H * k);
  if (k > 90) for (let m = 0.5; m <= H; m += 0.5) { c.fillRect(x - w / 2 - 8, y - m * k - 1, 8, 2); text(c, `${m} m`, x - w / 2 - 14, y - m * k + 6, { align: "right", color: css("--ink-2") }); }
  c.restore();
}

// A part of the machine, drawn as in the machine, on the wall of a pipe at `y`: above it, or below it (`down`)
function part(c, kind, x, y, w, h, down = false, name = "") {
  const l = Object.create(Line.prototype); Object.assign(l, { d: { base: {} }, small: false, m: h, t: 6, px: (z) => z });
  c.save(); c.translate(0, y); if (down) c.scale(1, -1); l.half(c, { kind, name, z_m: x, width_m: w }); c.restore();
}
