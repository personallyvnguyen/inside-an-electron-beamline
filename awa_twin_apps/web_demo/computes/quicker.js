"use strict";

// The pictures of "How ours became fast": before and now of each step, by the rules the program had and has
// (rust/src/track.rs, Steps), and what is computed again when one setting changes.

(() => {
  const el = (id) => document.getElementById(id);
  // the line's solenoids and cavities [middle, length, m] up to YAG4
  const COILS = [[0.3, 0.27], [2.07, 0.31], [4.59, 0.25], [6.62, 0.25]], WAVES = [[0.1, 0.21], [1.19, 0.92], [3.85, 0.92], [5.4, 0.92], [7.52, 0.92], [8.86, 0.92], [10.27, 0.92]];
  const QUADS = [12.2, 12.45, 12.83, 13.51, 13.77, 14.03, 14.3, 16.67, 17.02, 17.33], SCREENS = [2.99, 6.29, 9.53, 11.37, 16.48, 17.79], END = 17.79;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // A piece of pipe, 200 mm, with a coil in its middle: the places where a step ends
  function steps(now) {
    const res = [0]; let z = 0;
    while (z < 200) { const inside = z > 74 && z < 126; let d = now ? (inside ? 4 : 16) : 2; if (now && !inside && z < 74) d = Math.min(d, 75 - z); z += d; res.push(Math.min(z, 200)); }
    return res;
  }
  // The first metre and a half: the ways flown at which the field is solved, 0.03 of the way and at most 10 mm, or 0.06 and at most 100
  function solves(now) { const res = []; for (let z = 10; z < 1500; z += now ? Math.min(100, 0.06 * z) : Math.min(10, 0.03 * z)) res.push(z); return res; }

  const PIC = {
    steps(now) {
      const x = (z) => 12 + z * 2.28; let s = `<rect class="coil" x="${x(75)}" y="18" width="${x(125) - x(75)}" height="12"/><rect class="coil" x="${x(75)}" y="84" width="${x(125) - x(75)}" height="12"/><path class="pipe" d="M12 57H468"/>`;
      const p = steps(now); for (const z of p) s += `<path class="tick" d="M${x(z).toFixed(1)} 48v18"/>`;
      return [120, `${s}<circle class="ball" cx="12" cy="57" r="6"/><text x="240" y="115" text-anchor="middle">20 cm of pipe with a solenoid</text>`, p.map((z) => [x(z), 57])];
    },
    solves(now) {
      const x = (z) => 12 + z * 0.304, p = solves(now); let s = '<path class="pipe" d="M12 57H468"/>';
      for (const z of p) s += `<path class="tick own" d="M${x(z).toFixed(1)} 40v34"/>`;
      return [120, `${s}<text x="12" y="100">Cathode</text><text x="468" y="100" text-anchor="end">1.5 m</text>`];
    },
    tables(now) {
      let s = ""; const n = 9;
      for (let i = 0; i < 5; i++) s += `<rect class="map" x="${24 + i * 90}" y="10" width="72" height="26"/>`;
      if (now) { for (let i = 0; i < 5; i++) s += `<path class="ray" d="M${60 + i * 90} 36L240 66"/>`; for (let i = 0; i < 12; i++) s += `<rect class="row" x="${120 + i * 20}" y="66" width="18" height="20"/>`; }
      for (let i = 0; i < n; i++) { const x = 130 + i * 27.5, y = 122 + 8 * Math.sin(i * 2.4); if (now) s += `<path class="ray" d="M${x} ${y}V86"/>`; else for (let k = 0; k < 5; k++) s += `<path class="ray" d="M${x} ${y}L${60 + k * 90} 36"/>`; s += `<circle class="ball" cx="${x}" cy="${y}" r="5"/>`; }
      return [150, s];
    },
    grid(now) {
      const n = now ? 32 : 16, m = now ? 1000 : 200, k = 220 / n; let s = "", p = "";
      for (let i = 0; i <= n; i++) s += `<path class="ray" d="M130 ${10 + i * k}H350M${130 + i * k} 10V230"/>`;
      const h = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
      for (let i = 1; i <= m; i++) { const r = 100 * Math.sqrt(h(i, 2)), a = 2 * Math.PI * h(i, 3); p += `<circle class="ball" cx="${(240 + r * Math.cos(a)).toFixed(1)}" cy="${(120 + r * Math.sin(a)).toFixed(1)}" r="1.5"/>`; }
      return [240, s + p];
    },
    four(now) {
      let s = ""; const k = now ? 4 : 1;
      s += `<rect class="map" x="210" y="${now ? 12 : 45}" width="60" height="${now ? 96 : 30}"/><text x="240" y="${now ? 65 : 65}" text-anchor="middle">step</text>`;
      for (let i = 0; i < 12; i++) { const x = now ? 190 - Math.floor(i / 4) * 26 : 190 - i * 15, y = now ? 24 + (i % 4) * 24 : 60; s += `<circle class="ball" cx="${x}" cy="${y}" r="6"/>`; }
      for (let i = 0; i < k; i++) s += `<path class="flow" d="M280 ${now ? 24 + i * 24 : 60}h150m-8-5l8 5-8 5"/>`;
      return [120, s];
    },
  };
  for (const e of document.querySelectorAll("[data-draw]")) {
    const [h, s, way] = PIC[e.dataset.draw](e.dataset.new === "1"); e.setAttribute("viewBox", `0 0 480 ${h}`); e.setAttribute("aria-hidden", "true"); e.innerHTML = s;
    if (way && !calm) {
      // both balls need the same time for a step: the one with fewer steps is there first, then waits
      const ball = e.querySelector(".ball"); let seen = false, at = 0;
      new IntersectionObserver((q) => { seen = q[q.length - 1].isIntersecting; }).observe(e);
      setInterval(() => { if (!seen) return; at = (at + 1) % 130; const q = way[Math.min(at, way.length - 1)]; ball.setAttribute("cx", q[0]); }, 90);
    }
  }

  const line = el("again-line");
  function again(b) {
    const w = line.clientWidth || 1040, small = w < 600, x = (z) => 8 + z / END * (w - 16), from = Number(b.dataset.from), at = Number(b.dataset.at);
    line.setAttribute("viewBox", `0 0 ${w} 96`);
    let s = `<path class="kept" d="M${x(0)} 44H${x(from)}"/><path class="new" d="M${x(from)} 44H${x(END)}"/>`;
    for (const [z, l] of COILS) s += `<rect class="coil" x="${x(z - l / 2)}" y="22" width="${x(l) - x(0)}" height="44"/>`;
    for (const [z, l] of WAVES) s += `<rect class="wave" x="${x(Math.max(0, z - l / 2))}" y="28" width="${x(l) - x(0)}" height="32" rx="4"/>`;
    for (const z of QUADS) s += `<rect class="quad" x="${x(z) - 2}" y="24" width="4" height="40"/>`;
    for (const z of SCREENS) s += `<path class="screen" d="M${x(z)} 26v36"/>`;
    s += `<path class="mark" d="M${x(at)} 20l-6-10h12z"/><text x="${x(0)}" y="90">Cathode</text><text x="${x(END)}" y="90" text-anchor="end">YAG7</text>`;
    if (from > 3 && !small) s += `<text x="${x(from / 2)}" y="90" text-anchor="middle">kept from the last run</text>`;
    if (from < 9 && !small) s += `<text x="${x((from + END) / 2)}" y="90" text-anchor="middle">computed again</text>`;
    line.innerHTML = s;
    for (const a of el("knobs").children) a.setAttribute("aria-pressed", a === b);
    const zero = from === 0;
    el("again-say").textContent = `${b.textContent} changes: ${zero ? "the whole run is computed again" : `the first ${from.toFixed(1)} m are kept`}. It takes ${b.dataset.s} s.`;
  }
  const chosen = () => el("knobs").querySelector('[aria-pressed="true"]');
  el("knobs").addEventListener("click", (e) => { if (e.target.matches("button")) again(e.target); });

  function failed() {
    const e = el("failed"), w = e.clientWidth || 1040, small = w < 600, x0 = small ? 0 : 330, rows = [["2,000 particles, 16 x 16 x 32: the standard", 24, 1], ["2,000 particles, 32 x 32 x 32", 55, 0], ["4,000 particles, 32 x 32 x 32", 16, 0], ["20,000 particles, 32 x 32 x 32", 4.9, 0]], step = small ? 56 : 40;
    e.setAttribute("viewBox", `0 0 ${w} ${rows.length * step}`);
    e.innerHTML = rows.map(([t, v, on], i) => { const y = i * step, l = v / 55 * (w - x0 - 60); return `<text x="0" y="${y + (small ? 15 : 22)}">${t}</text><rect class="${on ? "bar on" : "bar"}" x="${x0}" y="${y + (small ? 22 : 8)}" width="${l.toFixed(0)}" height="20" rx="4"/><text class="v" x="${x0 + l + 8}" y="${y + (small ? 38 : 23)}">${v} %</text>`; }).join("");
  }
  const both = () => { again(chosen()); failed(); };
  both(); new ResizeObserver(both).observe(el("fast"));
})();
