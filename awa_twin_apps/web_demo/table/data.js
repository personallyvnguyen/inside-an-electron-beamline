"use strict";

// The page of the data: every knob of the twin in one table (`setting.js` holds the values and gets the beam, stored or
// live), and beside it that beam on all screens and along the line. The rows are those of the twin viewer's settings
// table, in its order.

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const digits = (v, n = 2) => (v === null || v === undefined || Number.isNaN(v) ? "none" : (Math.abs(v) < 10 ** -n / 2 ? 0 : v).toFixed(n).replace("-", "\u2212"));
// Rows of the original's table that need the laboratory's own data
const MEASURED = [
  ["trim kick per ampere", "trim_T_mm_per_A", "T·mm/A", "Turns a steering magnet's logged current into its kick. Without the laboratory's data there is no logged current: type the kick itself."],
  ["pixel size", "pixel_mm", "mm", "Scales the camera's picture of the real beam. It does not touch the simulation."],
];
const GROUPS = { charge_pC: "Laser and cathode", SolBF_current: "Gun and its solenoids", L1_P_actual: "Cavities, their solenoids and steering", DT8_strength_x: "After YAG4: quadrupoles and steering", EEX_D1_P_MeV: "Not used here" };

// Phase space at a screen: [the list across, the list up, their axes, what it shows]
const SPACES = [["x", "xp_mrad", ["x, mm", "x', mrad"], "Horizontal phase space"], ["y", "yp_mrad", ["y, mm", "y', mrad"], "Vertical phase space"], ["t_ps", "k_kev", ["time, ps", "energy \u2212 mean, keV"], "Longitudinal phase space"]];

// How far the live tracker was from RF-Track at each screen [%]: 95 of 100 comparisons stayed within the first, the second is
// the worst. Sizes, emittance, length and spread: 24 settings with up to 46 knobs changed at once; Twiss parameters (alpha as
// a part of sqrt(1 + alpha^2)): 131 settings with one knob changed. Both with 2,000 macroparticles
const ERROR = {
  YAG1: { size: [7.3, 11], emit: [6.1, 7.9], length: [2.5, 3.5], spread: [4.4, 4.5], beta: [10.4, 13], alpha: [12.5, 18.4], gamma: [13.8, 20.6] },
  YAG2: { size: [7.5, 11], emit: [5.3, 6.8], length: [2.4, 3.4], spread: [2.9, 4.9], beta: [9.8, 12], alpha: [13.6, 18.3], gamma: [14.5, 19.9] },
  YAG3: { size: [6.2, 6.7], emit: [4.9, 5.7], length: [2.4, 3.4], spread: [2.7, 4.9], beta: [9.6, 11.7], alpha: [10.9, 20], gamma: [12, 18.2] },
  YAG4: { size: [4.9, 7], emit: [4.9, 5.9], length: [2.4, 3.4], spread: [2.7, 4.6], beta: [9.6, 11.9], alpha: [11, 19.1], gamma: [10.9, 17.2] },
  YAG5: { size: [5.5, 8.8], emit: [5, 6.1], length: [2.4, 3.3], spread: [2.7, 4.7], beta: [10.3, 12.7], alpha: [11.1, 19], gamma: [10.9, 17.2] },
  YAG7: { size: [6.1, 8], emit: [5.1, 6], length: [2.4, 3.3], spread: [2.7, 4.7], beta: [10.3, 12.9], alpha: [11, 19], gamma: [10.9, 17.2] },
};

