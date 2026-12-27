// Published tubes and what this page's formulas give for them: the table "How good are these formulas?".
import * as W from "./wake.js";

// w from r/Q [Ohm/m] of a wave and back: w = 2 k, k = (omega / 4) (r/Q) / (1 - v)
const rq = (m) => m.w * (1 - m.v) / (Math.PI * m.f) / 1e3;
const top = (f, lo, h, a, b) => { let x = -Infinity; for (let i = Math.max(0, Math.ceil((a - lo) / h)); i < Math.min(f.length, (b - lo) / h); i++) x = Math.max(x, f[i]); return x; };

// The wave of the 2007 tube fades while the second bunch comes up 0.77 ns later; that is left out here, and their
// computation has it. [{tube, source: [name, address], measured: true if from a beam, else computed by the authors, rows: [[what, unit, published, ours]]}]
export function compare() {
  const res = [], add = (tube, source, measured, rows) => res.push({ tube, source, measured, rows });
  let m = W.lined(3.5e-3, 4.534e-3, 6.64);
  add("Argonne's ceramic tube that takes the energy out, hole 7 mm", ["arXiv 2203.08275", "https://arxiv.org/abs/2203.08275"], false, [["frequency", "GHz", 26, m[0].f / 1e9], ["speed of its energy", "of light's", 0.254, m[0].v], ["strength r/Q", "k\u03a9/m", 9.8, rq(m[0])]]);
  m = W.lined(1.5e-3, 2.5125e-3, 9.7);
  add("Argonne's ceramic tube that pushes, hole 3 mm", ["arXiv 2203.08275", "https://arxiv.org/abs/2203.08275"], false, [["frequency", "GHz", 26, m[0].f / 1e9], ["speed of its energy", "of light's", 0.111, m[0].v], ["strength r/Q", "k\u03a9/m", 22, rq(m[0])]]);
  m = W.lined(5e-3, 6.34e-3, 16);
  {
    const h = 5e-5, lo = -0.01, n = 6000, L = 10.5 * W.C / m[0].f, a = { q: 8e-9, at: 0, s: 1.5e-3 }, b = { q: 20e-9, at: L, s: 2e-3 }, w = m.slice(0, 3), one = W.push(w, [a], lo, h, n), two = W.push(w, [a, b], lo, h, n);
    const e = top(two, lo, h, L + 0.008, 0.29);
    add("Argonne's tube for two bunches of 8 and 20 nC, hole 10 mm", ["Jing and others, 2007", "https://arxiv.org/abs/physics/0703012"], false, [["frequency", "GHz", 13.625, m[0].f / 1e9], ["second wave", "GHz", 39.25, m[1].f / 1e9], ["push behind the first", "MV/m", 2.9, top(one, lo, h, 0.006, 0.2) / 1e6], ["push behind both", "MV/m", 4.9, e / 1e6], ["transformer ratio of both", "", 3, e / Math.max(-W.felt(two, lo, h, a).least, -W.felt(two, lo, h, b).least)]]);
  }
  {
    const h = 1e-6, lo = -4e-4, n = 4000, b = { q: 3.091e-9, at: 0, s: 25e-6 }, f = W.push(W.lined(150e-6, 200e-6, 3.81), [b], lo, h, n), t = W.lined(200e-6, 265e-6, 3.81), d = { q: 1.504e-9, at: 0, s: 55e-6 }, src = ["O'Shea and others, 2016", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5027279/"];
    add("SLAC's quartz tube, hole 0.3 mm, 3.1 nC", src, true, [["braking of the bunch", "MeV/m", 1347, -W.felt(f, lo, h, b).mean / 1e6]]);
    const x = { q: 0.952e-9, at: 250e-6, s: 30e-6 }, both = W.push(t, [d, x], lo, h, n);
    add("SLAC's quartz tube, hole 0.4 mm, bunches of 1.5 and 0.95 nC", src, true, [["length of the wave", "mm", 0.56, W.C / t[0].f * 1e3], ["braking of the first bunch", "MeV/m", 252, -W.felt(both, lo, h, d).mean / 1e6], ["push on the second bunch", "MeV/m", 320, W.felt(both, lo, h, x).mean / 1e6], ["share of the energy it takes", "%", 80, -100 * W.felt(both, lo, h, x).mean * x.q / (W.felt(both, lo, h, d).mean * d.q)]]);
  }
  m = W.ridged(1.016e-3, 0.5e-3, 0.254e-3, 0.508e-3);
  { const h = 1e-5, lo = -3e-3, f = W.push(m, [{ q: 1e-8, at: 0, s: 5e-4 }], lo, h, 2000);
    add("Ridged metal tube designed for Argonne, hole 2 mm, 10 nC", ["NAPAC2022, MOPA74", "https://jacow.org/napac2022/papers/MOPA74.pdf"], false, [["frequency", "GHz", 110.2, m[0].f / 1e9], ["speed of its energy", "of light's", 0.261, m[0].v], ["strength r/Q", "k\u03a9/m", 36.5, rq(m[0])], ["push behind the bunch", "MV/m", 85.8, top(f, lo, h, 0, 0.016) / 1e6]]); }
  {
    const a = W.two(45e-9), b = W.two(25e-9);
    add("Argonne's two tubes, 2016 and 2017, eight bunches", ["IPAC2017, WEPVA022", "https://accelconf.web.cern.ch/ipac2017/papers/wepva022.pdf"], true, [["power of the wave, 45 nC a bunch", "MW", 300, a.power / 1e6], ["push on the second beam, set by the test with 25 nC", "MeV/m", 150, a.push / 1e6], ["power of the wave, 25 nC a bunch", "MW", 80, b.power / 1e6]]);
  }
  {
    // one wave, 1 mm long: a ramp of two waves
    const h = 2e-6, lo = -2e-3, n = 3000, L = 2e-3, b = { q: 1e-9, at: 0, s: L / Math.sqrt(18), ramp: true }, f = W.push([{ f: W.C / 1e-3, w: 1e15 }], [b], lo, h, n);
    add("A bunch that grows evenly to its tail, two waves long", ["K. Bane, P. Chen, P. Wilson, 1985", "https://www.slac.stanford.edu/pubs/slacpubs/3500/slac-pub-3662.pdf"], false, [["transformer ratio, \u03c0 times the number of waves", "", 6.28, top(f, lo, h, 1e-3, 3.8e-3) / -W.felt(f, lo, h, b).least]]);
  }
  return res;
}
