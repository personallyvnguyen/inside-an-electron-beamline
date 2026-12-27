// What is happening to the beam at a place, and why, in words with the numbers of the shown run; and the places of the
// flight where its shape changes most. For the simulator, the laboratory page and the tour alike:
//
//   import { Happens } from "../happens.js";
//   const h = new Happens({ elements, stops, end });   // of the runs' index.json: elements [{name, kind, z_m: its middle, width_m}],
//                                                      // the screens' names in order, the last place [m]
//   const f = h.flight(beam, (knob) => value);         // the flight of one beam; make it again when the beam changes
//   f.at(z)      // {from, to: the part of the line that is told of [m], kind, name, title, text, rows: [[name, before, after, unit], ...]}
//                // the same object for every z between `from` and `to`, so that a page writes only when it changes
//   f.shape(z)   // one sentence: what the beam's cross section looks like there, and why
//   f.reads(z, "shape" | "x" | "y" | "energy")   // what the graph of that kind says there: a tilt, a thin line, an S, a slope
//   f.brief(z)   // for a player: {now: the part, its setting, what it does; much: "fast", "slowly" or "hardly", how much the
//                // beam is changing; next: {name, z, far: metres until it, does} or null; since: where this stretch began}
//   f.stops      // [{z, title, name: the part's, if it is one}, ...] in the order of the flight: its main changes, at most `most`
//
// `beam` is anything with `numbers(z)` (the envelope's numbers there: rms_x_mm, rms_y_mm, x_mm, y_mm, energy_mev, emit_x_um,
// emit_y_um, length_ps, charge_pc), `at(z)` (the macroparticles there: arrays x, y [mm], xp, yp [mrad], dt [ps], dk [keV],
// or the same in `raw`) and `ready` (whether at(z) is right between the screens and has the same macroparticles in the
// same order everywhere; undefined: yes).
//
// Every number is read from the beam. The one estimate is `_pushes()`: it only decides which cause a sentence names.

const MC2 = 0.51099895, minus = (t) => String(t).replace("-", "\u2212"), few = (v) => minus(Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)), short = (v) => minus(Number(Number(v).toPrecision(3)));
// A part's field reaches past its metal: read from how the beam's angles change along the stored runs [m]. The gun's and
// SolM's fields meet, SolM's narrow one begins there
const REACH = { cavity: 0.11, solenoid: 0.05 }, GUN_END = 0.24;
const UNPUSHED = "YAG4"; // behind this screen the twin, and with it every run here, has no push between the electrons

export class Happens {
  constructor({ elements, stops, end, most = 9 }) { Object.assign(this, { elements: [...elements].sort((a, b) => a.z_m - b.z_m), stops, end, most }); }
  flight(beam, value) { return new Flight(this, beam, value); }
}

class Flight {
  constructor(line, beam, value) {
    Object.assign(this, { line, beam, value, seen: new Map(), told: new Map() });
    // the line cut at the parts that act on the beam
    const cuts = line.elements.filter((e) => e.name !== "SolBF" && this._acts(e)).map((e) => { const w = e.width_m / 2 + (REACH[e.kind] || 0); return e.name === "Gun" ? { e, from: 0, to: GUN_END } : { e, from: Math.max(e.name === "SolM" ? GUN_END : 0, e.z_m - w), to: Math.min(line.end, e.z_m + w) }; });
    // where two overlap the steering magnet, which is short, keeps its place
    cuts.forEach((c, i) => { const n = cuts[i + 1]; if (!n || n.from >= c.to) return; const at = n.e.kind === "corrector" ? n.from : c.e.kind === "corrector" ? c.to : (n.from + c.to) / 2; c.to = at; n.from = at; });
    const parts = []; let z = 0; for (const { e, from, to } of cuts) { if (from > z + 0.02) parts.push({ from: z, to: from, kind: "free" }); parts.push({ from: from > z + 0.02 ? from : z, to, kind: e.name === "Gun" ? "gun" : e.kind, name: e.name, e }); z = to; }
    if (line.end > z + 0.001) parts.push({ from: z, to: line.end, kind: "free" }); parts.forEach((p, i) => { p.before = parts[i - 1]; p.after = parts[i + 1]; }); this.parts = parts;
  }
  _acts(e) { const v = (k) => Math.abs(this.value(`${e.name}_${k}`) || 0); return { solenoid: () => v("current") > 5, quadrupole: () => v("K1") > 1e-3, corrector: () => Math.hypot(v("strength_x"), v("strength_y")) > 1e-4, cavity: () => v("P_actual") > 0.01 }[e.kind]?.() || false; }

