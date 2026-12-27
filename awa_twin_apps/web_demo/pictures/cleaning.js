// Step 2: a noisy made-up picture. The visitor clicks the spot, then the project's own steps find it.
import { $, C, ease, few, stage, word } from "./draw.js";
import { shot } from "./beam.js";
import { MM, N, dice, find, photograph, picture, px } from "./camera.js";
import { cross } from "./five.js";

export function cleaning(data) {
  const canvas = $("frame"), steps = [...document.querySelectorAll("#phases li")]; let seed = 5, made, mark, guess, at, before, since, timer = 0, side = 1;

  function fresh() {
    clearInterval(timer); const d = dice(seed * 77), angle = 2 * Math.PI * d.one(), far = 4 + 9 * d.one();
    const p = photograph(shot(data, 380 + 40 * d.one()), [far * Math.cos(angle), far * Math.sin(angle)], 120, seed), f = find(p), top = [330, 260, 130, 110];
    made = { ...p, f, pictures: f.stages.map((s, i) => picture(s, i < 2 ? 50 : 0, top[i])) }; mark = [0, 0]; guess = null; at = 0; before = 0; since = -9;
    $("found").textContent = "Your turn: click on the picture."; phase(0);
  }
  const again = stage(canvas, (c, w, h, t) => {
    side = Math.min(w, h); const s = side, x0 = (w - s) / 2, k = s / N, X = (mm) => x0 + px(mm) * k, Y = (mm) => s - px(mm) * k, now = performance.now() / 1000, f = t === null ? 1 : ease((now - since) / 0.9), of = (i) => made.pictures[Math.min(3, i)];
    c.imageSmoothingEnabled = k < 1; c.drawImage(of(before), x0, 0, s, s);
    if (f > 0) { c.save(); c.beginPath(); c.rect(x0, 0, f * s, s); c.clip(); c.drawImage(of(at), x0, 0, s, s); c.restore(); if (f < 1) { c.fillStyle = C.ink; c.fillRect(x0 + f * s - 1, 0, 2, s); } }
    if (guess) { cross(c, X(guess[0]), Y(guess[1]), 15, C.corrector); word(c, "you", X(guess[0]) + 17, Y(guess[1]) - 8, C.corrector, "left", w); } else if (document.activeElement === canvas) cross(c, X(mark[0]), Y(mark[1]), 15, C.corrector);
    if (at === 4) { c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.arc(X(made.f.x), Y(made.f.y), (2 * made.f.rms) / MM * k, 0, 7); c.stroke(); cross(c, X(made.f.x), Y(made.f.y), 11); }
  });
  function phase(i) {
    before = at; at = i; since = performance.now() / 1000; steps.forEach((li, q) => (q === i ? li.setAttribute("aria-current", "step") : li.removeAttribute("aria-current")));
    if (i === 4) {
      const off = (p) => few(Math.hypot(p[0] - made.truth.x, p[1] - made.truth.y), 1), spot = [made.f.x, made.f.y];
      $("found").textContent = `${guess ? `You were ${off(guess)} mm off. ` : ""}The method is ${off(spot)} mm off. It says ${few(made.f.rms, 1)} mm wide; the true width is ${few(made.truth.rms, 1)} mm.`;
    } else if (guess) $("found").textContent = "Your cross stays. Watch what the cleaning leaves.";
    again();
  }
  function play() { clearInterval(timer); let i = 0; phase(0); timer = setInterval(() => { phase(++i); if (i >= 4) clearInterval(timer); }, 1700); }
  canvas.addEventListener("click", (e) => { const b = canvas.getBoundingClientRect(), k = N / side; guess = [((e.clientX - b.left - (b.width - side) / 2) * k - N / 2) * MM, ((side - (e.clientY - b.top)) * k - N / 2) * MM]; play(); });
  canvas.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (d && !guess) { e.preventDefault(); mark = mark.map((v, i) => Math.max(-24, Math.min(24, v + d[i] * (e.shiftKey ? 3 : 1)))); again(); } else if (e.key === "Enter" && !guess) { guess = [...mark]; play(); }
  });
  for (const e of ["focus", "blur"]) canvas.addEventListener(e, again);
  steps.forEach((li, i) => li.firstElementChild.addEventListener("click", () => { clearInterval(timer); phase(i); }));
  $("show-me").addEventListener("click", play); $("another").addEventListener("click", () => { seed++; fresh(); });
  fresh();
}
