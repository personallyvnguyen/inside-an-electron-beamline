"use strict";

// The wave behind a bunch, seen by somebody who flies along: the tube's ridges pass by, bunches and wave stand still.
// The rule is the simplest one: a short first bunch, one kind of wave, no loss; the push at `z` waves behind it is
// -cos(2 pi z) times twice what the first bunch's electrons lose.

const Ride = {
  c: document.getElementById("ride"), gap: document.getElementById("gap"), now: document.getElementById("gap-now"), says: document.getElementById("says"), stop: document.getElementById("stop"),
  calm: matchMedia("(prefers-reduced-motion: reduce)"), t: 0, last: 0, seen: false, dots: [],

  start() {
    let q = 11; const r = () => (q = (q * 16807) % 2147483647) / 2147483647, n = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(6.2832 * r());
    for (let i = 0; i < 230; i++) this.dots.push([n(), n()]);
    if (this.calm.matches) this.pause(true);
    this.gap.addEventListener("input", () => { this.tell(); this.ask(); });
    this.stop.addEventListener("click", () => { this.pause(!this.still); this.ask(); });
    document.addEventListener("mode", () => this.ask());
    new ResizeObserver(() => this.ask()).observe(this.c);
    new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; this.ask(); }).observe(this.c);
    document.fonts?.ready.then(() => this.ask());
    this.tell();
  },

  pause(yes) { this.still = yes; this.stop.setAttribute("aria-pressed", yes); this.stop.textContent = yes ? "Move" : "Pause"; },
  push(z) { return -2 * Math.cos(2 * Math.PI * z); },

  tell() {
    const z = this.gap.value / 100, p = this.push(z), a = Math.abs(p).toFixed(1);
    this.now.textContent = `${z.toFixed(2)} waves`;
    this.says.textContent = Math.abs(p) < 0.2 ? "Here the wave does nothing to the second bunch." : p > 0 ? `Pushed: for 1 MeV that each electron of the first bunch loses, each one here wins ${a} MeV.` : `Braked: here each electron loses ${a} MeV for 1 MeV that each electron of the first bunch loses.`;
  },

  ask() { if (this.seen && !this.asked) { this.asked = true; requestAnimationFrame((n) => { this.asked = false; this.draw(n); }); } },

  draw(now) {
    const c = this.c, k = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, g = c.getContext("2d"), s = getComputedStyle(document.documentElement), css = (n) => s.getPropertyValue(n).trim();
    if (!this.still) { this.t += Math.min(0.05, (now - this.last) / 1000); this.ask(); } this.last = now;
    if (c.width !== Math.round(w * k)) c.width = Math.round(w * k); if (c.height !== Math.round(h * k)) c.height = Math.round(h * k);
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); Direction.canvas(g, w); g.font = `600 ${w < 500 ? 16 : 19}px Barlow, sans-serif`; g.textAlign = "center";
    const mid = 172, R = 58, r = 36, front = w - (w < 500 ? 46 : 90), wave = (front - 26) / 2.2, at = (z) => front - z * wave;
    // the vacuum, then the push at each place: filled where it pushes forwards, hatched where it brakes
    g.fillStyle = css("--vacuum"); g.fillRect(0, mid - R, w, 2 * R);
    for (let x = 0; x < front; x += 3) { const p = this.push((front - x) / wave) / 2; g.globalAlpha = Math.abs(p) * 0.75; g.fillStyle = p > 0 ? "#b48cff" : "#5b4a78"; g.fillRect(x, mid - R, 3, 2 * R); }
    g.globalAlpha = 1;
    // the ridges of the tube pass by
    const step = 46, o = (this.t * 150) % step; g.fillStyle = css("--copper");
    g.fillRect(0, mid - R - 16, w, 16); g.fillRect(0, mid + R, w, 16);
    for (let x = -o; x < w + step; x += step) for (const q of [-1, 1]) { g.beginPath(); g.roundRect(x, q < 0 ? mid - R - 2 : mid + r, 9, R - r + 2, q < 0 ? [0, 0, 5, 5] : [5, 5, 0, 0]); g.fill(); }
    // arrows: the way the wave pushes an electron
    g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 2.5;
    for (let z = 0.5; at(z) > 20; z += 0.5) { const d = this.push(z) > 0 ? 1 : -1, x = at(z), l = Math.min(34, wave * 0.14); if (Math.abs(z - this.gap.value / 100) < 0.17) continue; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x - d * l, mid); g.lineTo(x + d * (l - 8), mid); g.stroke(); g.beginPath(); g.moveTo(x + d * l, mid); g.lineTo(x + d * (l - 12), mid - 8); g.lineTo(x + d * (l - 12), mid + 8); g.fill(); }
    g.globalAlpha = 1;
    // names of the places above, the bunches inside
    g.fillStyle = css("--ink-2"); for (let z = 0.5; at(z) > 30; z += 0.5) g.fillText(this.push(z) > 0 ? "pushes" : "brakes", at(z), mid - R - 28);
    const z = this.gap.value / 100, me = at(z), p = this.push(z);
    g.fillStyle = "#a2ec68"; this.dots.forEach(([a, b], i) => { const j = this.still ? 0 : Math.sin(this.t * 3 + i) * 0.6; g.beginPath(); g.arc(front + a * 7, mid + b * 9 + j, 2, 0, 7); g.fill(); if (i < 40) { g.beginPath(); g.arc(me + a * 4, mid + b * 4 + j, 2, 0, 7); g.fill(); } });
    g.fillStyle = css("--ink"); g.textAlign = "right"; g.fillText("first bunch", w - 4, 28); g.strokeStyle = css("--ink"); g.lineWidth = 1.5; g.beginPath(); g.moveTo(front, 36); g.lineTo(front, mid - 28); g.stroke();
    // under the tube: what each electron wins or loses
    const y = mid + R + 38, bar = (x, v, text, side) => { const l = Math.abs(v) * (w < 500 ? 19 : 60); g.fillStyle = css("--glow"); if (v > 0) g.fillRect(x, y, l, 14); else { g.strokeStyle = css("--glow"); g.lineWidth = 2; g.strokeRect(x - l + 1, y + 1, l - 2, 12); } g.fillStyle = css("--ink"); g.fillRect(x - 1, y - 6, 2, 26); g.textAlign = "center"; const m = g.measureText(text).width / 2 + 4; g.fillText(text, Math.max(m, Math.min(w - m, x)), y + 44); };
    bar(front, -1, w < 500 ? "loses 1" : "each electron loses 1", 0);
    if (z > (w < 500 ? 0.45 : 0.4) || w > 900) bar(me, p, Math.abs(p) < 0.2 ? "nothing" : `${p > 0 ? "wins" : "loses"} ${Math.abs(p).toFixed(1)}`, 1);
    g.fillStyle = css("--ink"); g.textAlign = "center"; const t = "second bunch", m = g.measureText(t).width / 2 + 4, tx = Math.max(m, Math.min(front - m - (w < 500 ? 30 : 60), me)); g.fillText(t, tx, 54); g.strokeStyle = css("--ink"); g.lineWidth = 1.5; g.beginPath(); g.moveTo(me, mid - R - 22); g.lineTo(me, mid - 14); g.stroke();
  },
};
Ride.start();