  // The beam's numbers at `z`, with how fast it widens (sx, sy [mm in each metre], below 0 it narrows) and where its middle heads [mrad]
  _n(z) {
    if (this.seen.has(z)) return this.seen.get(z); const b = this.beam, n = { ...b.numbers(z) };
    if (b.ready !== false) { const p = raw(b.at(z)); [["x", "xp", "sx", "hx"], ["y", "yp", "sy", "hy"]].forEach(([c, a, s, h]) => { const m = pair(p[c], p[a]); n[s] = m.cov / m.sa; n[h] = m.b; }); }
    else { const d = 0.05, q = b.numbers(Math.min(this.line.end, z + d)), o = b.numbers(Math.max(0, z - d)), l = Math.min(this.line.end, z + d) - Math.max(0, z - d); for (const [s, k] of [["sx", "rms_x_mm"], ["sy", "rms_y_mm"], ["hx", "x_mm"], ["hy", "y_mm"]]) n[s] = (q[k] - o[k]) / l; }
    this.seen.set(z, n); return n;
  }
  // How strongly at `z` the electrons' push on each other widens the beam, and how strongly their disorder [mm/m in each metre]:
  // the two terms of the envelope equation for a round beam, the current from the charge and the rms length
  _pushes(z) { const n = this._n(z), g = 1 + n.energy_mev / MC2, u = Math.sqrt(g * g - 1), s = (n.rms_x_mm + n.rms_y_mm) / 2 / 1000, amp = n.charge_pc / (2 * Math.sqrt(Math.PI) * n.length_ps), e = (n.emit_x_um + n.emit_y_um) / 2 * 1e-6 / u; return { push: z >= this._screen(UNPUSHED) ? 0 : 1000 * 2 * amp / 17045 / u ** 3 / (4 * s), disorder: 1000 * e * e / s ** 3 }; }
  _screen(n) { return this.line.elements.find((e) => e.name === n)?.z_m ?? Infinity; }

  at(z) { const p = this.parts.find((q) => z < q.to - 1e-6) || this.parts.at(-1); if (!this.told.has(p)) this.told.set(p, this._tell(p)); const t = this.told.get(p), off = this.line.elements.find((e) => (e.kind === "screen" ? Math.abs(e.z_m - z) < 0.012 : Math.abs(e.z_m - z) <= e.width_m / 2)); if (p.kind !== "free" || !off || off.name === "SolBF") return t;
    const key = `${this.parts.indexOf(p)}${off.name}`; if (!this.told.has(key)) this.told.set(key, { ...t, title: off.kind === "screen" ? `At the screen ${off.name}` : `In ${off.name}, which is ${this._faint(off) ? "almost" : "switched"} off`, text: `${off.kind === "screen" ? "A screen only looks at the beam, it changes nothing." : "So the beam flies through it as through an empty pipe."} ${t.text}` }); return this.told.get(key); }
  _faint(e) { return e.kind === "solenoid" && Math.abs(this.value(`${e.name}_current`) || 0) > 0.01; }

