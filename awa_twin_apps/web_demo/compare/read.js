// Reads what a researcher brings, all of it in this browser: a table of measured values, and pictures of screens (PNG,
// TIFF, and what the browser itself opens), and measures the beam on a picture. Nothing here can send anything: it takes
// bytes and gives numbers.
//
//   readTable(text, knows)      -> { rows: [{ screen, knobs, label, x, y, ex, ey, cx, cy, ec, energy, charge }], left: [text] }
//   decode(bytes, name)         -> Promise of { w, h, v: Float32Array, top, color }: brightness, row by row
//   measure(picture, options)   -> { x, y, ex, ey [mm rms], cx, cy [mm from the given middle, or null], ... profiles, flags }
//   windowed(list)              -> [rms, middle] of the values within 3 rms, as measure() has it, for a simulated beam

export const SCREENS = ["YAG1", "YAG2", "YAG3", "YAG4", "YAG5", "YAG7"];
// The laboratory's names of the screens (awa_twin_apps/pv_map.py, RUN_SCREENS)
const LAB = { DYG1: "YAG1", DYG2: "YAG2", DYG3: "YAG3", DYG4: "YAG4", DYG5: "YAG5", DYG6: "YAG7" };
// Millimetres per pixel of the project's cameras (awa_twin_apps/va/yaml), a start for the field
export const PIXEL_MM = { YAG1: 0.11498, YAG2: 0.12263, YAG3: 0.12263, YAG4: 0.12144, YAG5: 0.10728, YAG7: 0.1249 };

export const screenIn = (text) => {
  const m = /([DY])(?:Y|A)G[ _-]?([1-7])(?!\d)/i.exec(text);
  if (!m) return null;
  const n = m[0].toUpperCase().replace(/[ _-]/g, "");
  return LAB[n] || (SCREENS.includes(n) ? n : null);
};

// --- a table

// What a column can be called, in small letters without its unit
const COLUMNS = {
  screen: ["screen", "yag", "camera", "station"],
  label: ["setting", "step", "name", "label", "index"],
  x: ["size_x", "rms_x", "sigma_x", "sx", "width", "xrms", "sigmax", "x_rms", "sizex"],
  y: ["size_y", "rms_y", "sigma_y", "sy", "height", "yrms", "sigmay", "y_rms", "sizey"],
  ex: ["size_x_error", "error_size_x", "err_x", "size_error", "error", "sigma_x_error", "rms_x_error", "dsx", "error_x"],
  ey: ["size_y_error", "error_size_y", "err_y", "sigma_y_error", "rms_y_error", "dsy", "error_y"],
  cx: ["x", "centre_x", "center_x", "position_x", "mean_x", "centroid_x", "cx"],
  cy: ["y", "centre_y", "center_y", "position_y", "mean_y", "centroid_y", "cy"],
  ec: ["position_error", "centre_error", "center_error"],
  kind: ["size_kind", "kind"],
  charge: ["charge", "q", "ict", "bunch_charge"],
  energy: ["energy", "kinetic_energy", "mean_energy"],
};
const LENGTH = { mm: 1, um: 1e-3, "\u00b5m": 1e-3, "\u03bcm": 1e-3, m: 1e3, cm: 10 }, CHARGE = { pc: 1, nc: 1e3, c: 1e12 }, ENERGY = { mev: 1, gev: 1e3, kev: 1e-3 };

function cells(line) {
  const by = line.includes("\t") ? "\t" : line.includes(";") ? ";" : line.includes(",") ? "," : null;
  if (!by) return line.trim().split(/\s+/);
  const r = [""];
  let q = false;
  for (const c of line) if (c === '"') q = !q; else if (c === by && !q) r.push(""); else r[r.length - 1] += c;
  return r.map((x) => x.trim());
}

// [what the column is, the factor to mm, pC or MeV] of its heading
function column(head, knows) {
  if (knows(head)) return [head, 1];
  const m = /^(.*?)[\s_]*[([\s_]\s*(mm|um|\u00b5m|\u03bcm|cm|m|pc|nc|c|mev|gev|kev)\s*[)\]]?$/i.exec(head), unit = m && m[2].toLowerCase(), name = (m ? m[1] : head).trim().toLowerCase().replace(/[\s.-]+/g, "_").replace(/_+$/, "");
  const k = Object.keys(COLUMNS).find((c) => COLUMNS[c].includes(name));
  if (!k) return null;
  const units = k === "charge" ? CHARGE : k === "energy" ? ENERGY : LENGTH;
  return [k, unit ? units[unit] ?? 1 : 1];
}

