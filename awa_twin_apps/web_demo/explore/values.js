// What more there is to see of the bunch: its colour by a value, and the same points in another space (phase space, energy
// against time). The values are those at the screens: the scene shows them at the one the bunch passed last.
import { AXES, PROPERTIES, ellipse, gradient, range, ticks, twiss } from "../beam3d/properties.js";
import { PLOT } from "../beam3d/beam3d.js";
import { SAYS, run } from "../live/live.js";
import { paths } from "./paths.js";

const $ = (id) => document.getElementById(id), SPACES = { shape: null, x: ["x", "xp"], y: ["y", "yp"], energy: ["t", "e"], own: null }, minus = (v, n) => v.toFixed(n).replace("-", "\u2212"), few = (v) => minus(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : Math.abs(v) >= 0.1 || !v ? 2 : 4);
const HELP = {
  x: "Each electron: how far left or right it is, and where it is heading. A thin line is orderly: a lens can focus it to a small spot.", y: "Each electron: how high it is, and where it is heading. A thin line is orderly: a lens can focus it to a small spot.",
  energy: "Early electrons are at the left. A slope means that the early and the late ones have different energies: a chirp.", own: "",
};

export function values(s, page, hold) {
  const v = { space: "shape", colour: "place", axes: ["x", "y", "e"], stop: null, stamp: 0, job: null, also: false, ready: null }, svg = $("axes"), mapped = () => v.space !== "shape" || v.colour !== "place", needs = () => mapped() || v.also, said = $("said");
  const at = () => v.space === "own" ? v.axes.filter(Boolean) : SPACES[v.space];

  // The bunch with all six values of each macroparticle: computed here, the stored files have only the places
  async function full() {
    v.job?.cancel(); said.textContent = "Computing every electron\u2019s path\u2026"; const got = (beam) => { page.live = beam; s.morph = null; s.change(beam, 0); v.paths = paths(beam, s.stops, { ...s.index.base, ...page.values }); s.exact = v.paths && ((z) => v.paths.at(z)); s.screen(s.inserted); apply(true); v.ready?.(); };
    const job = v.job = run(page.values, { preview: true, planes: true }, ({ progress, preview }) => { if (v.job !== job) return; said.textContent = `Computing every electron\u2019s path, ${Math.round(progress * 100)} %`; if (preview) got(preview); });
    try { const r = await job; if (v.job !== job) return; v.job = null; got(r); said.textContent = `${SAYS[0].toUpperCase()}${SAYS.slice(1)}, in ${r.seconds.toFixed(1)} s.`; } catch (e) { if (e.name !== "AbortError") said.textContent = `This could not be computed. ${e.message}`; }
  }

  function apply(still) {
    const a = at(); document.body.classList.toggle("plotting", Boolean(a)); $("own").hidden = v.space !== "own"; $("help").textContent = HELP[v.space] || ""; $("tells").textContent = PROPERTIES[v.colour]?.[2] || ""; $("legend").hidden = v.colour === "place"; $("orderly").hidden = true; $("at").hidden = !mapped();
    if (!needs()) { s.paint(null); s.space(null); if (!s.full) said.textContent = ""; return; }
    if (!s.full) { if (!v.job) full(); return; }
    if (!mapped()) { s.paint(null); s.space(null); v.plot = null; return; }
    const stop = v.stop = s.passed(), q = s.numbers(stop.z), raw = stop.raw; v.stamp = s.stamp; $("at").textContent = `Values at ${stop.name}, ${stop.z.toFixed(2)} m${s.z < stop.z - 0.01 ? ", which it reaches later" : ""}`;
    if (v.colour === "place") s.paint(null); else {
      const [, , , unit, of, signed] = PROPERTIES[v.colour], c = of(raw, page.values.charge_pC), r = range(c, signed); s.paint(c, r, signed);
      $("scale").style.background = gradient(signed); const names = signed ? [r[0], 0, r[1]] : [r[0], (r[0] + r[1]) / 2, r[1]]; $("marks").replaceChildren(...names.map((x, i) => Object.assign(document.createElement("span"), { textContent: i === 2 ? `${few(x)} ${unit}` : i ? few(x) : few(x) }))); $("which").textContent = `${PROPERTIES[v.colour][0]} ${PROPERTIES[v.colour][1]}`;
    }
    if (!a) { s.space(null); v.plot = null; return; }
    const lists = a.map((k) => { const l = AXES[k][2](raw), r = [l.reduce((m, q) => Math.min(m, q), Infinity), l.reduce((m, q) => Math.max(m, q), -Infinity)], pad = (r[1] - r[0] || 1) * 0.04; return [l, [r[0] - pad, r[1] + pad]]; }); v.plot = { keys: a, ranges: lists.map((l) => l[1]), ring: null };
    if (v.space === "x" || v.space === "y") {
      const t = twiss(page.live?.screens[stop.name] || raw, v.space, page.live?.stats[stop.name].energy_mev ?? q.energy_mev); v.plot.ring = ellipse(t); $("orderly").hidden = false;
      $("orderly").innerHTML = `<b>${few(t.emit_um)}</b> mm mrad normalized rms emittance \u03b5<sub>${v.space}</sub><br><b>${few(t.beta)}</b> m \u03b2, <b>${few(t.alpha)}</b> \u03b1, <b>${few(t.gamma)}</b> 1/m \u03b3 (Twiss)<small>All electrons; \u03b5 from ${v.space} and p<sub>${v.space}</sub>/mc, the rest and the ellipse (one rms) from ${v.space} and ${v.space}'.</small>`;
    }
    s.space(lists, still ? 500 : 1300);
  }

  // The camera in front of the drawing, and the bunch at a screen: only there all values are known
  function face() {
    const a = at(); hold(true); s.screen(null); if (!a) { s.camera({ x: s.z, y: 0, z: 0, az: 24, el: 12, d: 0.3, fov: 34 }, 1.2); return; }
    const z = s.passed().z; s.view.x += z - s.z; if (s.fly) s.fly = null; s.at(z); const phone = s.cssw < 860; s.camera({ x: z, y: phone ? -0.018 : 0, z: 0, az: a.length > 2 ? 30 : 0, el: a.length > 2 ? 20 : 0, d: (phone ? 0.5 : 0.52) * (a.length > 2 ? 1.22 : 1), fov: 34 }, 1.2);
  }

  function draw() {
    if ((mapped() && s.full && !v.job && (v.stamp !== s.stamp || v.stop !== s.passed())) && !s.morph) apply(true);
    const m = s.points.material.uniforms.m.value; svg.style.opacity = Math.max(0, m * 2 - 1); if (m < 0.5 || !v.plot) { if (svg.firstChild) svg.replaceChildren(); return; }
    const { keys, ranges, ring } = v.plot, P = PLOT, z = s.z, out = [], pt = (x, y, d = 0) => s.project(z + x * P, y * P, d * P) || [0, 0], line = (a, b, c) => out.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="${c}"/>`), say = (p, t, c, anchor = "middle") => out.push(`<text x="${p[0]}" y="${p[1]}" class="${c}" text-anchor="${anchor}">${t}</text>`), three = keys.length > 2, to = (k, x) => (x - ranges[k][0]) / (ranges[k][1] - ranges[k][0]) * 2 - 1, name = (k) => `${AXES[k][0]} [${AXES[k][1]}]`;
    const f = three ? 1 : 0, few2 = s.cssw < 600 ? 3.9 : 4; line(pt(-1, -1, f), pt(1, -1, f), "axis"); line(pt(-1, -1, f), pt(-1, 1, f), "axis"); if (three) line(pt(1, -1, -1), pt(1, -1, 1), "axis"); else { line(pt(1, -1), pt(1, 1), "thin"); line(pt(-1, 1), pt(1, 1), "thin"); }
    for (const [x, t] of ticks(ranges[0], few2)) { const u = to(0, x), p = pt(u, -1, f); line(p, pt(u, -1.03, f), "axis"); if (!three && !Number(t.replace("\u2212", "-"))) line(p, pt(u, 1), "thin"); say([p[0], p[1] + 24], t, "tick"); }
    for (const [x, t] of ticks(ranges[1], 4)) { const u = to(1, x), p = pt(-1, u, f); line(p, pt(-1.03, u, f), "axis"); if (!three && !Number(t.replace("\u2212", "-"))) line(p, pt(1, u), "thin"); say([p[0] - 11, p[1] + 5], t, "tick", "end"); }
    if (three) { for (const [x, t] of ticks(ranges[2], 3)) { const p = pt(1, -1, to(2, x)); line(p, pt(1.03, -1, to(2, x)), "axis"); say([p[0] + 11, p[1] + 12], t, "tick", "start"); } const p = pt(1, -1, 1); say([p[0] + 14, p[1] + 34], name(keys[2]), "name", "start"); }
    const a = pt(three ? -0.4 : 0, -1, f), b = pt(-1, 1, f); say([a[0], a[1] + 48], name(keys[0]), "name"); say([b[0], b[1] - 12], name(keys[1]), "name", three ? "middle" : "start");
    if (ring) out.push(`<path class="ring" d="M${ring.map(([x, y]) => pt(to(0, x), to(1, y)).map((n) => n.toFixed(1)).join(" ")).join("L")}"/>`);
    svg.innerHTML = out.join("");
  }

  // the choices as buttons, all of them in sight; `mark()` shows which are taken
  const all = [], choice = (to, key, name, title, on, take) => { const b = Object.assign(document.createElement("button"), { type: "button", textContent: name, title }); b.dataset.is = key; b.addEventListener("click", () => { take(); mark(); }); to.append(b); all.push([b, on]); }, mark = () => { for (const [b, on] of all) b.setAttribute("aria-pressed", String(on())); };
  const show = (k) => { const was = at(); v.space = k; if (at() || was) face(); apply(); };
  for (const [k, name, title] of [["shape", "Its shape", "x, y, z"], ["x", "Sideways and angle", "phase space x, x'"], ["y", "Height and angle", "phase space y, y'"], ["energy", "Energy against time", "chirp"], ["own", "Axes of your own", "any two or three values"]]) choice($("space"), k, name, title, () => v.space === k, () => show(k));
  choice($("colour"), "place", "its green glow", "as it glows", () => v.colour === "place", () => { v.colour = "place"; apply(); });
  for (const [k, p] of Object.entries(PROPERTIES)) choice($("colour"), k, `${p[0]} ${p[1]}`, p[3], () => v.colour === k, () => { v.colour = k; apply(); });
  for (const [i, n] of ["Right", "Up", "To you"].entries()) { const c = document.createElement("div"); c.className = "choice"; c.setAttribute("role", "group"); c.setAttribute("aria-label", n); c.append(Object.assign(document.createElement("p"), { textContent: n })); const take = (k) => { v.axes[i] = k; face(); apply(); }; for (const [k, a] of Object.entries(AXES)) choice(c, k, k === "z" ? "z" : a[0], `${a[0]} [${a[1]}]`, () => v.axes[i] === k, () => take(k)); if (i === 2) choice(c, "none", "none", "two axes only", () => !v.axes[2], () => take("")); $("own").append(c); }
  mark();
  // a changed strength: only our own tracker gives all six values
  return { draw, needs, full, state: v, move(z) { if (!at()) return false; let best = s.stops[0]; for (const x of s.stops) if (Math.abs(x.z - z) < Math.abs(best.z - z)) best = x; s.at(best.z); face(); apply(true); return true; }, back() { if (v.space === "shape") return; v.space = "shape"; mark(); apply(); }, forget() { v.job?.cancel(); v.job = null; } };
}