// `beam` is what the pictures show; `full` the live beam of the same setting, which has directions and energies too: the
// same one, or computed beside a stored one, or null while it is on its way
// The same of the fuller run, 10,000 macroparticles on a grid twice as fine, against the same runs of RF-Track with 2,000 on
// the usual grid. Sizes are nearer to them, emittance farther: the reference is coarse, so this is no measure of the truth
const ERROR_MANY = {
  YAG1: { size: [4, 8.1], emit: [7.2, 14.5], length: [3.1, 4.4], spread: [3.2, 3.8], beta: [6.6, 9.3], alpha: [6.4, 9.4], gamma: [6.8, 9.4] },
  YAG2: { size: [3.4, 4.4], emit: [11.8, 16.9], length: [3.1, 4.3], spread: [3.2, 3.3], beta: [4.4, 9.7], alpha: [3.7, 10], gamma: [4.8, 9.4] },
  YAG3: { size: [2.8, 4.1], emit: [13.7, 15.6], length: [3.1, 4.2], spread: [2.8, 5], beta: [5.5, 15.9], alpha: [9, 13.9], gamma: [7.3, 10.8] },
  YAG4: { size: [3.4, 6.6], emit: [15.3, 20.1], length: [3.1, 4.2], spread: [3.4, 4.7], beta: [6.2, 20], alpha: [10.1, 13.9], gamma: [8.8, 13.2] },
  YAG5: { size: [11.2, 13], emit: [15.4, 20.1], length: [3.1, 4.2], spread: [3.3, 4.7], beta: [7.1, 21.4], alpha: [10.6, 14.2], gamma: [8.7, 13.2] },
  YAG7: { size: [9.9, 15.6], emit: [15.4, 20.1], length: [3.1, 4.2], spread: [3.3, 4.7], beta: [7, 21.6], alpha: [10.7, 14.2], gamma: [8.7, 13.2] },
};
const errorOf = (k) => (page.full && page.full.at.many ? ERROR_MANY : ERROR)[page.screen][k];

const page = { beam: null, full: null, start: null, screen: "YAG7", how: "dots", whole: false };
let d;

const screens = () => [...d.screens.z1, ...d.screens.z2];
const colorOf = (part) => { const e = part && d.elements.find((x) => x.name === part); return `var(${e ? `--${e.kind}` : "--edge"})`; };
const cell = (cls, ...x) => { const c = el("span", { className: cls }, ...x); c.setAttribute("role", "cell"); return c; };

// --- the table of all knobs

function row(k) {
  const a = Setting.about(k), r = el("div", { className: "knob" }), kick = Setting.isKick(k);
  r.dataset.key = k; r.dataset.words = `${a.name} ${k} ${a.plain} ${a.note} ${kindOf(a.part)}`.toLowerCase(); r.setAttribute("role", "row"); r.style.setProperty("--c", colorOf(a.part));
  const what = cell("what", el("b", { textContent: a.name }), el("code", { textContent: k }));
  if (a.unused) { r.append(what, cell("none", a.unused)); return r; }
  const track = el("span", { className: "slide" }, el("s"), el("i"));
  Setting.movable(track, k);
  track.addEventListener("pointerdown", () => tell(k));
  r.append(what, cell("now", Setting.stepper(k, -1), Setting.field(k, { ariaLabel: `${a.name}${kick ? ", setpoint part" : ""}${a.unit ? ` in ${a.unit}` : ""}` }), Setting.stepper(k, 1), el("small", { textContent: a.unit })), cell("move", track),
    cell("was", el("button", { type: "button", textContent: Setting.typed(Setting.start(k)), title: `Put ${k} back to its start`, onclick: () => { delete Setting.values[Setting.steeringOf(k)]; Setting.set(k, Setting.start(k)); tell(k); } })));
  if (kick) r.append(cell("parts", el("label", {}, "+ steering part ", Setting.field(Setting.steeringOf(k), { ariaLabel: `${a.name}, steering part in ${a.unit}` })), el("output")));
  return r;
}

const kindOf = (part) => (part ? { cavity: "RF cavity", solenoid: "solenoid, lens", quadrupole: "quadrupole, four-pole magnet", corrector: "corrector, steering magnet" }[(d.elements.find((e) => e.name === part) || {}).kind] || "" : "");

function build() {
  $("rows").replaceChildren(...Object.keys(d.knobs).flatMap((k) => [...(GROUPS[k] ? [el("h2", { textContent: GROUPS[k] })] : []), row(k)]),
    ...MEASURED.map(([name, key, , why]) => { const r = el("div", { className: "knob" }, el("span", { className: "what" }, el("b", { textContent: name }), el("code", { textContent: key })), el("span", { className: "none", textContent: why })); r.dataset.key = key; r.dataset.words = `${name} ${key}`.toLowerCase(); return r; }));
  // Enter goes on to the next field, with Shift to the one before
  $("rows").addEventListener("keydown", (ev) => { if (ev.key !== "Enter" || ev.defaultPrevented || !ev.target.matches(".exact")) return; const f = [...$("rows").querySelectorAll(".exact")].filter((x) => x.offsetParent), n = f[f.indexOf(ev.target) + (ev.shiftKey ? -1 : 1)]; if (n) n.focus(); });
  $("seek").addEventListener("input", filter); $("changed").addEventListener("change", filter);
  $("reset").addEventListener("click", () => { Setting.reset(); numbers(); Setting.go(); });
  $("views").replaceChildren(...screens().map((s) => { const b = el("button", { type: "button", id: `view-${s}`, onclick: () => { page.screen = s; draw(); carry(); } }, el("canvas", { width: 160, height: 160 }), s); return b; }));
  $("spots").replaceChildren(el("figure", {}, el("figcaption", { textContent: "Picture at the screen" }), el("canvas", { id: "picture" })), ...SPACES.map(([a, , , name]) => el("figure", {}, el("figcaption", { textContent: name }), el("canvas", { id: `space-${a}` }))));
  for (const b of $("how").querySelectorAll("[data-how]")) b.addEventListener("click", () => { page.how = b.dataset.how; near(); carry(); });
  $("whole").addEventListener("click", () => { page.whole = !page.whole; near(); });
  files();
  const again = () => { if (page.beam) { graph(); near(); } };
  new ResizeObserver(again).observe($("beam"));
  document.addEventListener("mode", again);
}

