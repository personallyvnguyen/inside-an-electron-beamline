"use strict";

// "Why it works": one drawing a lesson, with one control. Sketches, but the law in each is the real one.

const LESSONS = {
  // E = h f - W: a packet of light of `v`/100 eV on a plate whose exit fee is 3.5 eV
  gun() {
    const k = control("photon", (v) => `${(v / 100).toFixed(2)} eV, ${v < 165 ? "infrared" : v < 200 ? "red" : v < 210 ? "orange" : v < 218 ? "yellow" : v < 250 ? "green" : v < 276 ? "blue" : v < 311 ? "violet" : "ultraviolet"}`);
    act($("toy-gun"), (t) => {
      if (k.free) k.set(325 + 225 * Math.sin(t * 0.5 - 1.2));
      const { c, w, h } = size($("toy-gun")); c.save(); Direction.canvas(c, w); const E = k.input.valueAsNumber / 100, W = 3.5, y = h * 0.42, X = w * 0.2, u = (t % 3) / 3, hue = E < 1.65 ? "#7a1f1f" : E < 2 ? "#ff4a3a" : E < 2.18 ? "#ffb02e" : E < 2.5 ? "#59e05a" : E < 2.76 ? "#4d8dff" : E < 3.11 ? "#9a5cff" : "#c9b6ff";
      c.fillStyle = "#050706"; c.fillRect(X, 0, w - X, h * 0.8); c.fillStyle = shade(c, 0, h * 0.8, "#e6eaec", "#8b9196", "#565c60"); c.fillRect(0, 0, X, h * 0.8);
      for (let i = 0; i < 34; i++) { const a = i * 2.4, x = 14 + hash(i) * (X - 30), q = 14 + hash(i + 50) * (h * 0.8 - 40); if (i === 7 && u > 0.4 && E > W) continue; electron(c, x + 4 * Math.sin(t * 2 + a), q + 4 * Math.cos(t * 1.7 + a), 3.6); }
      // the packet comes as a short wave, the shorter the richer
      const f = Math.min(1, u / 0.4), x0 = w - (w - X) * f, y0 = y - (h * 0.34) * (1 - f), n = 60, L = 86;
      if (u < 0.42) { c.strokeStyle = hue; c.lineWidth = 3.5; c.beginPath(); for (let i = 0; i <= n; i++) { const s = i / n * L, q = 12 * Math.sin(s * E * 0.22) * Math.sin(Math.PI * i / n); c.lineTo(x0 + s, y0 - s * (h * 0.34) / (w - X) + q); } c.stroke(); }
      if (u > 0.4) { const g = (u - 0.4) / 0.6; if (E > W) electron(c, X + (w - X) * g * (0.12 + 0.95 * Math.sqrt((E - W) / 2.5)), y + 24 * g, 8); else { c.globalAlpha = 1 - g; dot(c, X - 6, y, 10 + 16 * g, hue); c.globalAlpha = 1; } }
      text(c, "metal", 12, h * 0.8 - 12, { px: 17, bold: true, color: "#15191c" }); text(c, E > W ? `it leaves with ${(E - W).toFixed(2)} eV to spare` : "not enough: nothing comes out", X + 16, h * 0.8 - 14, { px: 18, bold: true, color: "#fff" });
      c.restore(); const s = (v) => 4 + v / 6.2 * (w - 8), Y = h * 0.9; c.fillStyle = css("--slot"); c.fillRect(4, Y - 5, w - 8, 10); c.fillStyle = hue; c.fillRect(4, Y - 5, s(E) - 4, 10); path(c, [[s(W), Y - 16], [s(W), Y + 9]], css("--ink"), 3); text(c, "exit fee 3.5 eV", s(W) - 8, Y + 27, { px: 16, align: "right" }); path(c, [[s(4.73), Y - 12], [s(4.73), Y + 9]], css("--ink-2"), 2); text(c, "the laser here", s(4.73), Y + 27, { px: 16, color: css("--ink-2"), align: "center" });
    });
  },
  // two electrons side by side at the energy T: the electric push F0, the magnetic pull b^2 F0, 1/g^2 of F0 left
  charge() {
    const T = (v) => 0.001 * (44600 / 1) ** (v / 100), k = control("speed", (v) => { const x = T(v); return x < 0.1 ? `${num(x * 1000)} keV` : `${num(x, x < 10 ? 1 : 0)} MeV`; });
    act($("toy-charge"), (t) => {
      if (k.free) k.set(50 - 50 * Math.cos(t * 0.4));
      const { c, w, h } = size($("toy-charge")), g = 1 + T(k.v) / 0.51099895, b2 = 1 - 1 / g ** 2, x = w * 0.42, y = h * 0.4, F = h * 0.24, r = h * 0.36;
      c.save(); Direction.canvas(c, w); tube(c, 0, w, y, r); for (let i = 0; i < 18; i++) { const l = 12 + 60 * Math.sqrt(b2), q = ((i * 131 - t * 420 * Math.sqrt(b2)) % (w + 80) + w + 80) % (w + 80) - 80; path(c, [[q, y - r + 14 + (i * 37) % (2 * r - 28)], [q + l, y - r + 14 + (i * 37) % (2 * r - 28)]], "rgba(160,180,190,.22)", 2); }
      for (const s of [-1, 1]) { const q = y + s * 26; arrow(c, x - 13, q, x - 13, q + s * F * 0.8, "#a2ec68", 5); arrow(c, x + 13, q + s * F * 0.8 * b2, x + 13, q, "#7fb0ff", 5); electron(c, x, q, 13); }
      text(c, "push apart", x - 30, y - 26 - F * 0.45, { px: 17, bold: true, align: "right", color: "#a2ec68" }); if (b2 > 0.05) text(c, "pull of the moving charges", x + 30, y - 26 - F * 0.45, { px: 17, bold: true, color: "#9cc2ff" });
      c.restore(); const Y = h * 0.86; text(c, `left of the push: ${1 / g ** 2 > 0.01 ? `${num(100 / g ** 2, 1 / g ** 2 < 0.1 ? 1 : 0)} of 100` : `1 part in ${num(g * g).replace(/\B(?=(\d{3})+$)/, ",")}`}`, 0, Y - 4, { px: 20, bold: true });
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
  // F = q v x B for an electron flying through a field out of the page (dots) or into it (crosses). To the right, out of the page
  // bends it up; to the left it is bent down
  steering() {
    const k = control("field", (v) => (Math.abs(v) < 2 ? "off" : v > 0 ? "towards you" : "away from you"));
    act($("toy-steering"), (t) => {
      if (k.free) k.set(88 * Math.sin(t * 0.55));
      const { c, w, h } = size($("toy-steering")); Direction.canvas(c, w); const up = Direction.say(-1, 1), b = k.v / 100, y = h * 0.46, x0 = w * 0.3, x1 = w * 0.62, r = h * 0.44;
      c.fillStyle = "#050706"; c.fillRect(0, y - r, w, 2 * r); c.fillStyle = "rgba(236,186,42,.13)"; c.fillRect(x0, y - r, x1 - x0, 2 * r);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = x0 + (i + 0.5) * (x1 - x0) / 6, q = y - r + (j + 0.5) * r / 3, s = 9 * Math.abs(b); if (s < 0.4) continue; c.strokeStyle = "#ecba2a"; c.lineWidth = 2; if (b > 0) { c.beginPath(); c.arc(x, q, s, 0, TAU); c.stroke(); dot(c, x, q, s * 0.35, "#ecba2a"); } else { path(c, [[x - s * 0.7, q - s * 0.7], [x + s * 0.7, q + s * 0.7]], "#ecba2a", 2); path(c, [[x - s * 0.7, q + s * 0.7], [x + s * 0.7, q - s * 0.7]], "#ecba2a", 2); } }
      // a circle of radius L / sin a in the field, straight after it
      const A = up * b * 0.62, L = x1 - x0, at = (x) => { if (x < x0) return [y, 0]; if (Math.abs(A) < 1e-3) return [y, 0]; const R = L / Math.sin(A), q = Math.asin(Math.min(1, Math.max(-1, (Math.min(x, x1) - x0) / R))); return [y - R * (1 - Math.cos(q)) - (x > x1 ? (x - x1) * Math.tan(A) : 0), q]; };
      c.save(); c.beginPath(); c.rect(0, y - r, w, 2 * r); c.clip(); for (const o of [-14, 0, 14]) path(c, Array.from({ length: 61 }, (_, i) => [i / 60 * w, at(i / 60 * w)[0] + o]), "rgba(140,230,90,.5)", 2);
      const x = (t * w * 0.24) % (w * 1.05), [Y, q] = at(x); for (const o of [-14, 0, 14]) electron(c, x, Y + o, 7); if (x > x0 && x < x1 && Math.abs(b) > 0.04) { const l = 90 * b * up; arrow(c, x, Y, x - Math.sin(q) * l, Y - Math.cos(q) * l, "#ffe07a", 5); } arrow(c, x + 14, Y, x + 14 + 62 * Math.cos(q), Y - 62 * Math.sin(q), "#fff", 4); c.restore();
      text(c, "white arrow: where it flies", 0, h - 6, { px: 16, color: css("--ink-2") }); text(c, "yellow arrow: the push", w, h - 6, { px: 16, color: css("--ink-2"), align: "right" });
    });
  },
  // the same round beam through three magnets, seen along the pipe. The push on an electron at (x, y) from the magnet's
  // middle: steering: the same everywhere; quadrupole: -x in, +y out; solenoid: -r with the field squared, and a turn
  quadrupole() {
    const k = control("both", (v) => (v === 0 ? "off" : `${v > 0 ? "+" : "\u2212"}${Math.abs(v)}%`)), o = control("off", (v) => (v === 0 ? "through the middle" : "beside the middle")), KIND = [["Steering magnet", "corrector"], ["Four-pole magnet", "quadrupole"], ["Focusing coil", "solenoid"]];
    k.touch = o.touch = () => { k.free = o.free = false; };
    const push = [(x, y, s) => [-0.62 * s, 0], (x, y, s) => [-0.95 * s * x, 0.95 * s * y], (x, y, s) => [-0.95 * s * s * x, -0.95 * s * s * y]];
    const says = [(s) => (s ? "all pushed alike: it moves, its shape stays" : "no field, no push"), (s, a) => (!s ? "no field, no push" : a ? "beside the middle it is steered as well" : s > 0 ? "in from the sides, out above and below" : "out to the sides, in above and below"), (s, a) => (!s ? "no field, no push" : a ? "squeezed, and drawn to the middle" : "in from all sides, whichever way the current runs")];
    act($("toy-quadrupole"), (t) => {
      if (k.free) { const u = t % 16; k.set(u < 5 ? 90 * Math.sin(u / 5 * Math.PI) : u < 10 ? -90 * Math.sin((u - 5) / 5 * Math.PI) : 75 * Math.sin((u - 10) / 6 * Math.PI)); o.set(u < 10 ? 0 : 38); }
      const { c, w, h } = size($("toy-quadrupole")), small = w < 700, n = small ? 1 : 3, W = w / (small ? 1 : 3), H = small ? h / 3 : h, S = k.v / 100, off = o.v / 100;
      for (let i = 0; i < 3; i++) {
        const X = small ? H * 0.46 : W * (i + 0.5), Y = small ? H * (i + 0.47) : h * 0.43, R = small ? H * 0.4 : Math.min(W * 0.42, h * 0.37), r = R * 0.6, q = Math.abs(S), col = css(`--${KIND[i][1]}`);
        c.globalAlpha = 0.4 + 0.6 * q;
        if (i === 0) for (const s of [-1, 1]) { c.save(); c.translate(X, Y); c.scale(1, s); c.fillStyle = shade(c, -R, -r, "#ffe07a", "#e0ab1d", "#7e5c08"); c.beginPath(); c.arc(0, 0, R, -2.35, -0.79); c.arc(0, 0, r * 1.1, -0.79, -2.35, true); c.closePath(); c.fill(); c.strokeStyle = "rgba(60,40,0,.45)"; c.lineWidth = 2; for (let j = 1; j < 7; j++) { const b = r * 1.1 + (R - r * 1.1) * j / 7; c.beginPath(); c.arc(0, 0, b, -2.35, -0.79); c.stroke(); } c.restore(); }
        if (i === 1) { c.strokeStyle = shade(c, Y - R, Y + R, "#8a2a1f", "#4c140d"); c.lineWidth = R * 0.12; c.beginPath(); c.arc(X, Y, R * 0.94, 0, TAU); c.stroke(); for (let j = 0; j < 4; j++) { c.save(); c.translate(X, Y); c.rotate(Math.PI / 4 + j * Math.PI / 2); c.fillStyle = shade(c, -r * 0.5, r * 0.5, "#ff8d7c", "#dd4b3a", "#7d1f15"); c.beginPath(); c.moveTo(R * 0.92, -r * 0.4); c.lineTo(r * 1.32, -r * 0.4); c.quadraticCurveTo(r * 0.86, 0, r * 1.32, r * 0.4); c.lineTo(R * 0.92, r * 0.4); c.fill(); c.restore(); } }
        if (i === 2) { const g = c.createRadialGradient(X, Y, r * 1.1, X, Y, R); g.addColorStop(0, "#14264f"); g.addColorStop(0.35, "#3f78dc"); g.addColorStop(0.55, "#8ab6ff"); g.addColorStop(1, "#122a5c"); c.strokeStyle = g; c.lineWidth = R - r * 1.1; c.beginPath(); c.arc(X, Y, (R + r * 1.1) / 2, 0, TAU); c.stroke(); }
        c.globalAlpha = 1; dot(c, X, Y, r * 1.06, "#8b9196"); dot(c, X, Y, r, "#050706"); path(c, [[X - 5, Y], [X + 5, Y]], "rgba(255,255,255,.55)", 1.5); path(c, [[X, Y - 5], [X, Y + 5]], "rgba(255,255,255,.55)", 1.5);
        c.save(); c.beginPath(); c.arc(X, Y, r, 0, TAU); c.clip();
        // the push at places of the pipe, then the beam: where it was (dashed) and where the push takes it
        for (let j = 0; j < 13; j++) { const b = j === 0 ? 0 : j < 5 ? 0.42 : 0.8, g = j < 5 ? j * TAU / 4 : j * TAU / 8, x = b * Math.cos(g), y = b * Math.sin(g), [fx, fy] = push[i](x, y, S), l = Math.hypot(fx, fy); if (l < 0.05) continue; arrow(c, X + x * r, Y + y * r, X + (x + fx * 0.36) * r, Y + (y + fy * 0.36) * r, col === "" ? "#fff" : KIND[i][1] === "solenoid" ? "#8ab6ff" : KIND[i][1] === "corrector" ? "#ffe07a" : "#ff9d8e", 2.5); }
        c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 1.5; c.setLineDash([4, 5]); c.beginPath(); c.arc(X + off * r, Y, r * 0.34, 0, TAU); c.stroke(); c.setLineDash([]);
        c.globalCompositeOperation = "lighter"; for (let j = 0; j < 46; j++) { const b = 0.32 * Math.sqrt((j + 0.5) / 46), g = j * 2.39996, x = off + b * Math.cos(g), y = b * Math.sin(g), [fx, fy] = push[i](x, y, S), a = i === 2 ? 0.8 * S : 0, x1 = x + fx * 0.8, y1 = y + fy * 0.8; electron(c, X + (x1 * Math.cos(a) - y1 * Math.sin(a)) * r, Y + (x1 * Math.sin(a) + y1 * Math.cos(a)) * r, small ? 2.4 : 3); }
        c.restore();
        const line = says[i](Math.abs(S) < 0.04 ? 0 : S, off > 0.08), tx = small ? X + R + 14 : X; text(c, KIND[i][0], tx, small ? Y - 12 : h * 0.43 + R + 30, { px: small ? 17 : 20, bold: true, align: small ? "left" : "center" });
        const ws = line.split(" "), rows = [""]; c.font = `400 ${small ? 15 : 17}px Barlow`; for (const v of ws) { if (c.measureText(`${rows[rows.length - 1]} ${v}`).width > (small ? w - tx - 2 : W * 0.92)) rows.push(v); else rows[rows.length - 1] = `${rows[rows.length - 1]} ${v}`.trim(); } rows.forEach((v, j) => text(c, v, tx, (small ? Y + 10 : h * 0.43 + R + 54) + j * (small ? 18 : 21), { px: small ? 15 : 17, color: css("--ink-2"), align: small ? "left" : "center" }));
      }
    });
  },
  // a beam that comes together and spreads again, and its map of place and direction: the map leans, its area stays
  numbers() {
    const k = control("walk", (v) => (Math.abs(v) < 4 ? "smallest here" : v < 0 ? "coming together" : "spreading again"));
    act($("toy-numbers"), (t) => {
      if (k.free) k.set(100 * Math.sin(t * 0.45 - 1.5));
      const { c, w, h } = size($("toy-numbers")), z = k.v / 100, s0 = 0.2, a = 0.62, H = h * 0.42, y = H / 2 + 4, r = H * 0.46, X = (q) => w * (0.5 + 0.49 * q);
      c.save(); Direction.canvas(c, w); tube(c, 0, w, y, r); const env = (q) => Math.hypot(s0, a * q), dots_ = Array.from({ length: 60 }, (_, i) => { const g = i * 2.39996, b = 2 * Math.sqrt((i + 0.5) / 60); return [b * Math.cos(g) * s0, b * Math.sin(g) * a]; });
      c.save(); c.beginPath(); c.rect(0, y - r, w, 2 * r); c.clip(); for (const [x, v] of dots_.slice(0, 40)) path(c, [[X(-1), y - (x - v) * r * 0.62], [X(1), y - (x + v) * r * 0.62]], "rgba(140,230,90,.28)", 1.5);
      c.globalCompositeOperation = "lighter"; for (const [x, v] of dots_) electron(c, X(z) + 5 * Math.sin(v * 40), y - (x + v * z) * r * 0.62, 3.4); c.restore();
      const e = env(z) * r * 0.62; for (const s of [-1, 1]) path(c, [[X(z) - 20, y + s * e], [X(z) + 20, y + s * e]], "#fff", 2.5); text(c, "rms", clamp(X(z) + 26, 0, w - 40), y - e + 5, { px: 17, bold: true, color: "#fff" });
      c.restore(); const mx = w * 0.32, my = H + 24 + (h - H - 34) / 2, R = (h - H - 34) / 2, K = R / 1.9; c.fillStyle = "#050706"; c.beginPath(); c.roundRect(mx - R * 1.5, my - R, R * 3, 2 * R, 4); c.fill(); path(c, [[mx - R * 1.45, my], [mx + R * 1.45, my]], "rgba(255,255,255,.35)", 1); path(c, [[mx, my - R * 0.95], [mx, my + R * 0.95]], "rgba(255,255,255,.35)", 1);
      c.fillStyle = "rgba(140,230,90,.2)"; c.strokeStyle = GLOW; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 60; i++) { const g = i / 60 * TAU, x = 2 * s0 * Math.cos(g), v = 2 * a * Math.sin(g); c.lineTo(mx + (x + v * z) * K * 1.05, my - v * K * 1.2); } c.closePath(); c.fill(); c.stroke();
      c.globalCompositeOperation = "lighter"; for (const [x, v] of dots_) electron(c, mx + (x + v * z) * K * 1.05, my - v * K * 1.2, 2.4); c.globalCompositeOperation = "source-over";
      const tx = mx + R * 1.5 + 16; text(c, "to the right: where it is", tx, my - 34, { px: 16 }); text(c, "upwards: where it is heading", tx, my - 12, { px: 16 }); text(c, "The shape leans over.", tx, my + 20, { px: 17, bold: true }); text(c, "Its area never changes.", tx, my + 42, { px: 17, bold: true });
    });
  },
  // the computed spot of a setting on a plate with a hole 6 mm wide: who fits through makes the wave behind it (as the
  // charge that gets through)
  meaning() {
    const xs = Runs.axes().SolM_current, k = control("good", (v) => `focusing coil ${Math.round(xs[v])} A`), at = shelf(() => a); let part_ = 0, asked = null, shown = 0;
    const a = act($("toy-meaning"), (t, dt) => {
      if (k.free) k.set([0, 1, 2, 3, 4, 5, 5, 5, 6, 5, 4, 2][Math.floor(t / 1.5) % 12]);
      if (asked !== k.v) { const v = asked = k.v; Runs.beam(Runs.find({ SolM_current: xs[v] })).then((b) => { const s = b.screens.YAG7; let n = 0; for (let i = 0; i < s.x.length; i++) if (Math.hypot(s.x[i], s.y[i]) < 3) n++; if (asked === v) { part_ = n / 2000; a.stale = true; } }); }
      shown += (part_ - shown) * (dt ? Math.min(1, dt * 5) : 1);
      const { c, w, h } = size($("toy-meaning")); Direction.canvas(c, w); const small = w < 700, s = at({ SolM_current: xs[k.v] }, "YAG7", 15), R = small ? Math.min(82, w * 0.22) : h * 0.4, X = R + 4, Y = small ? R + 6 : h * 0.44;
      plate(c, s, X, Y, R); c.strokeStyle = "#fff"; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.arc(X, Y, R * 3 / 15, 0, TAU); c.stroke(); c.setLineDash([]);
      text(c, small ? "spot, and a 6 mm hole" : "computed spot, and a hole 6 mm wide", small ? 2 * R + 20 : 0, small ? 24 : Y + R + 30, { px: small ? 14 : 17, color: css("--ink-2") }); text(c, `${(shown * 12.48).toFixed(1)} billion`, small ? 2 * R + 20 : 2 * R + w * 0.04, small ? 66 : h * 0.13, { px: small ? 26 : 34, bold: true }); text(c, small ? "of 12.5 billion get through" : "of 12.5 billion electrons fit through", small ? 2 * R + 20 : 2 * R + w * 0.04, small ? 88 : h * 0.13 + 28, { px: small ? 14 : 18 });
      const x0 = small ? 0 : 2 * R + w * 0.04, x1 = w, y = small ? 2 * R + 82 : h * 0.6, r = small ? 22 : h * 0.1, wall = small ? 12 : 18, u = (t % 4) / 4, z = x0 + (x1 - x0) * (u * 1.25 - 0.05), S = Math.round(70 * shown), hole = x0 + 70;
      // the front plate and the ribbed tube behind it
      c.fillStyle = shade(c, y - r - wall, y + r + wall, "#f3b283", "#a55a2c", "#4a210d", "#8a4823", "#6b3417"); c.fillRect(hole, y - r - wall, x1 - hole, 2 * (r + wall)); c.fillStyle = "#050706"; c.fillRect(hole, y - r, x1 - hole, 2 * r); c.fillStyle = "#1c0c05"; for (let x = hole + 12; x < x1; x += 22) for (const q of [y - r - wall / 2, y + r - 1]) c.fillRect(x, q, 13, wall / 2 + 1);
      c.fillStyle = shade(c, y - r - wall - 14, y + r + wall + 14, "#f4f7f8", "#8b9196", "#4c5155"); c.fillRect(hole - 8, y - r - wall - 14, 10, wall + 14); c.fillRect(hole - 8, y + r, 10, wall + 14);
      c.save(); c.beginPath(); c.rect(hole, y - r, x1 - hole, 2 * r); c.clip(); const l = w * 0.3, g = c.createLinearGradient(z - l, 0, z, 0); g.addColorStop(0, "rgba(255,170,90,0)"); g.addColorStop(0.5, `rgba(255,170,90,${0.95 * shown})`); g.addColorStop(1, "rgba(255,170,90,.02)"); c.fillStyle = g; c.fillRect(z - l, y - r, l, 2 * r); c.restore();
      c.globalCompositeOperation = "lighter"; for (let i = 0; i < 70; i++) { const f = Math.sqrt((i + 0.5) / 70), b = i * 2.39996, inside = i < S, q = inside ? 0.75 * f : 1.1 + 0.9 * f, x = z + 13 * f * Math.cos(b); if (!inside && x > hole - 10) continue; electron(c, x, y + r * q * (Math.sin(b) || 0.5) * (inside ? 1 : Math.abs(Math.sin(b)) < 0.4 ? 1.6 : 1), 3.6); } c.globalCompositeOperation = "source-over";
      text(c, shown > 0.8 ? "a strong push behind it" : shown > 0.35 ? "a weaker push" : "hardly any push left", x1, y + r + wall + (small ? 26 : 34), { px: small ? 16 : 19, bold: true, align: "right" });
    });
  },
};
function lessons() { for (const [n, f] of Object.entries(LESSONS)) if ($(`toy-${n}`)) f(); }
