// The drawing "a smaller beam" (smaller.html): a round Gaussian beam in a straight pipe, without the push between the electrons.
// The beam is that of the tube setting in ../results/data.json (case structure, 2,000 pC, RF-Track): emittance and energy.
(() => {
  const EMIT = 2.46342, GAMMA = 1 + 43.97399 / 0.510999, BG = Math.sqrt(GAMMA * GAMMA - 1); // mm mrad, rms, normalized
  const N = 2000e-12 / 1.602177e-19, TUBE = 0.24, HALF = 0.15, VIEW = 0.19, HIGH = 0.42; // electrons; mm; m; m; mm
  const WIDE = 0.25, NARROW = 0.02, MANY = 4000, SHOWN = 900;
  const box = document.getElementById("smaller"), $ = (i) => document.getElementById(i), bar = $("squeeze"), [side, front] = box.querySelectorAll("canvas");
  // the same electrons at every size: a fixed row of numbers, so that nothing jumps
  let seed = 7; const chance = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const bell = () => Math.sqrt(-2 * Math.log(chance())) * Math.cos(2 * Math.PI * chance());
  const crowd = Array.from({ length: MANY }, () => ({ x: bell(), y: bell(), a: bell(), b: bell(), at: chance() }));
  let size, slope, moved = false, on = false, time = 0, last = 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const far = (e, z) => Math.hypot(e.x * size + e.a * slope * z, e.y * size + e.b * slope * z);
  // where an electron meets the tube [m], or Infinity
  function meets(e) {
    if (far(e, -HALF) > TUBE) return -HALF;
    if (far(e, HALF) <= TUBE) return Infinity;
    let lo = -HALF, hi = HALF; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (far(e, m) > TUBE) hi = m; else lo = m; } return hi;
  }
  function set() {
    size = WIDE * (NARROW / WIDE) ** (bar.value / 100); slope = EMIT / (BG * size); // mm; mm per m
    let pass = 0; for (const e of crowd) { e.end = meets(e); if (e.end === Infinity) pass++; }
    const part = Math.round(100 * pass / MANY), says = `${size.toFixed(size < 0.0995 ? 3 : 2)} mm`, best = Math.sqrt(HALF * EMIT / BG);
    $("squeeze-now").textContent = says; bar.setAttribute("aria-valuetext", says);
    $("squeeze-crowd").textContent = `${Number((N / (2 * Math.PI * size * size) / 1e9).toPrecision(2)).toLocaleString("en-US")} billion`;
    $("squeeze-pass").textContent = `${part} of 100`;
    if (moved) $("squeeze-says").textContent = part >= 90 ? "The beam stays narrow through the whole tube." : size > best ? "The beam is too wide, so electrons hit the wall." : "Squeezed this hard, the beam spreads sooner and hits the wall.";
  }
  function sheet(c) {
    const r = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight, x = c.getContext("2d");
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
    x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); return [x, w, h];
  }
  function draw() {
    let [x, w, h] = sheet(side); if (!w) return; Direction.canvas(x, w);
    const px = (z) => w * (0.5 + z / (2 * VIEW)), mm = h / 2 / HIGH, wall = TUBE * mm;
    x.fillStyle = "#59635e"; for (const y of [0, h / 2 + wall]) x.fillRect(px(-HALF), y, px(HALF) - px(-HALF), h / 2 - wall);
    for (const e of crowd.slice(0, SHOWN)) {
      const z = -VIEW + 2 * VIEW * ((e.at + time / 5) % 1), hit = z >= e.end, at = hit ? e.end : z, y = (e.y * size + e.b * slope * at) * mm;
      // one that has hit stays at the wall for a moment
      if (hit) { const age = (z - e.end) / 0.05; if (age > 1) continue; x.globalAlpha = 1 - age; x.fillStyle = "#ff8a70"; } else { x.globalAlpha = 0.85; x.fillStyle = "#9cff6c"; }
      const there = hit && e.end > -HALF ? Math.sign(y) * wall : y;
      x.beginPath(); x.arc(px(at), h / 2 + there, hit ? 2.6 : 1.7, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
    [x, w, h] = sheet(front); const k = Math.min(w, h) / 2 / HIGH;
    x.fillStyle = "#59635e"; x.fillRect(0, 0, w, h); x.fillStyle = "#050807"; x.beginPath(); x.arc(w / 2, h / 2, TUBE * k, 0, 7); x.fill();
    x.globalAlpha = 0.85; x.fillStyle = "#9cff6c"; for (const e of crowd.slice(0, SHOWN)) if (e.end > 0) { x.beginPath(); x.arc(w / 2 + e.x * size * k, h / 2 + e.y * size * k, 1.5, 0, 7); x.fill(); }
    x.globalAlpha = 1;
  }
  function step(now) { if (!on || still.matches) return; time += Math.min(0.05, (now - last) / 1000); last = now; draw(); requestAnimationFrame(step); }
  bar.addEventListener("input", () => { moved = true; set(); draw(); });
  new ResizeObserver(draw).observe(side); document.addEventListener("beam-direction", draw);
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { last = performance.now(); draw(); requestAnimationFrame(step); } }).observe(side);
  set(); draw();
})();