function filter() {
  const words = $("seek").value.trim().toLowerCase().split(/\s+/), only = $("changed").checked, rows = [...document.querySelectorAll("#rows .knob")];
  for (const r of rows) r.hidden = !words.every((w) => r.dataset.words.includes(w)) || (only && !r.classList.contains("edited"));
  for (const h of document.querySelectorAll("#rows h2")) { let e = h.nextElementSibling; while (e && e.matches(".knob") && e.hidden) e = e.nextElementSibling; h.hidden = !e || !e.matches(".knob"); }
  const n = rows.filter((r) => !r.hidden).length;
  $("count").textContent = n === rows.length ? `${n} settings` : `${n} of ${rows.length}`;
}

// The fields and marks as the setting is
function numbers() {
  for (const f of document.querySelectorAll(".exact")) f.value = Setting.typed(Setting.get(f.dataset.key));
  for (const r of document.querySelectorAll("#rows .knob")) {
    const k = r.dataset.key, slide = r.querySelector(".slide");
    if (!slide) continue;
    const [lo, hi] = Setting.range(k), at = (v) => `${Math.max(0, Math.min(100, 100 * (v - lo) / (hi - lo)))}%`, s = Setting.steeringOf(k), kick = Setting.isKick(k);
    slide.children[0].style.left = at(Setting.start(k)); slide.children[1].style.left = at(Setting.get(k));
    r.classList.toggle("edited", Setting.edited(k) || (kick && Setting.edited(s)));
    if (kick) r.querySelector("output").textContent = `= ${Setting.typed(Setting.clean(Setting.get(k) + Setting.get(s)))} T\u00b7mm`;
  }
  const n = Setting.changes().length;
  $("reset").disabled = !n; $("reset").textContent = n ? `Put ${n === 1 ? "the change" : `all ${n} changes`} back` : "Nothing changed";
}

function tell(k) {
  const a = Setting.about(k), t = a.unit ? ` ${a.unit}` : "", s = Setting.typed;
  $("hint").replaceChildren(el("b", { textContent: `${a.name}${k === a.key ? "" : ", steering part"}. ` }), a.plain ? `${a.plain}. ` : kindOf(a.part) ? `${kindOf(a.part)}${Setting.isKick(a.key) ? (a.key.endsWith("x") ? ", sideways" : ", up and down") : ""}. ` : "", a.note ? `${a.note[0].toUpperCase()}${a.note.slice(1)}. ` : "",
    `Usual: ${s(a.lo)} to ${s(a.hi)}${t}. Live values ${a.from === undefined ? "not compared with RF-Track for this one by itself" : `compared with RF-Track from ${s(a.from)} to ${s(a.to)}`}. One arrow step: ${s(Setting.step(k))}. `, ...(a.part ? [el("a", { href: Setting.source(a.part), textContent: `${a.part} in the lattice` })] : []));
}

// --- the beam

function where() {
  const [id, a, b] = Setting.live.where(page.beam);
  $("where").replaceChildren(...(Setting.live.running ? [`Computing in your browser, ${Math.round(100 * Setting.live.part)} %`] : [Terms.mark(id, a), b && `: ${b}`, page.beam.at.seconds && !page.beam.at.rough ? `, ${page.beam.at.seconds.toFixed(1)} s` : "", Setting.live.more !== null && page.full ? `. A fuller run with 10,000 macroparticles: ${Math.round(100 * Setting.live.more)} %` : ""]));
}