  _tell(p) {
    const a = this._n(p.from), b = this._n(p.to), t = this[`_${p.kind}`](p, a, b), gone = 1 - b.charge_pc / a.charge_pc; if (gone > 0.005) t.text += ` ${short(gone * 100)} percent of the electrons are lost here, most of them at the wall of the pipe.`;
    return { from: p.from, to: p.to, kind: p.kind, name: p.name, ...t, rows: [["Width", few(a.rms_x_mm), few(b.rms_x_mm), "mm"], ["Height", few(a.rms_y_mm), few(b.rms_y_mm), "mm"], ["Energy", few(a.energy_mev), few(b.energy_mev), "MeV"]] };
  }
  _gun(p, a, b) { return { title: "In the electron gun", text: `A laser flash frees the electrons from a metal plate, and the radio wave in the gun takes them to ${few(b.energy_mev)} MeV within ${Math.round(p.e.width_m * 100)} cm. The beam grows from ${few(a.rms_x_mm)} to ${few(b.rms_x_mm)} mm, mostly because the field at the gun's exit pushes the electrons outwards. They are all negative, so they also push each other apart, and that counts most here, while they are still slow. The coil SolBF around the plate holds them together.` }; }
  _solenoid(p, a, b) {
    const turn = this._turn(p), i = this.value(`${p.name}_current`), way = a.sx > 0.05 ? b.sx < -0.05 ? "turns it round" : "slows it" : "", did = way === "turns it round" ? `Before it the beam was widening by ${few(a.sx)} mm in each metre, behind it the beam narrows by ${few(-b.sx)} mm in each metre.` : way ? b.sx > a.sx ? `Even so the beam widens a little faster behind it, by ${few(b.sx)} mm in each metre: here the push between the electrons is stronger.` : `Before it the beam was widening by ${few(a.sx)} mm in each metre, behind it by only ${few(b.sx)}.` : b.sx > a.sx ? `The beam is already narrowing, and the push between its electrons is stronger here than this coil: by ${few(-a.sx)} mm in each metre before it, ${few(-b.sx)} behind it.` : `The beam was already narrowing by ${few(-a.sx)} mm in each metre, now it narrows by ${few(-b.sx)}.`;
    return { title: `In the focusing solenoid ${p.name}`, text: `The current of ${short(i)} A in this coil makes a field along the pipe. The field squeezes the beam from all sides alike${turn > 2 ? ` and turns it by about ${Math.round(turn)}\u00b0 on the way` : ""}, so a round beam stays round. ${did}` };
  }
  // How far the electrons go round the middle of the beam between the two ends, in degrees; 0 where the same ones are not known at both
  _turn(p) { if (this.beam.ready === false) return 0; const a = raw(this.beam.at(p.from)), [ax, ay] = [Float64Array.from(a.x), Float64Array.from(a.y)], b = raw(this.beam.at(p.to)), m = [ax, ay, b.x, b.y].map(mean); if (b.x.length !== ax.length) return 0; let c = 0, s = 0; for (let i = 0; i < ax.length; i++) { const x = ax[i] - m[0], y = ay[i] - m[1], u = b.x[i] - m[2], v = b.y[i] - m[3]; if (x + y + u + v !== x + y + u + v) continue; c += x * u + y * v; s += x * v - y * u; } return Math.abs(Math.atan2(s, c)) * 180 / Math.PI; }
  _quadrupole(p, a, b) {
    const k = this.value(`${p.name}_K1`), [in_, out] = k > 0 ? ["left and right", "above and below"] : ["above and below", "left and right"], way = (s) => Math.abs(s) < 0.05 ? "keeps its size" : `${s > 0 ? "grows" : "shrinks"} by ${few(Math.abs(s))} mm in each metre`;
    return { title: `In the quadrupole ${p.name}`, text: `Its four poles push the electrons at the ${in_ === "left and right" ? "left and right" : "top and bottom"} back to the middle and those ${out === "left and right" ? "at the left and right" : out} further out, more strongly the further out they are. No quadrupole can squeeze both directions at once. Within its ${Math.round((p.to - p.from) * 100)} cm the size hardly changes; what changes is where the electrons head: behind it the width ${way(b.sx)} and the height ${way(b.sy)}.` };
  }
  _corrector(p, a, b) {
    const e = this._n(this.line.end), dx = b.hx - a.hx, dy = b.hy - a.hy, part = []; if (Math.abs(dx) > 0.005) part.push(`by ${few(Math.abs(dx))} mrad to the ${dx < 0 ? "left" : "right"}`); if (Math.abs(dy) > 0.005) part.push(`by ${few(Math.abs(dy))} mrad ${dy < 0 ? "down" : "up"}`);
    return { title: `In the steering magnet ${p.name}`, text: `It turns the path of all electrons alike${part.length ? `, ${part.join(" and ")}` : ""}, so the beam moves as a whole and its shape stays. 1 mrad is 1 mm in each metre of flight. At the last screen the middle of the beam is ${few(Math.abs(e.x_mm))} mm to the ${e.x_mm < 0 ? "left" : "right"} and ${few(Math.abs(e.y_mm))} mm ${e.y_mm < 0 ? "below" : "above"} the middle of the pipe.` };
  }
  _cavity(p, a, b) {
    const less = ((1 + b.energy_mev / MC2) / (1 + a.energy_mev / MC2)) ** 3, up = b.energy_mev - a.energy_mev, size = b.rms_x_mm / a.rms_x_mm, w = a.sx < -0.03 && b.sx > 0.03 && this._waist(p, "rms_x_mm"); p.waist = w;
    return { title: `In the accelerating cavity ${p.name}`, text: `The radio wave in its seven cells ${up >= 0 ? "adds" : "takes away"} ${few(Math.abs(up))} MeV.${less > 1.2 && p.from < this._screen(UNPUSHED) ? ` Faster electrons are harder to push aside: from here on their push on each other bends their paths ${less >= 10 ? Math.round(less) : few(less).slice(0, 3)} times less.` : ""} The wave pushes them to the middle at its entrance and out again, but less, at its exit. ${w ? `The beam is narrowest inside, at ${few(w.z)} m, ${few(w.v)} mm wide: a waist` : size < 0.98 ? `So the beam gets narrower inside, from ${few(a.rms_x_mm)} to ${few(b.rms_x_mm)} mm` : size > 1.02 ? `Even so the beam gets wider inside, from ${few(a.rms_x_mm)} to ${few(b.rms_x_mm)} mm` : "Its size hardly changes inside"}. Behind it the beam is ${way(b.sx)}.` };
  }
  // Where in a part of the line the beam is narrowest, when it is wider at both ends: {z, v}, or null
  _waist(p, k) { const n = 40, w = Array.from({ length: n + 1 }, (_, i) => p.from + (p.to - p.from) * i / n), v = w.map((z) => this.beam.numbers(z)[k]), i = v.indexOf(Math.min(...v)); return i > 1 && i < n - 1 && v[i] < 0.985 * v[0] && v[i] < 0.985 * v[n] ? { z: w[i], v: v[i] } : null; }
  _free(p, a, b) {
    const from = p.before ? name(p.before) : "the metal plate", to = p.after ? name(p.after) : "the last screen", out = { title: `Between ${from} and ${to}` };
    const x = this._waist(p, "rms_x_mm"), y = this._waist(p, "rms_y_mm"), mid = (p.from + p.to) / 2, q = this._pushes(x?.z ?? y?.z ?? mid), no = mid > this._screen(UNPUSHED), why = no || q.disorder > 3 * q.push ? "their own small sideways motions, the disorder" : q.push > 3 * q.disorder ? "the push between the electrons" : "the push between the electrons and their own small sideways motions"; p.waist = x || y;
    if (x || y) {
      const both = x && y && Math.abs(x.z - y.z) < 0.35, place = both ? `The beam is narrowest at ${few(x.z)} m, ${few(x.v)} mm wide` : [x && `The width is smallest at ${few(x.z)} m, ${few(x.v)} mm`, y && `${x ? "the height" : "The height"} at ${few(y.z)} m, ${few(y.v)} mm`].filter(Boolean).join("; ");
      out.text = `No magnet acts here: the electrons fly on the way they are headed. They come together, pass each other and go apart again. ${place}: a waist. They do not meet in one point because of ${why}.`;
    } else {
      const s = (a.sx + a.sy) / 2, e = (b.sx + b.sy) / 2, split = Math.abs(a.sx - a.sy) > 0.15 && Math.sign(a.sx) !== Math.sign(a.sy), d = e - s;
      out.text = `No magnet acts here: the electrons fly on the way they are headed. ${split ? `The width ${verb(a.sx)} and the height ${verb(a.sy)}, as the magnets before have sent them.` : Math.abs(s) < 0.05 && Math.abs(e) < 0.05 ? "They fly side by side, so the size stays almost the same." : Math.abs(d) < 0.04 || Math.abs(d) < 0.1 * Math.abs(s) ? `The beam is ${way(e)} all the way.` : `The beam is ${way(s)} at the beginning and ${way(e)} at the end.`}${!split && d > 0.08 ? ` The difference comes from ${why}.` : ""}`;
    }
    if (no) out.text += ` Behind ${UNPUSHED} the simulation leaves the push between the electrons out.`; return out;
  }

