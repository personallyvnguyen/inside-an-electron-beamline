// The same beam in all simulators (section "beside"): Pocketbeam, quick, the emulator and Pocketbeam compute in the page as the
// slider moves; RF-Track's are stored runs (rftrack.json, made from the stored runs of the simulator).

const $ = (id) => document.getElementById(id), root = new URL("../", import.meta.url);
const KNOB = "SolM_current", LOW = 280, HIGH = 490, START = 399.20458984375, AT = "YAG4";
const NAMES = { fast: "Pocketbeam, quick", quick: "Pocketbeam, coarse", fine: "Pocketbeam, fine", net: "Emulator", rf: "RF-Track" };
const slider = $("amps"), rows = Object.fromEntries([...document.querySelectorAll("[data-sim]")].map((e) => [e.dataset.sim, e]));
const now = {}, curve = { fast: [], net: [], quick: [], fine: [], rf: [] };
let sims = {}, live = null, rf = null, what = "size", timer = 0, wide = 0;
// the slider's own number of the start setting is 399
const amps = () => (Number(slider.value) === 399 ? START : Number(slider.value));
// the pictures are black in the light mode too
const color = (k) => ({ fast: "#3fd6b8", net: "#e76624", rf: "#e9ede8" }[k] || "#00a888");

function fit(canvas) {
  const r = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
  const c = canvas.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
  return [c, w, h];
}

function spot(k) {
  const b = now[k], [c, w, h] = fit(rows[k].querySelector("canvas"));
  if (!b || !wide) return;
  const s = w / wide;
  c.fillStyle = c.strokeStyle = color(k);
  if (b.dots) { c.globalAlpha = 0.8; const n = Math.min(b.dots.length / 2, 700); for (let i = 0; i < n; i++) c.fillRect(w / 2 + b.dots[2 * i] * s - 0.7, h / 2 - b.dots[2 * i + 1] * s - 0.7, 1.4, 1.4); c.globalAlpha = 1; return; }
  // these two know the size only: a disk with that rms size has twice it as its radius
  c.beginPath(); c.ellipse(w / 2, h / 2, 2 * b.size * s, 2 * (b.sizeY ?? b.size) * s, 0, 0, 7); c.globalAlpha = 0.3; c.fill(); c.globalAlpha = 1; c.lineWidth = 1.5; c.stroke();
}

function show(k) {
  const b = now[k], r = rows[k];
  r.classList.toggle("old", Boolean(b?.old));
  r.querySelector("[data-size]").textContent = b ? `${b.size.toFixed(2)} mm` : "\u00a0";
  r.querySelector("[data-emit]").textContent = b ? `${b.emit.toFixed(1)} mm mrad` : "\u00a0";
  spot(k);
}

function all() {
  const near = now.quick && !now.quick.old ? now.quick.size : now.fast?.size;
  if (near) wide = Math.max(2, 5.2 * near);
  for (const k of Object.keys(rows)) show(k);
  const i = rf ? nearest() : 0, exact = rf && Math.abs(rf[KNOB][i] - amps()) < 0.5;
  $("sims-say").textContent = `Each picture is ${wide.toFixed(0)} mm wide. The quick Pocketbeam and the emulator give sizes only, drawn as a disk.${exact || !rf ? "" : ` RF-Track shows its nearest stored run, at ${rf[KNOB][i].toFixed(0)} A.`}${now.net?.unsure ? " The emulator says of itself that it is unsure here." : ""}`;
  draw();
}

const nearest = () => rf[KNOB].reduce((a, v, i, q) => (Math.abs(v - amps()) < Math.abs(q[a] - amps()) ? i : a), 0);
const fast = (v) => { const s = sims.fast({ [KNOB]: v }).screens[AT]; return { size: s.sx, sizeY: s.sy, emit: s.ex }; };
const net = (v) => { const q = sims.net({ [KNOB]: v }), s = q.screens[AT]; return { size: s.size_x_mm, sizeY: s.size_y_mm, emit: s.emittance_x, unsure: q.unsure }; };

