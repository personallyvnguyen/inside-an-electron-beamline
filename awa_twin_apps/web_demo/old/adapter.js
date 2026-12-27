"use strict";

// The twin viewer (`twin_viewer/static/`, its page, style and script as they are) without its server: its `/api/`
// requests are answered here from the stored runs, in the server's own form (`twin_viewer/server.py`'s `step()`,
// `curve()` and `datasets()`). There are no measurements in the repository, so every measured value is empty, and the
// page says so where the measured image would be. A setting that was not run is refused, with the ones that were.

// The runs are beside runs.js, which the website shares between its pages
Runs.root = document.querySelector("script[src$='runs.js']").getAttribute("src").slice(0, -"runs.js".length);

const OldViewer = {
  // The square the images show [mm], and its cells: a YAG's 50 mm, no camera's
  SIDE_MM: 50,
  CELLS: 150,

  json(value, status = 200) {
    return new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
  },

  label(knob) { return this.d.knobs[knob]; },

  screens() { return [...this.d.screens.z1, ...this.d.screens.z2]; },

  upstream(knob, screen) {
    const p = this.d.positions, e = knob.split("_")[0];
    return knob !== "EEX_D1_P_MeV" && (!(e in p) || p[e] <= p[screen]);
  },

  // {scan: {knob, values, screen}} of each knob of the grid at each screen after it, then each shipped state's
  scans() {
    const res = {};
    for (const [k, values] of Object.entries(Runs.axes())) {
      for (const screen of this.screens()) if (this.upstream(k, screen)) res[`${k}_${screen}`] = { knob: k, values, screen };
    }
    for (const state of Object.keys(this.d.states)) {
      for (const screen of this.screens()) res[`${state}_${screen}`] = { state, values: [0], screen };
    }
    return res;
  },

  datasets() {
    const p = { particles: this.d.particles, space_charge: this.d.space_charge, bin_pixels: 2 };
    return {
      beamline: this.d.elements, eex: null, particles: this.d.particles, twins: { quick: null, standard: p, slow: null },
      datasets: Object.entries(this.all).map(([scan, s]) => {
        const axis = s.state ? "entry" : `${this.label(s.knob)[0]} [${this.label(s.knob)[1]}]`;
        return { scan, title: s.state ? `${s.state} at ${s.screen}` : `${this.label(s.knob)[0]} at ${s.screen}`,
          steps: s.values.length, values: s.values, scanned: s.state ? null : s.knob.split("_")[0], axis, screen: s.screen, beam: true };
      }),
    };
  },

  // Where step `i` of `s` with `edits` is in the stored runs; an Error if it was not run.
  at(s, i, edits) {
    const e = Object.entries(edits);
    if (s.state) {
      if (e.length) throw new Error("this page has no server: a shipped state is stored as it is, without edits");
      return s.state;
    }
    const axes = Runs.axes(), at = Runs.find({ [s.knob]: s.values[i], ...edits });
    for (const [k, v] of e) {
      if (!(k in axes) && Math.abs(v - (this.d.base[k] ?? 0)) > 1e-9) {
        throw new Error(`this page has no server: ${k} was not varied in the stored runs (${Object.keys(axes).join(", ")} were)`);
      }
      if (k in axes && !axes[k].includes(v)) throw new Error(`no stored run at ${k} = ${v}; stored: ${axes[k].join(", ")}`);
    }
    return at;
  },

  // `awa_twin.histogram_bin()` and `render()`, over the whole screen, first row the top
  image(b, rms) {
    const pixel = this.SIDE_MM / this.CELLS, n = b.x.length;
    const bin = n < 2 ? 1 : Math.max(1, Math.min(2, Math.round(3.5 * Math.min(...rms) * n ** -0.25 / pixel)));
    const c = Math.ceil(this.CELLS / bin), w = pixel * bin, half = c * w / 2;
    const h = Array.from({ length: c }, () => new Array(c).fill(0));
    let peak = 0;
    for (let k = 0; k < n; k++) {
      const i = Math.floor((b.x[k] + half) / w), j = c - 1 - Math.floor((b.y[k] + half) / w);
      if (i >= 0 && i < c && j >= 0 && j < c) peak = Math.max(peak, ++h[j][i]);
    }
    const sum = (f) => {
      const p = Array.from({ length: c }, (_, i) => h.reduce((t, _r, j) => t + f(i, j), 0)), m = Math.max(...p);
      return p.map((v) => (m ? v / m : 0));
    };
    const mm = Array.from({ length: c }, (_, i) => (i - (c - 1) / 2) * w);
    return { image: h.map((r) => r.map((v) => (peak ? v / peak : 0))), extent_mm: [-half, half, half, -half], bin_mm: w,
      profiles: { x: { mm, value: sum((i, j) => h[j][i]) }, y: { mm: mm.map((v) => -v), value: sum((i, j) => h[i][j]) } } };
  },

  settings(s, i, edits) {
    const ran = s.state ? { ...this.d.base, ...this.d.states[s.state].knobs } : { ...this.d.base, [s.knob]: s.values[i], ...edits };
    return Object.entries(this.d.knobs).filter(([k]) => this.upstream(k, s.screen)).map(([k, [name, unit, note]]) => {
      const scanned = k === s.knob, trim = k.includes("_strength_");
      const part = (key, value) => ({ key, value, edited: key in edits, set: true });
      return { name, key: k, device: null, unit, logged: null, logged_from: null, logged_unit: unit, twin: ran[k],
        kick: trim ? { setpoint: part(k, ran[k]), steering: part(`${k}.steering`, 0) } : null, edited: k in edits, editable: true, scanned,
        note: [scanned ? "scanned" : note, k in Runs.axes() && !s.state ? `stored: ${Runs.axes()[k].join(", ")}` : ""].filter(Boolean).join("; ") };
    });
  },

  async step(q) {
    const s = this.all[q.get("scan")], i = Number(q.get("step")), edits = JSON.parse(q.get("edits") || "{}");
    const at = this.at(s, i, edits), [n, charge, x, y, sx, sy] = Runs.stats(at, s.screen);
    const im = this.image((await Runs.beam(at)).screens[s.screen], [sx, sy]);
    const row = (name, unit, twin) => ({ name, unit, measured: null, twin });
    const none = { mm: [], value: [] };
    return {
      value: s.values[i], time: "in a simulation, not at the machine", launch: null, scanned: s.state ? null : s.knob.split("_")[0], frame: "screen",
      measured: { kind: "none", image: [[0, 0], [0, 0]], extent_mm: im.extent_mm }, twin: im,
      profiles: { x: { measured: none, twin: im.profiles.x }, y: { measured: none, twin: im.profiles.y } },
      numbers: [row("position x", "mm", x), row("position y", "mm", y), row("rms x", "mm", sx), row("rms y", "mm", sy),
        row("rms x / y", "", sy ? sx / sy : null), row("charge", "pC", charge)],
      error: n ? null : `the twin lost the beam before ${s.screen}`,
      screen: s.screen, settings: this.settings(s, i, edits), scan: q.get("scan"), step: i, edits, trust: null, mode: "standard",
    };
  },

  curve(q) {
    const s = this.all[q.get("scan")], edits = JSON.parse(q.get("edits") || "{}");
    const steps = s.values.map((value, i) => {
      const t = Runs.stats(this.at(s, i, edits), s.screen);
      return { value, measured: { x: null, y: null }, twin: t[0] ? { x: t[2], y: t[3] } : null, trusted: null };
    });
    return { scan: q.get("scan"), axis: s.state ? "entry" : `${this.label(s.knob)[0]} [${this.label(s.knob)[1]}]`, done: steps.length, single: !s.state, steps };
  },

  async answer(path) {
    try {
      this.d = this.d || await (this.ready ||= Runs.open());
      this.all = this.all || this.scans();
      const [name, query] = path.slice("/api/".length).split("?"), q = new URLSearchParams(query);
      if (name === "datasets") return this.json(this.datasets());
      if (name === "step") {
        const r = await this.step(q);
        Framed.say(r);
        return this.json(r);
      }
      if (name === "curve") return this.json(this.curve(q));
      return this.json({ running: false });
    } catch (e) {
      return this.json({ error: e.message }, 400);
    }
  },
};

{
  const get = window.fetch.bind(window);
  window.fetch = (path, options) => (typeof path === "string" && path.startsWith("/api/") ? OldViewer.answer(path) : get(path, options));
}
