// How far the axes of a graph reach. The standard is one scale for the whole flight, so that what moves on the picture is
// the beam and not the axes; "Fit to the beam" follows the beam instead. Neither ever steps: a new scale is glided to.
//
// Only the angles in the gun are many times larger than all later ones (accelerating shrinks them): there the scale is a
// larger one, which goes over into the flight's between GUN_FROM and GUN_TO.
const COLUMNS = { x: ["x", "xp"], y: ["y", "yp"], energy: ["dt", "dk"] };
const GUN_FROM = 0.3, GUN_TO = 0.8, PLACES = 70;
// A cloud's edge in rms sizes, and with room to spare when it is fitted; the time of the glide in seconds
const EDGE = 2.7, ROOM = 3.1, GLIDE = 0.3;

function size(v) {
  let n = 0, s = 0, q = 0;
  for (const a of v) if (a === a) { n++; s += a; q += a * a; }
  s /= n || 1;
  return { mid: Math.abs(s), rms: Math.sqrt(Math.max(0, q / (n || 1) - s * s)) };
}
const nice = (v) => {
  const e = 10 ** Math.floor(Math.log10(v || 1));
  return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((q) => q * e >= v * 0.999) * e;
};
const ease = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };

export class Scales {
  constructor(end) { this.end = end; this.flights = new WeakMap(); this.shown = {}; }

  // The largest reach of each column of `beam`, in the gun and behind it
  _flight(beam) {
    const known = this.flights.get(beam);
    if (known && known.ready === beam.ready) return known;
    const most = { ready: beam.ready, gun: {}, rest: {} };
    for (let i = 0; i <= PLACES; i++) {
      const z = 0.05 + (this.end - 0.05) * (i / PLACES) ** 1.6, at = beam.at(z), part = z < GUN_TO ? most.gun : most.rest;
      for (const k of ["x", "y", "xp", "yp", "dt", "dk"]) { const { mid, rms } = size(at[k]); part[k] = Math.max(part[k] || 0, mid + EDGE * rms); }
    }
    // left and right, up and down have the same scale, so that the two planes can be compared
    for (const part of [most.gun, most.rest]) for (const [a, b] of [["x", "y"], ["xp", "yp"]]) part[a] = part[b] = Math.max(part[a], part[b]);
    this.flights.set(beam, most);
    return most;
  }
  // The scale of the whole flight at `z`: [across, up]
  flight(beam, kind, z) {
    const { gun, rest } = this._flight(beam), t = ease((z - GUN_FROM) / (GUN_TO - GUN_FROM));
    return COLUMNS[kind].map((k) => {
      const far = nice(rest[k]), near = Math.max(far, nice(gun[k]));
      return near * (far / near) ** t;
    });
  }
  // The scale that fits the macroparticles `at` of one place
  fit(at, kind) { return COLUMNS[kind].map((k) => { const { mid, rms } = size(at[k]); return Math.max(1e-3, mid + ROOM * rms); }); }

  // What to show now on the way to `wish`, `dt` seconds after the last time; a new kind of graph begins where it belongs
  glide(kind, wish, dt) {
    const was = this.shown.kind === kind ? this.shown.reach : wish, part = 1 - Math.exp(-dt / GLIDE);
    const reach = wish.map((w, i) => (Math.abs(Math.log(w / was[i])) < 0.004 ? w : was[i] * (w / was[i]) ** part));
    this.shown = { kind, reach, there: reach.every((r, i) => r === wish[i]) };
    return reach;
  }
}

// The electrons' angles in an accelerating cavity. Its wave shakes them to and fro in each of the seven cells, 11.5 cm long;
// the tracker keeps only every 8 to 14 cm, so between two of these places the picture would swing in a way that is not
// there. What stays is the way as a whole: a curve that has each electron's place and angle before and behind the cavity
// and passes as near as it can to its places inside. Gives `planes` anew, with those angles.
export function calmed(planes, cavities) {
  const { z: Z, n } = planes, all = Float32Array.from(planes.all), WIDE = 6;
  for (const [from, to] of cavities) {
    let a = 0;
    while (a < Z.length - 1 && Z[a + 1] <= from) a++;
    let b = a;
    while (b < Z.length - 1 && Z[b] < to) b++;
    if (b - a < 2 || Z[a] > from) continue;
    const L = Z[b] - Z[a];
    for (let j = 0; j < n; j++) for (const c of [0, 1]) {
      const at = (i, k) => all[(i * n + j) * WIDE + c + k];
      const [x0, s0, x1, s1] = [at(a, 0), at(a, 2) * L, at(b, 0), at(b, 2) * L];
      const way = (t) => x0 * (2 * t ** 3 - 3 * t * t + 1) + s0 * (t ** 3 - 2 * t * t + t) + x1 * (3 * t * t - 2 * t ** 3) + s1 * (t ** 3 - t * t);
      const slope = (t) => (x0 - x1) * (6 * t * t - 6 * t) + s0 * (3 * t * t - 4 * t + 1) + s1 * (3 * t * t - 2 * t);
      let up = 0, down = 0;
      for (let i = a + 1; i < b; i++) { const t = (Z[i] - Z[a]) / L, f = (t * (1 - t)) ** 2; up += f * (at(i, 0) - way(t)); down += f * f; }
      const bow = up / down;
      for (let i = a + 1; i < b; i++) {
        const t = (Z[i] - Z[a]) / L, s = (slope(t) + bow * 2 * t * (1 - t) * (1 - 2 * t)) / L;
        if (s === s) all[(i * n + j) * WIDE + c + 2] = s;
      }
    }
  }
  return { ...planes, all };
}
