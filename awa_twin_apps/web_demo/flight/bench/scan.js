// A scan: one setting in eleven steps as a curve, or two against each other as a map of eight by eight. It is computed in the
// background, first rough, then with 2,000 particles; a press on a point takes its setting.
import { GROUPS, brief, make, nameOf, namesOf, put, rangeOf, three, unitOf, withUnit } from "./words.js";
import { keyOf } from "./beam.js";

const ALONE = 11, MAP = 8;
// [name, its columns, unit, one number of both columns for the map]
const SHOWS = [["Width and height", ["rms_x_mm", "rms_y_mm"], "mm", (a, b) => Math.sqrt(a * b)], ["Emittance x and y", ["emit_x_um", "emit_y_um"], "mm\u00b7mrad", (a, b) => Math.sqrt(a * b)], ["Off centre x and y", ["x_mm", "y_mm"], "mm", Math.hypot], ["Energy", ["energy_mev"], "MeV"], ["Energy spread", ["spread_kev"], "keV"], ["Bunch length", ["length_ps"], "ps"], ["Lost", ["lost"], "%"], ["Twiss alpha x and y", ["alpha_x", "alpha_y"], ""], ["Twiss beta x and y", ["beta_x", "beta_y"], "m", (a, b) => Math.sqrt(a * b)], ["Twiss gamma x and y", ["gamma_x", "gamma_y"], "1/m", (a, b) => Math.sqrt(a * b)]];
const EDGE = { left: 62, right: 34, top: 16, bottom: 44 };

export class Scan {
  // on: engine, now() {values, push, gun}, screen(), hand(): the setting in hand, take({key: value}), told(part or null)
  constructor(box, on) {
    Object.assign(this, { box, on, points: [], keys: [] });
    const settings = (label, none) => { const s = make("select", {}, ...(none ? [make("option", { value: "", textContent: none })] : []), ...GROUPS.map(([name, keys]) => { const g = document.createElement("optgroup"); g.label = name; g.append(...keys.filter((k) => !namesOf(k)).map((k) => make("option", { value: k, textContent: nameOf(k) }))); return g; })); s.setAttribute("aria-label", label); return s; };
    const ends = () => ["From", "To"].map((n) => { const e = make("input", { type: "text", inputMode: "decimal" }); e.setAttribute("aria-label", n); return e; });
    this.picks = [settings("Setting to scan"), settings("Against a second setting", "nothing else")];
    this.ends = [ends(), ends()];
    this.second = make("span", {}, this.ends[1][0], " to ", this.ends[1][1]);
    this.picks.forEach((p, i) => p.addEventListener("change", () => this._range(i)));
    this.shows = make("select", {}, ...SHOWS.map(([n], i) => make("option", { value: i, textContent: n })));
    this.shows.setAttribute("aria-label", "What to show");
    this.shows.addEventListener("change", () => this.draw());
    this.go = make("button", { type: "button", className: "btn main", textContent: "Start" });
    this.go.addEventListener("click", () => (this.runs ? this.runs.abort() : this.start()));
    this.save = make("button", { type: "button", className: "btn plain", textContent: "Save", hidden: true });
    this.save.addEventListener("click", () => on.save(this.csv()));
    this.canvas = make("canvas");
    this.canvas.setAttribute("role", "img");
    this.read = make("p", { className: "read", hidden: true });
    this.canvas.addEventListener("pointermove", (e) => this._point(e));
    this.canvas.addEventListener("pointerleave", () => { this.read.hidden = true; });
    this.canvas.addEventListener("click", (e) => { const p = this._near(e); if (p) on.take(Object.fromEntries(this.keys.map((k, i) => [k, p.at[i]]))); });
    box.append(make("div", { className: "asks" }, this.picks[0], make("span", {}, this.ends[0][0], " to ", this.ends[0][1]), make("label", {}, "against ", this.picks[1]), this.second, this.shows, this.save, this.go), make("div", { className: "plot" }, this.canvas, this.read));
    this._range(1);
  }
  show() { if (!this.points.length && !this.runs) { this.picks[0].value = this.on.hand(); this._range(0); } this.draw(); }
  _range(i) { const k = this.picks[i].value; if (i) this.second.hidden = !k; if (k) rangeOf(k).forEach((v, j) => { this.ends[i][j].value = Setting.typed(v); }); }

