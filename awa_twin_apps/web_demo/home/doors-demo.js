// The front page's first door: one coil of the real machine to turn, SolM from 360 to 500 A, and the spot it makes at the last
// screen. Everything comes from 57 runs of Pocketbeam kept in door-simulator.pack (32 kB, fetched when the door comes near):
// 1,400 electrons at the end as a sum of 14 shapes, each with a strength for every current; the width there and along the pipe.
// Until somebody touches the slider it turns slowly by itself, as the films of the other doors do, and stands when they stand.
import { Eye } from "./simulator/eye.js";

const door = document.querySelector(".door.demo"), $ = (s) => door.querySelector(s), slider = $("input"), says = $("output"), word = $(".demo-turn b"), words = [...door.querySelectorAll(".demo-words span")], size = $("figcaption b"), pipe = $(".demo-pipe"), way = $("a");
const eye = new Eye($("figure canvas")), hall = document.getElementById("film"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const HALF = 12, MIDDLE = 437, SWING = 48, ROUND = 11000; // mm from the middle of the screen to its edge; A; ms there and back
let data = null, seen = false, touched = false, drawn = null;

async function load() {
  const r = await fetch("door-simulator.pack");
  if (!r.ok) throw new Error(`the small demo did not load (${r.status})`);
  const b = await r.arrayBuffer(), packed = new DataView(b).getUint16(0) === 0x1f8b;
  const all = packed ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b, long = new DataView(all).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, long))), q = new Uint8Array(all, 4 + long), n = h.n * h.shapes, shapes = new Float32Array(n);
  for (let i = 0; i < n; i++) shapes[i] = ((q[i] | (q[n + i] << 8)) << 16 >> 16) * h.steps[Math.floor(i / h.n)];
  return { ...h, form: shapes };
}
// The row of a table of `wide` numbers a current, between the two currents beside `v`
function row(table, wide, v, from = 0) {
  const [lo, step, count] = data.at, x = Math.min(count - 1.001, Math.max(0, (v - lo) / step)), i = Math.floor(x), t = x - i, a = from + i * wide;
  return Float32Array.from({ length: wide }, (_, k) => table[a + k] * (1 - t) + table[a + wide + k] * t);
}
function spot(v) {
  const { n, shapes, form, strengths, at } = data;
  return ["x", "y"].map((_, c) => {
    const s = row(strengths, shapes, v, c * at[2] * shapes), o = new Float32Array(n);
    for (let k = 0, j = 0; k < shapes; k++) for (let i = 0; i < n; i++) o[i] += s[k] * form[j++];
    return o;
  });
}
const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const text = (v) => (v < data.right[0] ? 0 : v > data.right[1] ? 2 : 1);

function draw(v) {
  drawn = v;
  const [x, y] = spot(v), which = text(v), width = row(data.width, 1, v)[0];
  eye.draw({ x, y }, { half: HALF, marks: false });
  put(says, `${Math.round(v)} A`);
  put(word, words[which].textContent);
  put(size, `${width.toFixed(1)} mm`);
  words.forEach((w, i) => w.classList.toggle("is", i === which));
  along(row(data.line, data.z.length, v));
}
// The beam in the pipe, as wide as it is there (two rms to each side), in the scale of the picture
function along(rms) {
  const k = Math.min(2, devicePixelRatio || 1), w = Math.round(pipe.clientWidth * k), h = Math.round(pipe.clientHeight * k), g = pipe.getContext("2d"), P = data.pipe, up = [], down = [];
  if (!w) return;
  if (pipe.width !== w || pipe.height !== h) { pipe.width = w; pipe.height = h; }
  g.clearRect(0, 0, w, h);
  data.z.forEach((z, i) => {
    let j = 0;
    while (j < P.length - 2 && P[j + 1][0] < z) j++;
    const [a, b] = [P[j], P[j + 1]], t = (z - a[0]) / (b[0] - a[0]), at = (c) => a[c] + (b[c] - a[c]) * t, x = at(1) * w, y = at(2) * h, r = 2 * rms[i] * at(3) * w;
    if (x < w * 1.1) { up.push([x, y - r]); down.unshift([x, y + r]); }
  });
  for (const [part, light] of [[1, 0.42], [0.55, 0.5]]) {
    g.beginPath();
    up.forEach(([x, y], i) => { const m = (y + down[down.length - 1 - i][1]) / 2; g.lineTo(x, m + (y - m) * part); });
    down.forEach(([x, y], i) => { const m = (y + up[up.length - 1 - i][1]) / 2; g.lineTo(x, m + (y - m) * part); });
    g.closePath();
    g.fillStyle = `rgba(156, 255, 108, ${light})`;
    g.fill();
  }
}

// --- by itself, until it is touched

const turns = () => data && seen && !touched && !calm.matches && !hall?.classList.contains("stands") && !navigator.connection?.saveData;
let phase = -0.15, last = 0, frame = 0;
function turn(now) {
  frame = 0;
  if (!turns()) { last = 0; return; }
  phase += last ? Math.min(100, now - last) / ROUND : 0;
  last = now;
  const v = MIDDLE + SWING * Math.sin(2 * Math.PI * phase);
  slider.value = v;
  draw(v);
  go();
}
function go() { if (!frame && turns()) frame = requestAnimationFrame(turn); }
function touch() {
  if (touched || !data) return;
  touched = true;
  tell();
}
function tell() {
  const v = Number(slider.value);
  slider.setAttribute("aria-valuetext", `${v} ampere, ${words[text(v)].textContent}`);
  way.href = way.href.replace(/\?.*|$/, `?way=watch&hold=SolM_current&SolM_current=${v}`);
}
// A finger that came down on the slider only to scroll the page changes nothing
let before = null;
slider.addEventListener("pointerdown", () => { before = { touched, v: slider.value, href: way.href }; });
slider.addEventListener("pointercancel", () => {
  if (!before) return;
  ({ touched } = before);
  slider.value = before.v;
  way.href = before.href;
  if (data) draw(Number(before.v));
  before = null;
  go();
});
for (const w of ["pointerdown", "focus", "keydown"]) slider.addEventListener(w, touch);
slider.addEventListener("input", () => { touch(); draw(Number(slider.value)); tell(); });

new IntersectionObserver((list, me) => {
  if (!list.some((e) => e.isIntersecting)) return;
  me.disconnect();
  door.classList.add("near");
  load().then((d) => {
    data = d;
    const [lo, step, count] = d.at, hi = lo + step * (count - 1);
    words[1].style.left = `${((d.right[0] + d.right[1]) / 2 - lo) / (hi - lo) * 100}%`;
    slider.disabled = false;
    draw(Number(slider.value));
    door.classList.add("on");
    go();
  }).catch((e) => console.warn(e.message));
}, { rootMargin: "600px" }).observe(door);
new IntersectionObserver((list) => { seen = list.at(-1).isIntersecting; go(); }, { threshold: 0.35 }).observe(door);
new ResizeObserver(() => { if (data) draw(drawn); }).observe(door);
calm.addEventListener("change", go);
if (hall) new MutationObserver(go).observe(hall, { attributeFilter: ["class"] });
