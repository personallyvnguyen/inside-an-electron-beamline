"use strict";

// Every setting of the machine in plain words (settings.json), the same on every page.
//
//   await Settings.open("../");                       // where the shared files are, from the page
//   Settings.says("SolM_current", 280)                // "SolM current, 280 A: weak focusing, the beam is still wide at the last screen."
//   Settings.meaning("SolM_current", 280)             // only the part after the colon
//   Settings.value("DQ4_K1", -0.5)                    // "−0.5 1/m²"
//   Settings.list.SolM_current                        // called, plain, more, less, unit, element, z_m, start, used, tried ...
//   Settings.search("steer dt8")                      // [the settings' names], the best first
//
// The meanings hold when only this setting differs from the start: say them of the setting, not of a beam with several
// turned. `tried` are runs of the original simulation: [value, rms x, rms y, x, y [mm], energy [MeV], arriving of 100] at `at`.

const Settings = {
  list: {}, notes: {}, terms: {}, at: "", end: 0,

  async open(root) {
    const r = await fetch(`${root}settings.json`);
    if (!r.ok) throw new Error(`the explanations did not load (${r.status})`);
    const d = await r.json();
    for (const [k, where] of [["pipe_front_mm", "up to YAG4"], ["pipe_back_mm", "behind YAG4"]]) {
      const name = `Pipe radius ${where}`;
      d.settings[k] = { label: name, name, called: name, unit: "mm", element: "Pipe", z_m: k === "pipe_back_mm" ? 11.37 : 0, start: 60, used: [60, 60], cols: "size", tried: [], part: "pipe", lesson: "",
        plain: `How far the wall of the beam pipe is from the middle, ${where}. An electron that reaches it is lost. Assumed: the machine's true widths are not known to us.`,
        more: "A wider pipe loses fewer electrons.", less: "A narrower pipe loses more of a wide beam.", bands: [[20, "a narrow pipe, a wide beam loses electrons"], [null, "a wide pipe"]] };
    }
    d.settings.laser_shape = { label: "Laser spot shape", name: "Laser spot shape", called: "How the laser spot is filled", unit: "", element: "Gun", z_m: 0, start: 0, used: [0, 0], cols: "size", tried: [], part: "gun", lesson: "",
      plain: "How the light is spread over the laser spot: 0 even, 1 Gaussian, 2 a Gaussian cut at 1 sigma, 3 a ring, 4 one side brighter by half at the edge, 5 patches, 20 percent uneven. The first four are equally wide (rms); the last two have the edge of the even spot.",
      more: "Every spot but the even one makes the beam less orderly.", less: "An even spot gives the most orderly beam here.", bands: [[0, "the laser spot is even"], [null, "the laser spot is not even"]], names: ["even", "Gaussian", "cut Gaussian", "ring", "one-sided", "patches"] };
    this.list = d.settings; this.notes = d.notes; this.terms = d.terms; this.at = d.at; this.end = d.end_m;
    return this.list;
  },

  number(v) { return String(Number(Number(v).toPrecision(4))).replace("-", "\u2212"); },

  value(key, v) {
    const { unit: u, names } = this.list[key];
    if (names) return names[v] ?? String(v);
    return this.number(v) + (u === "\u00b0" ? u : u && ` ${u}`);
  },

  meaning(key, v) { return this.list[key].bands.find(([to]) => to === null || v <= to)[1]; },

  says(key, v) { return `${this.list[key].label}, ${this.value(key, v)}: ${this.meaning(key, v)}.`; },

  search(text) {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const rank = ([k, s]) => {
      const name = `${s.label} ${k} ${s.called}`.toLowerCase(), all = `${name} ${s.plain} ${s.more} ${s.unit}`.toLowerCase();
      return name.startsWith(words.join(" ")) || k.toLowerCase() === words.join(" ") ? 4 : !words.every((w) => all.includes(w)) ? 0 : words.every((w) => name.includes(w)) ? (name.startsWith(words[0]) ? 3 : 2) : 1;
    };
    return Object.entries({ ...this.list, ...this.notes }).map((e) => [rank(e), e[0]]).filter(([r]) => r).sort((a, b) => b[0] - a[0]).map(([, k]) => k);
  },
};
