// "Four-pole scan": the spot's size squared against the strength of one magnet, the curve fitted to it, and what follows from that for
// the beam in front of the magnet, beside what it really is (measure.js has the formulas). The runs are by the tracker with 2,000
// particles, with the electrons' push behind YAG4 or without.
import { twissAlong } from "../../twiss.js";
import { magnet, momentum, plain, way } from "./measure.js";
import { make, put, three } from "./words.js";

const POINTS = 13, READ = 0.02; // strengths; how well a size is read from a camera's picture (rms): our assumption
const EDGE = { left: 58, right: 14, top: 30, bottom: 46 };
const ROWS = [["Emittance x", "x", "emit", "mm\u00b7mrad"], ["Emittance y", "y", "emit", "mm\u00b7mrad"], ["Twiss beta x", "x", "beta", "m"], ["Twiss beta y", "y", "beta", "m"], ["Twiss alpha x", "x", "alpha", ""], ["Twiss alpha y", "y", "alpha", ""]];

export class QuadScan {
  // on: engine, now() {values, push, gun}, wrong(title, text), told(part or null)
  constructor(box, on) {
    Object.assign(this, { box, on, points: [] });
    const pick = (label, list) => { const s = make("select", {}, ...list.map(([v, t]) => make("option", { value: v, textContent: t }))); s.setAttribute("aria-label", label); return s; };
    this.which = pick("Magnet to scan", ["DQ4", "DQ5", "DQ6", "DQ7"].map((n) => [n, `Scan ${n}`]));
    this.screen = pick("Screen", ["YAG7", "YAG5"].map((n) => [n, `see ${n}`]));
    this.ends = ["From", "To"].map((n) => { const e = make("input", { type: "text", inputMode: "decimal" }); e.setAttribute("aria-label", n); return e; });
    this.own = make("input", { type: "checkbox", checked: true });
    this.go = make("button", { type: "button", className: "btn main", textContent: "Start" });
    this.go.addEventListener("click", () => (this.runs ? this.runs.abort() : this.start()));
    for (const s of [this.which, this.screen]) s.addEventListener("change", () => this._range());
    this.canvas = make("canvas"); this.canvas.setAttribute("role", "img"); this.canvas.setAttribute("aria-label", "Size squared against the magnet's strength");
    this.rows = ROWS.map(([name, , , unit]) => { const cells = [0, 1, 2].map(() => make("td")); return { cells, tr: make("tr", {}, make("th", { scope: "row" }, name, make("small", { textContent: unit })), ...cells) }; });
    this.why = make("p", { className: "why" });
    const head = ["", "Plain fit", "Perfect camera", "Truth"].map((t) => make("th", { scope: "col", textContent: t }));
    box.append(make("div", { className: "asks" }, this.which, this.screen, make("span", {}, this.ends[0], " to ", this.ends[1], " 1/m\u00b2"), make("label", {}, this.own, " Electrons push"), this.go),
      make("div", { className: "measured" }, make("div", { className: "plot" }, this.canvas), make("div", { className: "says" }, this.at = make("p", { className: "in-front" }), make("table", {}, make("thead", {}, make("tr", {}, ...head)), make("tbody", {}, ...this.rows.map((r) => r.tr))), this.why)));
  }
  show() { if (!this.points.length && !this.runs) this._range(); this.draw(); }
  // So far that the waist of a beam that flies straight is well inside
  _range() {
    const m = magnet(this.which.value), u = momentum(this._energy()), far = Runs.index.positions[this.screen.value] - m.from - m.long / 2, k = Math.min(8, Number((2 / far / m.long / (60 / 0.51099895 / u)).toPrecision(2)));
    this.ends[0].value = -k; this.ends[1].value = k;
  }
  _energy() { return this.on.beam()?.stats.YAG4.energy_mev || 44.6; }

