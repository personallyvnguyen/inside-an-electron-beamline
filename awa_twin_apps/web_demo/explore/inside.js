// The forces on the bunch, one electron and the bunch cut into slices: the panel's texts and small charts, and what is drawn
// over the scene. All of it from the beam our tracker computed for this setting (values.js, paths.js), at the place shown.
import { coil, machine, own, wave, C_MM_PS } from "../beam3d/forces.js";

const $ = (id) => document.getElementById(id), minus = (t) => t.replace("-", "\u2212"), MC2 = 0.51099895, N = 12, END = 17.79;
const NAMES = { shape: "Shape", colour: "Colour", forces: "Forces", slices: "Slices", one: "Electron" };
const field = (v) => v >= 0.9995 ? `${v >= 100 ? v.toFixed(0) : Number(v.toPrecision(2))} MV/m` : `${v >= 0.01 ? Number((v * 1000).toPrecision(2)) : v >= 0.0001 ? (v * 1000).toFixed(1) : "under 0.1"} kV/m`;
const times = (v) => v >= 9.5 ? Number(v.toPrecision(2)).toLocaleString("en-US") : v.toFixed(1), mean = (a) => { let m = 0; for (const v of a) m += v / a.length; return m; }, rms = (a) => { const m = mean(a); let q = 0; for (const v of a) q += (v - m) ** 2 / a.length; return Math.sqrt(q); };
// An arrow twice as long is a push eight times as strong: so the weak ones are still seen beside the strong ones
const long = (e) => Math.cbrt(Math.min(e, 30));