  // --- for a player

  // How much the beam changes there, as a part of its size in each metre: width, height, place, and the energy
  _much(z) { const a = this.beam.numbers(Math.max(0, z - 0.15)), b = this.beam.numbers(Math.min(this.line.end, z + 0.15)), rel = (k) => Math.abs(Math.log((b[k] || 1e-6) / (a[k] || 1e-6))) / 0.3, r = Math.max(rel("rms_x_mm"), rel("rms_y_mm"), rel("energy_mev") / 2, Math.hypot(b.x_mm - a.x_mm, b.y_mm - a.y_mm) / 0.3 / (b.rms_x_mm + b.rms_y_mm)); return z < 0.3 || r > 0.25 ? "fast" : r > 0.05 ? "slowly" : "hardly"; }
  _does(p) {
    const a = this._n(p.from), b = this._n(p.to), v = (k) => this.value(`${p.name}_${k}`) || 0; return { gun: () => `frees the electrons and takes them to ${few(b.energy_mev)} MeV`, solenoid: () => "squeezes from all sides", quadrupole: () => v("K1") > 0 ? "squeezes the width, stretches the height" : "squeezes the height, stretches the width", cavity: () => `${b.energy_mev >= a.energy_mev ? "adds" : "takes away"} ${few(Math.abs(b.energy_mev - a.energy_mev))} MeV`,
      corrector: () => `pushes the beam ${[Math.abs(b.hx - a.hx) > 0.005 && (b.hx < a.hx ? "left" : "right"), Math.abs(b.hy - a.hy) > 0.005 && (b.hy < a.hy ? "down" : "up")].filter(Boolean).join(" and ") || "a little"}` }[p.kind](); }
  _named(p) { const v = (k) => this.value(`${p.name}_${k}`) || 0; return { gun: () => "the electron gun", solenoid: () => `solenoid ${p.name}, ${short(v("current"))} A`, quadrupole: () => `quadrupole ${p.name}, ${short(v("K1"))} 1/m\u00b2`, cavity: () => `cavity ${p.name}, power ${short(v("P_actual"))}`, corrector: () => `steering magnet ${p.name}, ${[v("strength_x") && `${short(v("strength_x"))} sideways`, v("strength_y") && `${short(v("strength_y"))} up`].filter(Boolean).join(", ")} T\u00b7mm` }[p.kind](); }
  brief(z) {
    const p = this.parts.find((q) => z < q.to - 1e-6) || this.parts.at(-1), much = this._much(z), next = p.after?.kind === "free" ? p.after.after : p.after, end = this.line.end; let now;
    if (p.kind !== "free") now = `${this._named(p)}: ${this._does(p)}`; else {
      const e = this.line.elements.find((q) => (q.kind === "cavity" || q.kind === "solenoid") && q.name !== "SolBF" && Math.abs(q.z_m - z) <= q.width_m / 2), n = this._n(clamped(z, p)), s = Math.max(Math.abs(n.sx), Math.abs(n.sy)), split = Math.abs(n.sx - n.sy) > 0.1 && n.sx * n.sy < 0; now = e ? this._faint(e) ? `solenoid ${e.name}, ${short(this.value(`${e.name}_current`))} A, very weak: hardly squeezes` : `${e.kind} ${e.name}, switched off` : `free flight, no magnet acts${much === "hardly" || s < 0.05 ? ": the picture hardly changes" : split ? `: the width ${n.sx > 0 ? "grows" : "shrinks"}, the height ${n.sy > 0 ? "grows" : "shrinks"}` : `: the beam gets ${n.sx + n.sy > 0 ? "wider" : "narrower"}`}`; }
    return { now, much, since: p.from, next: next ? { name: this._named(next), z: next.from, far: Math.max(0, next.from - z), does: this._does(next) } : z < end - 0.005 ? { name: `the last screen ${this.line.stops.at(-1)}`, z: end, far: end - z, does: "" } : null };
  }

