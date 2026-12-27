// The beam as one sees it looking down the pipe: its electrons glow, a thin ring shows how it came into the part, the mm
// marks belong to the edge. One canvas, drawn only when asked.
//
//   const eye = new Eye(canvas);
//   eye.draw({ x, y, numbers }, { before: {x, y, a, b}, half: 12 });   // mm; half: from the middle to the edge
import { cloud } from "../cloud.js";

const TAU = 2 * Math.PI;
const PHOSPHOR = [156, 255, 108];

// One soft point of light, drawn once and stamped for every electron
function spark(size, [r, g, b], strength) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const p = c.getContext("2d"), m = size / 2;
  const light = p.createRadialGradient(m, m, 0, m, m, m);
  light.addColorStop(0, `rgba(${r + (255 - r) * 0.55}, ${g}, ${b + (255 - b) * 0.45}, .95)`);
  light.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, .5)`);
  light.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  p.globalAlpha = strength;
  p.fillStyle = light;
  p.fillRect(0, 0, size, size);
  return c;
}

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];

export class Eye {
  constructor(canvas) {
    this.canvas = canvas;
    this.pen = canvas.getContext("2d");
    this.sparks = new Map();
  }

  _size() {
    const c = this.canvas, k = Math.min(2, devicePixelRatio || 1);
    const side = Math.round(Math.min(c.clientWidth, c.clientHeight) * k);
    if (c.width !== side || c.height !== side) c.width = c.height = side;
    return { side, k };
  }

  draw(now, { before, half = 12, marks = true } = {}) {
    const { side, k } = this._size(), p = this.pen, m = side / 2;
    if (!side) return;
    const edge = m - (marks ? 22 * k : 2 * k), mm = edge / half;
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.globalCompositeOperation = "source-over";
    p.clearRect(0, 0, side, side);
    p.fillStyle = "#050807";
    p.beginPath(); p.arc(m, m, edge, 0, TAU); p.fill();
    p.save();
    p.clip();
    this._cross(m, mm, half, k);
    if (now) this._light(now, m, mm, Math.max(7, side / 46));
    if (before) this._ring(before, m, mm, k);
    p.restore();
    if (marks) this._marks(m, edge, mm, half, k);
  }

  _cross(m, mm, half, k) {
    const p = this.pen;
    p.strokeStyle = "rgba(255, 255, 255, .13)";
    p.lineWidth = k;
    p.beginPath();
    p.moveTo(m - half * mm, m); p.lineTo(m + half * mm, m);
    p.moveTo(m, m - half * mm); p.lineTo(m, m + half * mm);
    p.stroke();
  }

  // A dense spot is brighter than a wide one, but never only white: the light of one electron falls with the crowd's
  _light({ x, y, numbers }, m, mm, size) {
    const p = this.pen, w = Math.round(size), wide = numbers ? numbers.rms_x_mm * numbers.rms_y_mm : 10;
    const crowd = x.length * w * w * 0.3 / (4 * Math.PI * Math.max(0.02, wide) * mm * mm);
    // in steps of a tenth, so that few pictures of a spark have to be made
    const strength = Math.min(0.7, Number((1.15 / crowd ** 0.72).toPrecision(1))), key = `${w} ${strength}`;
    if (!this.sparks.has(key)) this.sparks.set(key, spark(w, PHOSPHOR, strength));
    const s = this.sparks.get(key), side = 2 * m, at = this.at?.length === 2 * x.length ? this.at : (this.at = new Float32Array(2 * x.length));
    let n = 0;
    for (let i = 0; i < x.length; i++) if (x[i] === x[i]) { at[2 * n] = m + x[i] * mm; at[2 * n + 1] = m - y[i] * mm; n++; }
    p.globalCompositeOperation = "lighter";
    if (!cloud(p, [0, 0, side, side], at, n, { sprite: s })) for (let i = 0; i < n; i++) p.drawImage(s, at[2 * i] - w / 2, at[2 * i + 1] - w / 2);
    p.globalCompositeOperation = "source-over";
  }

  // Twice the rms size holds nearly all electrons of a beam like this
  _ring({ x, y, a, b }, m, mm, k) {
    const p = this.pen;
    p.strokeStyle = "rgba(255, 255, 255, .85)";
    p.lineWidth = 1.25 * k;
    p.beginPath();
    p.ellipse(m + x * mm, m - y * mm, 2 * a * mm, 2 * b * mm, 0, 0, TAU);
    p.stroke();
  }

  _marks(m, edge, mm, half, k) {
    const p = this.pen, step = STEPS.find((s) => half / s <= 6) || 100;
    p.strokeStyle = p.fillStyle = getComputedStyle(this.canvas).color;
    p.lineWidth = k;
    p.beginPath(); p.arc(m, m, edge + 0.5 * k, 0, TAU); p.stroke();
    p.font = `${12 * k}px Barlow, sans-serif`;
    p.textAlign = "center"; p.textBaseline = "middle";
    // the marks stand on the circle, at the angle where a line straight down from each mm meets it
    for (let v = 0; v <= half * 0.8; v += step) for (const s of v ? [-1, 1] : [1]) {
      const a = Math.acos(s * v / half), c = Math.cos(a), t = Math.sin(a);
      p.beginPath();
      p.moveTo(m + edge * c, m + edge * t); p.lineTo(m + (edge + 6 * k) * c, m + (edge + 6 * k) * t);
      p.stroke();
      p.fillText(String(Number(v.toPrecision(2))), m + (edge + 14 * k) * c, m + (edge + 14 * k) * t);
    }
  }
}
