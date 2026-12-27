// Centring the laser on the gun: the beam must not walk on YAG1 when the solenoid's current changes. Four ways to find the
// place, each as a generator: it asks for a shot {x, y, I} and is given where the beam's middle was, [mm, mm]; it returns
// what it now believes to be the best place {x, y}. Runs in a browser and in node.

export const LOOK = [340, 400, 460], REACH = 2;
const spread = (p) => { const n = p.length, a = p.reduce((s, q) => s + q[0], 0) / n, b = p.reduce((s, q) => s + q[1], 0) / n; return Math.sqrt(p.reduce((s, q) => s + (q[0] - a) ** 2 + (q[1] - b) ** 2, 0) / n); };
export const walk = spread;
const hold = (v) => Math.max(-REACH, Math.min(REACH, v));

// As a person does it: change the current, see the walk, try a step to a side, keep what is better, halve the step
export function* byHand() { let at = { x: 0, y: 0 }, step = 1; const look = function* (p) { const s = []; for (const I of LOOK) s.push(yield { ...p, I, best: at }); return spread(s); }; let is = yield* look(at); while (true) { let better = false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = { x: hold(at.x + a * step), y: hold(at.y + b * step) }, w = yield* look(p); if (w < is) { is = w; at = p; better = true; break; } } if (!better) step /= 2; } }

// Two places of the laser are enough: the middle's place is a straight line of the laser's, turned and scaled by the
// solenoid, one complex number for a current. Then the best place follows by least squares; further shots go there and round it
export function* straight() {
  const shots = [], plan = [[1, 0.6], [-1, -0.6], [0.6, -1], [-0.6, 1]]; let best = { x: 0, y: 0 }, k = 0;
  while (true) {
    const p = k < 2 * LOOK.length ? plan[(k / LOOK.length) | 0] : [hold(best.x + plan[((k / LOOK.length) | 0) % 4][0]), hold(best.y + plan[((k / LOOK.length) | 0) % 4][1])], q = { x: p[0], y: p[1], I: LOOK[k % LOOK.length], best }; const c = yield q; shots.push([q, c]); k++; if (k < 2 * LOOK.length) continue;
    // c = a + m w for each current
    const f = LOOK.map((I) => { const s = shots.filter((t) => t[0].I === I), n = s.length; let X = 0, Y = 0, A = 0, B = 0, W = 0, P = 0, Q = 0; for (const [q, c] of s) { X += q.x / n; Y += q.y / n; A += c[0] / n; B += c[1] / n; } for (const [q, c] of s) { const x = q.x - X, y = q.y - Y, a = c[0] - A, b = c[1] - B; W += x * x + y * y; P += a * x + b * y; Q += b * x - a * y; } const m = [P / W, Q / W]; return { m, a: [A - m[0] * X + m[1] * Y, B - m[1] * X - m[0] * Y] }; });
    const mean = (g) => f.reduce((s, v) => s + g(v), 0) / f.length, M = [mean((v) => v.m[0]), mean((v) => v.m[1])], A = [mean((v) => v.a[0]), mean((v) => v.a[1])]; let W = 0, P = 0, Q = 0; for (const v of f) { const m = [v.m[0] - M[0], v.m[1] - M[1]], a = [v.a[0] - A[0], v.a[1] - A[1]]; W += m[0] ** 2 + m[1] ** 2; P -= m[0] * a[0] + m[1] * a[1]; Q -= m[0] * a[1] - m[1] * a[0]; } best = { x: hold(P / W), y: hold(Q / W) };
  }
}