function draw() {
  const b = page.beam, all = Direction.order(screens()).map((s) => [s, Runs.stats(b.at, s), Runs.stats(page.start, s)]);
  // one scale for all pictures, in which the widest beam has room
  let mm = 9.5; for (const s of screens()) for (const v of [b.screens[s].x, b.screens[s].y]) for (const x of v) mm = Math.max(mm, 1.04 * Math.abs(x));
  for (const [s, v] of all) { const e = $(`view-${s}`); drawGlow(e.firstChild, b.screens[s], mm, [v[4] || 1, v[5] || 1]); e.setAttribute("aria-pressed", String(s === page.screen)); }
  $("wide").textContent = `Each of these small pictures is ${digits(2 * mm, 0)} mm wide. Press one to see the beam there.`;
  const zone = (s) => (d.screens.z1.includes(s) ? b.z1 : b.z2), energy = (s) => { const e = zone(s), z = d.positions[s], n = e.z.length, i = Math.max(0, Math.min(n - 1, Math.round((z - e.z[0]) / (e.z[n - 1] - e.z[0]) * (n - 1)))); return e.energy_mev[i]; };
  const on = (s) => (s === page.screen ? "on" : ""), full = page.full, m = Object.fromEntries(screens().map((s) => [s, moments(s)]));
  const line = (t, name, u, value, error = "") => el("tr", {}, el("th", { scope: "row" }, Terms.mark(t, name), u && ` ${u}`), ...all.map(([s, v]) => el("td", { className: on(s), textContent: value(s, v) })), el("td", { className: "error", textContent: error }));
  const seen = (f, n) => (s, v) => (v[0] ? digits(f(v, s), n) : "none"), told = (f, n) => (s, v) => (!v[0] ? "none" : !full ? "\u2026" : m[s] ? digits(f(m[s]), n) : "none");
  const within = (k) => (full && !full.at.rough ? `\u00b1${errorOf(k)[0]} %` : "");
  const head = (text) => { const r = el("tr", { className: "from" }, el("th", { colSpan: all.length + 2, scope: "rowgroup" })); r.firstChild.append(...text); return r; };
  const [id, a] = Setting.live.where(b), count = full && Runs.stats(full.at, page.screen)[0];
  $("stats").replaceChildren(el("thead", {}, el("tr", {}, el("th", { textContent: "At screen" }), ...all.map(([s]) => el("th", { scope: "col", className: on(s), textContent: s })), el("th", { className: "error", scope: "col", textContent: `Error at ${page.screen}` }))),
    el("tbody", {}, head([Terms.mark(id, a), `, ${b.screens.YAG1.x.length.toLocaleString("en-US")} macroparticles`]),
      line("rms", "rms x", "mm", seen((v) => v[4], 3), b.at.stats ? within("size") : ""), line("rms", "rms y", "mm", seen((v) => v[5], 3), b.at.stats ? within("size") : ""),
      line("centroid", "centroid x", "mm", seen((v) => v[2], 3)), line("centroid", "centroid y", "mm", seen((v) => v[3], 3)),
      line("energy", "mean energy", "MeV", seen((v, s) => energy(s), 3)), line("charge", "charge", "pC", seen((v) => v[1], 1)), line("macroparticle", "macroparticles", "", seen((v) => v[0], 0))),
    el("tbody", {}, head(full ? [Terms.mark("live", full.at.rough ? "Live, rough" : "Live"), `, ${count.toLocaleString("en-US")} macroparticles at ${page.screen}. The emittance is still being verified.`] : ["Computing emittance and Twiss parameters in your browser"]),
      ...["x", "y"].map((x) => line("emittance", `normalized emittance ${x}`, "mm\u00b7mrad", told((k) => k[x].emit, 2), within("emit"))),
      ...["x", "y"].map((x) => line("twiss", `\u03b2 ${x}`, "m", told((k) => k[x].beta, 1), within("beta"))),
      ...["x", "y"].map((x) => line("twiss", `\u03b1 ${x}`, "", told((k) => k[x].alpha, 2), within("alpha"))),
      ...["x", "y"].map((x) => line("twiss", `\u03b3 ${x}`, "1/m", told((k) => k[x].gamma, 4), within("gamma"))),
      line("length", "bunch length", "ps", told((k) => k.length, 3), within("length")), line("spread", "energy spread", "keV", told((k) => k.spread, 1), within("spread"))));
  where(); graph(); near(); define();
}

const moments = (s) => page.full && page.full.screens[s].x.length > 2 && Moments.of(page.full.screens[s], page.full.at.stats[s][9]);