  // --- the cross section, and the graphs

  _look(z) { const { beam } = this, had = this.looked; if (had && had.z === z && had.ready === beam.ready) return had.is; const is = this._looks(z); this.looked = { z, ready: beam.ready, is }; return is; }
  _looks(z) { const p = raw(this.beam.at(z)), x = pair(p.x, p.xp), y = pair(p.y, p.yp), n = this.beam.numbers(z); let r2 = 0, r4 = 0, near = 0, c = 0; for (let i = 0; i < p.x.length; i++) { const u = (p.x[i] - x.a) / x.sa, v = (p.y[i] - y.a) / y.sa, q = u * u + v * v; if (q !== q) continue; c++; r2 += q; r4 += q * q; if (q < 0.49) near++; } return { p, x, y, n, core: near / c, halo: r4 * c / (r2 * r2) }; }
  shape(z) {
    const { n, core, halo } = this._look(z), f = n.rms_x_mm / n.rms_y_mm, shaped = this.parts.filter((q) => q.kind === "quadrupole" && q.from < z).map((q) => q.name), out = [];
    if (f > 1.08 || f < 1 / 1.08) out.push(`Here the beam is ${few(Math.max(f, 1 / f))} times ${f > 1 ? "wider than tall" : "taller than wide"}, ${shaped.length ? `because ${shaped.length > 1 ? `the quadrupoles ${shaped.slice(0, -1).join(", ")} and ${shaped.at(-1)} do` : `the quadrupole ${shaped[0]} does`} not treat both directions alike.` : "because the laser spot or the gun is not the same in both directions."}`);
    else out.push(shaped.length ? "Here the beam is just as wide as tall." : "Here the beam is round, because all that acted on it so far acts from all sides alike.");
    // an even disc has 12 percent of its electrons within 0.7 rms of the middle, a bell shape 22 percent
    if (core < 0.085) out.push("It is hollow: fewer electrons in the middle than further out."); else if (halo > 2.5) out.push("It has a halo, a few electrons far outside a dense middle. Those near the bunch's ends and edge feel another push than those in the middle, so they are not focused at the same place.");
    else if (core > 0.17) out.push("It is densest in the middle and thins out towards the edge."); else out.push("The electrons fill it almost evenly.");
    return out.join(" ");
  }
  reads(z, kind) {
    const { p, x, y, n } = this._look(z);
    if (kind === "shape") return `What a screen here would show. The orange ring is one rms, the width and the height below.`;
    if (kind === "energy") { const m = pair(p.dt, p.dk), r = m.cov / (m.sa * m.sb), k = m.cov / (m.sa * m.sa), bow = bend(p.dt, p.dk, m, 2); return `Early electrons are at the left. ${bow > 0.5 ? "The bow comes from the round top of the radio wave: electrons that came a little earlier or later than the best moment got less energy." : Math.abs(r) < 0.3 ? "There is hardly a slope: early and late electrons have the same energy on average." : `The slope is a chirp: with each ps later an electron has ${few(Math.abs(k))} keV ${k > 0 ? "more" : "less"}.`} The spread is ${few(n.spread_kev ?? m.sb)} keV (rms).`; }
    const m = kind === "x" ? x : y, r = m.cov / (m.sa * m.sb), s = m.cov / m.sa, thin = Math.sqrt(Math.max(0, 1 - r * r)), [side, wide] = kind === "x" ? ["right", "width"] : ["top", "height"], curl = bend(p[kind], p[`${kind}p`], m, 3);
    const tilt = Math.abs(s) < 0.03 ? `The cloud hardly leans: here the ${wide} neither grows nor shrinks.` : `The cloud leans ${Math.abs(r) < 0.25 ? "a little " : ""}to the ${r > 0 ? "right" : "left"}: electrons at the ${side} are heading ${r > 0 ? "further out" : "back to the middle"}, so the ${wide} is ${s > 0 ? "growing" : "shrinking"} by ${few(Math.abs(s))} mm in each metre.`;
    return `Each electron: its place, and where it is heading. ${tilt} ${curl > 0.35 ? "Its ends bend like an S: electrons far out were pushed by another amount for their distance than those near the middle. That makes disorder that a magnet cannot take away." : thin < 0.35 ? "It is a thin line: electrons at the same place head almost the same way, which is an orderly beam." : this.parts.some((q) => q.kind === "solenoid" && z > q.from && z < q.to) ? "Inside a solenoid the whole beam also turns, which makes the cloud look wider here than it is behind." : `The cloud has a width: electrons at the same place head different ways. That is the disorder, ${few(kind === "x" ? n.emit_x_um : n.emit_y_um)} mm mrad.`}`;
  }