export function inside(s, page, more, hold) {
  const all = () => ({ ...s.index.base, ...page.values }), st = { tab: "shape", electron: null, way: null, key: "", told: "", slices: null, start: null }, svg = $("over"), beam = () => s.full && more.state.paths && s.exact ? s.exact(Math.min(s.z, END)) : null;
  const need = () => ["forces", "one", "slices"].includes(st.tab);

  // --- which of the five one looks at
  const tabs = Object.entries(NAMES).map(([k, name]) => { const b = Object.assign(document.createElement("button"), { type: "button", textContent: name }); b.dataset.is = k; b.addEventListener("click", () => show(k)); $("tabs").append(b); return b; });
  function show(k) {
    st.tab = k; st.key = st.told = ""; more.state.also = need(); for (const b of tabs) b.setAttribute("aria-pressed", String(b.dataset.is === k)); for (const d of document.querySelectorAll("#bunch .tab")) d.hidden = d.dataset.tab !== k;
    document.body.dataset.tab = k; if (need()) { more.back(); if (!s.full) more.full(); if (s.opened < 0.7) { s.cut(1); $("open").value = 1; } if (!s.close(6)) { hold(true); if (s.z < 0.05) s.at(0.3); page.front(1.4); } }
    slice(); s.dirty = true; s.start();
  }
  more.state.ready = () => { st.key = st.told = ""; st.start = null; st.slices = null; if (st.electron !== null) take(Math.min(st.electron, s.count - 1)); slice(); };

  // --- the forces
  function forces(b) {
    const q = s.numbers(), rm = [rms(b.x), rms(b.y), rms(b.dt) * C_MM_PS], e = own(page.values.charge_pC, rm, q.energy_mev), edge = (v, r) => v * 2 * r, m = machine(s.z, all(), s.index.elements, s.fields, q.energy_mev), push = wave(s.z, (z) => s.numbers(z).energy_mev);
    return { q, rm, e, m, push, mine: Math.max(edge(e.x, rm[0]), edge(e.y, rm[1])), lens: Math.max(Math.hypot(...m.at(q.x_mm + 2 * rm[0], q.y_mm)), Math.hypot(...m.at(q.x_mm, q.y_mm + 2 * rm[1]))) };
  }
  function tellForces(b) {
    const f = forces(b), { m } = f, strong = f.lens > 0.0003, rows = [];
    if (!st.start) { const z = 0.21, o = s.exact(z); if (o) st.start = Math.max(...["x", "y"].map((k, i) => own(page.values.charge_pC, [rms(o.x), rms(o.y), rms(o.dt) * C_MM_PS], s.numbers(z).energy_mev)[k] * 2 * rms(o[["x", "y"][i]]))); }
    const ratio = st.start / f.mine;
    rows.push(["own", "The electrons push each other apart", f.mine, s.z < 0.2 ? "They still fly slowly, so the push is strong here." : ratio > 1.15 ? `${times(ratio)} times weaker than at the end of the gun: ${s.numbers(0.21).energy_mev * 1.5 < f.q.energy_mev ? "the faster they fly, the less they push each other sideways." : "the bunch has become larger."}` : "About as strong as at the end of the gun."]);
    if (strong) { const [a, c] = m.at(f.q.x_mm + 2 * f.rm[0], f.q.y_mm + 2 * f.rm[1]), k = f.lens / f.mine, than = k > 1.15 ? `, ${times(k)} times as strong as their own push` : k < 0.87 ? `, ${times(1 / k)} times weaker than their own push` : ", about as strong as their own push";
      rows.push(["lens", m.kind === "lens" ? `The coil ${m.name} presses them inwards` : m.kind === "four" ? `${m.name} presses from ${a < 0 ? "the sides" : "above and below"} and pulls ${a < 0 ? "up and down" : "to the sides"}` : `${m.name} pushes all of them ${Math.abs(a) >= Math.abs(c) ? `to the ${a < 0 ? "left" : "right"}` : c > 0 ? "up" : "down"}`, f.lens, `The magnet's push${than}.`]); }
    else rows.push(["none", "No magnet pushes them here", null, "They fly on as they are headed."]);
    if (Math.abs(f.push) > 0.3) rows.push(["wave", f.push > 0 ? "The radio wave pushes them forward" : "The radio wave holds them back", Math.abs(f.push), `${Math.abs(f.push).toFixed(1)} MeV more ${f.push > 0 ? "" : "or less "}for each metre.`.replace("more or less", "less")]);
    const late = s.z > 11.373 ? " Behind YAG4 the run leaves the bunch\u2019s own push out, as the team\u2019s program does: the yellow arrows show what it would be." : "";
    const html = rows.map(([c, name, v, why]) => `<p class="force ${c}"><i></i><b>${name}</b>${v === null ? "" : ` <span>${field(v)}</span>`}<small>${why}</small></p>`).join("") + `<p class="calm">At the bunch\u2019s edge (2 rms), as the electric field that would push as hard. An arrow twice as long is a push 8 times as strong${Math.abs(f.push) > 0.3 ? "; the wave\u2019s are drawn 4 times shorter" : ""}. The own push is worked out for an evenly filled bunch of this size.${late}</p>`;
    if (html !== st.told) $("forces").innerHTML = st.told = html;
  }
  function arrows(b) {
    const f = forces(b), { q, rm, e, m } = f, unit = s.focus * 0.13, out = [], W = s.wide / 1000, half = 1.25, heads = [];
    const add = (p, d, len, c) => { const l = Math.hypot(...d) || 1, u = d.map((v) => v / l * len * unit), away = d[1] * (p[1] - q.y_mm * W) + d[2] * (p[2] + q.x_mm * W * s.hand) >= -1e-12, a = away ? p : p.map((v, i) => v - u[i]), z = a.map((v, i) => v + u[i]); heads.push([a, z, c]); };
    const ring = (n, turn, k, F, c, x = 0) => { for (let i = 0; i < n; i++) { const t = (i + turn) / n * 2 * Math.PI, X = k * rm[0] * Math.cos(t), Y = k * rm[1] * Math.sin(t), [a, d] = F(X, Y), v = Math.hypot(a, d); if (v > 5e-6) add(s.spot3(q.x_mm + X, q.y_mm + Y, x), [0, d, -a * s.hand], long(v), c); } };
    for (const x of [-half, 0, half]) ring(8, 0.5, 2, (X, Y) => [e.x * X, e.y * Y], "own", x);
    if (f.lens > 0.0003) for (const x of [-half / 2, half / 2]) ring(8, 0, 2, (X, Y) => m.at(q.x_mm + X, q.y_mm + Y), "lens", x);
    if (Math.abs(f.push) > 0.3) for (const [a, c] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) add(s.spot3(q.x_mm + a * rm[0], q.y_mm + c * rm[1], f.push > 0 ? 1.8 : -1.8), [Math.sign(f.push), 0, 0], long(Math.abs(f.push)) * 0.25, "wave");
    const pts = s.projects(heads.flatMap(([a, z]) => [a, z]));
    heads.forEach(([, , c], i) => { const a = pts[2 * i], z = pts[2 * i + 1]; if (!a || !z) return; const dx = z[0] - a[0], dy = z[1] - a[1], l = Math.hypot(dx, dy); if (l < 3) return; const ux = dx / l, uy = dy / l, h = Math.min(12, l * 0.55), n = (v) => v.toFixed(1), k = [z[0] - ux * h, z[1] - uy * h], d = `M${n(a[0])} ${n(a[1])}L${n(k[0])} ${n(k[1])}`, tip = `M${n(z[0])} ${n(z[1])}L${n(k[0] - uy * h * 0.5)} ${n(k[1] + ux * h * 0.5)}L${n(k[0] + uy * h * 0.5)} ${n(k[1] - ux * h * 0.5)}Z`; out.push([`<path class="under" d="${d}"/><path class="under" d="${tip}"/>`, `<path class="${c}" d="${d}"/><path class="${c} tip" d="${tip}"/>`]); });
    svg.innerHTML = out.map((o) => o[0]).join("") + out.map((o) => o[1]).join("");
  }

  // --- one electron
  function take(i) { st.electron = i; st.way = more.state.paths?.one(i, END) || null; st.key = st.told = ""; s.dirty = true; }
  const near = (f) => { const b = beam(); if (!b) return 0; let best = 0, m = Infinity; for (let i = 0; i < s.count; i++) { const v = f(b, i); if (v < m) { m = v; best = i; } } return best; };
  function touch(at) {
    if (st.tab !== "one" || !s.born) return false; const b = beam(); if (!b) return false; let best = -1, m = 28 ** 2; const pts = s.projects(Array.from({ length: s.count }, (_, i) => s.spot3(b.x[i], b.y[i], s.along[i])));
    pts.forEach((p, i) => { if (!p) return; const d = (p[0] - at[0]) ** 2 + (p[1] - at[1]) ** 2; if (d < m) { m = d; best = i; } }); if (best >= 0) take(best); return best >= 0;
  }
  function tellOne(b) {
    const box = $("one"); if (!box.firstChild) {
      box.innerHTML = `<p>Touch one in the picture, or take the</p><div class="choice" id="which-one"></div><p id="one-says"></p><div id="one-numbers"></div><div id="one-way"></div><p class="calm">White: its way, dashed what is to come. A point stands for <span id="one-many"></span> million electrons.</p>`;
      const r = (o, i) => { const q = s.numbers(); return Math.hypot(o.x[i] - q.x_mm, o.y[i] - q.y_mm); };
      for (const [n, f] of [["outermost", (o, i) => -r(o, i)], ["middle", (o, i) => r(o, i) + Math.abs(o.dt[i])], ["first", (o, i) => o.dt[i]], ["last", (o, i) => -o.dt[i]]]) { const c = Object.assign(document.createElement("button"), { type: "button", textContent: n }); c.addEventListener("click", () => take(near(f))); $("which-one").append(c); }
    }
    $("one-many").textContent = (page.values.charge_pC * 6.2415 / s.count).toFixed(1);
    if (st.electron === null || !st.way) take(st.electron ?? near((o, i) => -Math.hypot(o.x[i], o.y[i])));
    const i = st.electron, q = s.numbers(), x = b.x[i], y = b.y[i], X = x - q.x_mm, Y = y - q.y_mm, r = Math.hypot(X, Y), inwards = X * b.xp[i] + Y * b.yp[i], n = (v, d = 2) => minus(v.toFixed(d)), side = (v, a, c) => `${Math.abs(v).toFixed(1)} mm ${v < 0 ? a : c}`;
    const t = b.dt[i], where = Math.abs(t) < 0.4 * rms(b.dt) ? "in the middle of the bunch" : t < 0 ? "towards the front of the bunch" : "towards the back of the bunch";
    const says = `It flies ${where}, ${side(X, "left", "right")} and ${side(Y, "below", "above")} its middle, and is heading ${Math.abs(inwards) < 0.15 * r * Math.hypot(b.xp[i], b.yp[i]) ? "round it" : inwards < 0 ? "inwards" : "outwards"}.`;
    const numbers = [["x, y", `${n(x)}, ${n(y)} mm`], ["x', y'", `${n(b.xp[i])}, ${n(b.yp[i])} mrad`], ["energy", `${(q.energy_mev + b.dk[i] / 1000).toFixed(2)} MeV, ${Math.abs(b.dk[i]).toFixed(0)} keV ${b.dk[i] < 0 ? "below" : "above"} the mean`], ["arrival", `${Math.abs(t).toFixed(2)} ps ${t < 0 ? "before" : "after"} the mean`]], html = numbers.map(([a, c]) => `<span>${a}</span><b>${c}</b>`).join("");
    if (st.told !== html) { st.told = html; $("one-says").textContent = says; $("one-numbers").innerHTML = html; }
    way($("one-way"));
  }
  // its x and y along the line, before the bunch's size
  function way(to) {
    const w = to.clientWidth || 300, h = 92, key = `${st.electron} ${s.stamp} ${w}`; const m = `${(s.z / END * w).toFixed(1)}`;
    if (to.dataset.key !== key) { to.dataset.key = key; const top = Math.max(1, ...st.way.map((p) => Math.max(Math.abs(p[1]), Math.abs(p[2])))), Y = (v) => (18 + (h - 18) / 2 * (1 - v / top * 0.96)).toFixed(1), l = (k) => `M${st.way.map((p) => `${(p[0] / END * w).toFixed(1)} ${Y(p[k])}`).join("L")}`;
      to.innerHTML = `<svg data-along viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Its place along the machine"><text x="0" y="12"><tspan class="w">sideways x</tspan>  <tspan class="h">height y</tspan></text><text x="${w}" y="12" text-anchor="end">up to ${top.toFixed(1)} mm</text><path class="zero" d="M0 ${Y(0)}H${w}"/><path class="lh" d="${l(2)}"/><path class="lw" d="${l(1)}"/><path class="mark" d="M0 18V${h}"/></svg>`; }
    to.querySelector(".mark").setAttribute("transform", `translate(${m} 0)`);
  }
  function drawOne(b) {
    if (st.electron === null || !st.way) return; const i = st.electron, a = s.along[i], d = a * s.length_mm * s.long / 1000, here = s.spot3(b.x[i], b.y[i], a), pts = s.projects([here, ...st.way.map(([z, x, y]) => s.spot3(x, y, a, z))]), cut = st.way.findIndex((p) => p[0] >= s.z), k = cut < 0 ? st.way.length : cut; void d;
    const path = (l) => { let o = "", on = false; for (const p of l) { if (!p || Math.abs(p[0]) > 6000 || Math.abs(p[1]) > 6000) { on = false; continue; } o += `${on ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`; on = true; } return o; }, past = path([...pts.slice(1, k + 1), pts[0]]), next = path([pts[0], ...pts.slice(k + 1)]), p = pts[0];
    svg.innerHTML = `<path class="under" d="${past}"/><path class="next" d="${next}"/><path class="past" d="${past}"/>${p ? `<circle class="under" cx="${p[0]}" cy="${p[1]}" r="11"/><circle class="ring" cx="${p[0]}" cy="${p[1]}" r="11"/><circle class="dot" cx="${p[0]}" cy="${p[1]}" r="4"/>` : ""}`;
  }

  // --- the slices: as many electrons in each, and the same ones all along the line. 0 is the back
  const parts = () => st.slices ||= (() => { const o = Array.from(s.along.keys()).sort((a, b) => s.along[a] - s.along[b]), n = o.length; return Array.from({ length: N }, (_, k) => o.slice(Math.round(k * n / N), Math.round((k + 1) * n / N))); })();
  function moments(b, list, energy) {
    const pick = (a) => Float64Array.from(list, (i) => a[i]), x = pick(b.x), y = pick(b.y), xp = pick(b.xp), yp = pick(b.yp), k = pick(b.dk), pz = k.map((v, i) => { const g = 1 + (energy + v / 1000) / MC2; return Math.sqrt((g * g - 1) / (1 + (xp[i] ** 2 + yp[i] ** 2) / 1e6)); });
    const emit = (u, v) => { const p = v.map((a, i) => a * pz[i]), mu = mean(u), mp = mean(p); let uu = 0, pp = 0, up = 0; for (let i = 0; i < u.length; i++) { uu += (u[i] - mu) ** 2; pp += (p[i] - mp) ** 2; up += (u[i] - mu) * (p[i] - mp); } return Math.sqrt(Math.max(0, uu * pp - up * up)) / u.length; };
    return { at: -mean(pick(b.dt)) * C_MM_PS, wide: rms(x), high: rms(y), spread: rms(k), ex: emit(x, xp), ey: emit(y, yp) };
  }
  function slice() {
    const on = st.tab === "slices" && $("slice").checked && s.full && s.along, k = Number($("cut").value) - 1, u = s.points.material.uniforms.slice.value; $("which-slice").textContent = k + 1; st.told = "";
    if (on) { const l = parts()[k]; u.set(k ? (s.along[parts()[k - 1].at(-1)] + s.along[l[0]]) / 2 : -9, k < N - 1 ? (s.along[l.at(-1)] + s.along[parts()[k + 1][0]]) / 2 : 9); } else u.set(-9, 9); s.dirty = true;
  }
  $("slice").addEventListener("change", slice); $("cut").addEventListener("input", () => { $("slice").checked = true; slice(); });
  function tellSlices(b) {
    const e = s.numbers().energy_mev, q = parts().map((l) => moments(b, l, e)), whole = moments(b, Array.from(s.along.keys()), e), k = Number($("cut").value) - 1, box = $("slices"), w = box.clientWidth || 300, h = 64, lo = q[0].at, hi = q[N - 1].at, X = (v) => 8 + (v - lo) / (hi - lo || 1) * (w - 16), c = q[k];
    const chart = (name, unit, rows, digits) => { const top = Math.max(...rows.flatMap(([, f]) => q.map(f))) * 1.08 || 1, Y = (v) => 22 + (h - 26) * (1 - v / top); return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${name} along the bunch"><path class="mark wide" d="M${X(c.at).toFixed(1)} 20V${h - 4}"/><text x="0" y="14">${name}${rows.length > 1 ? `: <tspan class="w">x</tspan> <tspan class="h">y</tspan>` : ""}</text><text x="${w}" y="14" text-anchor="end">${rows.map(([, f]) => f(c).toFixed(digits)).join(", ")} ${unit}</text><path class="zero" d="M0 ${h - 4}H${w}"/>${rows.map(([cl, f]) => `<path class="${cl}" d="M${q.map((v) => `${X(v.at).toFixed(1)} ${Y(f(v)).toFixed(1)}`).join("L")}"/>${q.map((v, i) => `<circle class="${cl}" cx="${X(v.at).toFixed(1)}" cy="${Y(f(v)).toFixed(1)}" r="${i === k ? 4.5 : 2.5}"/>`).join("")}`).join("")}</svg>`; };
    const html = chart("Size", "mm (rms)", [["lh", (v) => v.high], ["lw", (v) => v.wide]].reverse(), 2) + chart("Energy spread", "keV (rms)", [["ln", (v) => v.spread]], 1) + chart("Emittance", "mm mrad", [["lh", (v) => v.ey], ["lw", (v) => v.ex]].reverse(), 2) + `<p class="ends"><span>back</span><span>12 slices, equally many electrons</span><span>front</span></p>`;
    if (html === st.told) return; box.innerHTML = st.told = html;
    const widest = q.reduce((a, v, i) => v.wide > q[a].wide ? i : a, 0), thin = q.reduce((a, v, i) => v.wide < q[a].wide ? i : a, 0), one = mean(q.map((v) => v.ex)), name = (i) => i === 0 ? "at the very back" : i === N - 1 ? "at the very front" : i < 3 ? "near the back" : i > 8 ? "near the front" : "in the middle";
    $("slice-says").textContent = `Widest ${name(widest)} (${q[widest].wide.toFixed(2)} mm), narrowest ${name(thin)} (${q[thin].wide.toFixed(2)} mm). ${Math.abs(coil(s.z, all(), s.index.elements, s.fields).tesla) > 0.003 ? "Emittance reads far too high here, because the electrons circle in a coil: look again behind it." : whole.ex > one * 1.15 ? `A slice is more orderly (${one.toFixed(1)} mm mrad) than the whole bunch (${whole.ex.toFixed(1)}), because the slices are not headed alike.` : `A slice is about as orderly as the whole bunch: ${one.toFixed(1)} and ${whole.ex.toFixed(1)} mm mrad.`}`;
  }

  // --- each picture
  let last = 0;
  function draw() {
    if (!need() || !s.full) { if (svg.firstChild) svg.replaceChildren(); return; }
    const v = s._held(), key = [st.tab, s.z, s.stamp, st.electron, s.cssw, s.cssh, s.wide, v.x, v.y, v.z, v.az, v.el, v.d, v.fov, s.fly ? performance.now() : 0].join(); if (key === st.key) { if (st.told) return; } st.key = key;
    const b = s.z > 0 ? beam() : null; if (!b) { svg.replaceChildren(); return; }
    if (!s.born) svg.replaceChildren(); else if (st.tab === "forces") arrows(b); else if (st.tab === "one") drawOne(b); else if (svg.firstChild) svg.replaceChildren();
    const now = performance.now(); if (st.told && s.flying && now - last < 120) return; last = now; if (st.tab === "forces") tellForces(b); else if (st.tab === "one") tellOne(b); else tellSlices(b);
  }
  show("shape"); return { draw, touch, show, state: st, forces: () => forces(beam()), coil: (z) => coil(z, all(), s.index.elements, s.fields) };
}
