"use strict";

// The original viewer (`viewer/`, put there by export.py) in a frame of this page. The address has the setting as the
// simulator writes it ({knob: value} where it is not the start's, and the screen), and the viewer's dataset as `scan`;
// the viewer is opened at it, and the address follows the viewer (`old/framed.js` says "viewer" on this document after
// every step it shows).

const Original = {
  // The simulator's first screen, and the knob whose dataset is opened when none was turned
  SCREEN: "YAG7",
  KNOB: "SolM_current",
  frame: document.getElementById("viewer"),
  phone: matchMedia("(max-width: 860px)"),

  screens() { return [...Runs.index.screens.z1, ...Runs.index.screens.z2]; },

  upstream(knob, screen) {
    const p = Runs.index.positions, e = knob.split("_")[0];
    return !(e in p) || p[e] <= p[screen];
  },

  name(knob) { return Runs.index.knobs[knob][0]; },

  number(v) { return String(Number(v.toPrecision(4))).replace("-", "\u2212"); },

  // {scan, step, edits, said}: the viewer's address for this page's, and in words what the stored runs do not have
  wanted(q) {
    const axes = Runs.axes(), start = Runs.start(), values = {}, said = [], d = Runs.index;
    for (const [k, xs] of Object.entries(axes)) {
      const v = Number(q.get(k));
      if (!q.has(k) || !Number.isFinite(v)) continue;
      values[k] = xs.reduce((a, x) => (Math.abs(x - v) < Math.abs(a - v) ? x : a));
      if (Math.abs(values[k] - v) > 1e-6 * Math.max(1, Math.abs(v))) {
        const u = d.knobs[k][1];
        said.push(`The viewer shows ${this.name(k)} at ${this.number(values[k])} ${u}, the stored run nearest to ${this.number(v)} ${u}.`);
      }
    }
    const not = [...q.keys()].filter((k) => k in d.knobs && !(k in axes));
    if (not.length) said.push(`The stored runs do not vary ${not.map((k) => this.name(k)).join(", ")}: the viewer shows the start value.`);
    let [, scan, screen] = /^(.+)_(YAG\d)$/.exec(q.get("scan") || "") || [];
    if (!this.screens().includes(screen) || !(scan in axes || scan in d.states)) {
      screen = this.screens().includes(q.get("screen")) ? q.get("screen") : this.SCREEN;
      scan = Object.keys(values).filter((k) => values[k] !== start[k] && this.upstream(k, screen)).pop() || this.KNOB;
    }
    if (scan in d.states) return { scan: `${scan}_${screen}`, step: 0, edits: {}, said };
    const edits = Object.fromEntries(Object.entries(values).filter(([k, v]) => k !== scan && v !== start[k]));
    return { scan: `${scan}_${screen}`, step: axes[scan].indexOf(values[scan] ?? start[scan]), edits, said };
  },

  // The step the viewer shows (`OldViewer.step()`), in this page's address and in the link to the simulator
  shown(r) {
    this.last = r;
    const axes = Runs.axes(), start = Runs.start(), q = new URLSearchParams(), knob = r.scan.slice(0, -r.screen.length - 1), same = document.getElementById("same");
    if (knob in axes) for (const [k, v] of Object.entries({ ...r.edits, [knob]: r.value })) if (k in axes && v !== start[k]) q.set(k, v);
    if (r.screen !== this.SCREEN) q.set("screen", r.screen);
    same.textContent = knob in axes ? "Open this setting in our simulator" : "Open our simulator (it does not have this stored state)";
    same.href = `../simulator/${String(q) ? `?${q}` : ""}`;
    q.set("scan", r.scan);
    if (Theme.asked) q.set("mode", Theme.asked);
    history.replaceState(null, "", `?${q}`);
    // what was said of the address it was opened with holds until the viewer is used
    if (this.opened) this.say([]);
    this.opened = true;
  },

  say(said) {
    const p = document.getElementById("carried");
    p.textContent = said.join(" ");
    p.hidden = !said.length;
  },

  // On a phone as tall as the viewer in it
  lay() {
    const b = this.frame.contentDocument?.documentElement;
    this.frame.style.height = this.phone.matches && b ? `${Math.ceil(b.getBoundingClientRect().height) + this.frame.offsetHeight - this.frame.clientHeight}px` : "";
  },

  async open() {
    document.addEventListener("viewer", (e) => this.shown(e.detail));
    this.frame.addEventListener("load", () => {
      new ResizeObserver(() => this.lay()).observe(this.frame.contentDocument.documentElement);
      this.lay();
    });
    this.phone.addEventListener("change", () => this.lay());
    let q = "";
    try {
      Runs.root = "../";
      await Runs.open();
      const w = this.wanted(new URLSearchParams(location.search));
      q = new URLSearchParams({ scan: w.scan, step: w.step + 1, ...(Object.keys(w.edits).length && { edits: JSON.stringify(w.edits) }) });
      this.say(w.said);
    } catch (e) {
      this.say([`The setting could not be carried over. ${e.message}`]);
    }
    this.frame.src = `viewer/?${q}`;
  },
};

Original.open();