/** `knows(name)`: whether a heading is the name of a setting, which then changes the setting for its row. */
export function readTable(text, knows = () => false) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() && !/^\s*#/.test(l)).map(cells), left = [];
  if (!lines.length) throw new Error("There is nothing in the table.");
  let head = lines[0].map((h) => column(h, knows));
  if (screenIn(lines[0].join(" ")) && !head.some((c) => c?.[0] === "screen")) head = ["screen", "x", "y", "ex", "ey"].map((k) => [k, 1]);
  else { lines[0].forEach((h, i) => { if (!head[i] && h) left.push(`The column \u201c${h.slice(0, 40)}\u201d was not used: this page does not know that heading.`); }); lines.shift(); }
  if (!head.some((c) => c?.[0] === "screen")) throw new Error("The table needs a column \u201cscreen\u201d with names such as YAG1 or DYG1.");
  if (!head.some((c) => c && ["x", "y", "cx", "cy", "energy"].includes(c[0]))) throw new Error("The table needs at least one measured column: size_x, size_y, x, y or energy.");
  const rows = [];
  lines.forEach((l, n) => {
    const r = { knobs: {}, line: n + 2 };
    let bad = "";
    head.forEach((c, i) => {
      const t = (l[i] ?? "").trim();
      if (!c || !t) return;
      const [k, per] = c;
      if (k === "screen") { r.screen = screenIn(t) || ""; if (!r.screen) bad = `there is no screen \u201c${t.slice(0, 20)}\u201d in the simulation`; return; }
      if (k === "label") { r.label = t; return; }
      if (k === "kind") { r.kind = { rms: "all", all: "all", window: "window", "3 rms": "window", fit: "gauss", gauss: "gauss" }[t.toLowerCase()]; if (!r.kind) bad = `\u201c${t.slice(0, 20)}\u201d is no kind of size: write rms, window or fit`; return; }
      const v = Number(t.replace("\u2212", "-").replace(/^(-?\d+),(\d+)$/, "$1.$2"));
      if (!Number.isFinite(v)) { bad = `\u201c${t.slice(0, 20)}\u201d is not a number`; return; }
      if (k in COLUMNS) r[k] = v * per; else r.knobs[k] = v;
    });
    if (!bad && !r.screen) bad = "it names no screen";
    if (!bad && [r.x, r.y].some((v) => v !== undefined && v <= 0)) bad = "a size must be more than 0";
    if (!bad && [r.ex, r.ey, r.ec].some((v) => v !== undefined && v < 0)) bad = "an error cannot be below 0";
    if (r.ey === undefined) r.ey = r.ex;
    if (bad) left.push(`Row ${n + 1} was left out: ${bad}.`); else rows.push(r);
  });
  if (!rows.length) throw new Error(left[0] || "The table has no rows.");
  return { rows, left };
}

// --- pictures

const inflate = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
const tooLarge = (w, h) => { if (!(w > 7 && h > 7)) throw new Error("The picture is too small."); if (w * h > 4e7) throw new Error("The picture has more than 40 million pixels."); };

export async function decode(bytes, name = "") {
  const b = new Uint8Array(bytes), u32 = b.length > 8 ? new DataView(b.buffer, b.byteOffset).getUint32(0) : 0;
  let p = null;
  if (u32 === 0x89504e47) p = await png(b);
  else if ([0x49492a00, 0x4d4d002a].includes(u32)) p = await tiff(b);
  p ||= await browser(b, name);
  let top = 0;
  for (const v of p.v) if (v > top) top = v;
  return { ...p, top };
}