function track(v, particles, grid, worker) {
  const p = live.run({ [KNOB]: v }, { particles, grid, worker });
  const q = p.then((r) => { const s = r.screens[AT], d = new Float32Array(2 * s.x.length); for (let i = 0; i < s.x.length; i++) { d[2 * i] = s.x[i]; d[2 * i + 1] = s.y[i]; } return { size: r.stats[AT].rms_x_mm, emit: r.stats[AT].emit_x_um, dots: d }; });
  q.cancel = () => p.cancel();
  return q;
}

const running = {};
function ask(k, particles, grid, worker) {
  running[k]?.cancel();
  const v = amps(), job = running[k] = track(v, particles, grid, worker);
  job.then((b) => { now[k] = b; keep(k, v, b); all(); }, (e) => { if (e.name !== "AbortError") $("sims-say").textContent = `Pocketbeam did not run here: ${e.message}`; });
}
function keep(k, v, b) { const c = curve[k]; if (!c.some((q) => q[0] === v)) { c.push([v, b.size, b.emit]); c.sort((a, d) => a[0] - d[0]); } }

function move() {
  const v = amps();
  $("amps-say").textContent = `${v.toFixed(0)} A`;
  if (sims.fast) now.fast = fast(v);
  if (sims.net) now.net = net(v);
  if (rf) { const i = nearest(); now.rf = { size: rf.size_mm[i], emit: rf.emittance[i], dots: rf.dots[i].map((x) => x / 100), old: Math.abs(rf[KNOB][i] - v) >= 0.5 }; }
  for (const k of ["quick", "fine"]) if (now[k]) now[k].old = true;
  if (live) { ask("quick", 2000, 1, 0); clearTimeout(timer); running.fine?.cancel(); timer = setTimeout(() => ask("fine", 10000, 2, 1), 300); }
  all();
}

// --- the curves over the solenoid
const X0 = 46, NS = "http://www.w3.org/2000/svg";
let box = [1040, 360];
const px = (v) => X0 + (v - LOW) / (HIGH - LOW) * (box[0] - X0 - 16), top = () => (what === "size" ? 10 : 12), py = (y) => box[1] - 34 - y / top() * (box[1] - 52);
function draw() {
  const svg = $("curves"), j = what === "size" ? 1 : 2, w = svg.clientWidth || 1040; box = [w, w < 600 ? 300 : 360]; svg.setAttribute("viewBox", `0 0 ${box[0]} ${box[1]}`);
  let s = "";
  for (let y = 0; y <= top(); y += 2) s += `<path class="grid" d="M${X0} ${py(y)}H${box[0] - 16}"/><text x="${X0 - 8}" y="${py(y) + 5}" text-anchor="end">${y}</text>`;
  for (let v = 300; v <= 480; v += w < 600 ? 60 : 30) s += `<text x="${px(v)}" y="${box[1] - 10}" text-anchor="middle">${v} A</text>`;
  s += `<path class="now" d="M${px(amps())} 8V${box[1] - 34}"/>`;
  for (const k of ["net", "fast"]) if (curve[k].length) s += `<path class="line of-${k}" d="M${curve[k].map((q) => `${px(q[0]).toFixed(1)} ${py(q[j]).toFixed(1)}`).join("L")}"/>`;
  for (const [k, r] of [["quick", 4.5], ["fine", 5]]) for (const q of curve[k]) s += `<circle class="dot of-${k}" cx="${px(q[0]).toFixed(1)}" cy="${py(q[j]).toFixed(1)}" r="${r}"/>`;
  for (const q of curve.rf) s += `<rect class="dot of-rf" x="${px(q[0]) - 5}" y="${py(q[j]) - 5}" width="10" height="10" transform="rotate(45 ${px(q[0])} ${py(q[j])})"/>`;
  const keys = [["fast", "line"], ["quick", "dot"], ["fine", "dot"], ["net", "line"], ["rf", "dot"]], x = w < 600 ? X0 + 12 : box[0] - 210;
  keys.forEach(([k, m], i) => { const y = (w < 600 ? py(top()) + 8 : 18) + i * 21; if (w < 600) return; s += m === "line" ? `<path class="line of-${k}" d="M${x} ${y}h20"/>` : k === "rf" ? `<rect class="dot of-rf" x="${x + 5}" y="${y - 5}" width="10" height="10" transform="rotate(45 ${x + 10} ${y})"/>` : `<circle class="dot of-${k}" cx="${x + 10}" cy="${y}" r="5"/>`; s += `<text class="key" x="${x + 30}" y="${y + 5}">${NAMES[k]}</text>`; });
  svg.innerHTML = s;
}
function read(v) {
  const j = what === "size" ? 1 : 2, unit = what === "size" ? "mm" : "mm mrad", say = [];
  for (const k of Object.keys(NAMES)) { const q = curve[k].reduce((a, c) => (!a || Math.abs(c[0] - v) < Math.abs(a[0] - v) ? c : a), null); if (q && Math.abs(q[0] - v) < 6) say.push(`${NAMES[k]} ${q[j].toFixed(what === "size" ? 2 : 1)}`); }
  $("curves-say").textContent = v === null || !say.length ? rest() : `Near ${v.toFixed(0)} A, in ${unit}: ${say.join("; ")}.`;
}
const rest = () => `${what === "size" ? "The rms size at YAG4, in mm." : "The normalized rms emittance at YAG4, in mm mrad."} Point at the chart to read it; press it to set the solenoid.`;
const from = (e) => { const r = $("curves").getBoundingClientRect(); return Math.min(HIGH, Math.max(LOW, LOW + ((e.clientX - r.left) / r.width * box[0] - X0) / (box[0] - X0 - 16) * (HIGH - LOW))); };
$("curves").addEventListener("pointermove", (e) => read(from(e)));
$("curves").addEventListener("pointerleave", () => { $("curves-say").textContent = rest(); });
$("curves").addEventListener("click", (e) => { slider.value = Math.round(from(e)); move(); });
for (const b of $("curve-of").children) b.addEventListener("click", () => { what = b.dataset.of; for (const a of $("curve-of").children) a.setAttribute("aria-pressed", a === b); $("curves-say").textContent = rest(); draw(); });
$("curves-say").textContent = rest();

