// Fig. 6: the four magnets turned by hand, computed in the browser by Pocketbeam, beside the start settings. The paper's
// own numbers are strict RF-Track runs: they stand below, with the settings they belong to.
import { choices, el, frame, line, show, simulator, wide } from "./chart.js";

const MAGNETS = ["DQ4_K1", "DQ5_K1", "DQ6_K1", "DQ7_K1"], NAMES = { today: "Start settings", spot4: "Smallest spot", tube4: "Narrowest in the tube" };
const PICTURES = [["place", "Where they hit the screen"], ["phase", "Place against direction"]];
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;

export function spot(box, { magnets: SETS, strict }) {
  const zero = Object.fromEntries(MAGNETS.map((k) => [k, 0])), set = { ...zero, ...SETS.spot4 };
  let picture = "place", large = false, first = null, mine = null, job = null, wait = 0, tracker = null, energy = 1;
  const pictures = el("div", { className: "pair" }), out = el("div", { className: "readout" }), way = el("div", { className: "way" }), note = el("p", { className: "say" }), bar = el("progress", { max: 1, value: 0 }); bar.setAttribute("aria-label", "How far the computation is"); note.setAttribute("aria-live", "polite");
  // the sliders and what they start from
  const start = choices("Set the magnets as", Object.entries(NAMES), "spot4", (n) => { Object.assign(set, zero, SETS[n]); sliders(); ask(0); });
  const rows = MAGNETS.map((k) => {
    const number = el("input", { type: "number", min: -10, max: 10, step: 0.01 }), slide = el("input", { type: "range", min: -10, max: 10, step: 0.01 }), name = k.slice(0, 3);
    number.setAttribute("aria-label", `${name}, strength K1`); slide.setAttribute("aria-label", `${name}, slider`);
    const turn = (e) => { const v = Number(e.target.value); if (e.target.value === "" || !Number.isFinite(v) || Math.abs(v) > 10) return; set[k] = v; if (e.target === slide) number.value = v; else slide.value = v; mark(); ask(120); };
    number.addEventListener("input", turn); slide.addEventListener("input", turn); return { k, number, slide, row: el("div", { className: "magnet" }, el("b", { textContent: name }), slide, number) };
  });
  const look = choices("Picture", PICTURES, picture, (p) => { picture = p; look.set(p); draw(); }), scale = choices("Scale of your picture", [[false, "The same as beside it"], [true, "20 times larger"]], large, (l) => { large = l; scale.set(l); draw(); });
  box.append(start, pictures, look, scale, el("div", { className: "magnets" }, ...rows.map((r) => r.row)), el("p", { className: "unit", textContent: "Strength K1 in 1/m\u00b2, from \u221210 to 10. We do not know what the magnets' supplies allow." }), bar, note, out, way);
  const sliders = () => { rows.forEach(({ k, number, slide }) => { number.value = +set[k].toFixed(3); slide.value = set[k]; }); mark(); };
  const mark = () => start.set(Object.keys(NAMES).find((n) => MAGNETS.every((k) => (SETS[n][k] || 0) === set[k])));

  /** One run of the tracker: the bunch's own push goes on behind YAG4, as in the paper's runs */
  const run = (state, tell) => tracker.run(state, { spaceChargeAfterYAG4: true }, tell);
  function ask(after) {
    clearTimeout(wait); wait = setTimeout(async () => {
      job?.cancel(); bar.hidden = false; bar.value = 0; const asked = { ...set };
      try {
        tracker ??= await import("../live/live.js");
        if (!first) { first = await run(zero, ({ progress }) => { bar.value = progress / 2; }); draw(); }
        const same = MAGNETS.every((k) => asked[k] === 0), mark = job = same ? null : run(asked, ({ progress }) => { bar.value = progress; });
        mine = same ? first : await mark; bar.hidden = true; note.textContent = `Computed in your browser by Pocketbeam in ${mine.seconds.toFixed(1)} seconds, with ${mine.stats.YAG7.macroparticles.toLocaleString("en")} of its macroparticles at YAG7. It is not the strict RF-Track run of the paper, and can differ from it.`; draw();
      } catch (e) { if (e.name !== "AbortError") { bar.hidden = true; note.textContent = `The computation did not work: ${e.message}. The dots are the paper's stored runs.`; } }
    }, after);
  }
  const both = (r) => { const s = r.stats.YAG7; return s.rms_x_mm === null ? null : Math.sqrt(s.rms_x_mm * s.rms_y_mm); };

  function cloud(w, small, r, ink, title, zoom) {
    const c = el("canvas", { className: "cloud" }), k = Math.min(devicePixelRatio || 1, 2), g = c.getContext("2d"), s = r.screens.YAG7, L = small ? 34 : 46, h = w; c.width = w * k; c.height = h * k; c.style.width = `${w}px`; g.scale(k, k);
    const x = Array.from(s.x), y = Array.from(picture === "place" ? s.y : s.xp_mrad), a = x.length ? mean(x) : 0, b = x.length ? mean(y) : 0, X = zoom ? 0.45 : 9, Y = picture === "place" ? X : PHASE, px = (v) => L + (w - L) * (v / X + 1) / 2, py = (v) => (h - 40) * (1 - v / Y) / 2;
    g.font = small ? "13px Barlow, sans-serif" : "15px Barlow, sans-serif"; g.strokeStyle = css("--edge"); g.fillStyle = css("--ink-2"); g.globalAlpha = 0.5; g.beginPath();
    for (const t of [-0.5, 0, 0.5]) { g.moveTo(px(t * X), 0); g.lineTo(px(t * X), h - 40); g.moveTo(L, py(t * Y)); g.lineTo(w, py(t * Y)); } g.stroke(); g.globalAlpha = 1;
    for (const t of [-0.5, 0, 0.5]) { g.textAlign = "center"; g.fillText(show(t * X, 2), px(t * X), h - 22); g.textAlign = "right"; g.fillText(show(t * Y, 2), L - 6, py(t * Y) + 5); }
    g.textAlign = "center"; g.fillText(small ? "mm" : picture === "place" ? "Sideways and up, mm" : "Sideways, mm; upright: direction, mrad", (L + w) / 2, h - 3);
    g.save(); g.beginPath(); g.rect(L, 0, w - L, h - 40); g.clip(); g.fillStyle = css(ink); g.globalAlpha = 0.6; for (let i = 0; i < x.length; i++) g.fillRect(px(x[i] - a) - 1, py(y[i] - b) - 1, 2, 2); g.restore();
    const n = both(r); c.setAttribute("role", "img"); c.setAttribute("aria-label", `${title}: ${n === null ? "no beam" : `spot of ${show(n)} millimetres`}`);
    return el("div", {}, el("h3", { textContent: title }), c);
  }
  let PHASE = 2;
  function draw(full = pictures.clientWidth) {
    if (!full) return; const w = Math.min(430, (full - 12) / 2), small = w < 250;
    // the pictures' place is kept while the first beam is computed
    pictures.style.minHeight = `${w + 36}px`; if (!first || !mine) { pictures.textContent = "Your browser is computing the two beams."; return; }
    // one scale for the directions in both pictures
    PHASE = Math.max(0.5, ...[first, mine].map((r) => { const v = Array.from(r.screens.YAG7.xp_mrad), m = v.length ? mean(v) : 0; return v.map((x) => Math.abs(x - m)).sort((a, b) => a - b)[Math.floor(v.length * 0.98)] || 0; })) * 1.15;
    pictures.replaceChildren(cloud(w, small, first, "--solenoid", NAMES.today, false), cloud(w, small, mine, "--copper-lit", "Your magnets", large));
    const s = mine.stats.YAG7, name = Object.keys(NAMES).find((n) => MAGNETS.every((k) => (SETS[n][k] || 0) === set[k])), cell = (n, v, m) => el("div", {}, el("span", { textContent: n }), el("b", { textContent: v }), el("small", { textContent: m }));
    const spot = both(mine), of = both(first);
    out.replaceChildren(cell("Spot at YAG7", spot === null ? "no beam" : `${show(spot)} mm`, spot === null ? "" : `${show(s.rms_x_mm)} wide, ${show(s.rms_y_mm)} high; start: ${show(of)}`), cell("Emittance at YAG7", spot === null ? "none" : `${show(Math.sqrt(s.emit_x_um * s.emit_y_um))} mm mrad`, `start: ${show(Math.sqrt(first.stats.YAG7.emit_x_um * first.stats.YAG7.emit_y_um))}`), ...(name ? [cell("Spot in the paper, strict RF-Track", `${show(strict[name])} mm`, "being repeated with more emission steps")] : []));
    const z = mine.z2, top = Math.max(...z.rms_x_mm, ...z.rms_y_mm, 1) * 1.1, tick = [0.5, 1, 2, 5, 10, 20].find((t) => top / t < 6) || 50, f = frame(full, 260, { from: z.z[0], to: z.z[z.z.length - 1], ticks: [12, 13, 14, 15, 16, 17], name: "Distance from the cathode, m" }, { from: 0, to: top, ticks: Array.from({ length: Math.floor(top / tick) + 1 }, (_, i) => i * tick), name: "Width (solid) and height (dashed) of your beam behind YAG4, rms, mm" }, "Size of the beam along the line");
    f.svg.append(...[["rms_x_mm", "one"], ["rms_y_mm", "two"]].map(([k, c]) => line([...z.z].map((v, i) => [f.X(v), f.Y(z[k][i])]).filter((p) => Number.isFinite(p[1])), c)));
    way.replaceChildren(f.svg, el("p", { className: "ways" }, el("a", { href: simulator(Object.fromEntries(MAGNETS.filter((k) => set[k]).map((k) => [k, set[k]]))), textContent: "Open these magnets in the simulator" })));
  }
  sliders(); ask(0); wide(pictures, draw); document.addEventListener("mode", () => draw());
}