  async start() {
    const [a, b] = this.ends.map((e) => Number(e.value.replace(",", ".").replace("\u2212", "-"))), name = this.which.value, screen = this.screen.value;
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b - a) < 0.1) { this.on.wrong("Four-pole scan", "It needs two different strengths."); return; }
    const halt = this.runs = new AbortController(), now = this.on.now(), pushed = this.own.checked, own = now.values, one = async (k) => { const want = { ...now, push: pushed, values: { ...own, [`${name}_K1`]: k } }; return (await this.on.engine.front(want, 3, 61, halt.signal, true)).tracked; };
    Object.assign(this, { points: [], fits: null, screen_: screen, name, ks: [a, b] });
    put(this.go, "Stop"); put(this.why, "");
    for (const r of this.rows) for (const c of r.cells) put(c, "");
    try {
      // the truth: the beam in front of the magnet while that is off
      const rest = await one(0), z = magnet(name).from, u = momentum(rest.stats.YAG4.energy_mev);
      this.truth = truth(rest.line, z);
      // a camera's reading errors, the same ones each time
      let seed = 11; const flat = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, bell = () => Math.sqrt(-2 * Math.log(1 - flat())) * Math.cos(2 * Math.PI * flat());
      let lost = 0;
      for (let i = 0; i < POINTS; i++) {
        const K = Number((a + (b - a) * i / (POINTS - 1)).toPrecision(4)), n = (await one(K)).stats[screen], read = (rms) => { const s = rms * (1 + READ * bell()) / 1000; return { s2: s * s, error: 2 * READ * s * s, exact: (rms / 1000) ** 2 }; }, k = K * (60 / 0.51099895) / u;
        lost = Math.max(lost, rest.stats.YAG4.arriving - n.arriving);
        this.points.push({ K, x: { k, ...read(n.rms_x_mm) }, y: { k, ...read(n.rms_y_mm) } });
        this.on.told((i + 1) / POINTS); this.draw();
        if (halt.signal.aborted) throw new DOMException("", "AbortError");
      }
      // the same fit twice: with the reading errors, and as if the camera made none
      const pieces = way(name, Runs.index.positions[screen], own, u), both = (exact) => Object.fromEntries([["x", 1], ["y", -1]].map(([v, sign]) => [v, plain(this.points.map(({ [v]: p }) => ({ ...p, k: p.k, s2: exact ? p.exact : p.s2 })), pieces, sign, u)]));
      this.fits = { u, plain: both(false), exact: both(true), pushed, lost };
      this._tell();
    } catch (e) { if (e.name !== "AbortError") { console.error(e); this.on.wrong("The scan stopped", e.message); } }
    this.runs = null; put(this.go, "Start"); this.on.told(null); this.draw();
  }

  _tell() {
    const { plain: p, exact: e, pushed, lost } = this.fits, sure = (f, k) => (!f || !Number.isFinite(f[k]) ? "no answer" : `${three(f[k])} \u00b1 ${three(f.errors[k])}`), some = (f, k) => (!f || !Number.isFinite(f[k]) ? "no answer" : three(f[k]));
    ROWS.forEach(([, u, k], i) => { const c = this.rows[i].cells; put(c[0], sure(p[u], k)); put(c[1], some(e[u], k)); put(c[2], three(this.truth[u][k])); });
    put(this.at, `The beam in front of ${this.name}`);
    const off = Math.max(...["x", "y"].map((u) => (Number.isFinite(e[u]?.emit) ? Math.abs(e[u].emit / this.truth[u].emit - 1) : Infinity))), turned = Math.max(...["x", "y"].map((u) => Math.abs((e[u]?.alpha ?? NaN) - this.truth[u].alpha)));
    put(this.why, lost > 0.01 ? "Electrons are lost during this scan, so no fit is right." : !pushed ? "Without the push a perfect camera finds the truth. The real beam has the push." : Number.isFinite(off) && off < 0.02 && turned < 0.05 ? "Here the electrons hardly push each other: the plain fit is right." : `Even a perfect camera is ${Number.isFinite(off) ? `${Math.round(100 * off)} % off in emittance and ${turned.toFixed(1)} in alpha` : "wrong"}: this fit leaves out that the electrons push each other on the way.`);
  }

  draw() {
    const { canvas, points } = this, r = Math.min(3, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
    const c = canvas.getContext("2d"), css = getComputedStyle(canvas), color = (n) => css.getPropertyValue(n).trim();
    c.scale(r, r); c.font = `14px ${css.fontFamily}`;
    if (!points.length) { c.fillStyle = color("--ink-2"); c.textAlign = "left"; c.fillText("Press Start. The spot is read at 13 strengths, each within 2 %.", 4, 20); return; }
    const [a, b] = this.ks, F = H - EDGE.bottom, T = EDGE.top, w = W - EDGE.left - EDGE.right, top = 1.12 * Math.max(...points.flatMap((p) => [p.x.s2 + p.x.error, p.y.s2 + p.y.error])) * 1e6, X = (K) => EDGE.left + (K - a) / (b - a) * w, Y = (s2) => F - s2 * 1e6 / top * (F - T);
    c.strokeStyle = color("--slot"); c.fillStyle = color("--ink-2"); c.textAlign = "right"; c.textBaseline = "middle";
    for (let i = 0; i <= 3; i++) { const y = Math.round(F - i / 3 * (F - T)) + 0.5; c.beginPath(); c.moveTo(EDGE.left, y); c.lineTo(W - EDGE.right, y); c.stroke(); c.fillText(three(i / 3 * top), EDGE.left - 8, y); }
    c.textAlign = "left"; c.fillText(`Size squared at ${this.screen_}, mm\u00b2`, EDGE.left, 11);
    c.textAlign = "center"; for (let i = 0; i <= 4; i++) c.fillText(three(a + (b - a) * i / 4), X(a + (b - a) * i / 4), F + 14);
    c.fillStyle = color("--ink"); c.fillText(`Strength of ${this.name}, 1/m\u00b2`, EDGE.left + w / 2, F + 34);
    c.save(); c.beginPath(); c.rect(EDGE.left, T - 4, w, F - T + 5); c.clip();
    const f = this.fits, k = (K) => K * (60 / 0.51099895) / (f?.u || 1), draw = (of, dash, style, wide) => { c.strokeStyle = style; c.lineWidth = wide; c.setLineDash(dash); c.beginPath(); for (let i = 0; i <= 120; i++) { const K = a + (b - a) * i / 120; c.lineTo(X(K), Y(of(k(K)))); } c.stroke(); c.setLineDash([]); };
    if (f) ["x", "y"].forEach((u, i) => { if (f.plain[u]) draw(f.plain[u].curve, i ? [5, 4] : [], color("--ink"), 1.75); });
    for (const p of points) for (const u of ["x", "y"]) { const x = X(p.K), y = Y(p[u].s2), e = p[u].error; c.strokeStyle = c.fillStyle = color("--glow"); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, Y(p[u].s2 + e)); c.lineTo(x, Y(p[u].s2 - e)); c.stroke(); c.beginPath(); c.arc(x, y, 4, 0, 7); if (u === "x") c.fill(); else { c.fillStyle = color("--room"); c.fill(); c.stroke(); } }
    c.restore();
    c.textAlign = "right"; c.fillStyle = color("--ink-2"); c.fillText("full: x, open: y", W - EDGE.right, 11);
  }
}
// The beam's emittance and Twiss parameters at `z`, from the line's columns
function truth(line, z) {
  const t = twissAlong(line), i = Math.max(1, line.z.findIndex((v) => v >= z)), p = (z - line.z[i - 1]) / (line.z[i] - line.z[i - 1]), at = (c) => c[i - 1] + (c[i] - c[i - 1]) * p;
  return Object.fromEntries(["x", "y"].map((u) => [u, { emit: at(line[`emit_${u}_um`]), beta: at(t[`beta_${u}`]), alpha: at(t[`alpha_${u}`]) }]));
}
