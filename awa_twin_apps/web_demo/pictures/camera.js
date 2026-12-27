// A made-up camera picture of a beam, with the faults the real ones have, and the project's way to the spot in it:
// awa_twin_apps/beam_image.py, the same steps with the same numbers, on a square picture.

export const N = 460, MM = 0.116, R = 216; // the picture's side and the screen's radius [px], one pixel [mm]: the report's DYG1
const MIDDLE = N / 2, TOP = 1023;
const DARK = 0.35, CORE = 0.6, WEIGHT = 0.2; // INTERLACE_SHARE, CORE_FRACTION, POSITION_FRACTION

/** Random numbers that are the same for the same `seed`. */
export function dice(seed) {
  const one = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { one, bell: () => Math.sqrt(-2 * Math.log(1 - one())) * Math.cos(2 * Math.PI * one()) };
}
const inside = (i, j, part = 1) => (i - MIDDLE) ** 2 + (j - MIDDLE) ** 2 < (part * R) ** 2;

/** The picture of `beam` {x, y} [mm] moved to `at` [mm], its brightest place `peak` counts over the dark, and a second picture
 * without the beam; `stray`: how strong everything else glows. Rows go upwards, as y does. */
export function photograph(beam, at, peak, seed, stray = 1) {
  const d = dice(seed), light = new Float32Array(N * N), n = beam.x.length;
  const mx = beam.x.reduce((a, b) => a + b) / n, my = beam.y.reduce((a, b) => a + b) / n, soft = 0.6 / MM, r = Math.ceil(3 * soft);
  for (let k = 0; k < n; k++) {
    const x = MIDDLE + (beam.x[k] - mx + at[0]) / MM, y = MIDDLE + (beam.y[k] - my + at[1]) / MM;
    for (let i = Math.max(0, Math.floor(y - r)); i <= Math.min(N - 1, y + r); i++) for (let j = Math.max(0, Math.floor(x - r)); j <= Math.min(N - 1, x + r); j++) light[i * N + j] += Math.exp(-((i - y) ** 2 + (j - x) ** 2) / (2 * soft * soft));
  }
  const top = light.reduce((a, b) => Math.max(a, b), 0);
  // what glows without the beam: the crystal itself, streaks of stray electrons and one broad false spot
  const streaks = Array.from({ length: 4 }, () => ({ a: d.one() * Math.PI, o: (d.one() - 0.5) * 1.5 * R, w: 5 + 9 * d.one(), s: stray * peak * (0.35 + 0.4 * d.one()) }));
  const false_ = { x: MIDDLE + (d.one() - 0.5) * R, y: MIDDLE + (d.one() - 0.5) * R, w: 20 + 14 * d.one(), s: stray * 0.75 * peak };
  const back = new Float32Array(N * N), noise = 7;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (inside(i, j)) {
    let v = 30 * (1 - 0.5 * ((i - MIDDLE) ** 2 + (j - MIDDLE) ** 2) / (R * R));
    for (const q of streaks) { const u = (j - MIDDLE) * Math.sin(q.a) - (i - MIDDLE) * Math.cos(q.a) - q.o; v += q.s * Math.exp(-u * u / (2 * q.w * q.w)); }
    back[i * N + j] = v + false_.s * Math.exp(-((i - false_.y) ** 2 + (j - false_.x) ** 2) / (2 * false_.w ** 2));
  }
  const hot = Array.from({ length: 50 }, () => [Math.floor(d.one() * N * N), 150 + 500 * d.one()]);
  const shot = (beamOn) => {
    const f = new Float32Array(N * N);
    // the light falls into every other line only: the camera reads its two halves at different times
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = i * N + j; f[k] = 55 + noise * d.bell() + (i % 2 ? 0.02 : 1) * (back[k] + (beamOn ? peak * light[k] / top : 0)); }
    for (const [k, v] of hot) f[k] += v;
    return f.map((v) => Math.round(Math.min(TOP, Math.max(0, v))));
  };
  const rms = Math.sqrt(beam.x.reduce((a, v) => a + (v - mx) ** 2, 0) / n + soft * soft * MM * MM);
  return { raw: shot(true), background: shot(false), truth: { x: at[0], y: at[1], rms } };
}

const mask = new Uint8Array(N * N).map((_, k) => inside(Math.floor(k / N), k % N, 0.95));
const middleOf = (a) => { const s = Float32Array.from(a).sort(); return s[s.length >> 1]; };
const seen = (f) => f.filter((_, k) => mask[k]);

function box(f, n) {
  const pass = (a, step, line) => { const o = new Float32Array(N * N), r = n >> 1; for (let q = 0; q < N; q++) { let s = 0; const at = (p) => q * line + Math.min(N - 1, Math.max(0, p)) * step; for (let p = -r; p <= r; p++) s += a[at(p)]; for (let p = 0; p < N; p++) { o[at(p)] = s / n; s += a[at(p + r + 1)] - a[at(p - r)]; } } return o; };
  return pass(pass(f, 1, N), N, 1);
}

