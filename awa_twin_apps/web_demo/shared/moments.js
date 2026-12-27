"use strict";

// The numbers of a beam at one screen, from its macroparticles: emittance and Twiss parameters, bunch length and energy
// spread. All are rms values of every macroparticle that arrived ("projected": the whole bunch, not a slice of it, and no
// tail cut away). In a module worker or a page: `Moments.of(b.screens.YAG7, mean energy in MeV)`.

const Moments = (() => {
  const MASS_MEV = 0.51099895;

  // {n, x, y: {emit [mm mrad, normalized], geo [mm mrad], beta [m], alpha, gamma [1/m], angle [mrad rms]}, length [ps rms],
  // spread [keV rms]} of `s` {x, y [mm], xp_mrad, yp_mrad (the slopes p_x/p_z), t_ps, k_kev (from their means)}; null
  // without directions or with fewer than three macroparticles
  function of(s, energy_mev) {
    const n = s.x.length;
    if (!s.xp_mrad || n < 3) return null;
    // each macroparticle's p_z over mc
    const pz = Float64Array.from(s.k_kev, (k, i) => { const g = 1 + (energy_mev + k * 1e-3) / MASS_MEV; return Math.sqrt((g * g - 1) / (1 + (s.xp_mrad[i] ** 2 + s.yp_mrad[i] ** 2) * 1e-6)); });
    const plane = (x, xp) => {
      const p = Float64Array.from(xp, (v, i) => v * pz[i]), [xx, xq, qq] = second(x, xp), [, xm, mm] = second(x, p), geo = area(xx, xq, qq);
      return { emit: area(xx, xm, mm), geo, beta: xx / geo, alpha: -xq / geo, gamma: qq / geo, angle: Math.sqrt(qq) };
    };
    return { n, x: plane(s.x, s.xp_mrad), y: plane(s.y, s.yp_mrad), length: Math.sqrt(second(s.t_ps, s.t_ps)[0]), spread: Math.sqrt(second(s.k_kev, s.k_kev)[0]) };
  }

  const area = (aa, ab, bb) => Math.sqrt(Math.max(0, aa * bb - ab * ab));

  // <a a>, <a b>, <b b> about the means
  function second(a, b) {
    const n = a.length;
    let ma = 0, mb = 0, aa = 0, ab = 0, bb = 0;
    for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
    ma /= n; mb /= n;
    for (let i = 0; i < n; i++) { const u = a[i] - ma, v = b[i] - mb; aa += u * u; ab += u * v; bb += v * v; }
    return [aa / n, ab / n, bb / n];
  }

  return { of };
})();
