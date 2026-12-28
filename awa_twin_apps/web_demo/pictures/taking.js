// Step 1: the magnet, the crystal, two mirrors, the camera, and the logbook that fills up.
import { $, C, clamp, few, mix, spot, stage, trace, word } from "./draw.js";
import { shot } from "./beam.js";
import { camera } from "./five.js";

const SERIES = [320, 340, 360, 380, 400, 420, 440, 460], WIDE = 15; // mm from the middle to the rim of the little pictures

export function taking(data) {
  const amps = $("amps"), log = $("log"); let now = shot(data, +amps.value), flash = -9, busy = 0, clock = 0;
  const pulse = (t) => (t === null ? 1 : clamp(Math.exp(-2.4 * ((t % 1.6) / 1.6 - 0.3)) * ((t % 1.6) / 1.6 > 0.3 ? 1 : 0) + 0.12));

  const again = [stage($("hall"), (c, w, h, t) => {
    Direction.canvas(c, w);
    clock = t ?? clock;
    const small = w < 520, y = 0.47 * h, X = (z) => 14 + (z / 3) * (0.62 * w - 14), k = (0.3 * h) / 14, end = X(2.99), half = now.w.at(-1), u = t === null ? 1 : (t % 1.6) / 1.6;
    // pipe, gun, the main magnet cut open, one cavity
    c.fillStyle = "#0d0f10"; c.fillRect(0, y - 0.34 * h, 0.9 * w, 0.68 * h); c.fillStyle = C.steel; for (const s of [-1, 1]) c.fillRect(0, y + s * 0.34 * h - 2, 0.9 * w, 4);
    c.fillStyle = C.copper; c.fillRect(0, y - 0.2 * h, 12, 0.4 * h);
    for (const s of [-1, 1]) { c.fillStyle = C.solenoid; c.fillRect(X(0.3) - 13, y + s * 0.405 * h - 0.05 * h, 34, 0.1 * h); c.fillStyle = `rgba(74,134,236,${0.1 + ((+amps.value - 300) / 200) * 0.5})`; c.fillRect(X(0.3) - 13, y + (s > 0 ? 0 : -0.34 * h), 34, 0.34 * h); c.fillStyle = C.copper; c.fillRect(X(0.73), y + s * 0.4 * h - 0.035 * h, X(1.65) - X(0.73), 0.07 * h); }
    // the beam as wide as it is computed, and one bunch in it
    c.fillStyle = "rgba(162,236,104,.22)"; c.beginPath(); now.z.forEach((z, i) => c.lineTo(X(z), y - 2 * k * now.w[i])); for (let i = now.z.length - 1; i >= 0; i--) c.lineTo(X(now.z[i]), y + 2 * k * now.w[i]); c.fill();
    if (u < 0.3) { const x = (u / 0.3) * end, i = Math.min(now.w.length - 1, Math.round((u / 0.3) * now.w.length)); c.save(); c.translate(x, y); c.scale(0.35, 1); spot(c, 0, 0, 1.2 * k * now.w[i] + 3, 1); c.restore(); }
    // crystal at 45 degrees on its rod, its light down to two mirrors and into the camera
    const low = (small ? 0.86 : 0.9) * h, far = Math.min(w - 64, end + 0.2 * w), light = pulse(t), lens = 0.62 * h;
    c.strokeStyle = C.steel; c.lineWidth = 5; c.beginPath(); c.moveTo(end + 0.17 * h, 0); c.lineTo(end + 0.17 * h, y - 0.17 * h); c.stroke();
    c.strokeStyle = `rgba(190,240,130,${0.75 * light})`; c.lineWidth = 7; c.beginPath(); c.moveTo(end, y); c.lineTo(end, low); c.lineTo(far, low); c.lineTo(far, lens + 14); c.stroke();
    c.strokeStyle = "#dfe7ea"; c.lineWidth = 4; for (const [x, s] of [[end, 1], [far, -1]]) { c.beginPath(); c.moveTo(x - 15, low - 15 * s); c.lineTo(x + 15, low + 15 * s); c.stroke(); }
    c.save(); c.translate(end, y); c.rotate(Math.PI / 4); c.fillStyle = "rgba(217,230,168,.35)"; c.fillRect(-3, -0.24 * h, 6, 0.48 * h); c.strokeStyle = C.crystal; c.lineWidth = 1.5; c.strokeRect(-3, -0.24 * h, 6, 0.48 * h); c.scale(0.3, 1); spot(c, 0, 0, k * half * 1.4, light); c.restore();
    c.save(); c.translate(far, lens); c.rotate(Math.PI / 2); c.scale(-1, 1); camera(c, 0, 0, 1.25); c.restore();
    if (clock - flash < 0.35) { c.fillStyle = `rgba(255,255,255,${0.7 * (1 - (clock - flash) / 0.35)})`; c.beginPath(); c.arc(far, lens + 12, 20, 0, 7); c.fill(); }
    word(c, "main magnet", X(0.3) - 13, 0.985 * h, C.ink, "left", w); word(c, "crystal", end + 0.17 * h + 10, 17, C.ink, "left", w); word(c, "camera", far, lens - 34, C.ink, "center", w); if (!small) word(c, "cavity", X(1.19), 0.985 * h, C.dim, "center", w);
  }), stage($("glow"), (c, w, h, t) => {
    const r = Math.min(w, h) / 2 - 5; c.fillStyle = "#0c120b"; c.strokeStyle = C.crystal; c.lineWidth = 2; c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.fill(); c.stroke(); c.save(); c.clip();
    dots(c, now, w / 2, h / 2, r / WIDE, 0.35 + 0.65 * pulse(t)); c.restore();
    c.fillStyle = C.ink; c.fillRect(w / 2 - (2.5 * r) / WIDE, h - 24, (5 * r) / WIDE, 2); word(c, "5 mm", w / 2, h - 30, C.ink, "center", w);
  })];

  function turn() {
    now = shot(data, +amps.value); $("amps-say").textContent = `${amps.value} A`; amps.setAttribute("aria-valuetext", `${amps.value} amperes`);
    $("glow-say").textContent = `What the camera sees now: rms width ${few(now.rms, 2)} mm`; for (const a of again) a();
  }
  function shoot() {
    flash = clock; const a = +amps.value, old = [...log.children].find((l) => +l.dataset.a === a); if (old) old.remove();
    const li = document.createElement("li"), p = document.createElement("canvas"); li.dataset.a = a; p.width = p.height = 144;
    const c = p.getContext("2d"); c.fillStyle = "#0c120b"; c.fillRect(0, 0, 144, 144); dots(c, now, 72, 72, 72 / WIDE, 1); p.setAttribute("aria-hidden", "true");
    li.append(p, Object.assign(document.createElement("b"), { textContent: `${a} A` }), Object.assign(document.createElement("span"), { textContent: `${few(now.rms, 2)} mm` }));
    log.insertBefore(li, [...log.children].find((l) => +l.dataset.a > a) || null); if (log.children.length > 8) log.firstChild.remove();
    const all = [...log.children].map((l) => shot(data, +l.dataset.a)), least = all.reduce((q, b, i) => (b.rms < all[q].rms ? i : q), 0);
    $("log-say").textContent = all.length < 3 ? `${all.length} of 8. Each picture is kept with its setting. Without the setting it would be worthless.` : `${all.length} pictures. The spot is narrowest at ${log.children[least].dataset.a} A so far. This list is all that the twin will ever know about the beam.`;
  }
  amps.addEventListener("input", () => { clearInterval(busy); turn(); });
  $("shoot").addEventListener("click", shoot);
  $("series").addEventListener("click", () => { clearInterval(busy); log.replaceChildren(); let i = 0; const next = () => { if (i >= SERIES.length) return clearInterval(busy); amps.value = SERIES[i++]; turn(); shoot(); }; next(); busy = setInterval(next, 700); });
  turn();
}

/** The beam's macroparticles as a glow, `k` pixels a millimetre. */
function dots(c, b, x, y, k, light) {
  c.save(); c.globalCompositeOperation = "lighter"; const r = Math.max(2.5, 0.32 * b.rms * k), g = (0.034 + 0.1 / (1 + b.rms * b.rms)) * light;
  const one = document.createElement("canvas"); one.width = one.height = Math.ceil(5.4 * r); spot(one.getContext("2d"), 2.7 * r, 2.7 * r, r, 1); c.globalAlpha = g;
  for (let i = 0; i < b.x.length; i++) c.drawImage(one, x + b.x[i] * k - 2.7 * r, y - b.y[i] * k - 2.7 * r);
  c.restore();
}