// interlace() and deinterlace(): a dark line becomes the mean of its neighbours
function filled(f, dark) {
  const o = f.slice();
  for (let i = dark; i < N; i += 2) for (let j = 0; j < N; j++) o[i * N + j] = (f[(i ? i - 1 : 1) * N + j] + f[(i < N - 1 ? i + 1 : N - 2) * N + j]) / 2;
  return o;
}
function darkLines(f) {
  const level = middleOf(seen(f)), sum = [0, 0];
  f.forEach((v, k) => { if (mask[k]) sum[Math.floor(k / N) % 2] += Math.max(0, v - level); });
  const least = Math.min(...sum) / (sum[0] + sum[1]);
  return least < DARK ? (sum[0] > sum[1] ? 1 : 0) : null;
}

// _centroid(): the middle and the width of what is brighter than `t`, in a window that follows it
function centroid(s, i, j, t) {
  let ci = i, cj = j, h = 40, sd = 0;
  for (let round = 0; round < 4; round++) {
    let w = 0, a = 0, b = 0, q = 0; const cells = [];
    for (let y = Math.floor(Math.max(0, ci - h)); y < Math.min(N, ci + h + 1); y++) for (let x = Math.floor(Math.max(0, cj - h)); x < Math.min(N, cj + h + 1); x++) { const v = s[y * N + x] - t; if (v > 0) { cells.push([y, x, v]); w += v; a += v * y; b += v * x; } }
    if (!w) break;
    ci = a / w; cj = b / w; for (const [y, x, v] of cells) q += v * ((y - ci) ** 2 + (x - cj) ** 2);
    sd = Math.sqrt(q / w / 2); h = Math.min(150, Math.max(20, 2 * sd));
  }
  return [ci, cj, sd];
}

/** The pictures on the way from `raw` to the spot, and the spot: {stages: [raw, filled, clean, smooth], x, y, rms [mm]}. */
export function find({ raw, background }) {
  const dark = darkLines(raw), lines = dark === null ? raw : filled(raw, dark), back = dark === null ? background : filled(background, dark);
  const clean = lines.map((v, k) => v - back[k]), level = middleOf(seen(clean)), smooth = box(clean.map((v) => v - level), 5).map((v, k) => (mask[k] ? v : 0));
  const s = box(smooth, 9), noise = 1.4826 * middleOf(seen(s).map(Math.abs)), start = box(smooth, 31);
  let k = 0; start.forEach((v, q) => { if (v > start[k]) k = q; });
  const i = Math.floor(k / N), j = k % N; let peak = 0;
  for (let y = Math.max(0, i - 40); y <= Math.min(N - 1, i + 40); y++) for (let x = Math.max(0, j - 40); x <= Math.min(N - 1, j + 40); x++) peak = Math.max(peak, s[y * N + x]);
  const [ci, cj] = centroid(s, i, j, Math.max(WEIGHT * peak, 2 * noise)), core = centroid(s, i, j, Math.max(CORE * peak, 2 * noise))[2];
  // rms10 (improved()): the rms of what is brighter than a tenth of the peak
  let w = 0, q = 0; const r = 4 * core + 20;
  for (let y = Math.max(0, Math.floor(ci - r)); y < Math.min(N, ci + r); y++) for (let x = Math.max(0, Math.floor(cj - r)); x < Math.min(N, cj + r); x++) { const v = smooth[y * N + x]; if (v > 0.1 * peak) { w += v; q += v * (x - cj) ** 2; } }
  return { stages: [raw, lines, clean.map((v) => v - level), smooth], x: (cj - MIDDLE) * MM, y: (ci - MIDDLE) * MM, rms: Math.sqrt(q / w) * MM, core: core * MM };
}

/** `f` as a canvas in the glow's colours, from `low` to `high` counts, y upwards. */
export function picture(f, low, high) {
  const o = document.createElement("canvas"); o.width = o.height = N;
  const c = o.getContext("2d"), im = c.createImageData(N, N);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const v = Math.min(1, Math.max(0, (f[i * N + j] - low) / (high - low))) ** 0.8, q = Math.max(0, v - 0.7) / 0.3, k = 4 * ((N - 1 - i) * N + j);
    im.data[k] = 4 + 122 * v * v + 110 * q; im.data[k + 1] = 6 + 225 * v + 24 * q; im.data[k + 2] = 5 + 80 * v + 130 * q; im.data[k + 3] = 255;
  }
  c.putImageData(im, 0, 0); return o;
}
export const px = (mm) => MIDDLE + mm / MM;
