// Reads the beam's graphs for the visitor: what one dot is, what the form of the cloud means at this place, why it changed
// since the last part of the line, and what one learns from it. With the numbers of the shown beam. For every page alike:
//
//   import { Happens } from "../happens.js"; import { Reading } from "../reading.js";
//   const flight = new Happens({ elements, stops, end }).flight(beam, (knob) => value);   // see happens.js; again when the beam changes
//   const reading = new Reading(flight);
//   const r = reading.read(z, kind);     // kind: "shape" | "x" | "y" | "energy", the graphs of the simulator
//   r.short    // one sentence WITHOUT numbers: for the time the beam flies, because it changes only when its meaning does
//   r.parts    // [{id: "dot" | "form" | "why" | "learn", title, text: to show at once, more: to unfold}, ...]: for a beam that stands still
//   r.rows     // [[name, value, unit], ...] the numbers behind it, for the expert
//   r.is       // what was recognised, for tests and marks: {lean: "in" | "out" | "none", waist, spoiled: ["ends", "s", "halo"], turning, ...}
//   r.wait     // true: between two screens the macroparticles are still being computed; r.short says so, there is nothing else
//
// Call it while flying at most ten times a second (it sorts all macroparticles, about 1 ms), write only what has changed,
// and leave a sentence for a second or more, because a fast flight passes a part in less.
// A word that has a card (terms.json) is marked by terms.js as in any other text.
//
// Every sentence follows from the shown macroparticles by the rules in LIMITS. Where they do not decide, it says "hard to say".