// A PNG with its full depth: the browser's own way cuts 16 bits to 8. null: a form left to the browser
async function png(b) {
  const d = new DataView(b.buffer, b.byteOffset, b.length), parts = [];
  let w = 0, h = 0, bits = 0, kind = 0, lace = 0;
  for (let i = 8; i + 12 <= b.length;) {
    const n = d.getUint32(i), t = String.fromCharCode(...b.subarray(i + 4, i + 8));
    if (t === "IHDR") { w = d.getUint32(i + 8); h = d.getUint32(i + 12); [bits, kind] = [b[i + 16], b[i + 17]]; lace = b[i + 20]; }
    if (t === "IDAT") parts.push(b.subarray(i + 8, i + 8 + n));
    i += n + 12;
  }
  if (lace || kind === 3 || bits < 8) return null;
  tooLarge(w, h);
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[kind], by = bits / 8, bpp = ch * by, row = w * bpp, raw = await inflate(new Blob(parts));
  if (raw.length < h * (row + 1)) throw new Error("The PNG ends too early.");
  const o = new Uint8Array(h * row);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], from = y * (row + 1) + 1, to = y * row;
    for (let x = 0; x < row; x++) {
      const a = x >= bpp ? o[to + x - bpp] : 0, u = y ? o[to + x - row] : 0, c = x >= bpp && y ? o[to + x - row - bpp] : 0;
      let q = 0;
      if (f === 1) q = a; else if (f === 2) q = u; else if (f === 3) q = (a + u) >> 1;
      else if (f === 4) { const s = a + u - c, pa = Math.abs(s - a), pu = Math.abs(s - u), pc = Math.abs(s - c); q = pa <= pu && pa <= pc ? a : pu <= pc ? u : c; }
      o[to + x] = raw[from + x] + q;
    }
  }
  const at = by === 2 ? (i) => o[2 * i] * 256 + o[2 * i + 1] : (i) => o[i];
  return { w, h, ...grey(w * h, ch, at) };
}

// One brightness a point of `ch` channels: of colours their mean, the last of two or four is transparency and left out
function grey(n, ch, at) {
  const v = new Float32Array(n), c = ch < 3 ? 1 : 3;
  let color = false;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < c; k++) s += at(i * ch + k);
    if (c === 3 && at(i * ch) !== at(i * ch + 1)) color = true;
    v[i] = s / c;
  }
  return { v, color };
}

// A TIFF's first picture: whole numbers of 8, 16 or 32 bits or floating point; plain, PackBits, LZW or deflate; strips or tiles
async function tiff(b) {
  const d = new DataView(b.buffer, b.byteOffset, b.length), le = b[0] === 0x49, u16 = (i) => d.getUint16(i, le), u32 = (i) => d.getUint32(i, le), tag = {};
  let at = u32(4);
  for (let n = u16(at), i = 0; i < n; i++) {
    const e = at + 2 + 12 * i, type = u16(e + 2), count = u32(e + 4), size = { 1: 1, 3: 2, 4: 4 }[type];
    if (!size || count > 1e6) continue;
    const p = size * count <= 4 ? e + 8 : u32(e + 8);
    tag[u16(e)] = Array.from({ length: count }, (_, j) => (size === 1 ? b[p + j] : size === 2 ? u16(p + 2 * j) : u32(p + 4 * j)));
  }
  const one = (t, or) => tag[t]?.[0] ?? or, w = one(256), h = one(257), bits = one(258, 1), pack = one(259, 1), ch = one(277, 1), form = one(339, 1), ahead = one(317, 1), by = bits / 8;
  if (!w || !h) throw new Error("The TIFF has no picture in it.");
  tooLarge(w, h);
  if (![8, 16, 32].includes(bits) || (one(284, 1) !== 1 && ch > 1)) throw new Error(`This kind of TIFF (${bits} bits a point) is not read here. Save it as PNG or as a TIFF of 8 or 16 bits.`);
  if (![1, 5, 8, 32773, 32946].includes(pack)) throw new Error("This TIFF is compressed in a way that is not read here. Save it without compression or as PNG.");
  const tiles = !!tag[322], tw = tiles ? one(322) : w, th = tiles ? one(323) : Math.min(h, one(278, h)), offsets = tag[tiles ? 324 : 273], counts = tag[tiles ? 325 : 279], across = Math.ceil(w / tw), all = new Float32Array(w * h * ch);
  for (let k = 0; k < offsets.length; k++) {
    const z = b.subarray(offsets[k], offsets[k] + counts[k]), x0 = (k % across) * tw, y0 = Math.floor(k / across) * th, rows = tiles ? th : Math.min(th, h - y0), need = tw * rows * ch * by;
    const s = pack === 1 ? z.slice() : pack === 5 ? lzw(z, need) : pack === 32773 ? packbits(z, need) : await inflate(z), v = new DataView(s.buffer, s.byteOffset, s.length);
    const get = form === 3 ? (i) => v.getFloat32(4 * i, le) : by === 1 ? (i) => s[i] : by === 2 ? (i) => (form === 2 ? v.getInt16(2 * i, le) : v.getUint16(2 * i, le)) : (i) => (form === 2 ? v.getInt32(4 * i, le) : v.getUint32(4 * i, le));
    if (ahead === 3 || (form === 3 && bits !== 32)) throw new Error("This kind of TIFF is not read here. Save it as a TIFF of 16 bits.");
    for (let y = 0; y < rows && y0 + y < h; y++) {
      const last = new Array(ch).fill(0);
      for (let x = 0; x < tw; x++) for (let c = 0; c < ch; c++) {
        const i = (y * tw + x) * ch + c;
        if ((i + 1) * by > s.length) break;
        let q = get(i);
        if (ahead === 2) { q = (q + last[c]) % 2 ** bits; last[c] = q; }
        if (x0 + x < w) all[((y0 + y) * w + x0 + x) * ch + c] = q;
      }
    }
  }
  const g = grey(w * h, ch === 2 ? 2 : ch, (i) => all[i]);
  // 0 is white in some
  if (one(262, 1) === 0) { let m = 0; for (const v of g.v) if (v > m) m = v; g.v.forEach((v, i) => { g.v[i] = m - v; }); }
  return { w, h, ...g };
}

