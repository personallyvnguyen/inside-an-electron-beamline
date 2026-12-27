// Step 4: two unknowns, eight made-up measurements, and every pair of values as a map.
import { $, C, few, mix, spot, stage, trace, word } from "./draw.js";
import { width } from "./beam.js";

const AMPS = [325, 345, 365, 385, 405, 425, 445, 465], METER = 1600, HIDDEN = [1.5, 0.98]; // A, pC, [charge, strength]
const ERRORS = [0.03, -0.04, 0.02, 0.05, -0.03, -0.05, 0.04, -0.02], LOW = [0.6, 0.94], HIGH = [2.4, 1.06], ONE = 3, GOOD = 0.055;

export function adjusting(data) {
  const of = (a, p) => width(data, a * p[1], METER * p[0]), seen = AMPS.map((a, i) => of(a, HIDDEN) * (1 + ERRORS[i])), charge = $("charge"), strong = $("strong");
  let p = [1, 1], one = false, tries = [], timer = 0;
  // how far the widths are off, rms, as a part of the measured ones
  const miss = (q, only = one) => { const use = only ? [ONE] : AMPS.keys(); let s = 0, n = 0; for (const i of use) { s += (of(AMPS[i], q) / seen[i] - 1) ** 2; n++; } return Math.sqrt(s / n); };
  const NX = 60, NY = 44, maps = {}, chart = (only) => (maps[only] ||= Array.from({ length: NX * NY }, (_, k) => miss([mix(LOW[0], HIGH[0], (k % NX) / (NX - 1)), mix(LOW[1], HIGH[1], Math.floor(k / NX) / (NY - 1))], only)));

  const again = [stage($("fit"), (c, w, h) => {
    const left = 34, X = (a) => mix(left + 22, w - 26, (a - 325) / 140), base = 0.6 * h, Y = (s) => base - (s / 10) * (base - 26), k = Math.min((X(345) - X(325)) / 26, h / 95);
    for (const s of [0, 2, 4, 6, 8, 10]) { c.fillStyle = C.line; c.fillRect(left, Y(s), w - left - 8, 1); word(c, `${s}`, left - 8, Y(s) + 5, C.dim, "right"); }
    word(c, "width on the fourth screen, mm", left, 15, C.dim);
    trace(c, Array.from({ length: 90 }, (_, i) => { const a = 318 + (154 * i) / 89; return [X(a), Y(of(a, p))]; }), C.beam, 3);
    AMPS.forEach((a, i) => {
      const off = one && i !== ONE; c.globalAlpha = off ? 0.22 : 1; c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(a), Y(seen[i] * 1.05)); c.lineTo(X(a), Y(seen[i] * 0.95)); c.stroke(); c.fillStyle = C.ink; c.beginPath(); c.arc(X(a), Y(seen[i]), 5, 0, 7); c.fill();
      spot(c, X(a), 0.75 * h, seen[i] * k, 1); c.globalAlpha = 1; spot(c, X(a), 0.92 * h, of(a, p) * k, 1); if (w > 430 || i % 2 === 1) word(c, `${a}`, X(a), base + 19, C.dim, "center", w);
    });
    word(c, "photographed", 6, 0.75 * h - 0.066 * h, C.ink); word(c, "simulated", 6, 0.92 * h - 0.066 * h, C.beam); word(c, "amperes", w - 6, base + 36, C.dim, "right", w);
  }, false), stage($("map"), (c, w, h) => {
    const m = chart(one), B = h - 24, L = 24, X = (v) => mix(L, w - 4, (v - LOW[0]) / (HIGH[0] - LOW[0])), Y = (v) => mix(B, 4, (v - LOW[1]) / (HIGH[1] - LOW[1])), a = (w - 4 - L) / NX, b = (B - 4) / NY;
    m.forEach((v, k) => { const f = Math.exp(-v / 0.11); c.fillStyle = `rgb(${Math.round(mix(28, 236, f))},${Math.round(mix(30, 226, f))},${Math.round(mix(36, 200, f))})`; c.fillRect(L + (k % NX) * a, B - (Math.floor(k / NX) + 1) * b, a + 0.6, b + 0.6); });
    if (tries.length > 1) trace(c, tries.map((q) => [X(q[0]), Y(q[1])]), C.solenoid, 1.5); c.fillStyle = C.solenoid; for (const q of tries) { c.beginPath(); c.arc(X(q[0]), Y(q[1]), 2.5, 0, 7); c.fill(); }
    c.lineWidth = 5; c.strokeStyle = "#000"; c.beginPath(); c.arc(X(p[0]), Y(p[1]), 8, 0, 7); c.stroke(); c.lineWidth = 3; c.strokeStyle = C.beam; c.stroke();
    word(c, "more charge →", w - 4, h - 6, C.dim, "right", w); c.save(); c.translate(15, B); c.rotate(-Math.PI / 2); word(c, "stronger magnet →", 0, 0, C.dim); c.restore();
  }, false)];

  function show() {
    const v = miss(p), good = v < GOOD; charge.value = p[0]; strong.value = p[1];
    $("charge-say").textContent = `${few(p[0], 2)} × the meter`; $("strong-say").textContent = `${few(p[1], 3)} × the table`;
    $("fit-say").innerHTML = one ? (v < 0.03 ? `<b>It fits this picture perfectly, and may still be wrong.</b> The bright band shows it: many pairs fit one picture equally well.` : `The simulated spot is ${few(100 * v, 0)} percent off.`)
      : good ? `<b>It fits.</b> ${few(100 * v, 1)} percent off on average, no more than the measuring error. The hidden values were ${HIDDEN[0]} and ${HIDDEN[1]}.` : `The simulated spots are ${few(100 * v, 0)} percent off on average.`;
    if (tries.length && !timer) $("fit-say").innerHTML += ` The computer needed ${tries.length} tries.`;
    $("shots-say").textContent = one ? "One picture leaves a whole band of answers." : "Eight settings narrow the band down to a short bright stretch.";
    for (const a of again) a();
  }
  const stop = () => { clearInterval(timer); timer = 0; };
  for (const [e, i] of [[charge, 0], [strong, 1]]) e.addEventListener("input", () => { stop(); tries = []; p[i] = +e.value; show(); });
  const press = (e) => { if (!e.buttons && e.type !== "pointerdown") return; const b = $("map").getBoundingClientRect(); stop(); tries = []; p = [mix(LOW[0], HIGH[0], Math.min(1, Math.max(0, (e.clientX - b.left - 24) / (b.width - 28)))), mix(HIGH[1], LOW[1], Math.min(1, Math.max(0, (e.clientY - b.top - 4) / (b.height - 28))))]; show(); };
  $("map").addEventListener("pointerdown", press); $("map").addEventListener("pointermove", press);
  $("solve").addEventListener("click", () => { stop(); tries = simplex((q) => miss(q), p); const all = tries; let i = 0; timer = setInterval(() => { i++; tries = all.slice(0, i); p = [...all[i - 1]]; if (i >= all.length) { stop(); p = all.reduce((a, q) => (miss(q) < miss(a) ? q : a)).slice(); } show(); }, 110); });
  $("over").addEventListener("click", () => { stop(); tries = []; p = [1, 1]; show(); });
  for (const [id, yes] of [["all-shots", false], ["one-shot", true]]) $(id).addEventListener("click", () => { stop(); one = yes; tries = []; $("all-shots").setAttribute("aria-pressed", !yes); $("one-shot").setAttribute("aria-pressed", yes); show(); });
  show();
}