  async start() {
    const keys = this.picks.map((p) => p.value).filter((k, i, a) => k && a.indexOf(k) === i), read = (e) => Number(e.value.replace(",", ".").replace("\u2212", "-")), n = keys.length > 1 ? MAP : ALONE;
    const lines = keys.map((k, i) => { const e = this.ends[this.picks.findIndex((p) => p.value === k)], [a, b] = e.map(read); return Array.from({ length: n }, (_, j) => Setting.clean(Number((a + (b - a) * j / (n - 1)).toPrecision(6)))); });
    for (const [i, l] of lines.entries()) { const no = l.map((v) => Setting.refused(keys[i], v)).find(Boolean) || (l[0] === l.at(-1) && "Both ends are the same."); if (no) { this.on.wrong(nameOf(keys[i]), no); return; } }
    const halt = this.runs = new AbortController(), now = this.on.now(), made = new Map();
    Object.assign(this, { keys, lines, gun: now.gun, push: now.push });
    this.points = keys.length > 1 ? lines[0].flatMap((a) => lines[1].map((b) => ({ at: [a, b] }))) : lines[0].map((a) => ({ at: [a] }));
    put(this.go, "Stop");
    this.save.hidden = false;
    this.draw();
    let done = 0;
    const all = 2 * this.points.length, cores = navigator.hardwareConcurrency || 4, hands = Math.max(1, Math.min(6, Math.floor(cores / 2) - 1));
    const one = async (p, level, worker) => {
      const want = { ...now, values: { ...now.values, ...Object.fromEntries(keys.map((k, i) => [k, p.at[i]])) } }, key = `${level}${keyOf(want)}`;
      // points that differ only behind YAG4 share one run
      if (!made.has(key)) made.set(key, this.on.engine.front(want, level, worker, halt.signal));
      p.stats = this.on.engine.whole(await made.get(key), want).stats;
      p.level = level;
      this.on.told(++done / all);
      this.draw();
    };
    try {
      for (const level of [2, 3]) { let next = 0; await Promise.all(Array.from({ length: hands }, async (_, h) => { while (next < this.points.length) { const p = this.points[next++]; await one(p, level, 51 + h); await new Promise((r) => setTimeout(r)); if (halt.signal.aborted) return; } })); if (halt.signal.aborted) break; }
    } catch (e) { if (e.name !== "AbortError") { halt.abort(); this.on.wrong("The scan stopped", e.message); } }
    this.runs = null;
    put(this.go, "Start");
    this.on.told(null);
  }

  _of(p, k) { const v = p.stats?.[this.on.screen()]?.[k]; return v === undefined ? NaN : k === "lost" ? 100 * v : v; }
  _one(p) { const [, columns, , both] = SHOWS[this.shows.value], v = columns.map((k) => this._of(p, k)); return both ? both(...v) : v[0]; }

