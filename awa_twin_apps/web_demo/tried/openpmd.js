// A bunch as a file that the big codes read (openPMD 2.0.0 with the BeamPhysics extension, an HDF5 file), and one read
// back; and the line behind YAG4 in the common language for beamlines (PALS). Our own small HDF5 writer and reader:
// groups, plain arrays of numbers and attributes, no compression. Runs in a browser and in node.
//
//   bunchFile({x, y [mm], xp, yp [mrad], t_ps, k_kev}, {charge_pC, z_m, name})  -> Uint8Array
//   readBunch(ArrayBuffer) -> {x, y, z [m], px, py, pz [eV/c], t [s], weight [C], charge [C], species}
//   lattice({DQ1_K1: ...}, energy_mev) -> text

const EV_C = 5.344285992678308e-28, MC2 = 510998.95069, C = 299792458, UNDEFINED = (1n << 64n) - 1n;

// Writing ------------------------------------------------------------------------------------------------------------
class Out {
  constructor() { this.b = new Uint8Array(1 << 16); this.v = new DataView(this.b.buffer); this.n = 0; }
  need(n) { if (this.n + n <= this.b.length) return; const b = new Uint8Array(Math.max(2 * this.b.length, this.n + n)); b.set(this.b); this.b = b; this.v = new DataView(b.buffer); }
  place(n) { this.n = (this.n + 7) & ~7; this.need(n); const at = this.n; this.n += n; return at; }
  put(at, bytes) { this.b.set(bytes, at); }
}
const bytes = (...parts) => { const l = []; for (const [kind, v] of parts) { if (kind === "s") { for (const c of new TextEncoder().encode(v)) l.push(c); continue; } if (kind === "b") { l.push(...v); continue; } const d = new DataView(new ArrayBuffer(8)); if (kind === 8) d.setBigUint64(0, BigInt(v), true); else if (kind === "f") d.setFloat64(0, v, true); else d.setUint32(0, v, true); const n = kind === "f" ? 8 : kind; for (let i = 0; i < n; i++) l.push(d.getUint8(i)); } while (l.length % 8) l.push(0); return Uint8Array.from(l); };
const FLOAT = bytes([1, 0x11], ["b", [0x20, 0x3f, 0]], [4, 8], [2, 0], [2, 64], ["b", [52, 11, 0, 52]], [4, 1023]), INT = bytes([1, 0x10], ["b", [8, 0, 0]], [4, 8], [2, 0], [2, 64]), text = (n) => bytes([1, 0x13], ["b", [1, 0, 0]], [4, n]);
const space = (dims) => bytes([1, 1], [1, dims.length], ["b", [0, 0, 0, 0, 0, 0]], ...dims.map((d) => [8, d]));
class Whole { constructor(v) { this.v = v; } } // a number to be stored as an integer
function attribute(name, value) {
  const whole = value instanceof Whole || value?.[0] instanceof Whole, list = Array.isArray(value), s = typeof value === "string", all = list ? value : [value], type = s ? text(new TextEncoder().encode(value).length) : whole ? INT : FLOAT, dims = space(list ? [value.length] : []), n = bytes(["s", `${name}\0`]);
  const head = bytes([1, 1], [1, 0], [2, name.length + 1], [2, type.length], [2, dims.length]), data = s ? bytes(["s", value]) : bytes(...all.map((v) => (whole ? [8, BigInt.asUintN(64, BigInt(v.v))] : ["f", v]))); return [0x0c, join(head, n, type, dims, data)];
}
const join = (...a) => { const r = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of a) { r.set(x, i); i += x.length; } return r; };
function header(o, messages) { const size = messages.reduce((s, m) => s + 8 + m[1].length, 0), at = o.place(16 + size); o.put(at, bytes([1, 1], [1, 0], [2, messages.length], [4, 1], [4, size])); let i = at + 16; for (const [type, body] of messages) { o.put(i, bytes([2, type], [2, body.length])); o.put(i + 8, body); i += 8 + body.length; } return at; }
function dataset(o, a, attrs) { const whole = a instanceof BigInt64Array, at = o.place(8 * a.length); o.put(at, new Uint8Array(a.buffer, a.byteOffset, 8 * a.length)); return header(o, [[1, space([a.length])], [3, whole ? INT : FLOAT], [5, bytes(["b", [2, 1, 2, 0]])], [8, bytes([1, 3], [1, 1], [8, at], [8, 8 * a.length])], ...Object.entries(attrs).map((e) => attribute(...e))]); }
// A group with {name: address of what is in it}, at most 8 of them
function group(o, inside, attrs) {
  const names = Object.keys(inside).sort((a, b) => (a < b ? -1 : 1)); if (names.length > 8) throw new Error("too many in one group"); const at = []; let heap = [0, 0, 0, 0, 0, 0, 0, 0]; for (const n of names) { at.push(heap.length); heap.push(...bytes(["s", `${n}\0`])); }
  const data = o.place(heap.length); o.put(data, Uint8Array.from(heap)); const h = o.place(32); o.put(h, bytes(["s", "HEAP"], [4, 0], [8, heap.length], [8, 1], [8, data]));
  const leaf = o.place(8 + 8 * 40); o.put(leaf, bytes(["s", "SNOD"], [1, 1], [1, 0], [2, names.length])); names.forEach((n, i) => o.put(leaf + 8 + 40 * i, bytes([8, at[i]], [8, inside[n]])));
  const tree = o.place(24 + 65 * 8); o.put(tree, bytes(["s", "TREE"], [1, 0], [1, 0], [2, names.length ? 1 : 0], [8, UNDEFINED], [8, UNDEFINED], [8, 0], [8, leaf], [8, at.at(-1) ?? 0]));
  return { at: header(o, [[0x11, bytes([8, tree], [8, h])], ...Object.entries(attrs).map((e) => attribute(...e))]), tree, h };
}
const UNIT = { m: [1, [1, 0, 0, 0, 0, 0, 0]], "eV/c": [EV_C, [1, 1, -1, 0, 0, 0, 0]], s: [1, [0, 0, 1, 0, 0, 0, 0]], C: [1, [0, 0, 1, 1, 0, 0, 0]] }, unit = (u) => (UNIT[u] ? { unitSI: UNIT[u][0], unitDimension: UNIT[u][1].map((v) => v), unitSymbol: u } : { unitSI: 1, unitDimension: [0, 0, 0, 0, 0, 0, 0], unitSymbol: "" });