// Where one word ends and the next begins. Read off Pocketbeam's and RF-Track's runs; tests/web_demo_reading.mjs has the cases
export const LIMITS = {
  still: 0.05,    // mm in each metre: a width that changes less neither grows nor shrinks (as in happens.js)
  lean: 0.15,     // the correlation of place and direction, below which a cloud does not lean
  thin: 0.35,     // the cloud's thickness against its length, both in rms: thinner is "long and thin"
  ends: 0.75,     // a slice's emittance against the whole bunch's: below it the ends and the middle differ. All alike: 1
  s: 0.9,         // the emittance without the S against the whole: below it the S is named. A straight cloud: 1
  halo: 0.76,     // the emittance without the outermost twentieth against the whole. A bell shape has 0.84, an even disc 0.90
  turn: 0.75,     // the emittance without what the other direction foretells: below it the beam is turning round its axis
  area: 0.1,      // the emittance changed by this part of itself
  slope: 0.3,     // the correlation of time and energy, below which there is no chirp
  curve: 0.5,     // the part of what the slope leaves over that a bow or an S explains
};
const MC2 = 0.51099895, C = 0.299792458, WAVE = 2 * Math.PI * 1.3e-3; // MeV; mm in each ps; the cavities' 1.3 GHz in radians in each ps
const raw = (p) => p.raw || p, minus = (t) => String(t).replace("-", "\u2212"), few = (v) => minus(Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : (Math.abs(v) < 0.005 ? 0 : v).toFixed(2)), list = (a) => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`;

// The means, rms sizes and mean product of two columns, over the macroparticles `of` (all, where it is left out) that have both
export function pair(A, B, of) {
  let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; const N = of ? of.length : A.length;
  for (let k = 0; k < N; k++) { const i = of ? of[k] : k, u = A[i], v = B[i]; if (u !== u || v !== v) continue; n++; a += u; b += v; aa += u * u; bb += v * v; ab += u * v; }
  n ||= 1; a /= n; b /= n; const xx = Math.max(1e-18, aa / n - a * a), yy = Math.max(1e-18, bb / n - b * b), cov = ab / n - a * b;
  return { n, a, b, sa: Math.sqrt(xx), sb: Math.sqrt(yy), cov, r: cov / Math.sqrt(xx * yy), area: Math.sqrt(Math.max(0, xx * yy - cov * cov)) };
}
// What a straight line leaves over in B against A: how much of it a curve of the power 2 (a bow) or 3 (an S) explains, 0 to 1,
// and the curve's height at one rms from the middle, in B's unit
function curve(A, B, m, power, of) {
  let n = 0, f1 = 0, fu = 0, ff = 0, fr = 0, rr = 0; const U = [], R = [], k = m.cov / (m.sa * m.sa), N = of ? of.length : A.length;
  for (let q = 0; q < N; q++) { const i = of ? of[q] : q; if (A[i] !== A[i] || B[i] !== B[i]) continue; const u = (A[i] - m.a) / m.sa, f = u ** power; U.push(u); R.push(B[i] - m.b - k * (A[i] - m.a)); n++; f1 += f; fu += f * u; }
  f1 /= n; fu /= n; for (let i = 0; i < n; i++) { const f = U[i] ** power - f1 - fu * U[i]; ff += f * f; fr += f * R[i]; rr += R[i] * R[i]; }
  return ff && rr ? { part: fr * fr / (ff * rr), high: fr / ff } : { part: 0, high: 0 };
}
// Equal numbers of macroparticles after one another in the bunch: [their indices, ...], the earliest first
function slices(p, count) { const i = []; for (let k = 0; k < p.dt.length; k++) if (p.dt[k] === p.dt[k] && p.x[k] === p.x[k] && p.xp[k] === p.xp[k]) i.push(k); i.sort((a, b) => p.dt[a] - p.dt[b]); return Array.from({ length: count }, (_, k) => i.slice(Math.floor(k * i.length / count), Math.floor((k + 1) * i.length / count))); }
// The part of column A that columns B and D do not foretell, over the macroparticles `of`
function without(A, B, D, of) {
  const bd = pair(B, D, of), ab = pair(A, B, of), ad = pair(A, D, of), det = bd.area ** 2 || 1, k = (ab.cov * bd.sb ** 2 - ad.cov * bd.cov) / det, l = (ad.cov * bd.sa ** 2 - ab.cov * bd.cov) / det;
  return Float64Array.from(of, (i) => A[i] - k * B[i] - l * D[i]);
}

// One plane of the beam, `c` "x" or "y"
export function plane(p, c) {
  const A = p[c], B = p[`${c}p`], o = c === "x" ? "y" : "x", m = pair(A, B), s = curve(A, B, m, 3), S = slices(p, 8), each = S.map((i) => pair(A, B, i)), all = pair(A, B, S.flat());
  // how far out each macroparticle is, in rms of the ellipse: the outermost twentieth
  const far = []; for (let i = 0; i < A.length; i++) if (A[i] === A[i] && B[i] === B[i]) { const u = (A[i] - m.a) / m.sa, v = (B[i] - m.b) / m.sb; far.push([(u * u - 2 * m.r * u * v + v * v) / Math.max(1e-9, 1 - m.r * m.r), i]); } far.sort((a, b) => a[0] - b[0]);
  const core = pair(A, B, far.slice(0, Math.floor(far.length * 0.95)).map((q) => q[1]));
  const every = S.flat(), turned = pair(without(A, p[o], p[`${o}p`], every), without(B, p[o], p[`${o}p`], every));
  // of the outermost, how many are in the first or the last eighth of the bunch
  const rank = new Map(); S.forEach((q, k) => q.forEach((j) => rank.set(j, k))); let out = 0, known = 0; for (const [, j] of far.slice(Math.floor(far.length * 0.95))) if (rank.has(j)) { known++; const k = rank.get(j); if (k === 0 || k === S.length - 1) out++; }
  return { ...m, slope: m.cov / m.sa, waist: -m.cov / (m.sb * m.sb), least: m.area / m.sb, s, slices: each, atEnds: known ? out / known : 0,
    // the emittance that would be left without: the S, the difference between the bunch's slices, the outermost twentieth, the turning
    less: { s: Math.sqrt(1 - s.part), ends: each.reduce((q, e) => q + e.area, 0) / each.length / all.area, halo: core.area / m.area, turn: Math.min(1, turned.area / all.area) } };
}

const WORDS = { x: { size: "width", grow: "wider", less: "narrower", far: "at the right", other: "at the left", dot: "how far left or right of the middle it is, in mm" }, y: { size: "height", grow: "taller", less: "flatter", far: "at the top", other: "at the bottom", dot: "how far below or above the middle it is, in mm" } };
const TITLES = { dot: "What one dot is", form: "What the form means here", why: "Why it changed", learn: "What one learns from it" };
const DOT = "One dot is one of the simulated electrons, which stands for many real ones.";
// Said at once, and what follows for whoever wants more
const say = (...a) => a.filter(Boolean).join(" ");

export class Reading {
  constructor(flight) { this.flight = flight; this.beam = flight.beam; this.kept = new Map(); }
  read(z, kind) {
    const at = `${kind} ${z}`; if (this.kept.has(at)) return this.kept.get(at);
    let r; if (!this._known(z)) r = { wait: true, short: "The electrons' places between two screens are still being computed; at a screen the graph can be read already.", parts: [], rows: [], is: {} };
    else { const p = raw(this.beam.at(z)), n = this.beam.numbers(z); r = this[kind === "shape" ? "_shape" : kind === "energy" ? "_energy" : "_plane"](z, p, n, kind); r.parts = Object.entries(TITLES).map(([id, title]) => ({ id, title, text: r[id][0], more: r[id][1] || "" })); for (const id in TITLES) delete r[id]; }
    r.kind = kind; r.z = z; if (this.kept.size > 400) this.kept.clear(); this.kept.set(at, r); return r;
  }
  _known(z) { return this.beam.ready !== false || z >= this.flight._screen("YAG4") - 0.012 || this.flight.line.elements.some((e) => e.kind === "screen" && Math.abs(e.z_m - z) < 0.012); }
  _look(z, c) { const k = `m${c}${z}`; if (!this.kept.has(k)) this.kept.set(k, plane(raw(this.beam.at(z)), c)); return this.kept.get(k); }
  // The last part before `z` that acts on the beam, the steering magnets left out, and the next one
  _last(z) { return this.flight.parts.filter((p) => p.from < z - 1e-6 && p.kind !== "free" && p.kind !== "corrector").at(-1); }
  _next(z) { return this.flight.parts.find((p) => p.from >= z - 1e-6 && p.kind !== "free" && p.kind !== "corrector"); }

  // --- phase space, one direction

  _plane(z, p, n, c) {
    const w = WORDS[c], m = this._look(z, c), emit = n[`emit_${c}_um`], half = this._waist(z, c), turning = m.less.turn < LIMITS.turn, lean = Math.abs(m.slope) < LIMITS.still || Math.abs(m.r) < LIMITS.lean ? "none" : m.slope > 0 ? "out" : "in", thin = Math.sqrt(1 - m.r * m.r) < LIMITS.thin;
    const spoiled = turning ? [] : ["ends", "s", "halo"].filter((k) => m.less[k] < LIMITS[k]).sort((a, b) => m.less[a] - m.less[b]), is = { lean, waist: Boolean(half), thin, spoiled, turning, less: m.less };
    const told = lean === "out" ? `The cloud leans to the right: the electrons ${w.far} are heading further out, and so are those ${w.other}. So the beam gets ${w.grow}, here by ${few(m.slope)} mm in each metre.` : lean === "in" ? `The cloud leans to the left: the electrons ${w.far} are heading back to the middle, and so are those ${w.other}. So the beam gets ${w.less}, here by ${few(-m.slope)} mm in each metre.`
      : half ? `The cloud stands upright: at every place as many electrons head out as in. The ${w.size} is at its smallest here, ${few(m.sa)} mm rms: a waist.` : `The cloud hardly leans: the electrons fly almost side by side, and the ${w.size} of ${few(m.sa)} mm rms stays nearly as it is.`;
    const e = `${few(emit)} mm mrad`, first = { ends: "The bunch's ends lean differently from its middle, and that makes the cloud fatter.", s: "The cloud is bent like an S.", halo: "It has arms: a halo." }[spoiled[0]] || "It is an orderly beam: its slices agree, and there is neither an S nor a halo that counts.";
    const what = { ends: `Cut into eight slices, one after another, the bunch has ${few(emit * m.less.ends)} mm mrad in each slice on average, but ${few(emit)} as a whole. ${n.charge_pc >= 500 ? "The electrons push each other less at the bunch's ends than in its middle, so every slice leans by its own amount." : "Why the slices differ is hard to say from this graph."}`,
      s: `In the S, electrons far out were pushed by another amount for their distance than those near the middle. Without it the emittance would be ${few(emit * m.less.s)} mm mrad.`,
      halo: `In the halo, the outermost 5 of 100 electrons make ${Math.round(100 * (1 - m.less.halo))} percent of the emittance; in a bell-shaped cloud they would make 16.${m.atEnds > 0.5 ? " Most of them fly at the front or at the back end of the bunch." : ""}` };
    const form = turning ? [`Here the beam turns round its own axis, in the field along the pipe, and that alone makes the cloud look fat. Behind the coil it can be read again.`, `${c === "x" ? "Left and right" : "Below and above"} mixes with ${c === "x" ? "below and above" : "left and right"} (x and y are coupled), so the cloud's area is not the beam's disorder here. The ${w.size} ${Math.abs(m.slope) < LIMITS.still ? "hardly changes" : `${m.slope > 0 ? "grows" : "shrinks"} by ${few(Math.abs(m.slope))} mm in each metre`}.`]
      : [say(told, first), say(`The area of the cloud is the emittance, ${e}. ${thin ? "The cloud is long and thin, so electrons at the same place head almost the same way; but only the area says how orderly the beam is." : lean === "none" ? "A cloud that does not lean looks fat even in a good beam; only the area says how orderly it is." : "How fat it looks depends also on how much it leans; only the area says how orderly the beam is."}`, ...spoiled.map((k) => what[k]))];
    const short = turning ? "Inside the coil the beam turns round its own axis, and that makes the cloud look fatter than it is." : `${lean === "out" ? `The beam is getting ${w.grow}: the electrons ${w.far} are heading further out` : lean === "in" ? `The beam is getting ${w.less}: the electrons ${w.far} are heading back to the middle` : half ? "This is a waist: as many electrons head out as in" : `The electrons fly almost side by side, so the ${w.size} stays`}${{ ends: ", and the bunch's ends lean differently from its middle", s: ", and the cloud is bent like an S", halo: ", and a few electrons form a halo far outside" }[spoiled[0]] || ", in good order"}.`;
    const rows = [[c === "x" ? "Width, rms" : "Height, rms", few(m.sa), "mm"], ["Directions, rms", few(m.sb), "mrad"], ["Emittance, normalized rms, all electrons", few(emit), "mm mrad"], ["The same, mean of eight slices", few(emit * m.less.ends), "mm mrad"], ["Twiss alpha", few(-m.cov / m.area), ""], ["Twiss beta", few(m.sa * m.sa / m.area), "m"]]; if (turning) rows.splice(2, 4);
    return { short, dot: [`${DOT} Across is its place: ${w.dot}. Up is its direction: at 1 mrad it moves 1 mm ${c === "x" ? "to the right" : "up"} in each metre of flight.`, `All dots together are the beam's phase space in ${c}.`], form, why: this._why(z, c, m, emit), learn: this._learn(z, c, m, is), rows, is, m };
  }
  // Whether the beam is at its narrowest here, in a stretch in which it gets clearly narrower and wider again
  _waist(z, c) { const p = this.flight.parts.find((q) => z >= q.from && z <= q.to), w = p && (p.kind === "free" || p.kind === "cavity") && this.flight._waist(p, `rms_${c}_mm`); return w && this.beam.numbers(z)[`rms_${c}_mm`] < 1.01 * w.v ? w : null; }

  _why(z, c, m, emit) {
    const p = this._last(z); if (!p) return ["The electrons have only just left the metal plate."];
    const inside = z < p.to - 1e-6, end = inside ? z : p.to, a = this._look(p.from || Math.min(z, 0.05), c), b = this._look(end, c), o = c === "x" ? "y" : "x", more = []; let text;
    const lean = (s) => Math.abs(s) < LIMITS.still ? "almost none" : `${few(Math.abs(s))} mm in each metre ${s > 0 ? "outwards" : "inwards"}`, went = Math.abs(b.slope - a.slope) < LIMITS.still ? `the cloud's lean stayed ${Math.abs(b.slope) < LIMITS.still ? "at almost none" : `at about ${lean(b.slope)}`}` : `the cloud's lean ${inside ? "has gone" : "went"} from ${lean(a.slope)} to ${lean(b.slope)}`;
    if (p.kind === "gun") { text = "The electrons leave the metal plate in all directions, which already gives the cloud some area. Then the gun's field and the electrons' push on each other act, both more strongly the further out an electron is."; if (!inside) more.push(`Behind the gun ${b.slope > 0 ? "the push outwards has won, so the cloud leans to the right" : "the pull inwards has won, so the cloud leans to the left"}.`); }
    else if (p.kind === "solenoid") { const t = inside ? 0 : this.flight._turn(p); text = `The coil ${p.name} bends the electrons back to the middle, from all sides alike: in it ${went}.`; if (t > 2) more.push(`It also turned the whole beam by about ${Math.round(t)}\u00b0, so x and y were mixed inside; behind it they are apart again.`); }
    else if (p.kind === "quadrupole") { const q = this._look(p.from, o), r = this._look(end, o); text = `The quadrupole ${p.name} squeezes in one direction and widens in the other: in ${c} ${went}, in ${o} from ${lean(q.slope)} to ${lean(r.slope)}.`; more.push("It pushes each electron in proportion to its distance from the middle. The places hardly change inside it, the directions do: the cloud is sheared up or down."); }
    else { const A = this.beam.numbers(p.from).energy_mev + MC2, B = this.beam.numbers(end).energy_mev + MC2, k = Math.sqrt((B * B - MC2 * MC2) / (A * A - MC2 * MC2)); text = `In the cavity ${p.name} ${went}. ${b.slope < a.slope - LIMITS.still ? "Its wave pushes the electrons inwards where they enter and outwards, but less, where they leave." : ""}`.trim(); if (k > 1.05) more.push(`The cavity gives the electrons speed forwards, ${few(k)} times as much momentum as before, but none sideways: that shrinks every direction.`); }
    const d = z - p.to; if (d > 0.02) {
      const pushed = Math.abs(m.sb / b.sb - 1) > 0.1 && Math.abs(m.sb - b.sb) > 0.01; text += ` Since then the beam has flown ${few(d)} m freely, and each dot moved across by its direction times that distance.`;
      more.push(`In free flight the upper half of the cloud slides to the right and the lower half to the left.${pushed ? ` The directions changed as well, from ${few(b.sb)} to ${few(m.sb)} mrad rms: ${p.to > this.flight._screen("YAG4") ? "why is hard to say here." : "that is the electrons' push on each other."}` : " The directions themselves stayed."}`); }
    if (a.less.turn > LIMITS.turn && m.less.turn > LIMITS.turn && p.kind !== "gun") { const was = this.beam.numbers(p.from)[`emit_${c}_um`], g = emit / was - 1, D = (k) => m.less[k] - a.less[k]; more.push(g > LIMITS.area ? `The area grew from ${few(was)} to ${few(emit)} mm mrad. A lens cannot do that; ${m.less.s < LIMITS.s && D("s") < -0.03 ? "the cloud was bent into an S" : D("ends") < -0.03 ? "the slices of the bunch came apart" : D("halo") < -0.03 ? "a halo formed" : "what did it is hard to say from this graph"}.` : g < -LIMITS.area ? `The area shrank from ${few(was)} to ${few(emit)} mm mrad${D("ends") > 0.03 ? ": the slices of the bunch, which leaned differently, came into line again" : "; what did it is hard to say from this graph"}.` : `The area stayed at about ${few(emit)} mm mrad: lenses and free flight only change the cloud's form.`); }
    return [text, more.join(" ")];
  }

  _learn(z, c, m, is) {
    const w = WORDS[c], next = this._next(z), stop = next ? next.from : this.flight.line.end, name = next?.name, size = (q) => this.beam.numbers(q)[`rms_${c}_mm`], more = []; let text;
    if (is.turning) return [`Behind the coil the lean of the cloud says whether the beam gets ${w.less} or ${w.grow}; here inside only the ${w.size} can be trusted.`];
    if (is.lean === "in") {
      // where the shown run is narrowest before the next part, if it is not still narrowing there
      let at = z, v = size(z); for (let q = z; q <= stop + 1e-9; q += 0.02) if (size(q) < v) { v = size(q); at = q; }
      if (stop - at > 0.05) text = `This beam focuses without another magnet: its ${w.size} is smallest at ${few(at)} m, ${few(at - z)} m from here, with ${few(v)} mm rms, and then grows again.`;
      else { text = `This beam is focusing, and it still is ${next ? `when it reaches ${name}, ${few(stop - z)} m from here` : "at the last screen"}: its ${w.size} there is ${few(size(stop))} mm rms, against ${few(m.sa)} here.`; more.push(m.waist > stop - z ? `Flown on straight it would have its waist ${few(m.waist)} m from here, with ${few(m.least)} mm rms, ${next ? `but ${name} changes the directions before` : "so behind the last screen, where nothing sees it"}.` : `By its directions alone it would have its waist already ${few(m.waist)} m from here; the electrons' push on each other delays it.`); }
    } else if (is.lean === "out") { const far = stop - z; text = `This beam will not focus unless a magnet acts.${far > 0.1 ? ` ${next ? `When it reaches ${name}, in ${few(far)} m` : `At the last screen, in ${few(far)} m`}, its ${w.size} is ${few(size(stop))} mm rms, against ${few(m.sa)} here.` : ""}`; more.push(`A lens with a focal length of ${few(m.sa / m.slope)} m here would make its electrons fly side by side, a stronger one would focus it.`); }
    else text = is.waist ? `From here on the beam gets ${w.grow} again unless a magnet acts.` : "Such a beam travels well: it needs no magnet for metres. To make it small a lens must first make the cloud lean to the left.";
    if (is.waist) more.push("The smaller a waist, the larger the directions in it must be: the area sets that limit.");
    const late = z > this.flight._screen("YAG4") - 0.02, S = is.spoiled.filter((k) => k !== "ends").map((k) => ({ s: "the S", halo: "the halo" })[k]);
    more.push("A magnet can turn the lean round, but it cannot make the area smaller.", is.spoiled.includes("ends") ? `What can be mended is that the slices lean differently: a coil can bring them into line again while the electrons still push each other strongly (emittance compensation).${late ? " That would have to happen further forward, near the gun: there SolM does it." : ""}` : "", S.length ? `The magnets of this line cannot take ${list(S)} away.` : is.spoiled.length ? "" : "What is left is mostly disorder that nothing in this line can take away.");
    return [text, say(...more)];
  }

  // --- energy against time

  // The slope [keV in each ps] that comes from riding beside the crest, of the gun and each cavity passed (`up`: what the crest
  // would give [keV]; for the gun near to a run with few electrons, 100 pC at 15 degrees: 17 against 19), and the
  // slope that came in free flight, where nothing but the electrons' push acts
  _slopes(z) {
    const wave = [], f = this.flight; let free = 0; const k = (q) => { const p = raw(this.beam.at(q)), e = pair(p.dt, p.dk); return e.cov / (e.sa * e.sa); };
    for (const p of f.parts) {
      if (p.from >= z) break; const to = Math.min(z, p.to);
      if (p.kind === "cavity" || p.kind === "gun") { const at = f.value(`${p.name}_phid`) || 0, up = 1000 * (this.beam.numbers(to).energy_mev - (p.kind === "gun" ? 0 : this.beam.numbers(p.from).energy_mev)) / Math.cos(at * Math.PI / 180); wave.push({ name: p.kind === "gun" ? "gun" : `cavity ${p.name}`, of: p.name, at, up, slope: -up * Math.sin(at * Math.PI / 180) * WAVE }); }
      if (p.kind === "free" && this.beam.ready !== false && p.from < f._screen("YAG4")) free += k(to) - k(p.from);
    } return { wave, free };
  }
  _energy(z, p, n) {
    const m = pair(p.dt, p.dk), k = m.cov / (m.sa * m.sa), bow = curve(p.dt, p.dk, m, 2), s = curve(p.dt, p.dk, m, 3), rest = m.sb * Math.sqrt(1 - m.r * m.r), flat = Math.abs(m.r) < LIMITS.slope, form = bow.part > LIMITS.curve ? "bow" : s.part > LIMITS.curve ? "s" : null, { wave, free } = this._slopes(z), beside = wave.filter((v) => Math.abs(v.slope) > Math.max(1, 0.05 * Math.abs(k))), rf = beside.reduce((q, v) => q + v.slope, 0), E = n.energy_mev + MC2, first = k < 0 ? "more" : "less", per = "keV in each ps", yag4 = this.flight._screen("YAG4"), early = z <= 0.24;
    // what is left of the slope without the waves is the gun's and the push's; behind the gun it is told apart only where the push was seen
    const mainly = flat || early ? null : Math.abs(k - rf) > 2 * Math.abs(rf) ? "push" : Math.abs(rf) > 2 * Math.abs(k - rf) ? "wave" : "both", is = { chirp: flat ? "none" : k < 0 ? "early" : "late", form, mainly };
    const said = flat ? "The cloud has hardly any slope: early and late electrons have the same energy on average." : `Early electrons are at the left. The cloud slopes ${k < 0 ? "down" : "up"}: the early electrons have ${first} energy than the late ones, by ${few(Math.abs(k))} ${per}. That is a chirp.`;
    const shape = form === "s" ? "What the slope leaves over is bent like an S: near the two ends of the bunch the electrons are pushed hardest along the flight, so the ends gained and lost the most." : form === "bow" ? "It is bent like a bow, and that is the round top of the radio wave: whoever came a little before or after the best moment got less energy." : "Beside the slope there is no clear bend.";
    const why = [], more = [], by = (v) => `The ${v.name} runs ${Number(Math.abs(v.at).toFixed(1))}\u00b0 beside the crest of its wave, so early and late electrons met it at different heights: that gives about ${few(v.slope)} ${per}.`;
    if (early) why.push("The electrons are only just being accelerated: whoever left the plate at another moment met another field.");
    else { if (Math.abs(rf) > Math.abs(k - rf)) why.push(...beside.map(by)); if (k - rf < -1) why.push("The electrons push each other apart along the flight too: the front is pushed forwards and gains energy, the back is held up."); if (Math.abs(rf) <= Math.abs(k - rf)) why.push(...beside.map(by)); if (!why.length) why.push("What made it is hard to say from this graph.");
      if (free < -1 && k - rf < -1) more.push(`In the free stretches up to here, where nothing else acts, that push alone changed the slope by ${few(free)} ${per}. In the gun, where the bunch is still slow, it acts most strongly.`); if (!beside.length && wave.length) more.push(`The gun${wave.length > 1 ? " and the cavities passed so far run" : " runs"} at or very near the crest of the wave, where it is level, and so ${wave.length > 1 ? "give" : "gives"} hardly any slope.`); if (z > yag4 + 0.05) more.push("Behind YAG4 the simulation leaves the push out, so nothing changes the energies any more."); }
    const L = n.length_ps, set = !flat && k < 0 ? wave.filter((v) => /^L[12]$/.test(v.of) && z >= this.flight.parts.find((q) => q.name === v.of).to) : [], own = set.reduce((q, v) => q + v.slope, 0), sin = set.length ? (own - k) / (set.reduce((q, v) => q + v.up, 0) * WAVE) : 1, at = Math.asin(Math.min(1, sin)) * 180 / Math.PI;
    const drift = Math.abs(1e4 / C * k / 1000 * L / (E * (E / MC2) ** 2)), learn = flat ? "Without a slope the bunch cannot be made shorter by a chicane, which is a row of four bending magnets." : k > 0 ? `This bunch can be made shorter: four bending magnets in a row, a chicane, send the late, faster electrons the shorter way, so they catch up. It could become ${few(rest / Math.abs(k))} ps rms at best, against ${few(L)} now. This line has no chicane.` : "This bunch cannot be made shorter as it is: a chicane, four bending magnets in a row, sends faster electrons the shorter way, and here the early ones are the faster ones. The slope would first have to be turned round.";
    const rest2 = say(sin > 0 && sin < 0.8 ? `Cavities can do that by running on the other side of the crest: ${set.map((v) => v.of).join(" and ")} at about ${minus(-Math.round(at))}\u00b0 would take most of the slope away.` : "", flat ? "" : `Flying straight does not do it: at ${few(n.energy_mev)} MeV all electrons fly at almost the speed of light, and in ten more metres this slope changes the bunch's length by ${drift < 0.01 ? "less than 0.01" : `only ${few(drift)}`} ps.`, "On a screen none of this is seen, unless a bending magnet spreads the energies out first.");
    const short = flat ? "Early and late electrons have the same energy on average." : `The early electrons have ${first} energy than the late ones, a chirp${{ push: k < 0 ? ": they push each other apart along the flight" : "", wave: ": the bunch rode beside the crest of the wave", both: k > 0 ? "" : rf < 0 ? ": from their push on each other and from riding beside the crest" : ": from their push on each other, and the waves have taken a part of it away" }[mainly] || ""}.`;
    return { short, dot: [`${DOT} Across is when it comes past here, in ps before (left) or after (right) the middle of the bunch. Up is its energy above or below the mean, in keV.`], form: [said, shape], why: [why.join(" "), more.join(" ")], learn: [learn, rest2], is, m, rows: [["Slope, the chirp", few(k), "keV/ps"], ["Energy spread, rms", few(m.sb), "keV"], ["Of the mean energy", few(m.sb / n.energy_mev / 10), "%"], ["Without the slope", few(rest), "keV"], ["Bunch length, rms", few(L), "ps"]] };
  }

  // --- what a screen shows

  _shape(z, p, n) {
    const f = this.flight, t = f.at(z), a = this._look(z, "x"), b = this._look(z, "y"), way = (m, w) => Math.abs(m.slope) < LIMITS.still ? `the ${w} stays nearly as it is` : `the ${w} ${m.slope > 0 ? "grows" : "shrinks"} by ${few(Math.abs(m.slope))} mm in each metre`, d = n.rms_x_mm / n.rms_y_mm, form = d > 1.08 ? "wide" : d < 1 / 1.08 ? "tall" : "round";
    return { short: form === "round" ? "The beam is as wide as it is high." : `The beam is ${form === "wide" ? "wider than high" : "higher than wide"}, because not everything on its way treated both directions alike.`, dot: [`${DOT} It is drawn where it would hit a screen here.`, "The orange ring is the rms ellipse: in each direction about two of three electrons are nearer to the middle than it reaches."], form: [f.shape(z)], why: [`${t.title}. ${t.text}`], learn: [`From here ${way(a, "width")} and ${way(b, "height")}. The spot does not show that, only the graphs of phase space do.`, "The spot shows where the electrons are, not where they are heading. Two beams with the same spot can do opposite things a metre further on."], is: { form }, rows: [["Width, rms", few(n.rms_x_mm), "mm"], ["Height, rms", few(n.rms_y_mm), "mm"], ["Middle", `${few(n.x_mm)}, ${few(n.y_mm)}`, "mm"]] };
  }
}