async function start() {
  const get = (f) => f.catch((e) => { console.warn(e); return null; });
  const [a, b, c, d] = await Promise.all([get(import(new URL("live/fast/fast.js", root)).then((m) => m.load())), get(import(new URL("quick/quick.js", root)).then((m) => m.load(new URL("quick/", root)))), get(import(new URL("live/live.js", root))), get(fetch(new URL("rftrack.json", import.meta.url)).then((r) => r.json()))]);
  sims = { fast: a, net: b }; live = c; rf = d;
  if (rf) curve.rf = rf[KNOB].map((v, i) => [v, rf.size_mm[i], rf.emittance[i]]);
  for (let v = LOW; v <= HIGH; v += 3) { if (a) { const q = fast(v); curve.fast.push([v, q.size, q.emit]); } if (b) { const q = net(v); curve.net.push([v, q.size, q.emit]); } }
  slider.addEventListener("input", move);
  move();
  // Pocketbeam's points along the curve, one after another in a worker of their own, once the rest stands
  if (live) for (let v = LOW; v <= HIGH; v += 15) { try { keep("quick", v, await track(v, 2000, 1, 2)); draw(); } catch { break; } }
}
// --- what is inside each: one at a time, each with an address of its own (#emulator)
function open(id, go) {
  for (const r of Object.values(rows)) { const on = r.id === id; r.querySelector(".inside").hidden = !on; const b = r.querySelector(".open"); b.setAttribute("aria-expanded", on); b.textContent = on ? "Close" : "Look inside"; }
  if (go) $(id)?.scrollIntoView({ block: "start" });
}
for (const r of Object.values(rows)) r.querySelector(".open").addEventListener("click", (e) => {
  const on = e.target.getAttribute("aria-expanded") === "true"; open(on ? null : r.id, !on);
  history.replaceState(null, "", on ? location.pathname + location.search : `#${r.id}`);
});
// a link to one of them, or to something that stands inside one or in closed details
const come = () => { const e = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); if (!e) return; const r = e.closest("[data-sim]"); if (r) open(r.id, e === r); for (let d = e.closest("details"); d; d = d.parentElement.closest("details")) d.open = true; if (e !== r) e.scrollIntoView(); };
addEventListener("hashchange", come); come();
new ResizeObserver(all).observe($("beside"));
document.addEventListener("mode", all);
const eye = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { eye.disconnect(); start(); } }, { rootMargin: "400px" });
eye.observe($("beside"));
