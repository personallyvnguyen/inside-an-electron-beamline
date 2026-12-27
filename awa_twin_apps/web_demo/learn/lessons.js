"use strict";

// "Why it works": one drawing a lesson, with one control. Sketches, but the law in each is the real one.

const LESSONS = {
  // E = h f - W: a packet of light of `v`/100 eV on a plate whose exit fee is 3.5 eV
  gun() {
    const k = control("photon", (v) => `${(v / 100).toFixed(2)} eV, ${v < 165 ? "infrared" : v < 200 ? "red" : v < 210 ? "orange" : v < 218 ? "yellow" : v < 250 ? "green" : v < 276 ? "blue" : v < 311 ? "violet" : "ultraviolet"}`);
    act($("toy-gun"), (t) => {
      if (k.free) k.set(325 + 225 * Math.sin(t * 0.5 - 1.2));
      const { c, w, h } = size($("toy-gun")), E = k.input.valueAsNumber / 100, W = 3.5, y = h * 0.42, X = w * 0.2, u = (t % 3) / 3, hue = E < 1.65 ? "#7a1f1f" : E < 2 ? "#ff4a3a" : E < 2.18 ? "#ffb02e" : E < 2.5 ? "#59e05a" : E < 2.76 ? "#4d8dff" : E < 3.11 ? "#9a5cff" : "#c9b6ff";
      c.fillStyle = "#050706"; c.fillRect(X, 0, w - X, h * 0.8); c.fillStyle = shade(c, 0, h * 0.8, "#e6eaec", "#8b9196", "#565c60"); c.fillRect(0, 0, X, h * 0.8);
      for (let i = 0; i < 34; i++) { const a = i * 2.4, x = 14 + hash(i) * (X - 30), q = 14 + hash(i + 50) * (h * 0.8 - 40); if (i === 7 && u > 0.4 && E > W) continue; electron(c, x + 4 * Math.sin(t * 2 + a), q + 4 * Math.cos(t * 1.7 + a), 3.6); }
      // the packet comes as a short wave, the shorter the richer
      const f = Math.min(1, u / 0.4), x0 = w - (w - X) * f, y0 = y - (h * 0.34) * (1 - f), n = 60, L = 86;
      if (u < 0.42) { c.strokeStyle = hue; c.lineWidth = 3.5; c.beginPath(); for (let i = 0; i <= n; i++) { const s = i / n * L, q = 12 * Math.sin(s * E * 0.22) * Math.sin(Math.PI * i / n); c.lineTo(x0 + s, y0 - s * (h * 0.34) / (w - X) + q); } c.stroke(); }
      if (u > 0.4) { const g = (u - 0.4) / 0.6; if (E > W) electron(c, X + (w - X) * g * (0.12 + 0.95 * Math.sqrt((E - W) / 2.5)), y + 24 * g, 8); else { c.globalAlpha = 1 - g; dot(c, X - 6, y, 10 + 16 * g, hue); c.globalAlpha = 1; } }
      text(c, "metal", 12, h * 0.8 - 12, { px: 17, bold: true, color: "#15191c" }); text(c, E > W ? `it leaves with ${(E - W).toFixed(2)} eV to spare` : "not enough: nothing comes out", X + 16, h * 0.8 - 14, { px: 18, bold: true, color: "#fff" });
      const s = (v) => 4 + v / 6.2 * (w - 8), Y = h * 0.9; c.fillStyle = css("--slot"); c.fillRect(4, Y - 5, w - 8, 10); c.fillStyle = hue; c.fillRect(4, Y - 5, s(E) - 4, 10); path(c, [[s(W), Y - 16], [s(W), Y + 9]], css("--ink"), 3); text(c, "exit fee 3.5 eV", s(W) - 8, Y + 27, { px: 16, align: "right" }); path(c, [[s(4.73), Y - 12], [s(4.73), Y + 9]], css("--ink-2"), 2); text(c, "the laser here", s(4.73), Y + 27, { px: 16, color: css("--ink-2"), align: "center" });
    });
  },
  // two electrons side by side at the energy T: the electric push F0, the magnetic pull b^2 F0, 1/g^2 of F0 left
  charge() {
    const T = (v) => 0.001 * (44600 / 1) ** (v / 100), k = control("speed", (v) => { const x = T(v); return x < 0.1 ? `${num(x * 1000)} keV` : `${num(x, x < 10 ? 1 : 0)} MeV`; });
    act($("toy-charge"), (t) => {
      if (k.free) k.set(50 - 50 * Math.cos(t * 0.4));
      const { c, w, h } = size($("toy-charge")), g = 1 + T(k.v) / 0.51099895, b2 = 1 - 1 / g ** 2, x = w * 0.42, y = h * 0.4, F = h * 0.24, r = h * 0.36;
      tube(c, 0, w, y, r); for (let i = 0; i < 18; i++) { const l = 12 + 60 * Math.sqrt(b2), q = ((i * 131 - t * 420 * Math.sqrt(b2)) % (w + 80) + w + 80) % (w + 80) - 80; path(c, [[q, y - r + 14 + (i * 37) % (2 * r - 28)], [q + l, y - r + 14 + (i * 37) % (2 * r - 28)]], "rgba(160,180,190,.22)", 2); }
      for (const s of [-1, 1]) { const q = y + s * 26; arrow(c, x - 13, q, x - 13, q + s * F * 0.8, "#a2ec68", 5); arrow(c, x + 13, q + s * F * 0.8 * b2, x + 13, q, "#7fb0ff", 5); electron(c, x, q, 13); }
      text(c, "push apart", x - 30, y - 26 - F * 0.45, { px: 17, bold: true, align: "right", color: "#a2ec68" }); if (b2 > 0.05) text(c, "pull of the moving charges", x + 30, y - 26 - F * 0.45, { px: 17, bold: true, color: "#9cc2ff" });
      const Y = h * 0.86; text(c, `left of the push: ${1 / g ** 2 > 0.01 ? `${num(100 / g ** 2, 1 / g ** 2 < 0.1 ? 1 : 0)} of 100` : `1 part in ${num(g * g).replace(/\B(?=(\d{3})+$)/, ",")}`}`, 0, Y - 4, { px: 20, bold: true });
      c.fillStyle = css("--slot"); c.fillRect(0, Y + 8, w, 12); c.fillStyle = css("--glow"); c.fillRect(0, Y + 8, Math.max(2, w / g ** 2), 12);
    });
  },
  // a solenoid seen along the pipe: in the frame that turns with a (its angle grows with B) the way is r cos a
  solenoid() {
    const k = control("coil", (v) => `${v}%`);
    act($("toy-solenoid"), (t) => {
      if (k.free) k.set(50 + 48 * Math.sin(t * 0.45));
      const { c, w, h } = size($("toy-solenoid")), a = k.v / 100 * 1.25, R = Math.min(h * 0.38, w * 0.3), X = Math.min(w * 0.42, R * 1.5), Y = h * 0.5, u = Math.min(1, (t % 3.4) / 2.4);
      for (let i = 0; i < 4; i++) { c.strokeStyle = shade(c, Y - R, Y + R, "#7fb0ff", "#2f62c4", "#1b3c80"); c.globalAlpha = 0.3 + 0.7 * k.v / 100; c.lineWidth = R * 0.07; c.beginPath(); c.arc(X, Y, R * (1.06 + i * 0.085), 0, TAU); c.stroke(); } c.globalAlpha = 1;
      dot(c, X, Y, R * 1.01, "#050706"); path(c, [[X - 6, Y], [X + 6, Y]], "rgba(255,255,255,.5)", 1.5); path(c, [[X, Y - 6], [X, Y + 6]], "rgba(255,255,255,.5)", 1.5);
      for (const [n, r0] of [[8, 0.86], [6, 0.45]]) for (let i = 0; i < n; i++) { const p0 = i * TAU / n, at = (f) => { const q = p0 + a * f, r = r0 * R * Math.cos(a * f); return [X + r * Math.cos(q), Y + r * Math.sin(q)]; }; path(c, Array.from({ length: 21 }, (_, j) => at(j / 20 * u)), "rgba(140,230,90,.75)", 2.5); dot(c, ...at(0), 3, "rgba(255,255,255,.45)"); c.globalCompositeOperation = "lighter"; electron(c, ...at(u), 6); c.globalCompositeOperation = "source-over"; }
      const x = X + R * 1.42 + 18, W = w - x - 4, H = h * 0.62, y = h * 0.8; if (W > 90) { path(c, [[x, y - H], [x, y], [x + W, y]], css("--edge"), 2); path(c, Array.from({ length: 31 }, (_, i) => [x + i / 30 * W, y - (i / 30) ** 2 * H]), css("--solenoid"), 3); dot(c, x + k.v / 100 * W, y - (k.v / 100) ** 2 * H, 8, css("--ink")); text(c, "squeeze", x + 8, y - H + 10, { px: 17, bold: true }); text(c, "current", x + W, y + 24, { px: 17, align: "right", color: css("--ink-2") }); }
    });
  },
  // F = q v x B for an electron flying to the right through a field out of the page (dots) or into it (crosses)
  steering() {
    const k = control("field", (v) => (Math.abs(v) < 2 ? "off" : v > 0 ? "towards you" : "away from you"));
    act($("toy-steering"), (t) => {
      if (k.free) k.set(88 * Math.sin(t * 0.55));
      const { c, w, h } = size($("toy-steering")), b = k.v / 100, y = h * 0.5, x0 = w * 0.3, x1 = w * 0.62, r = h * 0.42;
      c.fillStyle = "#050706"; c.fillRect(0, y - r, w, 2 * r); c.fillStyle = "rgba(236,186,42,.13)"; c.fillRect(x0, y - r, x1 - x0, 2 * r);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = x0 + (i + 0.5) * (x1 - x0) / 6, q = y - r + (j + 0.5) * r / 3, s = 9 * Math.abs(b); if (s < 0.4) continue; c.strokeStyle = "#ecba2a"; c.lineWidth = 2; if (b > 0) { c.beginPath(); c.arc(x, q, s, 0, TAU); c.stroke(); dot(c, x, q, s * 0.35, "#ecba2a"); } else { path(c, [[x - s * 0.7, q - s * 0.7], [x + s * 0.7, q + s * 0.7]], "#ecba2a", 2); path(c, [[x - s * 0.7, q + s * 0.7], [x + s * 0.7, q - s * 0.7]], "#ecba2a", 2); } }
      // a circle of radius L / sin a in the field, straight after it; out of the page bends an electron up
      const A = b * 0.62, L = x1 - x0, at = (x) => { if (x < x0) return [y, 0]; if (Math.abs(A) < 1e-3) return [y, 0]; const R = L / Math.sin(A), q = Math.asin(Math.min(1, Math.max(-1, (Math.min(x, x1) - x0) / R))); return [y - R * (1 - Math.cos(q)) - (x > x1 ? (x - x1) * Math.tan(A) : 0), q]; };
      c.save(); c.beginPath(); c.rect(0, y - r, w, 2 * r); c.clip(); for (const o of [-14, 0, 14]) path(c, Array.from({ length: 61 }, (_, i) => [i / 60 * w, at(i / 60 * w)[0] + o]), "rgba(140,230,90,.5)", 2);
      const x = (t * w * 0.24) % (w * 1.05), [Y, q] = at(x); for (const o of [-14, 0, 14]) electron(c, x, Y + o, 7); if (x > x0 && x < x1 && Math.abs(b) > 0.04) { const l = 90 * b; arrow(c, x, Y, x - Math.sin(q) * l, Y - Math.cos(q) * l, "#ffe07a", 5); } arrow(c, x + 14, Y, x + 14 + 62 * Math.cos(q), Y - 62 * Math.sin(q), "#fff", 4); c.restore();
      text(c, "white: where it flies", 8, y - r + 24, { px: 16, color: "#fff" }); text(c, "yellow: the push", 8, y - r + 46, { px: 16, color: "#ffe07a" });
    });
  },
};
function tube(c, x0, x1, y, r) { c.fillStyle = shade(c, y - r, y + r, "#4b4f51", "#15181a", "#050706", "#050706", "#121415", "#33373a"); c.fillRect(x0, y - r, x1 - x0, 2 * r); for (const q of [y - r - 6, y + r]) { c.fillStyle = shade(c, q, q + 6, "#eef2f4", "#8b9196", "#4c5155"); c.fillRect(x0, q, x1 - x0, 6); } }
function lessons() { for (const [n, f] of Object.entries(LESSONS)) if ($(`toy-${n}`)) f(); }
