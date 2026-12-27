// The Twiss parameters of a beam and the electrons it has lost, at a screen and along the line.
//
// All from one set of moments: <x x>, <x p>, <p p> about the means, p = p_x/(m c). The emittance is the normalized one that is
// shown everywhere here, e = sqrt(<x x><p p> - <x p>^2); then beta = b <x x>/e, alpha = -<x p>/e and gamma = (1 + alpha^2)/beta,
// with b the mean momentum in m c.
const MC2 = 0.51099895;
export const TWISS = ["alpha_x", "beta_x", "gamma_x", "alpha_y", "beta_y", "gamma_y"];
const PLANES = [["x", "rms_x_mm", "emit_x_um", "xp"], ["y", "rms_y_mm", "emit_y_um", "yp"]];

export const momentum = (mev) => { const g = 1 + mev / MC2; return Math.sqrt(Math.max(0, g * g - 1)); };
// `xp` [mm]: <x p>
const three = (rms_mm, xp, emit_um, b) => { const e = emit_um / 1000, alpha = -xp / e, beta = b * rms_mm * rms_mm / e / 1000; return e > 0 && beta > 0 ? [alpha, beta, (1 + alpha * alpha) / beta] : [NaN, NaN, NaN]; };

// At one place, from its particles {x, y [mm], xp, yp [mrad], dk [keV from the mean]}; size, emittance and energy from `n`
export function twissOf(p, n) {
  const out = {}, count = p.x.length;
  for (const [u, rms, emit, slope] of PLANES) {
    const x = p[u], a = p[slope];
    let mx = 0, mp = 0, xp = 0;
    for (let i = 0; i < count; i++) { const q = a[i] * momentum(n.energy_mev + p.dk[i] / 1000) / 1000; mx += x[i]; mp += q; xp += x[i] * q; }
    xp = count > 2 ? xp / count - mx / count * (mp / count) : NaN;
    three(n[rms], xp, n[emit], momentum(n.energy_mev)).forEach((v, i) => { out[TWISS[(u === "y" ? 3 : 0) + i]] = v; });
  }
  return out;
}

// Along the line, from its columns (z [m], rms_x_mm, emit_x_um, energy_mev, ...): the same six, as columns. A beam that grows by
// d<x x>/dz has <x x'> = half of that, in a magnet as in free flight, and <x x> is a parabola in free flight, so that its
// slope through three places is the true one. Where electrons are being lost the beam is narrowed by that and not by its flight:
// there <x p> has to be given (xp_mm, yp_mm: columns that may be NaN where they are not known), else there is no answer
export function twissAlong(line) {
  const { z } = line, n = z.length, out = Object.fromEntries(TWISS.map((k) => [k, new Float32Array(n).fill(NaN)]));
  for (const [u, rms, emit] of PLANES) {
    const s = line[rms], given = line[`${u}p_mm`], c = line.charge_pc, f = (i) => s[i] * s[i];
    for (let i = 0; i < n; i++) {
      let a = i, b = i;
      while (a > 0 && z[i] - z[a] < 1e-4) a--;
      while (b < n - 1 && z[b] - z[i] < 1e-4) b++;
      const p = z[i] - z[a], q = z[b] - z[i], left = p > 0 ? (f(i) - f(a)) / p : 0, right = q > 0 ? (f(b) - f(i)) / q : 0;
      const m = momentum(line.energy_mev[i]), whole = (j) => !c || z[i] < 0.3 || Math.abs(c[i] - c[j]) < 0.002 * c[i], before = p > 0 && whole(a), after = q > 0 && whole(b);
      const slope = before && after ? (left * q + right * p) / (p + q) : before ? left : after ? right : NaN;
      three(s[i], given && given[i] === given[i] ? given[i] : slope / 2000 * m, line[emit][i], m).forEach((v, j) => { out[TWISS[(u === "y" ? 3 : 0) + j]][i] = v; });
    }
  }
  return out;
}

// The part of `charge` [pC] that is lost up to each place, 0 to 1. While the electrons still leave the cathode those that are to
// come are not lost: so it is the most that still flies from there on that counts
export function lostAlong(line, charge) {
  const c = line.charge_pc, out = new Float32Array(c.length);
  for (let i = c.length - 1, most = 0; i >= 0; i--) { most = Math.max(most, c[i] || 0); out[i] = charge > 0 ? Math.min(1, Math.max(0, 1 - most / charge)) : 0; }
  // one macroparticle more or less is not a loss
  return out.map((v) => (v < 5e-5 ? 0 : v));
}

// The part of the charge that was asked for and really left the cathode, 0 to 1: what flies a hand's breadth behind it
export const leftCathode = (line, lost) => 1 - (lost[Math.max(0, line.z.findIndex((z) => z >= 0.06))] || 0);

// Where up to `end` [m] half of the loss has happened: {z, part: an element of the line or null, behind: it is past that part}
export function lostAt(z, lost, end, elements) {
  let last = 0;
  while (last < z.length - 1 && z[last + 1] <= end + 1e-3) last++;
  if (!(lost[last] > 0)) return null;
  const at = z[lost.findIndex((v) => v >= lost[last] / 2)];
  const inside = elements.find((e) => e.name !== "SolBF" && e.kind !== "screen" && Math.abs(e.z_m - at) <= e.width_m / 2 + 0.05), before = elements.filter((e) => e.name !== "SolBF" && e.kind !== "screen" && e.z_m <= at).pop();
  return { z: at, part: inside || before || null, behind: !inside };
}
export const saidLost = (l) => (!l ? "" : l.z < 0.02 ? "at the cathode" : `${l.behind ? "after" : "in"} ${l.part ? (l.part.name === "Gun" ? "the gun" : l.part.name) : "the gun"}, ${l.z.toFixed(1)} m`);
