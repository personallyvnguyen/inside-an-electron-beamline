// The pictures of all things in the inventory, taken in our own 3D room: one for each kind in names.json.
//   node pictures.mjs <the built site, OUT/new> <where to: shared/real/pictures>
// pictures/small.webp: 128 x 96 each, 8 in a row, in the order of names.json; pictures/<id>.webp: 400 x 300, for the card.
// Run it again when things are added to names.json or the room gets another light. Needs playwright (PLAYWRIGHT: its place, else the usual one).
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { createRequire } from "node:module";
const [site, to] = process.argv.slice(2).map((p) => path.resolve(p)), { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || "playwright");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".woff2": "font/woff2" }, LIMIT = 150e3;
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; fs.readFile(path.join(site, path.normalize(p)), (e, b) => { r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" }); r.end(b || ""); }); });
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await chromium.launch({ headless: true, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"], ...(process.env.BROWSER ? { executablePath: process.env.BROWSER } : {}) });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 1290 }, reducedMotion: "reduce" })).newPage(); page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/room/?names=off&detail=full&mode=light`); await page.waitForFunction(() => window.room, null, { timeout: 60000 }); await page.evaluate(() => scene3d.machine.rest);
const kinds = await page.evaluate(() => room.names.groups.flatMap((g) => g[1]).sort((a, b) => a.place - b.place).map((k) => k.id));
// What of a thing is in its picture, where that is not all of it [m from its place, as `own` in names.json]
const PART = { valve: [-.07, .07, -.5, .12, -.12, .12], cross: [-.12, .12, -.19, .16, -.02, .2], stack: [-.09, .09, -.3, .16, -.16, .16], pump: [-.2, .15, -.15, .12, -.02, .3], waveguide: [-.12, .12, -.4, .3, -.06, .1], blackpipe: [-.05, .05, -.22, .22, -.02, .08], rail: [-.16, .1, -.2, .2, -.02, .04], conduit: [-.2, .28, -.45, .2, -.02, .03], hoses: [-.25, .3, -.22, .16, -.25, .25], screen: [-.12, .12, -.12, .34, -.15, .15], older: [-1.1, .5, -.8, .4, -.3, .4],
  pipe: [-.17, .17, -.08, .03, -.03, .03], cables: [-.5, .5, -.4, .4, -.2, .2], bundle: [-.35, .35, -.2, .2, -.2, .2], tray: [-.6, .6, -.06, .05, -.15, .15], table: [-.7, .7, -.7, .12, 0, .8], redpipe: [1.4, 2.1, -.12, .12, -.04, .04], duct: [-.6, .6, -.03, .16, -.06, .15] };
// Which of its kind, in the order of names.json, where the one that is seen best says little
const WHICH = { corrector: 8, window: 0, screen: 0, tray: 0, duct: 0, rail: 0, conduit: 1, cables: 8, redpipe: 10 };
// and from where [degrees round and above], where another side says more
const SIDE = { corrector: [0, 8], rail: [0, 4], redpipe: [0, 18], window: [0, 6], cables: [0, 4], conduit: [0, 2], joint: [30, -8], tray: [40, -12], duct: [40, -8] };
const shots = await page.evaluate(async ([PART, WHICH, SIDE]) => {
  const s = scene3d, n = room.names, out = {}, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), u = s.machine.shared; s.pause(); s.cut(1); s.shift = 0; s.side = 0;
  const kinds = n.groups.flatMap((g) => g[1]), hold = (v) => { s.fly = null; s.view = { ...s.view, ...v }; s.turned = { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }; s.shift = 0; s.side = 0; };
  for (const k of kinds) {
    const part = PART[k.id], list = n.all(k.id), box = (t) => (part ? part.map((v, i) => (t.element ? [t.at[0], 0, 0] : t.at)[i >> 1] + v) : n.reach(t));
    // the one of its kind that is seen best
    let best = null, most = -1, t = null; const all = k.id in WHICH ? [list[WHICH[k.id]]] : list.filter((_, i) => i % Math.ceil(list.length / 6) === 0);
    for (const q of all) { hold({ x: q.at[0], y: 0, z: 0, az: 30, el: 10, d: 1.8, fov: 44 }); s._place(); const [v, m] = await n.view(q, box(q)); if (m > most) { most = m; best = v; t = q; } }
    s.at(t.at[0] < 9 ? 17.7 : 0.1); if (SIDE[k.id]) best = { ...best, az: SIDE[k.id][0], el: SIDE[k.id][1] }; hold(best); const b = box(t);
    // what it takes of the picture; the view is narrowed until it fills it
    const frame = () => { if (!b) { const p = s.project(...t.at) || [s.cssw / 2, s.cssh / 2]; return [p[0] - s.cssw * 0.3, p[0] + s.cssw * 0.3, p[1] - s.cssh * 0.3, p[1] + s.cssh * 0.3]; } const c = s.projects([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [b[i & 1], b[2 + (i >> 1 & 1)], b[4 + (i >> 2)]])).filter(Boolean), X = c.map((p) => p[0]), Y = c.map((p) => p[1]); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; };
    if (b) { const mid = [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2]; hold({ x: mid[0], y: mid[1], z: mid[2] }); const f = frame(), fill = Math.max((f[1] - f[0]) / s.cssw, (f[3] - f[2]) / s.cssh); hold({ fov: Math.min(60, Math.max(5, 2 * Math.atan(Math.tan(s.view.fov * Math.PI / 360) * fill * 1.02) * 180 / Math.PI)) }); }
    n.point(t); s.dirty = true; await wait(200); for (let i = 0; i < 40 && s.machine.busy; i++) await wait(100); await wait(500);
    const f = frame(), wide = Math.min(s.cssw, s.cssh * 4 / 3, Math.max((f[1] - f[0]) * 0.96, (f[3] - f[2]) * 0.96 * 4 / 3, 420)), high = wide * 0.75, x = Math.min(s.cssw - wide, Math.max(0, (f[0] + f[1] - wide) / 2)), y = Math.min(s.cssh - high, Math.max(0, (f[2] + f[3] - high) / 2));
    // the room steps back a little, the thing stands in the light
    const power = s.power; s.power = 0.72; u.lit.value = k.id === "cathode" ? 0 : 0.3; u.gain.value = 2.2; s.render(); s.power = power; const r = s.canvas.width / s.cssw, big = Object.assign(document.createElement("canvas"), { width: 400, height: 300 }), c = big.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(s.canvas, x * r, y * r, wide * r, high * r, 0, 0, 400, 300); u.gain.value = 1.7;
    out[k.id] = big; n.point(null);
  }
  window.shots = out; const data = {}; for (const [id, c] of Object.entries(out)) data[id] = c.toDataURL("image/webp", 0.8); return data;
}, [PART, WHICH, SIDE]);
fs.mkdirSync(to, { recursive: true }); for (const f of fs.readdirSync(to)) if (f.endsWith(".webp")) fs.unlinkSync(path.join(to, f));
const bytes = (d) => Buffer.from(d.split(",")[1], "base64"); let sum = 0; for (const [id, d] of Object.entries(shots)) { fs.writeFileSync(path.join(to, `${id}.webp`), bytes(d)); sum += bytes(d).length; }
let small, q = 0.86; do small = bytes(await page.evaluate(([ids, q]) => { const c = Object.assign(document.createElement("canvas"), { width: 1024, height: 96 * Math.ceil(ids.length / 8) }), p = c.getContext("2d"); p.imageSmoothingQuality = "high"; ids.forEach((id, i) => { const half = Object.assign(document.createElement("canvas"), { width: 200, height: 150 }), h = half.getContext("2d"); h.imageSmoothingQuality = "high"; h.drawImage(window.shots[id], 0, 0, 200, 150); p.drawImage(half, 128 * (i % 8), 96 * Math.floor(i / 8), 128, 96); }); return c.toDataURL("image/webp", q); }, [kinds, q])); while (small.length > LIMIT && (q -= 0.05) > 0.3);
fs.writeFileSync(path.join(to, "small.webp"), small); console.log(kinds.length, "pictures; small.webp", small.length, "bytes; the large ones together", sum); await browser.close(); server.close();
