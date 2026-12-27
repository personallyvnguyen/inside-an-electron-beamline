// The five small pictures of the first screen, all on one clock: the same beam goes from one to the next.
import { C, clamp, ease, mix, spot, stage, trace, word } from "./draw.js";
import { shot, width } from "./beam.js";
import { find, photograph, picture } from "./camera.js";

const AMPS = [320, 350, 380, 410, 440, 470], STEP = 1.4;

export function five(data) {
  const beams = AMPS.map((a) => shot(data, a)), at = (t) => (t === null ? 2 : Math.floor(t / STEP) % AMPS.length), part = (t) => (t === null ? 1 : (t / STEP) % 1);
  const pictures = beams.map((b, i) => { const p = photograph(b, [-3 + i, 2 - i], 420, 40 + i, 0.3), f = find(p); return { raw: picture(p.raw, 40, 520), clean: picture(f.stages[3], 0, 430), f }; });
  const [take, clean, build, adjust, open] = [...document.querySelectorAll("#five canvas")];

  stage(take, (c, w, h, t) => {
    Direction.canvas(c, w);
    const b = beams[at(t)], k = h / 52, x = 0.52 * w, y = h / 2, light = t === null ? 1 : Math.exp(-2.2 * part(t)) + 0.12, half = b.w.at(-1);
    c.fillStyle = "#4a86ec"; for (const s of [-1, 1]) c.fillRect(0.14 * w, y + s * 0.3 * h - 8, 26, 16);
    c.fillStyle = "rgba(162,236,104,.28)"; c.beginPath(); c.moveTo(0, y - 3); c.lineTo(0.14 * w + 13, y - 16); c.lineTo(x, y - 1.6 * half * k); c.lineTo(x, y + 1.6 * half * k); c.lineTo(0.14 * w + 13, y + 16); c.lineTo(0, y + 3); c.fill();
    c.fillStyle = "rgba(217,230,168,.16)"; c.strokeStyle = C.crystal; c.beginPath(); c.ellipse(x, y, 0.2 * h, 0.4 * h, 0, 0, 7); c.fill(); c.stroke();
    c.save(); c.translate(x, y); c.scale(0.5, 1); spot(c, 0, 0, b.rms * k * 1.4, clamp(light)); c.restore();
    camera(c, w - 24, h - 20, clamp(h / 200, 0.55, 1));
  });
  stage(clean, (c, w, h, t) => {
    const p = pictures[at(t)], f = t === null ? 0.5 : ease(part(t) * 1.6), s = Math.max(w, h), x = (w - s) / 2, y = (h - s) / 2;
    c.drawImage(p.raw, x, y, s, s); c.save(); c.beginPath(); c.rect(0, 0, f * w, h); c.clip(); c.drawImage(p.clean, x, y, s, s); c.restore();
    if (f < 1) { c.fillStyle = C.ink; c.fillRect(f * w - 1, 0, 2, h); }
    const cx = x + s / 2 + (p.f.x / 0.116) * (s / 460), cy = y + s / 2 - (p.f.y / 0.116) * (s / 460);
    if (f > 0.7 || t === null) cross(c, cx, cy, 13);
  });
  stage(build, (c, w, h, t) => {
    Direction.canvas(c, w);
    const y = h / 2, all = data.parts.all.w, X = (z) => 8 + (z / 17.8) * (w - 16), k = (0.17 * h) / 4;
    for (const [, kind, z, wide] of data.elements) if (kind !== "screen" && kind !== "corrector") { c.fillStyle = kind === "cavity" ? C.copper : C[kind]; const n = Math.max(3, X(wide) - 8), tall = kind === "cavity" ? 0.2 * h : 0.26 * h; for (const s of [-1, 1]) c.fillRect(X(z) - n / 2, y + s * (0.24 * h + tall / 2) - tall / 2, n, tall); }
    c.fillStyle = "rgba(162,236,104,.45)"; c.beginPath(); data.z.forEach((z, i) => c.lineTo(X(z), y - k * all[i])); for (let i = all.length - 1; i >= 0; i--) c.lineTo(X(data.z[i]), y + k * all[i]); c.fill();
    if (t !== null) { const z = 17.8 * ((t / 4.2) % 1); spot(c, X(z), y, 6, 1); }
  });
  stage(adjust, (c, w, h, t) => {
    const f = t === null ? 0.7 : ease(((t / 5.6) % 1) * 1.7), q = mix(1600, 2700, f), X = (a) => mix(16, w - 14, (a - 310) / 170), Y = (s) => h - 14 - (s / 9.6) * (h - 26), all = Array.from({ length: 60 }, (_, i) => 310 + (170 * i) / 59);
    trace(c, all.map((a) => [X(a), Y(width(data, a, q))]), C.beam, 3);
    c.fillStyle = C.ink; AMPS.concat(335, 395, 455).forEach((a, i) => { c.beginPath(); c.arc(X(a), Y(width(data, a, 2700) * (1 + 0.04 * Math.sin(9 * i))), 4.5, 0, 7); c.fill(); });
  });
  stage(open, (c, w, h) => {
    const k = h / 9; spot(c, 0.3 * w, 0.46 * h, 1.2 * k, 1); spot(c, 0.74 * w, 0.46 * h, 0.4 * k, 1);
    word(c, "camera", 0.3 * w, h - 9, C.ink, "center", w); word(c, "twin", 0.74 * w, h - 9, C.ink, "center", w);
  }, false);
}

export function cross(c, x, y, r, colour = C.ink) {
  c.strokeStyle = "#000"; c.lineWidth = 5; const draw = () => { c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - 4, y); c.moveTo(x + 4, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y - 4); c.moveTo(x, y + 4); c.lineTo(x, y + r); c.stroke(); };
  draw(); c.strokeStyle = colour; c.lineWidth = 2.5; draw();
}

/** A small camera looking to the left, its middle at (x, y). */
export function camera(c, x, y, size = 1) {
  c.fillStyle = C.steel; c.fillRect(x - 10 * size, y - 11 * size, 32 * size, 22 * size); c.fillStyle = "#c9ced2"; c.fillRect(x - 19 * size, y - 7 * size, 9 * size, 14 * size); c.fillStyle = "#1d3140"; c.fillRect(x - 21 * size, y - 6 * size, 3 * size, 12 * size);
}