// The beam at the chosen screen: its picture, drawn as `page.how` says, and phase space
function near() {
  const s = page.screen, b = page.beam.screens[s], p = page.full && page.full.screens[s], m = moments(s), n = b.x.length, count = (v) => v.toLocaleString("en-US");
  document.querySelector("[data-save=particles]").textContent = `Macroparticles at ${s}, CSV`;
  $("near-title").textContent = `The beam at ${s}`;
  $("why").textContent = Spot.why([page.beam.z1, page.beam.z2], d.positions[s], d.elements, (name) => Setting.get(`${name}_K1`) ?? Setting.get(`${name}_current`), s);
  for (const e of $("how").querySelectorAll("[data-how]")) e.setAttribute("aria-pressed", String(e.dataset.how === page.how));
  $("whole").textContent = page.whole ? "Fit to the beam" : "Show the whole screen";
  let reach = 9.5; if (page.whole) for (const v of [b.x, b.y]) for (const a of v) reach = Math.max(reach, 1.04 * Math.abs(a));
  const seen = Spot.draw($("picture"), { x: b.x, y: b.y, how: page.how, same: true, labels: ["x, mm", "y, mm"], ...(page.whole ? { mid: [0, 0], half: [reach, reach] } : {}) });
  for (const [a, c, labels] of SPACES) { const cv = $(`space-${a}`); cv.classList.toggle("late", !p); if (p) Spot.draw(cv, { x: p[a], y: p[c], how: page.how === "density" ? "density" : "dots", labels, ellipse: a !== "t_ps" }); }
  if (!seen || !n) { $("spots-say").textContent = n ? "" : `No macroparticle arrives at ${s}.`; return; }
  const each = Runs.stats(page.beam.at, s)[1] / n * 6.2415, smooth = seen.smooth && `${digits(Math.max(...seen.smooth), 2)} mm`;
  $("spots-say").textContent = [
    { dots: `Each dot is one of ${count(n)} macroparticles and stands for ${digits(each, 1)} million electrons.`, camera: `A camera sees every electron. Here ${count(n)} macroparticles stand for them, so the drawing is smoothed over ${smooth}: the soft edge and the mottles come from that, not from the beam.`, density: `The lines hold 25, 50 (thick), 75 and 95 % (faint) of the electrons. The density of ${count(n)} macroparticles is smoothed over ${smooth}.` }[seen.smooth ? page.how : "dots"],
    `The picture is ${digits(2 * seen.half[0], 1)} mm wide${seen.outside ? `, and ${count(seen.outside)} macroparticle${seen.outside > 1 ? "s lie" : " lies"} outside it` : ""}.`,
    !p ? "Phase space is being computed in your browser." : m ? "In phase space the orange ellipse has the rms size, and its area is \u03c0 times the emittance that is not normalized." : "",
  ].join(" ");
}

// --- files

// The table of numbers at every screen, as rows of a CSV; null while the live part is on its way
function numbersTable() {
  if (!page.full) return null;
  const from = (b) => Setting.live.where(b).filter(Boolean).join(", ").replace(/, sizes within.*/, ""), a = from(page.beam), l = from(page.full), rows = [["quantity", "unit", ...screens(), "from"]], all = screens().map((s) => [Runs.stats(page.beam.at, s), moments(s)]);
  [["macroparticles", ""], ["charge", "pC"], ["centroid_x", "mm"], ["centroid_y", "mm"], ["rms_x", "mm"], ["rms_y", "mm"]].forEach(([n, u], i) => rows.push([n, u, ...all.map(([v]) => (v[0] || i < 2 ? v[i] : "")), a]));
  for (const [n, u, f] of [["mean_energy", "MeV", null], ["macroparticles_live", "", (m) => m.n], ...["x", "y"].flatMap((x) => [[`normalized_emittance_${x}`, "mm mrad", (m) => m[x].emit], [`beta_${x}`, "m", (m) => m[x].beta], [`alpha_${x}`, "", (m) => m[x].alpha], [`gamma_${x}`, "1/m", (m) => m[x].gamma]]), ["bunch_length_rms", "ps", (m) => m.length], ["energy_spread_rms", "keV", (m) => m.spread]]) rows.push([n, u, ...all.map(([, m], i) => (m ? Number((f ? f(m) : page.full.at.stats[screens()[i]][9]).toPrecision(7)) : "")), l]);
  return rows;
}

