// Looks for the smallest value of a function of a few numbers from 0 to 1 that has valleys at a slant: CMA-ES (Hansen, "The CMA
// Evolution Strategy: A Tutorial", arXiv 1604.00772), in the form with a Cholesky factor. Ask for points, tell what they gave.
export class Cma {
  constructor(start, sigma, seed = 1) {
    const n = this.n = start.length, many = this.many = 4 + Math.floor(3 * Math.log(n) + 4), mu = Math.floor(many / 2), w = Array.from({ length: mu }, (_, i) => Math.log(mu + 0.5) - Math.log(i + 1)), sum = w.reduce((a, b) => a + b, 0);
    this.w = w.map((v) => v / sum);
    const eff = this.eff = 1 / this.w.reduce((a, v) => a + v * v, 0);
    Object.assign(this, { mean: [...start], sigma, seed, cs: (eff + 2) / (n + eff + 5), cc: (4 + eff / n) / (n + 4 + 2 * eff / n), c1: 2 / ((n + 1.3) ** 2 + eff), chi: Math.sqrt(n) * (1 - 1 / (4 * n) + 1 / (21 * n * n)), ps: Array(n).fill(0), pc: Array(n).fill(0), turns: 0 });
    this.cmu = Math.min(1 - this.c1, 2 * (eff - 2 + 1 / eff) / ((n + 2) ** 2 + eff));
    this.ds = 1 + 2 * Math.max(0, Math.sqrt((eff - 1) / (n + 1)) - 1) + this.cs;
    this.C = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
    this.L = this.C.map((r) => [...r]);
  }
  _random() { this.seed = (this.seed + 0x6d2b79f5) | 0; let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  _bell() { return Math.sqrt(-2 * Math.log(1 - this._random())) * Math.cos(2 * Math.PI * this._random()); }

  ask() {
    return Array.from({ length: this.many }, () => {
      const z = this.mean.map(() => this._bell()), y = this.L.map((r) => r.reduce((s, v, k) => s + v * z[k], 0));
      // a point over the edge is mirrored back into the range
      const x = this.mean.map((m, i) => { let v = (m + this.sigma * y[i]) % 2; if (v < 0) v += 2; return v > 1 ? 2 - v : v; });
      return { x, y: x.map((v, i) => (v - this.mean[i]) / this.sigma), z };
    });
  }
  // `points` of ask(), each with its value f
  tell(points) {
    const { n, w, cs, cc, c1, cmu, eff } = this, best = [...points].sort((a, b) => a.f - b.f).slice(0, w.length), mix = (k) => this.mean.map((_, i) => best.reduce((s, p, j) => s + w[j] * p[k][i], 0)), y = mix("y"), z = mix("z");
    this.turns++;
    this.mean = this.mean.map((m, i) => m + this.sigma * y[i]);
    this.ps = this.ps.map((p, i) => (1 - cs) * p + Math.sqrt(cs * (2 - cs) * eff) * z[i]);
    const long = Math.hypot(...this.ps), on = +(long / Math.sqrt(1 - (1 - cs) ** (2 * this.turns)) < (1.4 + 2 / (n + 1)) * this.chi);
    this.pc = this.pc.map((p, i) => (1 - cc) * p + on * Math.sqrt(cc * (2 - cc) * eff) * y[i]);
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) this.C[i][j] = this.C[j][i] = (1 - c1 - cmu) * this.C[i][j] + c1 * (this.pc[i] * this.pc[j] + (1 - on) * cc * (2 - cc) * this.C[i][j]) + cmu * best.reduce((s, p, k) => s + w[k] * p.y[i] * p.y[j], 0);
    this.sigma = Math.min(0.5, this.sigma * Math.exp(cs / this.ds * (long / this.chi - 1)));
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = this.C[i][j]; for (let k = 0; k < j; k++) s -= this.L[i][k] * this.L[j][k]; this.L[i][j] = i === j ? Math.sqrt(Math.max(1e-14, s)) : s / this.L[j][j]; }
    return best[0];
  }
}