// Bayesian: a smooth random function (Gaussian process) over place and current stands for the beam. `virtual` asks one shot
// at a time, where it tells most about the best place (the idea of Multipoint-BAX, arXiv 2209.04587); else every guess is
// a whole scan of the current at the best place of a drawn function (Thompson)
export function* learned(rnd, { virtual = true, draws = 12, noise = 0.04, wide = 9 } = {}) {
  const shots = [], places = []; for (let i = 0; i < wide; i++) for (let j = 0; j < wide; j++) places.push([-REACH + (2 * REACH * i) / (wide - 1), -REACH + (2 * REACH * j) / (wide - 1)]);
  const all = []; for (const p of places) for (const I of LOOK) all.push([p[0] / 2, p[1] / 2, (I - 400) / 60]); const N = all.length, A2 = 9, k = (a, b) => A2 * Math.exp(-0.5 * (((a[0] - b[0]) / 2) ** 2 + ((a[1] - b[1]) / 2) ** 2 + ((a[2] - b[2]) / 2) ** 2)), s2 = noise * noise;
  const factor = (K, n) => { for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = K[i * n + j]; for (let q = 0; q < j; q++) s -= K[i * n + q] * K[j * n + q]; K[i * n + j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / K[j * n + j]; } return K; }, down = (L, n, b) => { const r = Float64Array.from(b); for (let i = 0; i < n; i++) { let s = r[i]; for (let j = 0; j < i; j++) s -= L[i * n + j] * r[j]; r[i] = s / L[i * n + i]; } return r; };
  let best = { x: 0, y: 0 }, queue = LOOK.map((I) => ({ x: 0, y: 0, I }));
  while (true) {
    if (queue.length) { const q = queue.shift(), c = yield { ...q, best }; shots.push([[q.x / 2, q.y / 2, (q.I - 400) / 60], c]); if (queue.length) continue; }
    // what is known now, at every place and current
    const n = shots.length, K = new Float64Array(n * n); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) K[i * n + j] = k(shots[i][0], shots[j][0]) + (i === j ? s2 : 0); factor(K, n); const V = all.map((a) => down(K, n, shots.map((s) => k(a, s[0])))), r = [0, 1].map((o) => down(K, n, shots.map((s) => s[1][o]))), dot = (a, b) => { let s = 0; for (let i = 0; i < n; i++) s += a[i] * b[i]; return s; }, mean = r.map((q) => all.map((_, i) => dot(V[i], q)));
    const S = new Float64Array(N * N); for (let i = 0; i < N; i++) for (let j = 0; j <= i; j++) S[i * N + j] = S[j * N + i] = k(all[i], all[j]) - dot(V[i], V[j]); const C = Float64Array.from(S); for (let i = 0; i < N; i++) C[i * N + i] += 1e-6; factor(C, N);
    const pick = (f) => { let b = 0, v = Infinity; for (let p = 0; p < places.length; p++) { const w = spread(LOOK.map((_, l) => [f[0][p * 3 + l], f[1][p * 3 + l]])); if (w < v) { v = w; b = p; } } return b; }, b = pick(mean); best = { x: places[b][0], y: places[b][1] };
    { let v = Infinity; const [X, Y] = places[b]; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = hold(X + i / 10), y = hold(Y + j / 10), w = spread(LOOK.map((I) => { const V = down(K, n, shots.map((s) => k([x / 2, y / 2, (I - 400) / 60], s[0]))); return [dot(V, r[0]), dot(V, r[1])]; })); if (w < v) { v = w; best = { x, y }; } } } // finer than the places it chooses from
    const ends = Array.from({ length: virtual ? draws : 1 }, () => pick([0, 1].map((o) => { const z = Float64Array.from({ length: N }, () => rnd.n()); return all.map((_, i) => { let s = mean[o][i]; for (let j = 0; j <= i; j++) s += C[i * N + j] * z[j]; return s; }); })));
    if (!virtual) { queue = LOOK.map((I) => ({ x: places[ends[0]][0], y: places[ends[0]][1], I })); continue; }
    // the shot whose result would be known best if the true best place were known
    let top = -1, take = 0; for (let i = 0; i < N; i++) { let gain = 0; const v = S[i * N + i]; for (const e of ends) { const at = [e * 3, e * 3 + 1, e * 3 + 2], G = new Float64Array(9); for (let a = 0; a < 3; a++) for (let c = 0; c <= a; c++) G[a * 3 + c] = S[at[a] * N + at[c]] + (a === c ? 1e-4 : 0); factor(G, 3); const w = down(G, 3, at.map((a) => S[a * N + i])); gain += 0.5 * Math.log((v + s2) / (Math.max(0, v - w[0] ** 2 - w[1] ** 2 - w[2] ** 2) + s2)); } if (gain > top) { top = gain; take = i; } } const p = places[(take / 3) | 0]; queue = [{ x: p[0], y: p[1], I: LOOK[take % 3] }];
  }
}
