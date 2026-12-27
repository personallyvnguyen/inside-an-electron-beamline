// Two of the pictures in "How each one thinks": the slices of the quick Pocketbeam as rings (a sketch by its rule), and the
// numbers inside the emulator (its real weights, shared/quick/model.bin).

const $ = (id) => document.getElementById(id), root = new URL("../", import.meta.url), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const SLICE = "0,168,136", ORANGE = "231,102,36", GREY = "139,152,145";
function fit(canvas) {
  const r = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
  const c = canvas.getContext("2d"); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
  return [c, w, h];
}
const seen = (e, on) => new IntersectionObserver((q) => on(q[q.length - 1].isIntersecting)).observe(e);

// --- the slices: r'' = q / r (their own push) - k r (a solenoid), the middle ones with more charge
const N = 12, COILS = [[0.22, 0.31], [0.5, 0.59], [0.78, 0.87]];
const way = Array.from({ length: N }, (_, j) => {
  const x = (j + 0.5) / N * 2 - 1, q = 4 * (1 - 0.6 * x * x), res = [];
  let r = 0.5, p = 0;
  for (let i = 0; i <= 600; i++) { const z = i / 600; res.push(r); p += (q / r - (COILS.some(([a, b]) => z > a && z < b) ? 30 * r : 0)) / 600; r = Math.max(0.05, r + p / 600); }
  return res;
});
function rings(t) {
  const [c, w, h] = fit($("rings")), y = h / 2, k = h * 0.42, long = Math.min(300, w * 0.36), x = (z) => z * w;
  if (!w) return;
  for (const [a, b] of COILS) { c.fillStyle = "#5b93f0"; for (const s of [0, h - 16]) c.fillRect(x(a), s, x(b) - x(a), 16); }
  for (let j = 0; j < N; j++) {
    // the head is the last one, on the right
    const z = t * (1 + long / w) - (1 - (j + 0.5) / N) * long / w;
    if (z < 0 || z > 1) continue;
    const r = way[j][Math.round(z * 600)] * k;
    c.beginPath(); c.ellipse(x(z), y, r * 0.24, r, 0, 0, 7); c.fillStyle = `rgba(${SLICE},.16)`; c.fill(); c.strokeStyle = `rgb(${SLICE})`; c.lineWidth = 2; c.stroke();
  }
}
let on = false, at = 0.42, last = 0;
if (!calm) { seen($("rings"), (v) => { on = v; }); requestAnimationFrame(function go(t) { if (on) { at = (at + Math.min(60, t - last) / 9000) % 1; rings(at); } last = t; requestAnimationFrame(go); }); }

// --- the net: one copy's layers as they are for this solenoid, all other settings at their start
let net = null;
async function load() {
  const [about, bytes] = await Promise.all([fetch(new URL("quick/model.json", root)).then((r) => r.json()), fetch(new URL("quick/model.bin", root)).then((r) => r.arrayBuffer())]);
  let o = 0; const q = new Int16Array(bytes), take = ({ n, scale }) => { const r = Float32Array.from(q.subarray(o, o + n), (v) => v * scale); o += n; return r; };
  return { about, layers: about.members[0].round.map((l) => [take(l.w), take(l.b), l.last]) };
}
function light(amps) {
  const { about, layers } = net, v = { ...about.start, SolM_current: amps };
  let x = about.round.map((k, i) => { const u = i < 2 ? Math.log(v[k]) : v[k]; return 2 * (u - about.lo[i]) / (about.hi[i] - about.lo[i]) - 1; }).concat([0, 0, 0, 0, 0]);
  const all = [x];
  layers.forEach(([w, b, end], n) => {
    const y = Float64Array.from(b, (s, i) => { for (let j = 0; j < x.length; j++) s += w[i * x.length + j] * x[j]; return end ? s : s / (1 + Math.exp(-s)); });
    if (n && !end) for (let i = 0; i < y.length; i++) y[i] += x[i];
    all.push(x = y);
  });
  return all;
}
function draw() {
  const amps = Number($("net-amps").value), [c, w, h] = fit($("net"));
  $("net-say").textContent = `${amps} A`;
  if (!net || !w) return;
  const all = light(amps), small = w < 600, rows = 16, s = Math.min((h - 50) / rows, w / (small ? 44 : 50)), names = small ? ["in", "", "", "", "out"] : ["25 numbers in", "128", "128", "128", "52 numbers out"];
  const cols = all.map((a) => Math.ceil(a.length / rows)), gap = (w - 4 - s * cols.reduce((a, b) => a + b)) / (all.length - 1), y0 = 34;
  let x = 2; c.font = "15px Barlow, sans-serif"; c.fillStyle = "#bac4bd";
  all.forEach((a, n) => {
    const top = Math.max(...a.map(Math.abs)), wide = cols[n] * s;
    if (n) { c.strokeStyle = "rgba(186,196,189,.16)"; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < rows; i += 3) for (let j = 0; j < rows; j += 3) { c.moveTo(x - gap + 3, y0 + (i + 0.5) * s); c.lineTo(x - 3, y0 + (j + 0.5) * s); } c.stroke(); }
    c.fillStyle = "#bac4bd"; c.textAlign = n === all.length - 1 ? "right" : n ? "center" : "left"; c.fillText(names[n], n === all.length - 1 ? x + wide : n ? x + wide / 2 : x, 20);
    a.forEach((v, i) => { c.fillStyle = `rgba(${v > 0 ? ORANGE : GREY},${0.12 + 0.88 * Math.abs(v) / top})`; c.fillRect(x + Math.floor(i / rows) * s, y0 + (i % rows) * s, s - 1.5, s - 1.5); });
    x += wide + gap;
  });
}
$("net-amps").addEventListener("input", draw);
let begun = false;
seen($("net"), (v) => { if (v && !begun) { begun = true; load().then((n) => { net = n; draw(); }, () => { $("net-say").textContent = "The emulator did not load."; }); } });
const both = () => { rings(at); draw(); };
const ERR = [["YAG1", 4.4, 14.3], ["YAG2", 4.9, 16], ["YAG3", 5.8, 23.4], ["YAG4", 6.9, 24.4], ["YAG5", 10.3, 51.8], ["YAG7", 12.5, 57.9]];
function errors() {
  const e = $("net-errors"), w = e.clientWidth; if (!w) return;
  const x = (v) => 60 + v / 60 * (w - 110); e.setAttribute("viewBox", `0 0 ${w} 210`);
  e.innerHTML = [0, 20, 40, 60].map((v) => `<path class="grid" d="M${x(v)} 0V182"/><text x="${x(v)}" y="204" text-anchor="middle">${v} %</text>`).join("") + ERR.map(([n, a, b], i) => `<text x="0" y="${i * 30 + 21}">${n}</text><path class="line of-net" d="M${x(0)} ${i * 30 + 16}H${x(b)}"/><circle class="dot of-net" cx="${x(a)}" cy="${i * 30 + 16}" r="6"/>`).join("");
}
const sized = () => { both(); errors(); };
new ResizeObserver(sized).observe(document.querySelector("main"));
