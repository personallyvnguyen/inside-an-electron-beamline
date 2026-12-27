// "Fill the screen" of the comparison in 3D: how near the camera is, and what shows how a bunch changes: the outline of
// its size at the start of the line, the curve of its width under each picture, and its name with its size in the corner.
//
//   const big = new Big(page, end);          // page: sim.js's state; end: the length of the line [m]
//   big.tiles(page.tiles);                   // after new pictures: {title, box, beam}
//   const v = big.view(at, beams at `at`);   // {half, ring, start} for Bunches.draw(); v.moving: draw again
import { LONGER } from "./bunches.js";

const RAD = Math.PI / 180, MM_PS = 0.299792458;
// A picture reaches this many rms sizes from the middle of its bunch: the edge of an evenly filled one is at 2.2
const EDGE = 2.35;
// While it plays the camera stays until the bunch leaves the picture or fills less than this part of it
const SMALL = 0.6, SPARE = 1.12;
// The camera needs about this long to come nearer [s]
const GLIDE = 0.22;
const RINGS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20];
const few = (v) => (v >= 10 ? v.toFixed(1) : v.toFixed(2));
const text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const make = (tag, className) => Object.assign(document.createElement(tag), { className });

// The ring that is easiest to compare with a picture that reaches `half` mm
export const ringFor = (half) => RINGS.reduce((a, r) => (Math.abs(Math.log(r / half)) < Math.abs(Math.log(a / half)) ? r : a));

// How many mm the picture has to reach, in half of its smaller side, so that the bunch `o` just fits in `w` by `h` pixels
export function need(o, { az, el }, w, h) {
  const a = az * RAD, e = el * RAD, small = Math.min(w, h);
  // the directions to the right and up in the picture, for (along the beam, up, to the viewer)
  const right = [Math.cos(a), 0, -Math.sin(a)], up = [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)];
  let n = 0, sr = 0, qr = 0, su = 0, qu = 0;
  for (let i = 0; i < o.x.length; i++) {
    const s = -o.dt[i] * MM_PS * LONGER, y = o.y[i], v = -o.x[i];
    if (s + y + v !== s + y + v) continue;
    const r = right[0] * s + right[2] * v, u = up[0] * s + up[1] * y + up[2] * v;
    n++; sr += r; qr += r * r; su += u; qu += u * u;
  }
  if (!n) return 0.1;
  const reach = (s, q) => Math.abs(s / n) + EDGE * Math.sqrt(Math.max(0, q / n - (s / n) ** 2));
  return Math.max(reach(sr, qr) * small / w, reach(su, qu) * small / h, 0.05);
}

export class Big {
  constructor(page, end) { this.page = page; this.end = end; this.list = []; this.then = 0; }

  tiles(list) {
    this.list = list;
    for (const t of list) {
      const tag = make("p", "tag"), curve = make("div", "curve");
      t.tag = document.createElement("span");
      tag.append(Object.assign(document.createElement("b"), { textContent: t.title }), " ", t.tag);
      t.curve = document.createElement("canvas");
      t.mark = document.createElement("i");
      curve.append(t.curve, t.mark);
      curve.setAttribute("aria-hidden", "true");
      t.hole = t.box.querySelector(".hole");
      t.hole.after(curve);
      t.box.append(tag);
    }
  }

  // Where the camera of each picture stands now
  view(at, turn) {
    const now = performance.now(), dt = Math.min(0.1, (now - this.then) / 1000), page = this.page;
    const rests = !page.flying && !page.grab && !page.glide, seen = this.list.map((t) => t.hole.clientWidth > 0);
    const wants = this.list.map((t, i) => (at[i] && seen[i] ? need(at[i], turn, t.hole.clientWidth, t.hole.clientHeight) : 0));
    // pictures of the same scale reach as far as the largest bunch needs
    if (!page.own) wants.fill(Math.max(...wants));
    this.then = now;
    let moving = false;
    const half = this.list.map((t, i) => {
      const want = wants[i];
      if (!want) return 1;
      if (!t.goal || rests) t.goal = want;
      else if (want > t.goal || want < SMALL * t.goal) t.goal = want * SPARE;
      // the first picture is there at once
      if (!t.half || !at[i]) t.half = t.goal;
      t.half *= (t.goal / t.half) ** Math.min(1, dt / GLIDE);
      if (Math.abs(t.goal / t.half - 1) > 0.003) moving = true; else t.half = t.goal;
      return t.half;
    });
    return { half, ring: half.map(ringFor), start: this.list.map((t) => this._start(t)), moving };
  }

  // The bunch's size as it begins: half its axes [mm], along the beam, up and across
  _start(t) {
    if (!t.beam) return null;
    if (t.began?.of !== t.beam || t.began.ready !== t.beam.ready) {
      // the length of the macroparticles as they leave the metal, the stored run has none there
      const { numbers: q, dt } = t.beam.at(0), there = dt.filter((v) => v === v);
      const long = Math.sqrt(there.reduce((a, v) => a + v * v, 0) / (there.length || 1));
      t.began = { of: t.beam, ready: t.beam.ready, size: [2.2 * long * MM_PS * LONGER, 2.2 * q.rms_y_mm, 2.2 * q.rms_x_mm] };
    }
    return t.began.size;
  }

  // The names' sizes, and the curves with the place
  show(z) {
    const width = (t) => t.beam.line().rms_x_mm, there = this.list.filter((t) => t.beam);
    const top = Math.max(...there.map((t) => (t.most ??= Math.max(...width(t)))));
    for (const t of there) {
      const q = t.beam.numbers(z);
      text(t.tag, `${few(q.rms_x_mm)} \u00d7 ${few(q.rms_y_mm)} mm`);
      t.mark.style.left = `${z / this.end * 100}%`;
      this._curve(t, this.page.own ? t.most : top);
    }
  }

  // Drawn again only when its size or its scale is another one
  _curve(t, top) {
    const c = t.curve, k = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k), key = `${w} ${h} ${top}`;
    if (!w || t.drawn === key) return;
    t.drawn = key;
    c.width = w;
    c.height = h;
    const g = c.getContext("2d"), l = t.beam.line(), path = new Path2D();
    l.z.forEach((z, i) => path.lineTo(z / this.end * w, h - k - l.rms_x_mm[i] / top * (h - 3 * k)));
    g.lineWidth = 1.5 * k;
    g.strokeStyle = "#7fe07a";
    g.stroke(path);
    path.lineTo(w, h);
    path.lineTo(0, h);
    g.fillStyle = "rgba(80, 190, 90, .18)";
    g.fill(path);
  }
}