export function bunchFile(b, { charge_pC, z_m, name = "bunch" }) {
  const keep = []; for (let i = 0; i < b.x.length; i++) if ([b.x, b.y, b.xp, b.yp, b.t_ps, b.k_kev].every((a) => Number.isFinite(a[i]))) keep.push(i);
  const n = keep.length; if (!n) throw new Error("No electron arrives here, so there is no bunch to save."); const f = (g) => Float64Array.from(keep, g), o = new Out(); o.n = 96;
  const pz = f((i) => { const g = 1 + (b.k_kev[i] * 1000) / MC2, p = MC2 * Math.sqrt(g * g - 1); return p / Math.hypot(1, b.xp[i] / 1000, b.yp[i] / 1000); });
  const constant = (v, u, whole) => group(o, {}, { value: whole ? new Whole(v) : v, shape: [new Whole(n)], ...unit(u) }).at, array = (a, u) => (a.every((v) => v === a[0]) ? constant(a[0], u) : dataset(o, a, unit(u)));
  const vector = (x, y, z) => group(o, { x, y, z }, {}).at;
  const species = group(o, { position: vector(array(f((i) => b.x[i] / 1000), "m"), array(f((i) => b.y[i] / 1000), "m"), constant(z_m, "m")), momentum: vector(array(pz.map((p, j) => (p * b.xp[keep[j]]) / 1000), "eV/c"), array(pz.map((p, j) => (p * b.yp[keep[j]]) / 1000), "eV/c"), array(pz, "eV/c")), time: array(f((i) => b.t_ps[i] * 1e-12), "s"), particleStatus: constant(1, "", true), weight: constant((charge_pC * 1e-12) / n, "C") }, { speciesType: "electron", numParticles: new Whole(n), totalCharge: charge_pC * 1e-12, chargeUnitSI: 1, latticeElementName: name }).at;
  const root = group(o, { data: group(o, { 1: group(o, { electron: species }, {}).at }, {}).at }, { openPMD: "2.0.0", openPMDextension: "BeamPhysics;SpeciesType", basePath: "/data/%T/", particlesPath: "./", dataType: "openPMD", software: "inside-an-electron-beamline web demo", latticeName: "simulated, unofficial" });
  const end = (o.n + 7) & ~7; o.need(8); o.put(0, bytes(["b", [0x89, 0x48, 0x44, 0x46, 0x0d, 0x0a, 0x1a, 0x0a]], ["b", [0, 0, 0, 0, 0, 8, 8, 0]], [2, 4], [2, 16], [4, 0], [8, 0], [8, UNDEFINED], [8, end], [8, UNDEFINED], [8, 0], [8, root.at], [4, 1], [4, 0], [8, root.tree], [8, root.h])); return o.b.slice(0, end);
}

