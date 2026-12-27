// The door "Beam": the beam at the place shown as an expert looks at it: four pictures, one sentence that says what each
// means, the numbers, where they come from, and the ways to more.
import { Scales } from "../../scale.js";
import { cloud } from "../../cloud.js";

const VIEWS = {
  shape: ["Shape", "x", "y", "x, mm", "y, mm"],
  x: ["Phase space x", "x", "xp", "x, mm", "x\u2032, mrad"],
  y: ["Phase space y", "y", "yp", "y, mm", "y\u2032, mrad"],
  energy: ["Energy", "dt", "dk", "arrival, ps", "energy, keV"],
};
export const NUMBERS = [
  ["Width, rms", (n) => n.rms_x_mm, "mm"], ["Height, rms", (n) => n.rms_y_mm, "mm"], ["Emittance x", (n) => n.emit_x_um, "mm mrad"], ["Emittance y", (n) => n.emit_y_um, "mm mrad"],
  ["Length, rms", (n) => n.length_ps, "ps"], ["Energy", (n) => n.energy_mev, "MeV"], ["Energy spread", (n) => n.spread_kev, "keV"], ["Charge", (n) => n.charge_pc, "pC"],
];
export const few = (v) => (v === undefined || v !== v ? "\u2013" : (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)).replace("-", "\u2212"));
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
// One soft dot for each strength, in steps of a tenth
const sparks = new Map();
const spark = (strength = 1) => {
  if (sparks.has(strength)) return sparks.get(strength);
  const c = make("canvas", { width: 6, height: 6 }), p = c.getContext("2d"), g = p.createRadialGradient(3, 3, 0, 3, 3, 3);
  g.addColorStop(0, `rgba(170,255,120,${0.9 * strength})`); g.addColorStop(1, "rgba(120,240,70,0)"); p.fillStyle = g; p.fillRect(0, 0, 6, 6);
  sparks.set(strength, c);
  return c;
};

export class BeamDoor {
  constructor(box, machine, on) {
    Object.assign(this, { box, machine, on, kind: "shape", scales: new Scales(machine.end) });
    this.tabs = make("div", { className: "tabs" }, ...Object.entries(VIEWS).map(([k, [name]]) => {
      const b = make("button", { type: "button", textContent: name });
      b.dataset.kind = k;
      b.addEventListener("click", () => { this.kind = k; this.show(this.z, true); });
      return b;
    }));
    this.canvas = make("canvas");
    this.plot = new Plot(this.canvas, "shape");
    this.says = make("p", { className: "door-says" });
    this.table = make("dl", { className: "door-numbers" }, ...NUMBERS.flatMap(([name, , unit]) => [make("dt", { textContent: name }), make("dd", {}, make("b"), ` ${unit}`)]));
    this.values = [...this.table.querySelectorAll("b")];
    this.source = make("p", { className: "door-source" });
    const real = make("input", { type: "checkbox" });
    real.addEventListener("change", () => on.real(real.checked));
    this.look = make("div", { className: "tabs" }, ...[["side", "From the side"], ["behind", "Behind the beam"], ["inside", "Inside the pipe"]].map(([k, name]) => {
      const b = make("button", { type: "button", textContent: name });
      b.setAttribute("aria-pressed", String(k === "side"));
      b.addEventListener("click", () => { on.look(k); for (const o of this.look.children) o.setAttribute("aria-pressed", String(o === b)); });
      return b;
    }));
    this.more = make("nav", { className: "door-more" });
    box.append(this.tabs, make("div", { className: "door-plot" }, this.canvas), this.says, this.table,
      make("h3", { textContent: "Ride along" }), this.look,
      make("label", { className: "switch" }, "Draw the beam in its real size", real),
      make("p", { className: "door-source", textContent: "Else it is drawn 4 times wider and the bunch 30 times longer than they are, so that it can be seen." }), this.source, this.more);
    machine.on("beam", () => { this.words = 0; });
  }