const save = (name, what, type) => { const u = URL.createObjectURL(new Blob([what], { type })), a = el("a", { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); };

const SAVES = {
  json: () => { const rows = numbersTable(); return rows && ["setting.json", Files.json(page.beam, { numbers: rows.slice(1).map((r) => ({ quantity: r[0], unit: r[1], from: r.at(-1), at: Object.fromEntries(screens().map((s, i) => [s, r[i + 2]])) })) }), "application/json"]; },
  csv: () => ["setting.csv", Files.csv(), "text/csv"],
  yaml: () => ["state.yaml", Files.yaml(), "application/yaml"],
  control: async () => { await Control.open(); return ["for-the-control-room.csv", Control.csv(Setting.values, location.href), "text/csv"]; },
  numbers: () => { const r = numbersTable(); return r && ["numbers.csv", Files.table(r), "text/csv"]; },
  particles: () => page.full && [`macroparticles-${page.screen}.csv`, Files.particles(page.full, page.screen), "text/csv"],
  card: async () => page.full && [`result-${page.screen}.png`, await new Promise((ok) => card().toBlob(ok, "image/png")), "image/png"],
};

// One picture to pass on: the beam, its phase space, the numbers, what was changed, and where it comes from
function card() {
  const W = 1200, H = 750, r = 2, cv = el("canvas", { width: W * r, height: H * r }), c = cv.getContext("2d"), s = page.screen, b = page.beam, v = Runs.stats(b.at, s), m = moments(s), p = page.full.screens[s];
  const write = (t, x, y, size = 22, bold = false, color = "--ink", wide = W - x - 40) => { c.font = `${bold ? 600 : 400} ${size}px Barlow, sans-serif`; c.fillStyle = css(color); c.fillText(t, x, y, wide); };
  c.scale(r, r); c.fillStyle = css("--room"); c.fillRect(0, 0, W, H);
  write(`The beam at ${s}, simulated`, 40, 58, 34, true);
  const n = Setting.changes(), said = n.slice(0, 5).map((k) => { const a = Setting.about(k); return `${a.key}${k === a.key ? "" : " steering"} ${Setting.typed(Setting.get(k))}${a.unit ? ` ${a.unit}` : ""}`; }).join(", ");
  write(n.length ? `${said}${n.length > 5 ? ` and ${n.length - 5} more changes` : ""}; the rest as at the start` : "The start setting, nothing changed", 40, 94);
  const put = (x, o) => { const t = el("canvas"); if (Spot.draw(t, { size: [390, 370], ratio: r, ...o })) c.drawImage(t, x, 116, 390, 370); };
  if (b.screens[s].x.length) put(30, { x: b.screens[s].x, y: b.screens[s].y, how: page.how, same: true, labels: ["x, mm", "y, mm"] });
  if (m) { put(415, { x: p.x, y: p.xp_mrad, how: "dots", ellipse: true, labels: SPACES[0][2] }); put(800, { x: p.t_ps, y: p.k_kev, how: "dots", labels: SPACES[2][2] }); }
  const rows = [["rms x, y", v[0] ? `${digits(v[4], 3)}, ${digits(v[5], 3)} mm` : "none arrives"], ["charge", `${digits(v[1], 1)} pC`], ...(m ? [["mean energy", `${digits(page.full.at.stats[s][9], 2)} MeV`], ["normalized emittance x, y", `${digits(m.x.emit, 2)}, ${digits(m.y.emit, 2)} mm\u00b7mrad`], ["bunch length, rms", `${digits(m.length, 2)} ps`], ["energy spread, rms", `${digits(m.spread, 0)} keV`]] : [])];
  rows.forEach(([a, t], i) => { const x = 40 + (i % 2) * 570, y = 532 + Math.floor(i / 2) * 36; write(a, x, y, 22, false, "--ink-2"); write(t, x + 260, y, 22, true, "--ink", 300); });
  write(`Sizes and picture: ${Setting.live.where(b)[1]}, ${v[0].toLocaleString("en-US")} macroparticles. Emittance, length and spread: live in the browser, ${p.x.length.toLocaleString("en-US")} macroparticles, being verified.`, 40, 654, 18, false, "--ink-2");
  write(`Inside an Electron Beamline: ${location.host}${location.pathname}`, 40, 684, 18, false, "--ink-2"); write("Simulated, unofficial, not run by RadiaSoft or Argonne.", 40, 714, 18, false, "--ink-2");
  return cv;
}

function files() {
  $("to-control")?.addEventListener("click", (e) => { e.currentTarget.search = Setting.write(new URLSearchParams()).toString(); });
  const say = (...t) => $("files-say").replaceChildren(...t);
  for (const b of document.querySelectorAll("[data-save]")) b.addEventListener("click", async () => {
    const f = await SAVES[b.dataset.save]();
    if (!f) { say("The emittance is still being computed for this setting. Press again in a moment."); return; }
    save(...f); say(`Your browser saves ${f[0]}.`);
  });
  const load = async (text) => {
    try {
      const { values, from, left } = Files.read(text); Files.take(values);
      const n = Setting.changes().length; numbers(); filter(); say(`Loaded ${Object.keys(values).length === 1 ? "one value" : `${Object.keys(values).length} values`} from ${from}; ${n || "none"} of them differ${n === 1 ? "s" : ""} from the start. `, left.length ? `Not taken: ${left.slice(0, 4).join(" ")}${left.length > 4 ? ` And ${left.length - 4} more.` : ""}` : "");
      await Setting.go();
    } catch (e) { say(`Nothing was loaded, the setting is as it was. ${e.message}`); }
  };
  $("load").addEventListener("click", () => load($("paste").value));
  $("choose").addEventListener("click", () => $("file").click());
  $("file").addEventListener("change", async () => { const f = $("file").files[0]; $("file").value = ""; if (!f) return; if (f.size > 2e6) { say("This file is larger than 2 MB: it is not a setting."); return; } load(await f.text()); });
}

// What each number is, and how near it was to RF-Track at the chosen screen
function define() {
  const many = Boolean(page.full && page.full.at.many), key = `${page.screen}${many}`;
  if (define.at === key) return;
  define.at = key;
  const says = (k) => { const [a, b] = errorOf(k); return `within ${a} % in 95 of 100 comparisons, ${b} % at worst`; };
  const by = (a, b = a) => `\u27e8${a}${b === a ? "\u00b2" : ` ${b}`}\u27e9`, px = "p<sub>x</sub>", root = (a, b) => `\u221a(${by(a)}${by(b)} \u2212 ${by(a, b)}\u00b2)`;
  $("defined").innerHTML = [
    ["Normalized emittance", `\u03b5<sub>n</sub> = ${root("x", px)} / mc`, `The averages \u27e8 \u27e9 run over every macroparticle that arrives, about their mean: the whole bunch, not a slice or a core of it. This is the definition of openPMD-beamphysics. Compared with RF-Track at ${page.screen}: ${says("emit")}. ${many ? "With SolM at 460 A this tracker gave 4.16 mm\u00b7mrad at YAG7 with 2,000 macroparticles, 3.57 with 10,000 and 3.45 with 20,000." : "Where the beam is focused to a small spot, 2,000 macroparticles give 30 to 40 % too much."}`],
    ["Twiss parameters", `\u03b2 = ${by("x")} / \u03b5, \u03b1 = \u2212${by("x", "x'")} / \u03b5, \u03b3 = ${by("x'")} / \u03b5`, `Here x' is p<sub>x</sub> / p<sub>z</sub>, and \u03b5 = ${root("x", "x'")} is the emittance that is not normalized. \u03b2 was ${says("beta")}; \u03b1, as a part of \u221a(1 + \u03b1\u00b2), ${says("alpha")}; \u03b3 ${says("gamma")}.`],
    ["Bunch length and energy spread", `\u221a${by("t")}, \u221a${by("E")}`, `Rms values about the mean, over the whole bunch. The length was ${says("length")}, the energy spread ${says("spread")}.`],
    ["Error", "\u00b1", `The column has the distance from RF-Track that 95 of 100 comparisons at ${page.screen} stayed within, ${many ? "this tracker with 10,000 macroparticles on a fine grid, RF-Track with 2,000 on the usual one" : "both with 2,000 macroparticles on the same grid"}. Sizes, emittance, length and energy spread were compared at 24 settings with up to 46 knobs changed at once, the Twiss parameters at 131 settings with one knob changed. ${many ? "The fuller run is nearer to those runs in size than the quick one with 2,000, and farther in emittance. That does not say which is nearer to the truth: RF-Track with so few macroparticles is not exact itself, and a finer comparison is still to come." : "RF-Track with so few macroparticles is not exact itself."}`],
  ].map(([n, f, t]) => `<dt>${n} <span class="formula">${f}</span></dt><dd>${t}</dd>`).join("");
}

// Width, height and energy along the line, with the start's width dashed
function graph() {
  const cv = $("graph"), r = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight, c = cv.getContext("2d"), b = page.beam, L = 40, R = 40, T = 24, F = h - 24, end = d.range_m.z2[1];
  cv.width = Math.round(w * r); cv.height = Math.round(h * r); c.setTransform(r, 0, 0, r, 0, 0); Direction.canvas(c, w);
  const X = (z) => L + z / end * (w - L - R), most = Math.max(0.5, ...[b.z1, b.z2].flatMap((z) => [...z.rms_x_mm, ...z.rms_y_mm])), q = nice(most / 4), top = q * Math.ceil(most / q), Y = (v) => F - v / top * (F - T), E = (v) => F - v / 80 * (F - T);
  c.font = "16px Barlow, sans-serif"; c.fillStyle = css("--ink-2"); c.strokeStyle = css("--edge"); c.lineWidth = 1;
  c.textAlign = "right"; for (let v = 0; v <= top + 1e-9; v += q) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(w - R, Y(v)); c.stroke(); c.fillText(String(Number(v.toPrecision(3))), L - 6, Y(v) + 5); }
  c.textAlign = "left"; for (const v of [0, 20, 40, 60, 80]) c.fillText(String(v), w - R + 6, E(v) + 5);
  c.textAlign = "center"; let last = -99; for (const s of screens()) { const x = X(d.positions[s]); c.strokeStyle = css(s === page.screen ? "--ink" : "--edge"); c.beginPath(); c.moveTo(x, T); c.lineTo(x, F); c.stroke(); if (x - last > 44) { c.fillText(s, Math.min(x, w - 22), 15); last = x; } }
  for (let z = 0; z <= 16; z += w < 500 ? 4 : 2) c.fillText(z ? String(z) : "0 m", X(z), h - 5);
  const line = (k, f, color, wide, dash, from = b) => { c.strokeStyle = css(color); c.lineWidth = wide; c.setLineDash(dash); c.beginPath(); for (const z of [from.z1, from.z2]) for (let i = 0; i < z.z.length; i++) c.lineTo(X(z.z[i]), f(z[k][i])); c.stroke(); c.setLineDash([]); };
  line("energy_mev", E, "--copper-lit", 2, []); line("rms_x_mm", Y, "--glow", 2.5, []); line("rms_y_mm", Y, "--pale", 2, [7, 5]);
}
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), q = v / p; return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * p; };