  draw() {
    const { canvas } = this, r = Math.min(3, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
    const c = canvas.getContext("2d"), css = getComputedStyle(canvas);
    c.scale(r, r); c.font = `14px ${css.fontFamily}`;
    this.color = (n) => css.getPropertyValue(n).trim();
    if (this.points.length) (this.keys.length > 1 ? this._map(c, W, H) : this._curve(c, W, H));
    if (this.points.length) canvas.setAttribute("aria-label", `${SHOWS[this.shows.value][0]} at ${this.on.screen()} for ${this.keys.map(nameOf).join(" and ")}`);
  }

  _curve(c, W, H) {
    const [name, columns, unit] = SHOWS[this.shows.value], { color, points } = this, xs = this.lines[0], w = W - EDGE.left - EDGE.right, F = H - EDGE.bottom, T = EDGE.top + 16, X = (v) => EDGE.left + (v - xs[0]) / (xs.at(-1) - xs[0]) * w;
    const all = points.flatMap((p) => columns.map((k) => this._of(p, k))).filter(Number.isFinite);
    let hi = Math.max(...all, 0), lo = Math.min(...all, hi);
    if (!all.length) { hi = 1; lo = 0; } else if (lo > 0 && lo < 0.7 * hi) lo = 0; else { const d = (hi - lo) * 0.12 || Math.abs(hi) * 0.02 || 0.1; lo -= d; hi += d; }
    const Y = (v) => F - (v - lo) / (hi - lo) * (F - T);
    c.fillStyle = color("--ink-2"); c.strokeStyle = color("--slot"); c.lineWidth = 1; c.textAlign = "right"; c.textBaseline = "middle";
    for (let i = 0; i <= 3; i++) { const v = lo + (hi - lo) * i / 3, y = Math.round(Y(v)) + 0.5; c.beginPath(); c.moveTo(EDGE.left, y); c.lineTo(W - EDGE.right, y); c.stroke(); c.fillText(three(v), EDGE.left - 8, y); }
    c.textAlign = "left"; c.fillText(`${name} at ${this.on.screen()}${unit && `, ${unit}`}`, EDGE.left, 9);
    c.textAlign = "center"; for (const [i, v] of xs.entries()) if (W > 600 || i % 2 === 0) c.fillText(brief(v), X(v), F + 14);
    c.fillStyle = color("--ink"); c.fillText(nameOf(this.keys[0]) + (unitOf(this.keys[0]) && `, ${unitOf(this.keys[0])}`), EDGE.left + w / 2, F + 34);
    const now = Setting.get(this.keys[0]);
    if (now >= Math.min(xs[0], xs.at(-1)) && now <= Math.max(xs[0], xs.at(-1))) { c.strokeStyle = color("--ink"); c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(now), T); c.lineTo(X(now), F); c.stroke(); c.setLineDash([]); c.fillText("now", X(now), T - 8); }
    // y first, so that x lies on it where both are the same
    [...columns].reverse().forEach((k) => {
      const second = k !== columns[0], there = points.filter((p) => Number.isFinite(this._of(p, k)));
      c.strokeStyle = c.fillStyle = color("--glow"); c.lineWidth = second ? 1.75 : 2.5; c.setLineDash(second ? [4, 4] : []); c.beginPath(); there.forEach((p) => c.lineTo(X(p.at[0]), Y(this._of(p, k)))); c.stroke(); c.setLineDash([]);
      if (!second) for (const p of there) { c.beginPath(); c.arc(X(p.at[0]), Y(this._of(p, k)), 4, 0, 7); if (p.level > 2) c.fill(); else { c.fillStyle = color("--room"); c.fill(); c.lineWidth = 1.5; c.stroke(); c.fillStyle = color("--glow"); } }
      const last = there.at(-1), other = last && columns.length > 1 && this._of(last, columns[second ? 0 : 1]);
      if (last && columns.length > 1 && Math.abs(Y(this._of(last, k)) - Y(other)) > 12) { c.fillStyle = color("--ink-2"); c.textAlign = "left"; c.fillText(second ? "y" : "x", X(last.at[0]) + 10, Y(this._of(last, k))); }
    });
    this.place = (p) => [X(p.at[0]), null];
  }

