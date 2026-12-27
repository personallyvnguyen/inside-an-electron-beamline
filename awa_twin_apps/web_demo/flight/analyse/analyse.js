// The way "Analyse": no room, only what one reads and compares. Four graphs along the line (emittance, energy, Twiss
// parameters, size or loss), the beam at one place in four pictures (spot, phase space x and y, energy against time) and
// its numbers in a table; one pointer for all of them, the place of the page. Runs that are kept are drawn into the same graphs as broken lines, and
// in the pictures as the ellipse that holds two rms.
//
//   const a = mount(box, shared);   a.show(z);   // draws everything for the place z; ../flight.js calls it when stale
import { sizes } from "../../size.js";
import { lostAlong, lostAt, saidLost, twissAlong } from "../../twiss.js";
import { Plot, few } from "../doors/beam.js";
import { shown } from "../gauge.js";

// Each graph: its views, [name, unit, [[column, what it is], ...], below zero too]; with several, one presses which
const CURVES = [
  ["emittance", [["Emittance", "mm mrad", [["emit_x_um", "x"], ["emit_y_um", "y"]]]]],
  ["energy", [["Energy", "MeV", [["energy_mev", ""]]]]],
  ["twiss", [["Twiss beta", "m", [["beta_x", "x"], ["beta_y", "y"]]], ["Alpha", "", [["alpha_x", "x"], ["alpha_y", "y"]], true], ["Gamma", "1/m", [["gamma_x", "x"], ["gamma_y", "y"]]]]],
  ["size", [["Size, rms", "mm", [["rms_x_mm", "x"], ["rms_y_mm", "y"]]], ["Lost", "%", [["lost", ""]]]]],
];
// The table: [name, unit, its columns, the second one after a stroke]
const NUMBERS = [["Emittance", "mm mrad, x / y", "emit_x_um", "emit_y_um"], ["Energy", "MeV", "energy_mev"], ["Twiss alpha", "x / y", "alpha_x", "alpha_y"], ["Twiss beta", "m, x / y", "beta_x", "beta_y"], ["Twiss gamma", "1/m, x / y", "gamma_x", "gamma_y"], ["Lost", "%", "lost"], ["Size, rms", "mm, x / y", "rms_x_mm", "rms_y_mm"], ["Length, rms", "ps", "length_ps"], ["Spread, rms", "keV", "spread_kev"]];
const PLOTS = [["shape", "Spot"], ["x", "Phase space x"], ["y", "Phase space y"], ["energy", "Energy and time"]];
const DASHES = [[9, 5], [2, 4], [12, 4, 2, 4]], MOST = DASHES.length, STEPS = 360;
const LEFT = 58, RIGHT = 14;
const PLACES = { gun: "in the electron gun", Gun: "in the electron gun", solenoid: "in the focusing coil", cavity: "in the accelerating cavity", quadrupole: "at the four-pole magnet", corrector: "at the steering magnet", screen: "at the screen" };
const make = (tag, more = {}, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };
const put = (e, text) => { if (e.textContent !== text) e.textContent = text; };
const small = (v) => (Math.abs(v) < 0.1 && Math.abs(v) >= 5e-4 ? v.toFixed(3).replace("-", "\u2212") : few(v)); // gamma of a wide beam is a few thousandths
const nice = (v) => { const e = 10 ** Math.floor(Math.log10(v || 1)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((q) => q * e >= v * 0.999) * e; };

export function mount(box, shared) { return new Analyse(box, shared); }

class Analyse {
  constructor(box, shared) {
    Object.assign(this, { box, shared, kept: [], lines: new WeakMap(), whole: new WeakMap() });
    this.where = make("p", { className: "a-where" });
    this.keep = make("button", { type: "button", className: "btn main", textContent: "Keep this run to compare" });
    this.keep.addEventListener("click", () => this._keep());
    this.curves = CURVES.map(([id, views]) => {
      const canvas = make("canvas"), said = make("span"), one = { canvas, said, view: views[0] };
      const names = views.length < 2 ? [make("b", { textContent: views[0][0] })] : [make("div", { className: "tabs" }, ...views.map((v, i) => { const b = make("button", { type: "button", textContent: v[0] }); b.setAttribute("aria-pressed", String(!i)); b.addEventListener("click", () => { one.view = v; for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(x === b)); this.show(this.z); }); return b; }))];
      const fig = make("figure", { className: "a-curve" }, make("figcaption", {}, ...names, said), canvas);
      canvas.setAttribute("aria-label", `${views.map((v) => v[0]).join(", ")} along the line`);
      sizes(fig, { name: id, changed: () => this.show(this.z) });
      this._hands(canvas);
      return Object.assign(one, { fig });
    });
    this.plots = PLOTS.map(([kind, name]) => {
      const canvas = make("canvas"), fig = make("figure", { className: "a-plot" }, make("figcaption", {}, make("b", { textContent: name })), canvas);
      canvas.setAttribute("aria-label", name);
      sizes(fig, { name: kind === "shape" ? "spot" : `space-${kind}`, changed: () => this.show(this.z) });
      return new Plot(canvas, kind);
    });
    this.table = make("tbody");
    const head = make("tr", {}, make("th", { textContent: "Run" }), ...NUMBERS.map(([name, unit]) => make("th", {}, name, make("small", { textContent: unit }))), make("th"));
    box.append(make("div", { className: "a-tools" }, this.where, this.keep), make("div", { className: "a-curves" }, ...this.curves.map((c) => c.fig)),
      make("div", { className: "a-plots" }, ...this.plots.map((p) => p.canvas.parentElement)), make("div", { className: "a-table" }, make("table", {}, make("thead", {}, head), this.table)));
  }

  // The place follows the pointer while the beam stands; while it flies, a press takes it
  _hands(canvas) {
    let held = false;
    const to = (e) => { const b = canvas.getBoundingClientRect(), x = Direction.place((e.clientX - b.left) / b.width) * b.width, k = (x - LEFT) / (b.width - LEFT - RIGHT); this.shared.go(Math.min(1, Math.max(0, k)) * this.shared.machine.end); };
    canvas.addEventListener("pointerdown", (e) => { held = true; canvas.setPointerCapture(e.pointerId); to(e); });
    canvas.addEventListener("pointermove", (e) => { if (held || (e.pointerType === "mouse" && !this.shared.playing)) to(e); });
    for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, () => { held = false; });
  }

  _name() {
    const m = this.shared.machine, set = m.changed.map((k) => `${Settings.list[k].label} ${Settings.list[k].names?.[m.get(k)] ?? shown(m.get(k))} ${Settings.list[k].unit}`.trim()).join(", ");
    return [m.gun.id === "today" ? "" : m.gun.name, set || (m.gun.id === "today" ? "As it ran" : "its start setting")].filter(Boolean).join(": ");
  }
  _keep() {
    const { beam } = this.shared.machine;
    if (!beam || this.kept.length >= MOST || this.kept.some((r) => r.beam === beam)) return;
    const free = DASHES.find((d) => !this.kept.some((r) => r.dash === d));
    this.kept.push({ beam, name: this._name(), dash: free });
    this.show(this.z);
  }

  // A beam's numbers at a place, with its Twiss parameters and the electrons lost up to there [%]
  _numbers(beam, z) {
    let w = this.whole.get(beam);
    if (!w) {
      // a beam is first seen while it is the machine's, so the charge is that of the machine's setting
      const m = this.shared.machine, line = beam.line();
      this.whole.set(beam, w = { z: line.z, ...twissAlong(line), lost: lostAlong(line, m.values.charge_pC ?? m.start("charge_pC")) });
    }
    let a = 0, b = w.z.length - 1;
    while (b - a > 1) { const i = (a + b) >> 1; if (w.z[i] <= z) a = i; else b = i; }
    const t = Math.min(1, Math.max(0, (z - w.z[a]) / (w.z[b] - w.z[a] || 1))), at = (k) => w[k][a] + (w[k][b] - w[k][a]) * t, n = { ...beam.numbers(z), lost: 100 * at("lost") };
    for (const u of ["x", "y"]) { const alpha = n[`alpha_${u}`] = at(`alpha_${u}`), beta = n[`beta_${u}`] = at(`beta_${u}`); n[`gamma_${u}`] = (1 + alpha * alpha) / beta; }
    n.place = saidLost(lostAt(w.z, w.lost, z, this.shared.machine.elements));
    return n;
  }

  // The numbers at STEPS places along the line, once for each beam
  _line(beam) {
    if (!this.lines.has(beam)) {
      const { end } = this.shared.machine;
      this.lines.set(beam, Array.from({ length: STEPS + 1 }, (_, i) => { const z = Math.max(0.005, i / STEPS * end); return { z, ...this._numbers(beam, z) }; }));
    }
    return this.lines.get(beam);
  }

  show(z) {
    this.z = z;
    const m = this.shared.machine;
    if (!m.beam || this.box.hidden) return;
    const css = getComputedStyle(this.box), ink = css.getPropertyValue("--ink"), soft = css.getPropertyValue("--ink-2"), glow = css.getPropertyValue("--glow"), slot = css.getPropertyValue("--slot");
    const runs = [{ beam: m.beam, name: this._name(), dash: [], now: true }, ...this.kept];
    const part = m.elements.find((e) => e.name !== "SolBF" && Math.abs(e.z_m - z) <= Math.max(0.04, e.width_m / 2));
    put(this.where, `The beam at ${z.toFixed(2)} m${part ? `, ${part.name === "Gun" ? PLACES.Gun : `${PLACES[part.kind] || "at"} ${part.name}`}` : ""}`);
    this.keep.disabled = this.kept.length >= MOST || this.kept.some((r) => r.beam === m.beam);
    put(this.keep, this.kept.length >= MOST ? "Three runs are kept" : this.keep.disabled ? "This run is kept" : "Keep this run to compare");
    for (const c of this.curves) this._curve(c, runs, z, { ink, soft, glow, slot });
    for (const p of this.plots) p.draw(m.beam.at(z), this.kept.map((r) => ({ at: r.beam.at(z), dash: r.dash })));
    this._table(runs, z);
  }

  _curve({ canvas, said, view: [, unit, keys, signed] }, runs, z, { ink, soft, glow, slot }) {
    const k = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight, p = canvas.getContext("2d"), { end, elements } = this.shared.machine;
    if (!W || !H) return;
    if (canvas.width !== Math.round(W * k) || canvas.height !== Math.round(H * k)) { canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); }
    p.setTransform(k, 0, 0, k, 0, 0);
    p.clearRect(0, 0, W, H);
    Direction.canvas(p, W);
    const top = 14, low = 26, h = H - top - low, X = (v) => LEFT + v / end * (W - LEFT - RIGHT);
    let most = 0, peak = 0;
    // in the field of the first coils the emittance is many times higher for a moment: it leaves the graph there, and that is said
    for (const r of runs) for (const q of this._line(r.beam)) for (const [key] of keys) { const v = Math.abs(q[key]); if (v > peak) peak = v; if (q.z > 1 && v > most) most = v; }
    most = nice(peak > 3 * most && keys[0][0] !== "lost" ? 1.25 * most : Math.max(peak, keys[0][0] === "lost" ? 1 : 0));
    const Y = signed ? (v) => top + (1 - v / most) / 2 * h : (v) => top + (1 - v / most) * h;
    // the parts of the machine as quiet bands behind the curves
    p.fillStyle = slot; p.globalAlpha = 0.55;
    for (const e of elements) if (e.name !== "SolBF" && e.z_m <= end + 0.01 && e.kind !== "screen") p.fillRect(X(e.z_m - e.width_m / 2), top, Math.max(2, X(e.width_m) - LEFT), h);
    p.globalAlpha = 1;
    p.font = "15px Barlow, sans-serif"; p.fillStyle = soft; p.strokeStyle = slot; p.lineWidth = 1;
    p.textAlign = "right"; p.textBaseline = "middle";
    p.beginPath(); for (const f of signed ? [-1, 0, 1] : h > 90 ? [0, 0.5, 1] : [0, 1]) { p.moveTo(LEFT, Y(f * most)); p.lineTo(W - RIGHT, Y(f * most)); p.fillText(String(Number((f * most).toPrecision(3))), LEFT - 8, Y(f * most)); } p.stroke();
    p.textAlign = "center"; p.textBaseline = "alphabetic";
    for (let v = 0; v <= end; v += W < 520 ? 5 : 2) p.fillText(v ? String(v) : "0 m", X(v), H - 5);
    if (peak > most) { p.textAlign = "left"; p.fillText(`up to ${few(peak)} in the first metre`, X(1) + 6, top + 14); }
    p.save(); p.beginPath(); p.rect(LEFT, top - 2, W - LEFT - RIGHT + 1, h + 4); p.clip();
    for (const r of [...runs].reverse()) for (const [i, [key]] of keys.entries()) {
      p.strokeStyle = r.now ? glow : ink; p.lineWidth = r.now ? 2.5 : 1.75; p.globalAlpha = i ? 0.5 : 1; p.setLineDash(r.dash);
      p.beginPath();
      let on = false;
      for (const q of this._line(r.beam)) { if (q[key] !== q[key]) { on = false; continue; } if (on) p.lineTo(X(q.z), Y(q[key])); else p.moveTo(X(q.z), Y(q[key])); on = true; }
      p.stroke();
    }
    p.restore();
    p.strokeStyle = ink; p.lineWidth = 1.5;
    p.beginPath(); p.moveTo(X(z), top - 6); p.lineTo(X(z), top + h); p.stroke();
    const n = this._numbers(runs[0].beam, z);
    for (const [key] of keys) if (Math.abs(n[key]) <= most) { p.fillStyle = glow; p.beginPath(); p.arc(X(z), Y(n[key]), 4.5, 0, 2 * Math.PI); p.fill(); }
    put(said, `${keys.map(([key, name]) => `${name} ${small(n[key])}`.trim()).join(", ")} ${unit}${n.place && keys[0][0] === "lost" ? `, ${n.place}` : ""}`);
  }

  _table(runs, z) {
    if (this.rows?.length !== runs.length || this.rows.some((r, i) => r.run !== (i ? runs[i] : 0))) {
      this.rows = runs.map((run, i) => {
        const name = make("span"), cells = NUMBERS.map(([label, unit]) => { const c = make("td"); c.dataset.name = `${label}${unit && `, ${unit}`}:`; return c; }), tr = make("tr", { className: i ? "" : "now" }, make("th", {}, this._sample(run), name), ...cells, make("td"));
        if (i) {
          const away = make("button", { type: "button", className: "btn plain", textContent: "Remove" });
          away.setAttribute("aria-label", `Remove the run ${run.name}`);
          away.addEventListener("click", () => { this.kept = this.kept.filter((r) => r !== run); this.show(this.z); });
          tr.lastChild.append(away);
        }
        return { run: i ? run : 0, name, cells, tr };
      });
      this.table.replaceChildren(...this.rows.map((r) => r.tr));
    }
    runs.forEach((run, i) => {
      const n = this._numbers(run.beam, z), r = this.rows[i];
      put(r.name, i ? run.name : `${run.name} (the machine now)`);
      NUMBERS.forEach(([, , ...keys], j) => put(r.cells[j], keys.map((k) => small(n[k])).join(" / ") + (keys[0] === "lost" && n.place ? ` ${n.place}` : "")));
    });
  }
  // The line of a run as it is in the graphs
  _sample({ dash, now }) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 44 8"); s.setAttribute("aria-hidden", "true");
    s.innerHTML = `<path d="M0 4h44" stroke="${now ? "var(--glow)" : "var(--ink)"}" stroke-width="${now ? 2.5 : 2}" stroke-dasharray="${dash.join(" ")}"/>`;
    return s;
  }
}