  // --- the main changes of the whole flight

  get stops() {
    if (this._stops) return this._stops; const all = [], end = this.line.end; let cavity = false;
    for (const p of this.parts) {
      const a = this._n(p.from), b = this._n(p.to), t = this.told.get(p) || this._tell(p), kick = Math.hypot(b.sx - a.sx, b.sy - a.sy), size = Math.max(Math.abs(Math.log(b.rms_x_mm / a.rms_x_mm)), Math.abs(Math.log(b.rms_y_mm / a.rms_y_mm))); this.told.set(p, t); let worth = 0;
      if (p.kind === "gun") worth = 99; else if (p.kind === "cavity") { worth = cavity ? Math.max(kick / 2, size * 2.5) : 50; cavity = true; } else if (p.kind === "free") worth = p.waist ? 3 : size > 0.2 ? size * 2 : 0; else worth = p.kind === "corrector" ? 5 * Math.hypot(b.hx - a.hx, b.hy - a.hy) : kick * 4 * Math.min(4, end - p.to) / Math.min(b.rms_x_mm, b.rms_y_mm); if (1 - b.charge_pc / a.charge_pc > 0.01) worth += 5;
      if (worth > 0.4 && !(p.kind === "free" && p.to >= end - 0.001 && !p.waist)) all.push({ z: p.waist?.z ?? (p.kind === "gun" ? 0.1 : (p.from + p.to) / 2), title: p.waist ? `The beam is narrowest, a waist` : t.title, name: p.name, worth });
    }
    const last = all.filter((s) => s.z < end - 0.15).sort((a, b) => b.worth - a.worth).slice(0, this.line.most - 1).sort((a, b) => a.z - b.z); return this._stops = [...last, { z: end, title: `At the last screen ${this.line.stops.at(-1)}` }];
  }
}