  // `calm`: it stands still, so the words may be written at once
  show(z, calm) {
    this.z = z;
    if (this.box.hidden || !this.machine.beam) return;
    for (const b of this.tabs.children) b.setAttribute("aria-pressed", String(b.dataset.kind === this.kind));
    const at = this.machine.beam.at(z);
    this.plot.kind = this.kind;
    this.plot.draw(at);
    const now = performance.now();
    if (!calm && now - (this.words || 0) < 300) return;
    this.words = now;
    const n = this.machine.beam.numbers(z);
    NUMBERS.forEach(([, of], i) => { const t = few(of(n)); if (this.values[i].textContent !== t) this.values[i].textContent = t; });
    if (calm || now - (this.read || 0) > 1500) { this.read = now; this.says.textContent = this.machine.flight.reads(z, this.kind).replace("What a screen here would show. The orange ring is one rms, the width and the height below.", this.machine.flight.shape(z)); }
    const b = this.machine.beam;
    const gun = this.machine.gun;
    this.source.textContent = `${gun.name}${gun.rebuilt ? `: ${gun.rebuilt}` : ""}. ${b.live ? "Computed in your browser by Pocketbeam, our own small tracker, not by RF-Track. Simulated, not measured." : b.mixed ? "Between two stored runs of RF-Track." : "The numbers: a stored run of RF-Track with 6,000 particles. The dots: Pocketbeam, our own small tracker, fitted to them. Simulated, not measured."}`;
    const q = Setting.write(new URLSearchParams());
    if (this.link !== `${q}`) {
      this.link = `${q}`;
      this.more.replaceChildren(...[["../data/", "All numbers and pictures, 10,000 particles, export"], ["../ride/", "Forces, slices, and one electron alone"], ["../laboratory/", "The laboratory: any two values against each other"], ["../compare/", "Compare with your measurement"]].map(([to, name]) => make("a", { href: `${to}?${q}`, textContent: name })));
    }
  }
}