// Reading ------------------------------------------------------------------------------------------------------------
class In {
  constructor(buffer) { this.b = new Uint8Array(buffer); this.v = new DataView(buffer); if (this.v.byteLength < 96 || this.v.getUint32(0) !== 0x89484446) throw new Error("This is not an HDF5 file, so it is not an openPMD beam."); if (this.b[8] > 1) throw new Error("This HDF5 file is in the newer inner format, which this page cannot read. With h5py, write it without libver=\"latest\"."); if (this.b[13] !== 8 || this.b[14] !== 8) throw new Error("This HDF5 file has addresses of another size than this page can read."); this.root = this.u8((this.b[8] ? 28 : 24) + 32 + 8); }
  u8(i) { return Number(this.v.getBigUint64(i, true)); }
  name(i) { let s = ""; while (this.b[i]) s += String.fromCharCode(this.b[i++]); return s; }
  messages(at) { if (this.b[at] !== 1) throw new Error("This HDF5 file has parts in the newer inner format, which this page cannot read."); const res = [], parts = [[at + 16, this.v.getUint32(at + 8, true)]]; while (parts.length) { let [i, l] = parts.shift(); const end = i + l; while (i + 8 <= end) { const type = this.v.getUint16(i, true), n = this.v.getUint16(i + 2, true); if (type === 0x10) parts.push([this.u8(i + 8), this.u8(i + 16)]); else res.push([type, i + 8, n]); i += 8 + n; } } return res; }
  dims(i) { const ver = this.b[i], rank = this.b[i + 1], at = i + (ver === 1 ? 8 : 4); return Array.from({ length: rank }, (_, k) => this.u8(at + 8 * k)); }
  numbers(type, at, n) {
    const kind = this.b[type] & 15, size = this.v.getUint32(type + 4, true), big = this.b[type + 1] & 1; if (big && kind < 2) throw new Error("Numbers in this file are stored in big-endian order, which this page cannot read.");
    if (kind === 3) return [new TextDecoder().decode(this.b.slice(at, at + size)).replace(/\0+$/, "")];
    if (kind === 9) { const heap = this.u8(at + 4), want = this.v.getUint32(at + 12, true); let i = heap + 16; for (;;) { const id = this.v.getUint16(i, true), l = this.u8(i + 8); if (id === want) return [new TextDecoder().decode(this.b.slice(i + 16, i + 16 + this.v.getUint32(at, true)))]; if (!id) return [""]; i += 16 + ((l + 7) & ~7); } }
    const get = kind === 1 && size === 8 ? (i) => this.v.getFloat64(i, true) : kind === 1 && size === 4 ? (i) => this.v.getFloat32(i, true) : kind === 0 && size === 8 ? (i) => Number(this.v.getBigInt64(i, true)) : kind === 0 && size === 4 ? (i) => this.v.getInt32(i, true) : kind === 0 && size <= 2 ? (i) => (size === 1 ? this.v.getInt8(i) : this.v.getInt16(i, true)) : null; if (!get) throw new Error("This file holds a kind of number this page cannot read."); return Float64Array.from({ length: n }, (_, k) => get(at + k * size));
  }
  open(at) {
    const res = { attrs: {}, in: {} }; let type, dims, layout;
    for (const [t, i, n] of this.messages(at)) {
      if (t === 1) dims = this.dims(i); else if (t === 3) type = i; else if (t === 8) layout = i; else if (t === 0x0b) throw new Error("The arrays in this file are compressed, which this page cannot read.");
      else if (t === 0x0c) { const ver = this.b[i], a = this.v.getUint16(i + 2, true), b = this.v.getUint16(i + 4, true), c = this.v.getUint16(i + 6, true), pad = ver === 1 ? (x) => (x + 7) & ~7 : (x) => x; let k = i + 8 + (ver === 3 ? 1 : 0); const name = this.name(k); k += pad(a); const ty = k; k += pad(b); const d = this.dims(k), one = !d.length, m = d.reduce((p, q) => p * q, 1); k += pad(c); const v = this.numbers(ty, k, m); res.attrs[name] = one ? v[0] : v.length === 1 && typeof v[0] === "string" ? v[0] : v; }
      else if (t === 0x11) { const heap = this.u8(this.u8(i + 8) + 24), walk = (node) => { if (this.v.getUint32(node) === 0x54524545) { const used = this.v.getUint16(node + 6, true); for (let j = 0; j < used; j++) walk(this.u8(node + 32 + 16 * j)); } else { const used = this.v.getUint16(node + 6, true); for (let j = 0; j < used; j++) { const e = node + 8 + 40 * j; res.in[this.name(heap + this.u8(e))] = this.u8(e + 8); } } }; walk(this.u8(i)); }
      else if (t === 2) throw new Error("This HDF5 file has groups in the newer inner format, which this page cannot read.");
    }
    if (layout) { const n = dims.reduce((a, b) => a * b, 1); if (this.b[layout] !== 3 || this.b[layout + 1] !== 1) { if (this.b[layout + 1] === 0) res.data = this.numbers(type, layout + 4, n); else throw new Error("The arrays in this file are stored in chunks, which this page cannot read."); } else res.data = this.numbers(type, this.u8(layout + 2), n); }
    return res;
  }
}
export function readBunch(buffer) {
  const f = new In(buffer), go = (g, n) => { if (!(n in g.in)) throw new Error(`This file has no "${n}" where an openPMD beam has it.`); return f.open(g.in[n]); }; let g = f.open(f.root); if (!g.attrs.openPMD) throw new Error("This HDF5 file does not say that it is openPMD.");
  // down to the group that holds the particles: the first of each kind
  const base = String(g.attrs.basePath || "/data/%T/").split("/").filter(Boolean); for (const s of base) g = go(g, s.includes("%T") ? Object.keys(g.in)[0] : s); for (const s of String(g.attrs.particlesPath || f.open(f.root).attrs.particlesPath || "./").split("/").filter((s) => s && s !== ".")) g = go(g, s); let depth = 0; while (!("position" in g.in)) { if (depth++ > 2 || !Object.keys(g.in).length) throw new Error("No particles were found in this file."); g = go(g, Object.keys(g.in)[0]); }
  const n = g.attrs.numParticles, column = (c) => { const k = c.attrs.unitSI ?? 1; return c.data ? c.data.map((v) => v * k) : new Float64Array(n).fill(c.attrs.value * k); }, of = (r, k) => { const v = go(g, r), a = column(k ? go(v, k) : v), off = g.in[`${r}Offset`]; if (off) { const w = f.open(off), z = k ? w.in[k] && f.open(w.in[k]) : w; if (z) { const q = column(z); for (let i = 0; i < n; i++) a[i] += q[i]; } } return a; }, p = (k) => of("momentum", k).map((v) => v / EV_C), status = g.in.particleStatus ? column(f.open(g.in.particleStatus)) : null, live = []; for (let i = 0; i < n; i++) if (!status || status[i] === 1) live.push(i);
  const pick = (a) => Float64Array.from(live, (i) => a[i]), weight = g.in.weight ? of("weight") : new Float64Array(n).fill(1 / n); return { x: pick(of("position", "x")), y: pick(of("position", "y")), z: pick(of("position", "z")), px: pick(p("x")), py: pick(p("y")), pz: pick(p("z")), t: pick(g.in.time ? of("time") : new Float64Array(n)), weight: pick(weight), charge: (g.attrs.totalCharge ?? 0) * (g.attrs.chargeUnitSI ?? 1), species: g.attrs.speciesType, place: g.attrs.latticeElementName };
}