// The setting goes with the address, and to the simulator
function carry() {
  const q = Setting.write(new URLSearchParams()), was = new URLSearchParams(location.search);
  if (page.screen !== "YAG7") q.set("screen", page.screen);
  if (page.how !== "dots") q.set("picture", page.how);
  if (was.has("mode")) q.set("mode", was.get("mode"));
  const t = String(q) ? `?${q}` : "";
  history.replaceState(null, "", t || location.pathname); $("fly").href = `../simulator/${t}`;
}

// `b` is shown; a stored one has no directions and energies, so the same setting is computed live beside it
async function show(b) {
  page.beam = b; page.full = b.at.stats ? b : null; draw();
  if (page.full) return;
  try { await Setting.live.beside((f) => { if (page.beam === b) { page.full = f; draw(); } }); } catch (e) { if (page.beam === b) $("spots-say").textContent = `Emittance and phase space could not be computed in this browser. ${e.message}`; }
}

async function init() {
  try {
    Runs.root = "../"; d = await Runs.open();
    await Terms.open("../", () => $("hint"));
    Setting.open({ many: 10000, changed: numbers, about: tell, working: () => page.beam && where(), beam(b, quick) { show(b); if (!quick) carry(); }, say: (a, b) => $("hint").replaceChildren(el("b", { textContent: `${a} ` }), b) });
    page.start = Runs.find({});
    Setting.read(new URLSearchParams(location.search));
    if (screens().includes(new URLSearchParams(location.search).get("screen"))) page.screen = new URLSearchParams(location.search).get("screen");
    const how = new URLSearchParams(location.search).get("picture"); if (["camera", "density"].includes(how)) page.how = how;
    build(); numbers(); Setting.share($("share")); filter(); await Setting.go();
    if (Setting.read.older) $("hint").replaceChildren(el("b", { textContent: "This link was made with an older live tracker. " }), "Its numbers may have been a little different.");
  } catch (e) { $("where").textContent = `The page could not load its stored results. ${e.message}`; }
}
init();