/** Every place that the Nelder-Mead method tries from `start` until its triangle is small: three tries, of which the worst is
 * always thrown over the middle of the other two. */
function simplex(f, start) {
  const tried = [], at = (q) => { q = q.map((v, i) => Math.min(HIGH[i], Math.max(LOW[i], v))); tried.push(q); return { q, v: f(q) }; };
  let s = [at(start), at([start[0] + 0.25, start[1]]), at([start[0], start[1] + 0.015])];
  while (tried.length < 70) {
    s.sort((a, b) => a.v - b.v); if (Math.abs(s[2].q[0] - s[0].q[0]) < 0.01 && Math.abs(s[2].q[1] - s[0].q[1]) < 0.001 && s[2].v - s[0].v < 0.002) break;
    const m = [0, 1].map((i) => (s[0].q[i] + s[1].q[i]) / 2), go = (k) => at(m.map((v, i) => v + k * (v - s[2].q[i]))), r = go(1);
    if (r.v < s[0].v) { const e = go(2); s[2] = e.v < r.v ? e : r; } else if (r.v < s[1].v) s[2] = r;
    else { const n = go(r.v < s[2].v ? 0.5 : -0.5); if (n.v < Math.min(r.v, s[2].v)) s[2] = n; else s = [s[0], ...s.slice(1).map((x) => at(x.q.map((v, i) => (v + s[0].q[i]) / 2)))]; }
  }
  return tried;
}