// PALS ---------------------------------------------------------------------------------------------------------------
// Behind YAG4 [mm]: start, length, name, kind (shared/live/rust/src/line.rs, TWO and SCREENS)
const LINE = [[598.424, 85.852, "DT8"], [831.85, 101.6, "DQ1"], [1076.452, 101.6, "DQ2"], [1460.5, 101.6, "DQ3"], [1696.974, 85.852, "DT9"], [1925.574, 85.852, "DT10"], [2135.251, 168.402, "DQ4"], [2398.649, 168.402, "DQ5"], [2652.649, 168.402, "DQ6"], [2925.699, 168.402, "DQ7"], [4732.274, 85.852, "DT12"], [5111.75, 0, "YAG5"], [5295.9, 76.2, "DQ8"], [5645.15, 76.2, "DQ9"], [5792.724, 85.852, "ET2"], [5953.252, 76.2, "DQ10"], [6419.85, 0, "YAG7"]];
// `energy_mev`: the mean kinetic energy at YAG4, the reference. The twin's K1 is for 60 MeV/c: here it is for the reference
export function lattice(knobs, energy_mev) {
  const g = 1 + (energy_mev * 1e6) / MC2, pc = MC2 * Math.sqrt(g * g - 1), items = []; let z = 0, d = 0; const m = (v) => +(v / 1000).toFixed(7), add = (name, kind, more = "") => items.push(`          - ${name}:\n              kind: ${kind}\n${more}`);
  add("YAG4", "BeginningEle", `              ReferenceP:\n                species_ref: electron\n                pc_ref: ${pc.toFixed(3)}\n`);
  for (const [at, l, name] of LINE) {
    if (at > z + 1e-9) add(`drift${++d}`, "Drift", `              length: ${m(at - z)}\n`); z = at + l;
    if (!l) add(name, "Marker"); else if (name.startsWith("DQ")) add(name, "Quadrupole", `              length: ${m(l)}\n              MagneticMultipoleP:\n                Kn1: ${+(((knobs[`${name}_K1`] || 0) * 60e6) / pc).toFixed(9)}\n`); else { const x = knobs[`${name}_strength_x`] || 0, y = knobs[`${name}_strength_y`] || 0; if (x || y) throw new Error("Steering is not written to PALS yet."); add(name, "Drift", `              length: ${m(l)}\n`); }
  }
  return `# The line behind the screen YAG4, made by the web demo; simulated, unofficial. Lengths in m, Kn1 in 1/m^2 for the reference\n# momentum pc_ref [eV]. No own field of the bunch: the twin leaves it out here.\nPALS:\n  version: null\n  facility:\n    - behind_YAG4:\n        kind: BeamLine\n        line:\n${items.join("")}    - web_demo:\n        kind: Lattice\n        branches:\n          - behind_YAG4\n    - use: web_demo\n`;
}