  _map(c, W, H) {
    const { color, points } = this, [, , unit] = SHOWS[this.shows.value], [xs, ys] = this.lines, left = 86, right = 20, F = H - EDGE.bottom, T = 26, w = (W - left - right) / MAP, h = (F - T) / MAP, all = points.map((p) => this._one(p)), known = all.filter(Number.isFinite), lo = Math.min(...known), hi = Math.max(...known);
    c.textBaseline = "middle"; c.textAlign = "left"; c.fillStyle = color("--ink-2"); c.fillText(`${SHOWS[this.shows.value][0].replace(/ and .*/, (t) => (/x and y/.test(SHOWS[this.shows.value][0]) ? "" : t))} at ${this.on.screen()}${unit && `, ${unit}`}. The smallest is framed.`, left, 10);
    points.forEach((p, i) => {
      const x = left + xs.indexOf(p.at[0]) * w, y = F - (ys.indexOf(p.at[1]) + 1) * h, v = all[i], t = !Number.isFinite(v) ? null : hi > lo ? (lo > 0 ? Math.log(hi / v) / Math.log(hi / lo) : (hi - v) / (hi - lo)) : 0;
      c.fillStyle = color("--panel"); c.fillRect(x + 1, y + 1, w - 2, h - 2);
      if (t === null) return;
      // lighter is smaller on the dark page, darker on the light one: always the ink's colour
      c.globalAlpha = 0.06 + 0.84 * t; c.fillStyle = color("--ink"); c.fillRect(x + 1, y + 1, w - 2, h - 2); c.globalAlpha = 1;
      c.fillStyle = color(t > 0.5 ? "--room" : "--ink"); c.textAlign = "center"; c.fillText(three(v), x + w / 2, y + h / 2 + 1);
      if (v === lo) { c.strokeStyle = color("--glow"); c.lineWidth = 3; c.strokeRect(x + 1, y + 1, w - 2, h - 2); }
    });
    c.fillStyle = color("--ink-2"); c.textAlign = "center"; xs.forEach((v, i) => c.fillText(brief(v), left + (i + 0.5) * w, F + 13)); c.textAlign = "right"; ys.forEach((v, i) => c.fillText(brief(v), left - 8, F - (i + 0.5) * h));
    const title = (k) => nameOf(k) + (unitOf(k) && `, ${unitOf(k)}`);
    c.fillStyle = color("--ink"); c.textAlign = "center"; c.fillText(title(this.keys[0]), left + 4 * w, F + 33); c.save(); c.translate(12, (F + T) / 2); c.rotate(-Math.PI / 2); c.fillText(title(this.keys[1]), 0, 0); c.restore();
    this.place = (p) => [left + (xs.indexOf(p.at[0]) + 0.5) * w, F - (ys.indexOf(p.at[1]) + 0.5) * h];
  }

  _near(e) { if (!this.place) return null; return this.points.filter((p) => p.stats).map((p) => { const [x, y] = this.place(p); return [Math.abs(x - e.offsetX) + (y === null ? 0 : Math.abs(y - e.offsetY)), p, x, y]; }).sort((a, b) => a[0] - b[0]).filter(([d]) => d < 90)[0]?.[1] || null; }
  _point(e) {
    const p = this._near(e);
    this.read.hidden = !p;
    this.canvas.style.cursor = p ? "pointer" : "";
    if (!p) return;
    const [, columns, unit] = SHOWS[this.shows.value];
    put(this.read, `${this.keys.map((k, i) => withUnit(k, p.at[i])).join(", ")}: ${columns.map((k) => three(this._of(p, k))).join(" \u00d7 ")} ${unit}. Press to take it.`);
    const [x, y] = this.place(p);
    Object.assign(this.read.style, { left: `${Math.max(4, Math.min(this.canvas.clientWidth - this.read.offsetWidth - 4, x - this.read.offsetWidth / 2))}px`, top: `${Math.max(0, (y ?? e.offsetY) - 46)}px` });
  }
  csv() { const S = Object.keys(this.points.find((p) => p.stats)?.stats || {}), N = SHOWS.flatMap(([, k]) => k); return `# gun: ${this.gun}\n${[[...this.keys, "particles", ...S.flatMap((s) => N.map((n) => `${s} ${n}`))], ...this.points.filter((p) => p.stats).map((p) => [...p.at, p.level > 2 ? 2000 : 500, ...S.flatMap((s) => N.map((n) => p.stats[s][n]))])].map((r) => r.join(",")).join("\n")}\n`; }
}
