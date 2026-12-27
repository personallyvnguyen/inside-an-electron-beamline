// Where each electron of a computed beam is at any place of the line: before YAG4 between the 96 places at which our tracker
// kept them (a curve with the right place and angle at both), behind it by the magnets' formulas (../lab/carry.js), as the
// twin does. So the bunch has no jump at a screen, and one electron can be followed.
import { Flight, START_M } from "../lab/carry.js";

const less = (a) => { let m = 0; for (const v of a) m += v / a.length; return Float32Array.from(a, (v) => v - m); };

// `beam`: live.js's, computed with `planes`; `stops`: the scene's, whose electrons are at every screen; `values`: all knobs
export function paths(beam, stops, values) {
  const p = beam.planes, ids = stops[0].raw.id, n = ids.length, four = stops.find((s) => s.name === "YAG4"); if (!p || !four) return null;
  const r = four.raw, flight = () => new Flight({ id: ids, x: r.x_mm, y: r.y_mm, xp: r.xp_mrad, yp: r.yp_mrad, dt: less(r.t_ps), dk: less(r.k_kev) }, beam.stats.YAG4.energy_mev, values);
  // the kept places, with the electrons in the scene's order; the times and energies from their means
  const Z = p.z, planes = []; for (let i = 0; i < Z.length; i++) { const c = Array.from({ length: 6 }, (_, k) => Float32Array.from(ids, (j) => p.all[(i * p.n + j) * 6 + k])); c[4] = less(c[4]); c[5] = less(c[5]); planes.push(c); }
  let first = 0; while (first < Z.length && planes[first][0].some((v) => v !== v)) first++;
  const go = flight(), from = Z[first];
  function at(z) {
    if (!(z >= from)) return null; if (z >= START_M) { const q = go.to(z); if (q.n !== n) return null; const o = q.now(); return o.x.some((v) => v !== v) ? null : o; }
    let i = first; while (i < Z.length - 2 && Z[i + 1] <= z) i++; const a = planes[i], b = planes[i + 1], d = Z[i + 1] - Z[i], t = Math.min(1, (z - Z[i]) / d), u = t * t, w = u * t, h = [2 * w - 3 * u + 1, (w - 2 * u + t) * d, 3 * u - 2 * w, (w - u) * d];
    const curve = (k) => Float32Array.from({ length: n }, (_, j) => h[0] * a[k][j] + h[1] * a[k + 2][j] + h[2] * b[k][j] + h[3] * b[k + 2][j]), line = (k) => Float32Array.from({ length: n }, (_, j) => a[k][j] + (b[k][j] - a[k][j]) * t);
    return { x: curve(0), y: curve(1), xp: line(2), yp: line(3), dt: line(4), dk: line(5) };
  }
  // The whole way of electron `i`: [[z, x, y], ...], every 5 cm
  function one(i, end) {
    const o = []; for (let k = first; k < Z.length; k++) { const next = Math.min(k + 1, Z.length - 1), m = next > k ? 3 : 1; for (let q = 0; q < m; q++) { const t = q / m, d = Z[next] - Z[k], a = planes[k], b = planes[next], u = t * t, w = u * t, h = [2 * w - 3 * u + 1, (w - 2 * u + t) * d, 3 * u - 2 * w, (w - u) * d], c = (e) => h[0] * a[e][i] + h[1] * a[e + 2][i] + h[2] * b[e][i] + h[3] * b[e + 2][i]; o.push([Z[k] + t * d, c(0), c(1)]); } }
    const pick = (a) => a.subarray(i, i + 1), alone = new Flight({ x: pick(r.x_mm), y: pick(r.y_mm), xp: pick(r.xp_mrad), yp: pick(r.yp_mrad), dt: new Float32Array(1), dk: new Float32Array(1) }, beam.stats.YAG4.energy_mev + less(r.k_kev)[i] / 1000, values);
    for (let z = START_M + 0.05; z < end; z += 0.05) { alone.to(z); o.push([z, alone.x[0], alone.y[0]]); } alone.to(end); o.push([end, alone.x[0], alone.y[0]]); return o;
  }
  return { at, one, from, n };
}
