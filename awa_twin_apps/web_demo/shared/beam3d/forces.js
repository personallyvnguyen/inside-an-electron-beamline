// What pushes the bunch at a place of the line: its own electrons, and the magnets and waves of the machine. Numbers only,
// no drawing. A push is given as the electric field [MV/m] that would push an electron as hard: so both can be compared,
// and it says the way the electron is pushed. x and y are from the bunch's middle [mm].
//
// The own push is that of an evenly filled ellipsoid with the bunch's charge, energy and rms sizes, at rest in its own
// frame: across, the magnetic field of the flying charges takes nearly all of it back (1 / gamma^2). The images of the
// charges in the metal plate and the edges of the magnets' fields are left out. The magnets are ../live/rust/src/line.rs's.

const MC2 = 0.51099895, C_MM_PS = 0.299792458, TESLA = 299.792458, DESIGN = 60, EPS0 = 8.8541878128e-12;
// Each solenoid's largest field [T] at the current [A] of its map, and where its shape is in fields.json
const COILS = { SolBF: [0.12018, 550, "SolBF", 0.065], SolM: [0.28604, 440, "SolM"], SolL1: [0.44582, 500, "SolL"], SolL2: [0.48818, 500, "SolL"], SolL4: [0.48818, 500, "SolL"] };

export const gamma = (energy_mev) => 1 + energy_mev / MC2;

// {x, y, z}: the push [MV/m] for each mm from the middle. `rms` [mm]: across, up, and along the flight
export function own(charge_pC, rms, energy_mev) {
  const g = gamma(energy_mev), h = rms.map((v) => Math.sqrt(5) * Math.max(v, 1e-3)), a = [h[0], h[1], h[2] * g], abc = a[0] * a[1] * a[2];
  // the ellipsoid's three factors, which add up to 1
  const lo = Math.log(Math.min(...a) ** 2) - 9, hi = Math.log(Math.max(...a) ** 2) + 9, n = 160, d = (hi - lo) / n, f = [0, 0, 0];
  for (let i = 0; i <= n; i++) { const s = Math.exp(lo + i * d), w = (i % n ? 1 : 0.5) * d * s / Math.sqrt((s + a[0] ** 2) * (s + a[1] ** 2) * (s + a[2] ** 2)) * abc / 2; for (let k = 0; k < 3; k++) f[k] += w / (s + a[k] ** 2); }
  const sum = f[0] + f[1] + f[2], e = charge_pC * 1e-12 / (4 / 3 * Math.PI * abc * 1e-9) / EPS0 * 1e-3 * 1e-6; // MV/m a mm
  return { x: e * f[0] / sum / g, y: e * f[1] / sum / g, z: e * f[2] / sum * g };
}

// The solenoids' field on the axis [T], and the coil that gives the most of it
export function coil(z, values, elements, fields) {
  let b = 0, most = 0, name = null;
  for (const e of elements) {
    const c = COILS[e.name]; if (!c) continue; const f = fields[c[2]], n = f.axis.length - 1, u = (z - (c[3] ?? e.z_m) - f.from) / (f.to - f.from) * n; if (u < 0 || u >= n) continue;
    const i = Math.floor(u), v = (f.axis[i] + (f.axis[i + 1] - f.axis[i]) * (u - i)) * c[0] * (values[`${e.name}_current`] || 0) / c[1]; b += v; if (Math.abs(v) > most) { most = Math.abs(v); name = e.name; }
  }
  return { tesla: b, name };
}

// The machine's push at `z` [m]: {kind: "lens", "four", "side" or null, name, at(x, y) [mm from the axis]: [x, y] [MV/m]}
export function machine(z, values, elements, fields, energy_mev) {
  const g = gamma(energy_mev), here = elements.find((e) => Math.abs(z - e.z_m) <= e.width_m / 2 && (e.kind === "quadrupole" || e.kind === "corrector")), v = (k) => values[`${here.name}_${k}`] || 0;
  if (here?.kind === "quadrupole" && v("K1")) { const k = v("K1") * DESIGN / 1000; return { kind: "four", name: here.name, at: (x, y) => [-k * x, k * y] }; }
  if (here?.kind === "corrector" && (v("strength_x") || v("strength_y"))) { const k = TESLA / (here.width_m * 1000), f = [-k * v("strength_x"), k * v("strength_y")]; return { kind: "side", name: here.name, at: () => f }; }
  // the coil's field makes the electrons circle, and the circling brings them inwards: averaged over the circle
  const c = coil(z, values, elements, fields), k = (TESLA * c.tesla) ** 2 / (4 * g * MC2) / 1000; if (k > 1e-6) return { kind: "lens", name: c.name, at: (x, y) => [-k * x, -k * y] };
  return { kind: null, name: null, at: () => [0, 0] };
}

// The waves' push forward [MV/m] at `z`, from the energy of the run: `energy(z)` [MeV]
export function wave(z, energy, end = 17.79) { const a = Math.max(0, z - 0.03), b = Math.min(end, z + 0.03); return (energy(b) - energy(a)) / (b - a); }
export { C_MM_PS };