function packbits(z, need) {
  const o = new Uint8Array(need);
  for (let i = 0, n = 0; i < z.length && n < need;) { const c = z[i++]; if (c < 128) { o.set(z.subarray(i, i + Math.min(c + 1, need - n)), n); i += c + 1; n += c + 1; } else if (c > 128) { o.fill(z[i++], n, n + 257 - c); n += 257 - c; } }
  return o;
}

function lzw(z, need) {
  const o = new Uint8Array(need), start = new Int32Array(4097), len = new Int32Array(4097);
  let n = 0, next = 258, width = 9, bits = 0, have = 0;
  for (let i = 0; i < z.length || have >= width;) {
    while (have < width && i < z.length) { bits = ((bits << 8) | z[i++]) & 0xffffff; have += 8; }
    if (have < width) break;
    const c = (bits >> (have - width)) & ((1 << width) - 1);
    have -= width;
    if (c === 257 || n >= need) break;
    if (c === 256) { next = 258; width = 9; continue; }
    const from = n;
    if (c < 256) o[n++] = c;
    else if (c < next) for (let j = 0; j < len[c] && n < need; j++) o[n++] = o[start[c] + j];
    else throw new Error("The TIFF's compressed data are damaged.");
    // the next entry is this string and the first byte of the one after it: they lie side by side in the output
    if (next < 4096) { start[next] = from; len[next] = n - from + 1; next++; }
    if (next >= 1 << width && width < 12) width++;
  }
  return o;
}

async function browser(b, name) {
  let im;
  try { im = await createImageBitmap(new Blob([b])); } catch { throw new Error(`${name || "This file"} is not a picture this browser can open. Use PNG or TIFF.`); }
  tooLarge(im.width, im.height);
  const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
  const t = c.getContext("2d"); t.drawImage(im, 0, 0);
  const q = t.getImageData(0, 0, c.width, c.height).data;
  return { w: c.width, h: c.height, ...grey(c.width * c.height, 4, (i) => q[i]) };
}

/** The picture turned by `quarter` quarter turns against the clock, and mirrored left to right before that if `mirror`. */
export function turned(p, quarter = 0, mirror = false) {
  const q = ((quarter % 4) + 4) % 4;
  if (!q && !mirror) return p;
  const [w, h] = q % 2 ? [p.h, p.w] : [p.w, p.h], v = new Float32Array(w * h);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const a = mirror ? p.w - 1 - x : x, [X, Y] = [[a, y], [y, p.w - 1 - a], [p.w - 1 - a, p.h - 1 - y], [p.h - 1 - y, a]][q];
    v[Y * w + X] = p.v[y * p.w + x];
  }
  return { ...p, w, h, v };
}

// --- the beam on a picture

