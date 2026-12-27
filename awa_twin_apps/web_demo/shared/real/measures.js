// Measures laid over the photorealistic room: along the floor from the cathode to the last screen with a mark at each metre, the
// distances between the main parts, the height of the beam above the floor, and a bar of one metre to compare with.
//
//   const m = measures(scene, box);   // `scene` from ../beam3d/beam3d.js with `real`; the box needs a position of its own
//   m.show(true); m.on; m.taken       // `taken`: where its words stand [CSS px], for names.js to keep free
//
// Lengths come from the run's index.json (the lattice), so they are exact. The height is not in the lattice: the room was fitted to the
// photograph of 2012 with the floor 1.2 m under the beam, so "about" stands before it.
const FLOOR = -1.195, NEAR = -0.60, FAR = -0.92, HIGH = 1.2; // the two lines lie in the aisle, beside the table
const metres = (v) => `${v.toFixed(2)} m`;

export function measures(scene, box, { again = () => {} } = {}) {
  const sheet = document.createElement("canvas"), pen = sheet.getContext("2d"); sheet.setAttribute("role", "img"); sheet.hidden = true;
  Object.assign(sheet.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" }); scene.canvas.after(sheet);
  const parts = scene.index.elements, end = parts.filter((e) => e.kind === "screen").at(-1).z_m;
  const stops = [["Cathode", 0], ...parts.filter((e) => ["cavity", "screen"].includes(e.kind) && e.name !== "Gun" || ["DQ1", "DQ4"].includes(e.name)).map((e) => [e.name, e.z_m])].sort((a, b) => a[1] - b[1]);
  sheet.setAttribute("aria-label", `Measures: ${metres(end)} from the cathode to the last screen. ${stops.slice(1).map(([n, z], i) => `${stops[i][0]} to ${n} ${metres(z - stops[i][1])}`).join(", ")}. The beam is about ${HIGH} m above the floor.`);
  let on = false, seen = "", taken = [];
  const along = () => scene.projects(Array.from({ length: 60 }, (_, i) => [end * i / 59, FLOOR, NEAR]));

  function draw() {
    const W = scene.cssw, H = scene.cssh, k = Math.min(2, devicePixelRatio || 1), dark = document.documentElement.dataset.mode === "dark", ink = dark ? "#f2f4ef" : "#14181a", paper = dark ? "rgba(18,23,23,.86)" : "rgba(252,252,249,.92)", mark = dark ? "#ffd23c" : "#b3261e";
    if (sheet.width !== Math.round(W * k) || sheet.height !== Math.round(H * k)) { sheet.width = Math.round(W * k); sheet.height = Math.round(H * k); }
    pen.setTransform(k, 0, 0, k, 0, 0); pen.clearRect(0, 0, W, H); pen.lineCap = "butt"; taken = [];
    const words = []; // written last, over all lines
    const inside = (p) => p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H, gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    // a straight line of the room; what lies behind the viewer is left out
    const run = (a, b) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.12)); return scene.projects(Array.from({ length: n + 1 }, (_, i) => a.map((v, j) => v + (b[j] - v) * i / n))); };
    const stroke = (list, colour, width, dash = []) => { for (const [c, w, d] of [[paper, width + 2.4, []], [colour, width, dash]]) { pen.strokeStyle = c; pen.lineWidth = w; pen.setLineDash(d); pen.beginPath(); let was = null; for (const p of list) { if (p && was) { pen.lineTo(...p); } else if (p) pen.moveTo(...p); was = p; } pen.stroke(); } pen.setLineDash([]); };
    const write = (text, at, { size = 14, colour = ink, plate = true } = {}) => {
      pen.font = `600 ${size}px Barlow, sans-serif`; const w = pen.measureText(text).width + (plate ? 12 : 4), h = size + (plate ? 8 : 2), x = Math.min(W - w - 6, Math.max(6, at[0] - w / 2)), y = at[1] - h / 2, r = { x, y, w, h };
      if (y < 4 || y + h > H - 4 || taken.some((o) => x < o.x + o.w + 3 && o.x < x + w + 3 && y < o.y + o.h + 3 && o.y < y + h + 3)) return false;
      taken.push(r); words.push(() => { pen.font = `600 ${size}px Barlow, sans-serif`; if (plate) { pen.fillStyle = paper; pen.beginPath(); pen.roundRect(x, y, w, h, 3); pen.fill(); }
      pen.textBaseline = "middle"; pen.textAlign = "center"; if (!plate) { pen.strokeStyle = paper; pen.lineWidth = 4; pen.strokeText(text, x + w / 2, y + h / 2 + 1); } pen.fillStyle = colour; pen.fillText(text, x + w / 2, y + h / 2 + 1); }); return true;
    };
    const X = Math.min(end - 0.4, Math.max(0.5, scene._held().x)); // where one looks

    // the whole length, and a mark at each metre
    const all = run([0, FLOOR, NEAR], [end, FLOOR, NEAR]); stroke(all, mark, 2.2);
    const at = [...Array(Math.floor(end) + 1).keys()], ends = [0, end].map((x) => run([x, FLOOR, NEAR - 0.14], [x, FLOOR, NEAR + 0.14])); for (const e of ends) stroke(e, mark, 3);
    for (const m of at) stroke(run([m, FLOOR, NEAR - (m % 5 ? 0.05 : 0.09)], [m, FLOOR, NEAR + (m % 5 ? 0.05 : 0.09)]), mark, 1.8);
    // the words for the whole length stand on it, near the middle of what is in view
    const view = all.filter(inside); if (view.length > 6) { const p = view[Math.floor(view.length * 0.5)]; write(`${metres(end)} from the cathode to the last screen`, [p[0], p[1] + 24], { size: 16, colour: mark }) || write(`${metres(end)} from the cathode to the last screen`, [p[0], p[1] - 24], { size: 16, colour: mark }); }

    // the beam's height, where one looks, and beside it one metre in steps of 10 cm
    const up = X, high = run([up, FLOOR, NEAR], [up, 0, NEAR]);
    stroke(high, ink, 2); for (const y of [FLOOR, 0]) stroke(run([up - 0.06, y, NEAR], [up + 0.06, y, NEAR]), ink, 2); stroke(run([up, 0, NEAR], [up, 0, 0]), ink, 1.2, [5, 4]);
    const bar = run([up + 0.3, FLOOR, NEAR], [up + 0.3, FLOOR + 1, NEAR]).filter(Boolean); if (bar.length > 2) { const a = bar[0], b = bar.at(-1), w = Math.max(3, gap(a, b) * 0.035); pen.strokeStyle = paper; pen.lineWidth = w + 3; pen.beginPath(); pen.moveTo(...a); pen.lineTo(...b); pen.stroke(); for (let i = 0; i < 10; i++) { const [p, q] = scene.projects([[up + 0.3, FLOOR + i / 10, NEAR], [up + 0.3, FLOOR + (i + 1) / 10, NEAR]]); if (!p || !q) continue; pen.strokeStyle = i % 2 ? "#ffffff" : "#14181a"; pen.lineWidth = w; pen.beginPath(); pen.moveTo(...p); pen.lineTo(...q); pen.stroke(); } if (inside(b)) write("This bar: 1 m", [b[0], b[1] - 14]); }
    for (const q of [0.6, 0.8, 0.4, 0.22, 0.1, 0.95]) { const m = high[Math.floor(high.length * q)]; if (inside(m) && write(`Beam: about ${HIGH} m above the floor`, m)) break; }

    // from part to part, on the second line; a thin line drops from each part to it
    stroke(run([0, FLOOR, FAR], [end, FLOOR, FAR]), ink, 1.4);
    stops.forEach(([name, x], i) => {
      stroke(run([x, FLOOR, FAR - 0.07], [x, FLOOR, FAR + 0.07]), ink, 1.8); if (Math.abs(x - X) < 5) stroke(run([x, -0.4, -0.45], [x, FLOOR, FAR]), ink, 0.9, [4, 5]);
      if (!i) return; const x0 = stops[i - 1][1], [a, b, c] = scene.projects([[x0, FLOOR, FAR], [x, FLOOR, FAR], [(x + x0) / 2, FLOOR, FAR - 0.1]]); if (!inside(c)) return;
      const full = `${stops[i - 1][0]} to ${name}: ${metres(x - x0)}`, d = a && b ? gap(a, b) : 999; if (d > 150) write(full, c); else if (d > 34) write(metres(x - x0), c, { size: 13 });
    });
    let last = null; for (const [i, p] of scene.projects(at.map((x) => [x, FLOOR, NEAR - 0.17])).entries()) if (inside(p) && (!last || gap(p, last) > 30) && write(i ? String(i) : "0 m", p, { size: 14, plate: false, colour: mark })) last = p;
    for (const f of words) f();
    again();
  }
  scene.on("frame", () => {
    if (!on) return; scene._place(); const now = `${scene.hand} ${scene.cssw} ${scene.cssh} ${scene.eye.projectionMatrix.elements[0].toFixed(4)} ${scene.eye.projectionMatrix.elements[8].toFixed(4)} ${scene.eye.projectionMatrix.elements[9].toFixed(4)} ${scene.eye.matrixWorld.elements.map((v) => v.toFixed(4))} ${document.documentElement.dataset.mode}`;
    if (now !== seen) { seen = now; draw(); }
  });
  return { get on() { return on; }, // how much of the line can be seen from here [m]
    get inView() { scene._place(); return along().filter((p) => p && p[0] > 0 && p[0] < scene.cssw && p[1] > 0 && p[1] < scene.cssh).length * end / 60; }, get taken() { return on ? taken : []; }, show(yes) { on = Boolean(yes); sheet.hidden = !on; seen = ""; scene.dirty = true; if (!on) again(); return this; }, end() { on = false; sheet.remove(); } };
}
