// The player at the bottom of the window: what acts on the beam now and what comes next, the line with the stretch that is
// played, and the buttons. It only shows and asks; the place, the speed and the stretch are sim.js's `page`.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const el = (tag, more = {}, ...inside) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(more)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...inside); return e; };
const icon = (d) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = `<path fill="currentColor" d="${d}"/>`; return s; };
const ICONS = { first: "M5 4h3v16H5zM20 4v16L9 12z", before: "M4 12 13 4v16zM13 12l9-8v16z", less: "M17 4v16L6 12z", more: "M7 4v16l11-8z", after: "M20 12 11 4v16zM11 12 2 4v16z", play: "M7 4v16l13-8z", stop: "M5 5h14v14H5z" };
export const SPEEDS = { "very slow": 0.5, slow: 2, normal: 5, fast: 15 }, LEAST = 0.2, MOST = 40;
// How many times faster it flies over a stretch that hardly changes, if that is wanted
export const QUIET = 4;

export class Bar {
  // `on`: {page, end [m], screens: [[name, z], ...], play(), go(z), part(direction), by(metres), hold(yes), speed(ns a second), back(yes), loop(yes), trim(from, to), quiet(yes), focus(yes)}
  constructor(box, on) {
    this.box = box; this.on = on; const press = (id, name, d, f) => { const b = el("button", { type: "button", id, title: name, "aria-label": name }, icon(d)); b.addEventListener("click", f); return b; }, word = (id, name, f, title) => { const b = el("button", { type: "button", id, textContent: name, title: title || "" }); b.addEventListener("click", f); return b; };
    this.now = el("p", { id: "now", "data-words": "" }); this.next = el("p", { id: "then" }); this._coming(); this.much = el("b", { id: "much" }); this.fill = el("i"); this.told = el("div", { id: "coming" }, this.much, this.now, this.next, el("span", { id: "until" }, this.fill));
    this.track = el("div", { id: "track", role: "slider", tabIndex: 0, "aria-label": "Place of the bunch, in metres", "aria-valuemin": 0, "aria-valuemax": on.end.toFixed(2) }); this.run = el("i", { id: "run" }); this.head = el("i", { id: "head" }); this.blocks = el("div", { id: "blocks" }); this.ends = ["from", "to"].map((k) => el("button", { type: "button", className: `end ${k}`, "aria-label": k === "from" ? "Beginning of the stretch that plays" : "End of the stretch that plays" })); this.track.append(this.blocks, this.run, ...this.ends, this.head);
    this.play = el("button", { type: "button", id: "play" }, icon(ICONS.play), el("span", { textContent: "Play" })); this.play.addEventListener("click", on.play); this.at = el("p", { id: "at" }, el("span"), " m  ", el("span"), " ", el("span", { "data-term": "ns", textContent: "ns" })); this.speeds = el("div", { id: "speeds", role: "group", "aria-label": "How fast it plays" }, ...Object.entries(SPEEDS).map(([k, v]) => word("", k, () => on.speed(v)))); for (const b of this.speeds.children) b.removeAttribute("id");
    this.slide = el("input", { type: "range", min: Math.log(LEAST), max: Math.log(MOST), step: "any", "aria-label": "Speed, in nanoseconds there for each second here" }); this.slide.addEventListener("input", () => on.speed(Math.exp(Number(this.slide.value)))); this.rate = el("span", { id: "rate", "data-term": "ns", "data-act": "" });
    this.back = word("backwards", "Backwards", () => on.back(!on.page.back), "Flies backwards. Key J"); this.loop = word("loop", "Loop", () => on.loop(!on.page.loop)); this.in = word("trim-in", "Begin here", () => on.trim(on.page.z, on.page.to), "Only play from here on. Key I"); this.out = word("trim-out", "End here", () => on.trim(on.page.from, on.page.z), "Only play up to here. Key O"); this.clear = word("trim-off", "Whole line", () => on.trim(0, on.end), "Play the whole line again"); this.quiet = word("quiet", "Skip quiet", () => on.quiet(!on.page.quiet), `Skip the quiet stretches: flies ${QUIET} times faster where the beam hardly changes`);
    this.focus = word("focus", "Focus", () => on.focus(!on.page.focus), "Only the simulator. Key F, back with Esc"); this.more = word("more-bar", "Speed, trim", () => { box.classList.toggle("open"); this.more.setAttribute("aria-expanded", String(box.classList.contains("open"))); });
    box.append(this.told, this.track, el("div", { id: "keys" }, el("div", { className: "moves" }, press("first", "Back to the beginning", ICONS.first, () => on.go(on.page.back ? on.page.to : on.page.from)), press("back", "One part back", ICONS.before, () => on.part(-1)), press("less", "5 cm back", ICONS.less, () => on.by(-0.05)), this.play, press("further", "5 cm on", ICONS.more, () => on.by(0.05)), press("on", "One part on", ICONS.after, () => on.part(1))), this.at, el("div", { className: "extra" }, this.speeds, el("label", {}, this.slide, this.rate), this.back, this.loop, this.quiet, el("div", { className: "trim" }, this.in, this.out, this.clear)), this.more, this.focus));
    this._drag(); new ResizeObserver(() => document.documentElement.style.setProperty("--bar", `${box.offsetHeight}px`)).observe(box);
  }
  _z(ev) { const r = this.track.getBoundingClientRect(); return clamp((ev.clientX - r.left) / r.width, 0, 1) * this.on.end; }
  _drag() {
    const { on, track } = this; let held = null;
    track.addEventListener("pointerdown", (ev) => { if (ev.button || held) return; const end = this.ends.indexOf(ev.target); held = { id: ev.pointerId, end }; track.setPointerCapture(ev.pointerId); if (end < 0) { on.hold(true); on.go(this._z(ev)); } });
    track.addEventListener("pointermove", (ev) => { if (ev.pointerId !== held?.id) return; const z = this._z(ev), p = on.page; if (held.end < 0) on.go(z); else held.end ? on.trim(p.from, Math.max(z, p.from + 0.2)) : on.trim(Math.min(z, p.to - 0.2), p.to); });
    for (const w of ["pointerup", "pointercancel", "lostpointercapture"]) track.addEventListener(w, (ev) => { if (ev.pointerId !== held?.id) return; const e = held.end; held = null; if (e < 0) on.hold(false); });
    track.addEventListener("keydown", (ev) => { const d = { ArrowLeft: -0.05, ArrowRight: 0.05, PageDown: -1, PageUp: 1, Home: -99, End: 99 }[ev.key], end = this.ends.indexOf(ev.target); if (!d) return; ev.preventDefault(); ev.stopPropagation(); const p = on.page; if (end < 0) on.by(d * (ev.shiftKey ? 10 : 1)); else end ? on.trim(p.from, clamp(p.to + d, p.from + 0.2, on.end)) : on.trim(clamp(p.from + d, 0, p.to - 0.2), p.to); });
  }
  // The parts that act, in their colors, and the screens
  parts(list) { const at = (z) => `${z / this.on.end * 100}%`; this.blocks.replaceChildren(...list.filter((p) => p.kind !== "free").map((p) => el("i", { style: `left:${at(p.from)};width:${at(p.to - p.from)};--c:var(--${{ solenoid: "solenoid", quadrupole: "quadrupole", corrector: "corrector" }[p.kind] || "copper"})` })), ...this.on.screens.map(([, z]) => el("b", { style: `left:${at(z)}` }))); }
  // Each frame
  show(ns, far) {
    const p = this.on.page, at = (z) => `${z / this.on.end * 100}%`; this.head.style.left = at(p.z); this.run.style.left = at(p.from); this.run.style.width = at(clamp(p.z, p.from, p.to) - p.from); this.track.style.setProperty("--from", at(p.from)); this.track.style.setProperty("--to", at(p.to)); text(this.at.children[0], p.z.toFixed(2)); text(this.at.children[1], ns.toFixed(1)); this.track.setAttribute("aria-valuenow", p.z.toFixed(2)); this.fill.style.width = `${far * 100}%`;
  }
  // `b` of Flight.brief(), `wait`: ns until the next part
  tell(b, wait) {
    const p = this.on.page, faster = p.quiet && p.flying && b.much === "hardly"; text(this.much, p.flying || p.grab ? `${b.much === "hardly" ? "Hardly changing" : b.much === "slowly" ? "Changing slowly" : "Changing fast"}${faster ? `, ${QUIET} times faster` : ""}` : "Stopped"); this.box.dataset.much = p.flying ? b.much : "stopped"; text(this.now, `Now: ${b.now}`); this._then(b.next, wait);
  }
  // The line of what comes next. Only its two numbers change in each frame, the words keep their cards
  _coming() {
    const words = () => el("span", { "data-words": "" });
    const [name, far, unit, wait, does] = [words(), el("span"), words(), el("span"), words()];
    unit.textContent = "ns";
    this.coming = { name, far, unit, wait, does };
    this.then = el("span", {}, "Next: ", name, " in ", far, " m, ", wait, " ", unit, does);
    this.last = el("span", { textContent: "The end of the line" });
    this.next.append(this.then, this.last);
  }
  _then(next, wait) {
    this.then.hidden = !next;
    this.last.hidden = Boolean(next);
    if (!next) return;
    text(this.coming.name, next.name);
    text(this.coming.far, next.far.toFixed(2));
    text(this.coming.wait, wait.toFixed(1));
    text(this.coming.does, next.does ? `: ${next.does}` : "");
  }
  // After a button
  state() {
    const p = this.on.page, press = (b, yes) => b.setAttribute("aria-pressed", String(Boolean(yes))), cut = p.from > 0.001 || p.to < this.on.end - 0.001; this.play.classList.toggle("on", p.flying); this.play.firstChild.firstChild.setAttribute("d", p.flying ? ICONS.stop : ICONS.play); text(this.play.lastChild, p.flying ? "Stop" : "Play");
    for (const b of this.speeds.children) press(b, Math.abs(SPEEDS[b.textContent] - p.speed) < 0.01); this.slide.value = Math.log(p.speed); text(this.rate, `${p.speed < 10 ? p.speed.toFixed(1) : p.speed.toFixed(0)} ns/s`); press(this.back, p.back); press(this.loop, p.loop); press(this.quiet, p.quiet); press(this.focus, p.focus); text(this.focus, p.focus ? "End focus" : "Focus"); this.clear.classList.toggle("off", !cut); this.track.classList.toggle("cut", cut);
  }
}