const median = (a) => { const s = Float32Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };
// Values are taken within so many rms of the middle, on the picture and in the simulation alike
export const WINDOW = 3;

// A frame grabber's half picture: every other line dark. Those are filled from their neighbours (as beam_image.deinterlace())
function laced(p, level) {
  const sum = [[0, 0], [0, 0]];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const q = Math.max(0, p.v[y * p.w + x] - level); sum[0][y & 1] += q; sum[1][x & 1] += q; }
  for (const [axis, [a, b]] of sum.entries()) {
    if (Math.min(a, b) > 0.35 * Math.max(a, b)) continue;
    const dark = a < b ? 0 : 1, v = p.v.slice(), step = axis ? 1 : p.w;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const n = axis ? x : y, end = axis ? p.w : p.h, i = y * p.w + x; if ((n & 1) === dark) v[i] = n === 0 ? p.v[i + step] : n === end - 1 ? p.v[i - step] : (p.v[i - step] + p.v[i + step]) / 2; }
    return { ...p, v };
  }
  return null;
}

/** The beam on the picture `p`: `mm` a pixel, `middle` [column, row] of the screen's middle or null, `error` the part of a
 * size that is uncertain besides the camera's noise. Its rms sizes are of the light within 3 rms of its middle, the level
 * of the rest of the picture taken off. */