// So that a stretch asks for few places: every 25 cm
const clamped = (z, p) => Math.min(p.to, Math.max(p.from, Math.round(z * 4) / 4));
const raw = (p) => p.raw || p, name = (p) => p.kind === "gun" ? "the gun" : p.name;
const verb = (s) => Math.abs(s) < 0.05 ? "stays" : `${s > 0 ? "grows" : "shrinks"} by ${few(Math.abs(s))} mm in each metre`, way = (s) => Math.abs(s) < 0.05 ? "neither widening nor narrowing" : `${s > 0 ? "widening" : "narrowing"} by ${few(Math.abs(s))} mm in each metre`;
function mean(v) { let s = 0, n = 0; for (const x of v) if (x === x) { s += x; n++; } return s / n; }
// The means `a`, `b`, the rms sizes `sa`, `sb` about them and the mean product of two columns
function pair(A, B) { let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; for (let i = 0; i < A.length; i++) { const u = A[i], v = B[i]; if (u !== u || v !== v) continue; n++; a += u; b += v; aa += u * u; bb += v * v; ab += u * v; } n ||= 1; a /= n; b /= n; return { a, b, sa: Math.sqrt(Math.max(1e-18, aa / n - a * a)), sb: Math.sqrt(Math.max(1e-18, bb / n - b * b)), cov: ab / n - a * b }; }
// Which part of what a straight line leaves over is explained by a curve: `power` 2 a bow, 3 an S. 0 to 1
function bend(A, B, m, power) {
  let n = 0, f1 = 0, fu = 0, ff = 0, fr = 0, rr = 0; const U = [], R = [], k = m.cov / (m.sa * m.sa); for (let i = 0; i < A.length; i++) if (A[i] === A[i] && B[i] === B[i]) { const u = (A[i] - m.a) / m.sa; U.push(u); R.push(B[i] - m.b - k * (A[i] - m.a)); const f = u ** power; n++; f1 += f; fu += f * u; }
  f1 /= n; fu /= n; for (let i = 0; i < n; i++) { const f = U[i] ** power - f1 - fu * U[i]; ff += f * f; fr += f * R[i]; rr += R[i] * R[i]; } return ff && rr ? fr * fr / (ff * rr) : 0;
}