// One picture of the beam in a canvas; `kind` is one of VIEWS. Other runs (`others`: [{at, dash}]) are drawn as their ellipses
export class Plot {
  constructor(canvas, kind) { Object.assign(this, { canvas, kind }); }
  draw(at, others = []) {
    const c = this.canvas, k = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight, p = c.getContext("2d"), [, ax, ay, across, up] = VIEWS[this.kind];
    if (!W) return;
    if (c.width !== Math.round(W * k) || c.height !== Math.round(H * k)) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
    p.setTransform(k, 0, 0, k, 0, 0);
    p.fillStyle = "#050807";
    p.fillRect(0, 0, W, H);
    const [hx, hy] = this._reach([at, ...others.map((o) => o.at)], ax, ay), left = 50, low = 36, w = W - left - 12, h = H - low - 14, box = this.kind === "shape" ? Math.min(w, h) : 0, bw = box || w, bh = box || h, x0 = left + (w - bw) / 2, y0 = 14, X = (v) => x0 + (v / hx + 1) / 2 * bw, Y = (v) => y0 + (1 - v / hy) / 2 * bh;
    p.strokeStyle = "rgba(255,255,255,.16)"; p.fillStyle = "#a9b4ad"; p.font = "15px Barlow, sans-serif"; p.lineWidth = 1;
    p.beginPath(); for (const f of [-1, 0, 1]) { p.moveTo(X(f * hx), y0); p.lineTo(X(f * hx), y0 + bh); p.moveTo(x0, Y(f * hy)); p.lineTo(x0 + bw, Y(f * hy)); } p.stroke();
    p.textBaseline = "top"; p.textAlign = "left"; if (bw > 170) p.fillText(few(-hx), X(-hx), y0 + bh + 8); p.textAlign = "right"; p.fillText(few(hx), X(hx), y0 + bh + 8); p.textAlign = "center"; p.fillText(across, X(0), y0 + bh + 8);
    p.textAlign = "right"; p.fillText(few(hy), x0 - 8, y0); p.textBaseline = "bottom"; p.fillText(few(-hy), x0 - 8, y0 + bh);
    p.save(); p.translate(x0 - 14, Y(0)); p.rotate(-Math.PI / 2); p.textAlign = "center"; p.textBaseline = "bottom"; p.fillText(up, 0, 0); p.restore();
    const A = at[ax], B = at[ay], dots = this.dots?.length === 2 * A.length ? this.dots : (this.dots = new Float32Array(2 * A.length)); let n = 0;
    for (let i = 0; i < A.length; i++) if (A[i] === A[i] && B[i] === B[i]) { dots[2 * n] = X(A[i]); dots[2 * n + 1] = Y(B[i]); n++; }
    // where many dots lie on each other each is fainter, so that the cloud keeps its colour and its shape
    let mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
    for (let i = 0; i < n; i++) { const u = dots[2 * i], v = dots[2 * i + 1]; mx += u; my += v; xx += u * u; yy += v * v; xy += u * v; }
    mx /= n || 1; my /= n || 1;
    const area = 4 * Math.PI * Math.sqrt(Math.max(9, (xx / (n || 1) - mx * mx) * (yy / (n || 1) - my * my) - (xy / (n || 1) - mx * my) ** 2)), dot = spark(Math.max(0.1, Math.min(1, Number((1.3 / Math.max(0.1, n * 9 / area) ** 0.72).toFixed(1)))));
    p.save(); p.beginPath(); p.rect(x0, y0, bw, bh); p.clip(); p.globalCompositeOperation = "lighter";
    if (!cloud(p, [0, 0, W, H], dots, n, { sprite: dot })) for (let i = 0; i < n; i++) p.drawImage(dot, dots[2 * i] - 3, dots[2 * i + 1] - 3);
    p.globalCompositeOperation = "source-over";
    p.strokeStyle = "#f2f5f1"; p.lineWidth = 2;
    for (const o of others) this._ellipse(p, o, ax, ay, X, Y);
    p.restore();
  }
  // Two rms of another run, as an ellipse in its kind of line
  _ellipse(p, { at, dash }, ax, ay, X, Y) {
    const A = at[ax], B = at[ay]; let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0;
    for (let i = 0; i < A.length; i++) if (A[i] === A[i] && B[i] === B[i]) { n++; a += A[i]; b += B[i]; aa += A[i] * A[i]; bb += B[i] * B[i]; ab += A[i] * B[i]; }
    if (n < 5) return;
    a /= n; b /= n; aa = Math.sqrt(Math.max(0, aa / n - a * a)) || 1e-9; ab = (ab / n - a * b) / aa; bb = Math.sqrt(Math.max(0, bb / n - b * b - ab * ab));
    p.setLineDash(dash);
    p.beginPath();
    for (let i = 0; i <= 72; i++) { const t = i / 72 * 2 * Math.PI, u = 2 * Math.cos(t), v = 2 * Math.sin(t); p.lineTo(X(a + aa * u), Y(b + ab * u + bb * v)); }
    p.stroke();
    p.setLineDash([]);
  }
  // Half of each axis, rounded up, and only made smaller when the cloud is much smaller: so the axes do not breathe
  _reach(all, ax, ay) {
    const nice = (v) => { const e = 10 ** Math.floor(Math.log10(v || 1)); return [1, 1.5, 2, 3, 5, 7.5, 10].find((q) => q * e >= v * 0.999) * e; };
    const edge = (v) => { let m = 0, s = 0, n = 0; for (const a of v) if (a === a) { m += a; s += a * a; n++; } m /= n || 1; return Math.max(1e-3, Math.abs(m) + 3 * Math.sqrt(Math.max(0, s / (n || 1) - m * m))); };
    const kept = (this.kept ||= {})[this.kind] ||= [0, 0], need = [ax, ay].map((c) => Math.max(...all.map((at) => edge(at[c]))));
    if (this.kind === "shape") need[0] = need[1] = Math.max(...need);
    need.forEach((v, i) => { if (v > kept[i] || v < kept[i] * 0.35) kept[i] = nice(v); });
    return kept;
  }
}
