"use strict";

// A cloud of macroparticles drawn sharp, with axes: the beam's picture at a screen, or its phase space. Load after glow.js.
//
//   Spot.draw(canvas, { x, y,                 // two lists of numbers of the same length
//     how: "camera" | "dots" | "density",     // as a camera sees it, each macroparticle as a dot, or density with contour lines
//     mid: [0, 0], half: [5, 5],              // the middle of the picture and how far it reaches, in the units of x and y;
//                                             // left out: fitted to the cloud (Spot.fit)
//     same: true,                             // x and y have one scale, as in a picture of the screen
//     labels: ["x, mm", "y, mm"],
//     size: [600, 500], ratio: 2,             // for a canvas that is not on the page
//     ellipse: true,                         // the rms ellipse of the cloud
//     over: (c, X, Y, { left, top, w, h }) => {} })   // draws on top, inside the axes: X and Y turn values into places (marks.js)
//
// returns { half, outside: how many macroparticles lie beyond the picture, smooth: [x, y], the smoothing's rms }. The canvas
// is drawn in the pixels of the display at its size on the page; the colours of the axes are the page's own.

const Spot = (() => {
  // The part of the beam inside each contour line
  const INSIDE = [0.25, 0.5, 0.75, 0.95];
  const EDGE = { left: 66, right: 12, top: 10, bottom: 44 }, CELLS = 220;

  const mean = (v) => { let s = 0; for (const a of v) s += a; return v.length ? s / v.length : 0; };
  const moment = (a, b, ma, mb) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - ma) * (b[i] - mb); return a.length ? s / a.length : 0; };
  // The smallest usual step, 1, 2 or 5 of its power of ten, that is `v` or more
  const nice = (v) => { const p = 10 ** Math.floor(Math.log10(v)), q = v / p; return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 5 ? 5 : 10) * p; };

  // The middle of `v`, and how far from it a picture reaches that has 995 of 1,000 of them and some room
  function fit(v) {
    const mid = mean(v), far = Float64Array.from(v, (a) => Math.abs(a - mid)).sort(), at = far.length ? far[Math.min(far.length - 1, Math.floor(far.length * 0.995))] : 0;
    return [mid, at * 1.18 || 1];
  }

  function draw(canvas, o) {
    const r = o.ratio || Math.min(3, globalThis.devicePixelRatio || 1), [W, H] = o.size || [canvas.clientWidth, canvas.clientHeight], w = W - EDGE.left - EDGE.right, h = H - EDGE.top - EDGE.bottom, c = canvas.getContext("2d");
    if (w < 20 || h < 20) return null;
    const pw = Math.round(W * r), ph = Math.round(H * r); if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; } c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W + 1, H + 1);
    const [fx, fy] = o.mid && o.half ? [] : [fit(o.x), fit(o.y)], mid = o.mid || [fx[0], fy[0]], half = [...(o.half || [fx[1], fy[1]])];
    // one scale: the smaller side of the picture has what was asked for
    if (o.same) { const k = Math.min(w, h) / 2 / Math.max(...half); half[0] = w / 2 / k; half[1] = h / 2 / k; }
    const X = (v) => EDGE.left + w / 2 + (v - mid[0]) / half[0] * w / 2, Y = (v) => EDGE.top + h / 2 - (v - mid[1]) / half[1] * h / 2;
    let outside = 0, smooth = null;
    for (let i = 0; i < o.x.length; i++) if (Math.abs(o.x[i] - mid[0]) > half[0] || Math.abs(o.y[i] - mid[1]) > half[1]) outside++;
    c.save(); c.beginPath(); c.rect(EDGE.left, EDGE.top, w, h); c.clip(); c.fillStyle = "#040605"; c.fillRect(EDGE.left, EDGE.top, w, h);
    if (o.how === "dots" || o.x.length < 30) dots(c, { ...o, high: h }, X, Y, r, w); else smooth = cloud(c, o, X, Y, mid, half, w, h);
    if (o.ellipse && o.x.length > 2) ellipse(c, o, X, Y);
    if (o.over) o.over(c, X, Y, { left: EDGE.left, top: EDGE.top, w, h });
    c.restore(); axes(c, o, X, Y, mid, half, w, h);
    return { half, mid, outside, smooth };
  }

  // Small and round, and lighter where many lie on one another
  function dots(c, o, X, Y, r, w) {
    const n = o.x.length, size = Math.max(1 / r, Math.min(1.5, w / 260) * Math.min(1, (3000 / n) ** 0.25));
    const alpha = Math.min(0.9, Math.max(0.35, (2500 / n) ** 0.4 * 0.8)), box = [EDGE.left, EDGE.top, w, o.high];
    // by the graphics chip where the page has cloud.js
    if (globalThis.Cloud) { const at = new Float32Array(2 * n); for (let i = 0; i < n; i++) { at[2 * i] = X(o.x[i]); at[2 * i + 1] = Y(o.y[i]); } if (globalThis.Cloud(c, box, at, n, { r: size, color: [180 / 255, 245 / 255, 124 / 255, alpha] })) return; }
    c.fillStyle = "#b4f57c"; c.globalAlpha = alpha;
    for (let i = 0; i < n; i++) { c.beginPath(); c.arc(X(o.x[i]), Y(o.y[i]), size, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }

  // The density, smoothed as little as the number of macroparticles allows; with the lines that hold a part of the beam
  function cloud(c, o, X, Y, mid, half, w, h) {
    const m = o.x.length, nx = Math.round(w >= h ? CELLS : CELLS * w / h), ny = Math.round(w >= h ? CELLS * h / w : CELLS), f = new Float32Array(nx * ny), lines = o.how === "density";
    for (let i = 0; i < m; i++) { const a = Math.floor(((o.x[i] - mid[0]) / half[0] + 1) / 2 * nx), b = Math.floor((1 - (o.y[i] - mid[1]) / half[1]) / 2 * ny); if (a >= 0 && a < nx && b >= 0 && b < ny) f[b * nx + a]++; }
    // the usual width for a density from m points is rms / m^(1/6); a camera's picture has less, and more grain
    // and a cloud that is narrow on a slant is smoothed less, or it would look wide
    const [ma, mb] = [mean(o.x), mean(o.y)], slant = moment(o.x, o.y, ma, mb) ** 2 / (moment(o.x, o.x, ma, ma) * moment(o.y, o.y, mb, mb) || 1), part = (lines ? 0.9 : 0.55) * m ** (-1 / 6) * Math.max(0.35, Math.sqrt(Math.max(0, 1 - slant))), per = [nx / 2 / half[0], ny / 2 / half[1]], s = [o.x, o.y].map((v, k) => { const a = mean(v); return Math.max(0.8, Math.min(CELLS / 10, Math.sqrt(moment(v, v, a, a)) * part * per[k])); });
    const g = blur(blur(f, nx, ny, s[0], true), nx, ny, s[1], false);
    let top = 0; for (const v of g) top = Math.max(top, v);
    const im = new ImageData(nx, ny), p = new Uint32Array(im.data.buffer), q = top ? (SHADES.length - 1) / top : 0;
    for (let i = 0; i < g.length; i++) p[i] = SHADES[Math.round(g[i] * q * (lines ? 0.8 : 1))];
    const t = document.createElement("canvas"); t.width = nx; t.height = ny; t.getContext("2d").putImageData(im, 0, 0);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(t, EDGE.left, EDGE.top, w, h);
    if (lines && top) contours(c, g, nx, ny, w, h);
    return s.map((v, k) => v / per[k]);
  }

  // Around the densest places, a line that has each part of INSIDE within it
  function contours(c, g, nx, ny, w, h) {
    const order = Float32Array.from(g).sort(); let all = 0; for (const v of order) all += v;
    const levels = INSIDE.map((part) => { let s = 0, i = order.length; while (i > 0 && s < part * all) s += order[--i]; return order[i]; });
    const px = (i) => EDGE.left + (i + 0.5) / nx * w, py = (j) => EDGE.top + (j + 0.5) / ny * h;
    levels.forEach((v, l) => {
      c.strokeStyle = "#fff"; c.lineWidth = l === 1 ? 2 : 1.1; c.globalAlpha = l === 3 ? 0.6 : 1; c.beginPath();
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = g[j * nx + i], b = g[j * nx + i + 1], d = g[(j + 1) * nx + i + 1], e = g[(j + 1) * nx + i], k = (a > v) | (b > v) << 1 | (d > v) << 2 | (e > v) << 3;
        if (k === 0 || k === 15) continue;
        const at = (u, z) => (v - u) / (z - u), side = [[i + at(a, b), j], [i + 1, j + at(b, d)], [i + at(e, d), j + 1], [i, j + at(a, e)]];
        for (const [m, n] of PAIRS[k]) { c.moveTo(px(side[m][0]), py(side[m][1])); c.lineTo(px(side[n][0]), py(side[n][1])); }
      }
      c.stroke();
    });
    c.globalAlpha = 1;
  }
  // Which sides of a cell a line goes through, by which of its corners are above it
  const PAIRS = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[0, 3]] };

  function ellipse(c, o, X, Y) {
    const a = mean(o.x), b = mean(o.y), xx = moment(o.x, o.x, a, a), xy = moment(o.x, o.y, a, b), yy = moment(o.y, o.y, b, b), s = Math.sqrt(xx), k = xy / s, z = Math.sqrt(Math.max(0, yy - k * k));
    c.strokeStyle = "#ffab6b"; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i <= 120; i++) { const t = i / 60 * Math.PI; c.lineTo(X(a + s * Math.cos(t)), Y(b + k * Math.cos(t) + z * Math.sin(t))); }
    c.stroke();
  }

  function axes(c, o, X, Y, mid, half, w, h) {
    const color = (n) => getComputedStyle(c.canvas.isConnected ? c.canvas : document.documentElement).getPropertyValue(n).trim(), F = EDGE.top + h;
    c.font = "16px Barlow, sans-serif"; c.fillStyle = color("--ink-2"); c.strokeStyle = color("--edge"); c.lineWidth = 1; c.strokeRect(EDGE.left + 0.5, EDGE.top + 0.5, w - 1, h - 1);
    const [qx, qy] = o.same ? [nice(2 * half[0] / (w / 40)), nice(2 * half[0] / (w / 40))] : [nice(2 * half[0] / (w / 42)), nice(2 * half[1] / (h / 32))], text = (v, q) => (Math.abs(v) < q / 1e6 ? "0" : v.toFixed(Math.max(0, -Math.floor(Math.log10(q) + 1e-9))).replace("-", "\u2212"));
    c.beginPath(); c.textAlign = "center";
    for (let v = Math.ceil((mid[0] - half[0]) / qx) * qx; v <= mid[0] + half[0]; v += qx) { const x = X(v); c.moveTo(x, F); c.lineTo(x, F - 5); if (x > EDGE.left + 8 && x < EDGE.left + w - 8) c.fillText(text(v, qx), x, F + 17); }
    c.textAlign = "right";
    for (let v = Math.ceil((mid[1] - half[1]) / qy) * qy; v <= mid[1] + half[1]; v += qy) { const y = Y(v); c.moveTo(EDGE.left, y); c.lineTo(EDGE.left + 5, y); if (y > EDGE.top + 8 && y < F - 6) c.fillText(text(v, qy), EDGE.left - 6, y + 5); }
    c.stroke(); c.fillStyle = color("--ink"); c.textAlign = "center"; c.fillText(o.labels[0], EDGE.left + w / 2, F + 37);
    c.save(); c.translate(13, EDGE.top + h / 2); c.rotate(-Math.PI / 2); c.fillText(o.labels[1], 0, 0); c.restore();
  }

  // Why the beam is as wide as it is at `z` [m], in one sentence: from the width along the line `along` ([{z, rms_x_mm,
  // rms_y_mm}, ...], a beam's z1 and z2) and what acts on it (`elements`: {name, kind, z_m}; `strength(name)`: K1 of a
  // quadrupole or the current of a solenoid)
  function why(along, z, elements, strength, screen) {
    const p = along.flatMap((e) => Array.from(e.z, (v, i) => ({ z: v, x: e.rms_x_mm[i], y: e.rms_y_mm[i] }))).filter((v) => v.z <= z + 0.02 && v.x > 0), end = p.at(-1);
    if (!end) return "No electrons arrive here.";
    const a = end.x >= end.y ? "x" : "y", w = end[a], mm = (v) => `${v.toFixed(v < 1 ? 2 : 1)} mm`, all = Math.max(end.x, end.y) < 1.1 * Math.min(end.x, end.y), size = `At ${screen} the beam is ${mm(w)} rms ${all ? "wide and high" : a === "x" ? "wide" : "high"}`;
    // back to where it was last at its narrowest, or its widest
    let i = p.length - 1, j = i;
    while (i > 0 && p[i - 1][a] <= p[i][a] * 1.0005) i--;
    while (j > 0 && p[j - 1][a] >= p[j][a] * 0.9995) j--;
    const between = (from) => elements.filter((e) => e.z_m > from && e.z_m < z), off = (from) => between(from).filter((e) => /^(quadrupole|solenoid)$/.test(e.kind) && Math.abs(strength(e.name) || 0) > (e.kind === "solenoid" ? 5 : 1e-3));
    const apart = between(p[i].z).filter((e) => e.kind === "quadrupole" && (strength(e.name) || 0) * (a === "x" ? -1 : 1) > 1e-3).map((e) => e.name);
    if (w > 1.15 * p[i][a]) return `${size} because it spreads on the way: it was ${mm(p[i][a])} at ${p[i].z.toFixed(1)} m, and its electrons then fly ${(z - p[i].z).toFixed(1)} m in slightly different directions${apart.length ? `, which ${apart.join(" and ")} drive${apart.length > 1 ? "" : "s"} further apart` : ""}.`;
    if (p[j][a] > 1.15 * w) return `${size} and is being squeezed: it was ${mm(p[j][a])} at ${p[j].z.toFixed(1)} m.`;
    let k = p.length - 1; while (k > 0 && Math.abs(p[k - 1][a] / w - 1) < 0.15) k--;
    return `${size} because it has been about this size since ${p[k].z.toFixed(1)} m: its electrons fly nearly side by side${off(p[k].z).length ? "" : ", and no magnet on the way squeezes them"}.`;
  }

  return { INSIDE, EDGE, draw, fit, why };
})();