export function measure(p, { mm = 0.12, middle = null, error = 0.05 } = {}) {
  const flags = [], edge = [];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (Math.min(x, y, p.w - 1 - x, p.h - 1 - y) < Math.max(3, 0.04 * Math.min(p.w, p.h)) && (x + y) % 3 === 0) edge.push(p.v[y * p.w + x]);
  let level = median(edge);
  const f = laced(p, level);
  if (f) { p = f; flags.push("Every other line was dark; it was filled from its neighbours."); }
  // the brightest place, smoothed over 9 pixels
  const W = p.w + 1, sum = new Float64Array(W * (p.h + 1));
  for (let y = 0; y < p.h; y++) for (let x = 0, r = 0; x < p.w; x++) { r += p.v[y * p.w + x]; sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + r; }
  const box = (x, y, r) => { const a = Math.max(0, x - r), b = Math.min(p.w, x + r + 1), c = Math.max(0, y - r), d = Math.min(p.h, y + r + 1); return (sum[d * W + b] - sum[c * W + b] - sum[d * W + a] + sum[c * W + a]) / (b - a) / (d - c); };
  let peak = -Infinity, cx = 0, cy = 0;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const q = box(x, y, 4); if (q > peak) { peak = q; cx = x; cy = y; } }
  let noise = 1.4826 * median(edge.map((v) => Math.abs(v - level)));
  const no = { flags: [...flags, "No beam was found on this picture."], none: true, level, noise, picture: p };
  if (peak - level < Math.max(noise, 0.02 * (p.top - level), 1e-9)) return no;
  // a first size: the light above a fifth of the peak
  let s = 0, sx = 0, sy = 0, mx = 0, my = 0;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (box(x, y, 2) - level > 0.2 * (peak - level)) { const q = p.v[y * p.w + x] - level; s += q; mx += q * x; my += q * y; sx += q * x * x; sy += q * y * y; }
  if (!(s > 0)) return no;
  cx = mx / s; cy = my / s; sx = 1.3 * Math.sqrt(Math.max(1, sx / s - cx * cx)); sy = 1.3 * Math.sqrt(Math.max(1, sy / s - cy * cy));
  let xy = 0, still = false, spread = 0;
  for (let n = 0; n < 60 && !still; n++) {
    // the level around the beam, from where it is not
    const out = [];
    const step = Math.max(1, Math.round(Math.sqrt(p.w * p.h / 30000)));
    for (let y = 0; y < p.h; y += step) for (let x = 0; x < p.w; x += step) if (Math.abs(x - cx) > 4 * sx || Math.abs(y - cy) > 4 * sy) out.push(p.v[y * p.w + x]);
    if (out.length > 200) { let t = 0; for (const v of out) t += v; const m = median(out), c = 3 * 1.4826 * median(out.map((v) => Math.abs(v - m))); let k = 0; t = 0; for (const v of out) if (Math.abs(v - m) <= c + 1e-9) { t += v; k++; } level = t / k; noise = Math.sqrt(out.reduce((a, v) => a + (Math.abs(v - m) <= c + 1e-9 ? (v - level) ** 2 : 0), 0) / k); }
    const a = Math.max(0, Math.ceil(cx - WINDOW * sx)), b = Math.min(p.w - 1, Math.floor(cx + WINDOW * sx)), c = Math.max(0, Math.ceil(cy - WINDOW * sy)), d = Math.min(p.h - 1, Math.floor(cy + WINDOW * sy));
    s = mx = my = 0; let xx = 0, yy = 0; xy = 0;
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const q = p.v[y * p.w + x] - level, u = x - cx, v = y - cy; s += q; mx += q * u; my += q * v; xx += q * u * u; yy += q * v * v; xy += q * u * v; }
    if (!(s > 0)) return no;
    mx /= s; my /= s; xx = xx / s - mx * mx; yy = yy / s - my * my; xy = xy / s - mx * my;
    if (!(xx > 0 && yy > 0)) return no;
    const nx = Math.max(0.6, Math.sqrt(xx)), ny = Math.max(0.6, Math.sqrt(yy));
    still = Math.abs(nx - sx) < 1e-3 * sx && Math.abs(ny - sy) < 1e-3 * sy && Math.hypot(mx, my) < 0.01;
    cx += mx; cy += my; sx = nx; sy = ny;
    // the noise's part in a size: of the sum of q (u^2 - s^2) over the window
    spread = noise * Math.sqrt(4 * WINDOW * WINDOW * sx * sy * 2) * 1.8 / s;
  }
  if (sx > p.w / 3 || sy > p.h / 3) flags.push("The beam fills the picture; its size is not certain.");
  if (cx - 2 * sx < 0 || cx + 2 * sx > p.w || cy - 2 * sy < 0 || cy + 2 * sy > p.h) flags.push("The beam is cut by the picture's edge.");
  if ((peak - level) < 3 * noise) flags.push("The beam is faint against the noise.");
  let full = 0; for (const v of p.v) if (v >= p.top) full++;
  if (full > 20 && p.top - level > 0.5 * (peak - level)) flags.push(`${full} pixels are at the brightest value: the camera was saturated and the beam looks wider than it is.`);
  if (p.color) flags.push("A colour picture: the mean of its colours was taken as brightness, which is right for a grey picture only.");
  // the light added up in columns and rows, over the window and a little more
  const profile = (axis) => {
    const [c0, w0, c1, w1, n0, n1] = axis ? [cy, sy, cx, sx, p.h, p.w] : [cx, sx, cy, sy, p.w, p.h], at = [], v = [];
    for (let i = Math.max(0, Math.ceil(c0 - 4.5 * w0)); i <= Math.min(n0 - 1, c0 + 4.5 * w0); i++) { let q = 0; for (let j = Math.max(0, Math.ceil(c1 - WINDOW * w1)); j <= Math.min(n1 - 1, c1 + WINDOW * w1); j++) q += (axis ? p.v[i * p.w + j] : p.v[j * p.w + i]) - level; at.push((i - c0) * mm * (axis ? -1 : 1)); v.push(q); }
    return { at, v };
  };
  const by = (v) => v * mm * Math.hypot(error, spread);
  return { picture: p, x: sx * mm, y: sy * mm, ex: by(sx), ey: by(sy), slant: -xy / (sx * sy), px: [cx, cy], cx: middle ? (cx - middle[0]) * mm : null, cy: middle ? (middle[1] - cy) * mm : null, level, noise, peak, mm, profiles: [profile(0), profile(1)], flags };
}

/** [rms, middle] of the numbers `a` within WINDOW rms of their middle. */
export function windowed(a, window = WINDOW) {
  let m = 0, s = Infinity;
  for (let n = 0; n < 30; n++) {
    let k = 0, t = 0, q = 0;
    for (const v of a) if (Math.abs(v - m) <= window * s) { k++; t += v; }
    if (k < 3) return [NaN, NaN];
    t /= k;
    for (const v of a) if (Math.abs(v - m) <= window * s) q += (v - t) ** 2;
    const r = Math.sqrt(q / k), still = Math.abs(r - s) < 1e-6 * r && Math.abs(t - m) < 1e-6 * r;
    m = t; s = r;
    if (still) break;
  }
  return [s, m];
}
