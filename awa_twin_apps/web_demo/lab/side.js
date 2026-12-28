// The calm view: the same machine and the same beam as a drawing, from above (x) and from the side (y). The pipe and the
// beam in it have one scale across; along the line it is much shorter. No WebGL is needed.
const PIPE_MM = 25.4, KIND = { cavity: ["#b9683a", 0.105], solenoid: ["#2a69d2", 0.13], corrector: ["#d7a21d", 0.07], quadrupole: ["#c93a2b", 0.12], screen: ["#8b9499", 0.05] };

export function side(canvas, index, end) {
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(); let W = 0, H = 0; const order = index.elements.filter((e) => e.kind !== "screen").sort((a, b) => (b.kind === "solenoid") - (a.kind === "solenoid"));
  const X = (z) => pad() + z / end * (W - 2 * pad()), pad = () => W < 600 ? 14 : 46;
  const view = {
    x: (z) => Direction.place(X(z) / W) * W,
    at(px, py) { px = Direction.place(px / W) * W; let best = null, d = 1e9; for (const e of index.elements) { const q = Math.max(0, Math.abs(px - X(e.z_m)) - e.width_m / 2 / end * W); if (q < d) { d = q; best = e; } } return d < 14 ? best : null; }, z(px) { px = Direction.place(px / W) * W; return Math.max(0, Math.min(end, (px - pad()) / (W - 2 * pad()) * end)); },
    draw(way, z, part) {
      const k = Math.min(2, devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; if (!W) return; canvas.width = W * k; canvas.height = H * k; const g = canvas.getContext("2d"); g.scale(k, k); g.fillStyle = css("--wall"); g.fillRect(0, 0, W, H); Direction.canvas(g, W); g.font = "600 15px Barlow, sans-serif";
      for (const [row, c, r, name] of [[0.28, "x_mm", "rms_x_mm", "From above, x"], [0.77, "y_mm", "rms_y_mm", "From the side, y"]]) {
        const y = H * row, half = H * 0.105, mm = half / PIPE_MM;
        for (const e of order) { const [color, tall] = KIND[e.kind], w = Math.max(4, e.width_m / end * (W - 2 * pad())), x = X(e.z_m) - w / 2, h = H * tall * (e.name === "Gun" ? 0.9 : 1), dim = part && part.name !== e.name; g.globalAlpha = dim ? 0.45 : 1; g.fillStyle = color; for (const s of [-1, 1]) { const y0 = s < 0 ? y - half - h * 0.8 : y + half; if (e.kind === "cavity") { const n = e.name === "Gun" ? 2 : 7; g.fillRect(x, s < 0 ? y0 : y + half + h * 0.55, w, h * 0.25); for (let i = 0; i <= n; i++) g.fillRect(x + (w - 2.5) * i / n, y0, 2.5, h * 0.8); } else if (e.kind === "quadrupole") { g.beginPath(); g.moveTo(x, y + s * (half + h * 0.8)); g.lineTo(x + w, y + s * (half + h * 0.8)); g.lineTo(x + w * 0.72, y + s * (half + 2)); g.lineTo(x + w * 0.28, y + s * (half + 2)); g.fill(); } else g.fillRect(x, y0, w, h * 0.8); } g.globalAlpha = 1; }
        g.fillStyle = css("--ink-2"); g.fillRect(X(0), y - half - 3, X(end) - X(0), 3); g.fillRect(X(0), y + half, X(end) - X(0), 3); g.fillStyle = "#0a0e0c"; g.fillRect(X(0), y - half, X(end) - X(0), 2 * half);
        if (way) {
          g.save(); g.beginPath(); g.rect(X(0), y - half, X(end) - X(0), 2 * half); g.clip(); const w = way.line, n = w.z.length;
          for (const [m, a] of [[2.4, 0.2], [1.7, 0.3], [1, 0.5]]) { g.beginPath(); for (let i = 0; i < n; i++) g.lineTo(X(w.z[i]), y - (w[c][i] + m * w[r][i]) * mm); for (let i = n - 1; i >= 0; i--) g.lineTo(X(w.z[i]), y - (w[c][i] - m * w[r][i]) * mm); g.fillStyle = `rgba(74,214,84,${a})`; g.fill(); }
          g.fillStyle = "rgba(10,14,12,.62)"; g.fillRect(X(z), y - half, X(end) - X(z), 2 * half); g.restore();
        }
        for (const e of index.elements) if (e.kind === "screen") { g.fillStyle = "#cfd6d2"; g.fillRect(X(e.z_m) - 1, y - half, 2, 2 * half); }
        g.fillStyle = css("--ink"); g.fillRect(X(z) - 1.5, y - half - 14, 3, 2 * half + 28); g.textAlign = "left"; g.fillText(name, X(0), y - half - H * 0.115 - 6);
      }
    },
  };
  return view;
}
