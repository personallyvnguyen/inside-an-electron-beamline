"use strict";

// A setting and its beam as files, and a setting read back from one. Only text in and out: the page saves and asks. Load
// after setting.js (and moments.js for the tables).
//
//   Files.json(b), Files.csv(), Files.yaml()     the setting; json with the numbers of the beam `b` at every screen
//   Files.numbers(rows), Files.particles(b, screen)
//   Files.read(text)   -> { values: {knob: value}, from: what it was, left: [what was not taken, and why] }; throws an
//                         Error that can be shown if there is no setting in it. Changes nothing itself.
//   Files.take(values) puts them in place of the setting; what is not in them goes to its start.

const Files = (() => {
  const FORMAT = "awa-web-demo-setting-1";
  const LINACS = { L1: "K2", L2: "K2", L3: "K3", L4: "K4", L5: "K3", L6: "K4" };
  // the pipe's radius and the shape of the laser spot only where they are changed: the twin has no such knobs
  const knobs = () => Object.keys(Runs.index.knobs).filter((k) => !/^pipe_|^laser_shape$/.test(k) || Setting.edited(k));
  const quoted = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const table = (rows) => `${rows.map((r) => r.map((v) => quoted(v ?? "")).join(",")).join("\n")}\n`;
  // Each knob's value as the twin takes it: a kick's two parts added
  const whole = (k) => Setting.clean(Setting.get(k) + (Setting.isKick(k) ? Setting.get(Setting.steeringOf(k)) : 0));

  function json(b, extra = {}) {
    return `${JSON.stringify({
      format: FORMAT, made: new Date().toISOString(), page: location.href,
      note: "Simulated, unofficial. A knob that ends in .steering is the steering part of a kick; the twin runs with the sum.",
      knobs: Object.fromEntries(knobs().map((k) => [k, Setting.clean(Setting.get(k))]).concat(knobs().filter((k) => Setting.isKick(k) && Setting.get(Setting.steeringOf(k))).map((k) => [Setting.steeringOf(k), Setting.get(Setting.steeringOf(k))]))),
      changed: Setting.changes(), beam_from: Setting.live.where(b).filter(Boolean).join(", "), ...extra,
    }, null, 1)}\n`;
  }

  const csv = () => table([["knob", "value", "unit", "start", "name"], ...knobs().flatMap((k) => {
    const a = Setting.about(k), row = (n, name) => [n, Setting.clean(Setting.get(n)), a.unit, Setting.clean(Setting.start(n)), name];
    return [row(k, a.name), ...(Setting.isKick(k) ? [row(Setting.steeringOf(k), `${a.name}, steering part`)] : [])];
  })]);

  // The machine state that every lattice code is run at (lattices/state_*.yaml); what that form cannot say is in `knobs`
  function yaml() {
    const lag = (name) => { const v = Object.keys(LINACS).filter((l) => LINACS[l] === name && Runs.index.knobs[`${l}_phid`]).map((l) => whole(`${l}_phid`)); return v[0] ?? 0; };
    const quads = knobs().filter((k) => /^DQ\d+_K1$/.test(k) && whole(k));
    return `# Made by the web demo from the setting on its page: ${location.href}
# The form of lattices/state_2026-11-19.yaml. It has no place for steering, laser and gun alignment, a cavity's power other
# than on or off, or a phase for each cavity: all exact values, as the twin's knobs, are under "knobs" at the end.
name: ${JSON.stringify(`web demo, ${Setting.changes().join(", ") || "start setting"}`)}
charge_pc: ${whole("charge_pC")}
particles: 20000
solenoids_a:
${["SolBF", "SolM", "SolL1", "SolL2", "SolL4"].map((n) => `  ${n}: ${whole(`${n}_current`)}`).join("\n")}
lags_deg:
  Gun: ${whole("Gun_phid")}
  K2: ${lag("K2")}
  K3: ${lag("K3")}
linacs_off: [${Object.keys(LINACS).filter((l) => !whole(`${l}_P_actual`)).join(", ")}]
quads_k1: ${quads.length ? `\n${quads.map((k) => `  ${k.slice(0, -3)}: ${whole(k)}`).join("\n")}` : "{}"}
grid: [16, 32]
handover_m:
  after_solenoids: 0.55
screens: [YAG1, YAG2, YAG3, YAG4, YAG5]
knobs:
${knobs().map((k) => `  ${k}: ${whole(k)}`).join("\n")}
`;
  }

  const particles = (b, s) => { const p = b.screens[s], c = ["x", "y", "xp_mrad", "yp_mrad", "t_ps", "k_kev"].filter((k) => p[k]); return table([c.map((k) => ({ x: "x_mm", y: "y_mm", t_ps: "time_minus_mean_ps", k_kev: "energy_minus_mean_kev" }[k] || k)), ...Array.from(p.x, (_, i) => c.map((k) => Number(p[k][i].toPrecision(7))))]); };

  // --- reading

  // Of YAML what these files have: `key: value`, lists in brackets, and one level of keys under a key
  function plain(text) {
    const o = {}; let under = null;
    const value = (v) => { if (v === "{}") return {}; if (/^\[.*\]$/.test(v)) return v.slice(1, -1).split(",").map((x) => x.trim()).filter(Boolean); const q = /^(["'])(.*)\1$/.exec(v); return q ? q[2] : v !== "" && Number.isFinite(Number(v)) ? Number(v) : v; };
    for (const l of text.split(/\r?\n/)) {
      const m = /^(\s*)([^\s#][^#]*?):(?:\s+(.*))?$/.exec(l.replace(/\s+#.*$/, "").trimEnd());
      if (!m) continue;
      const v = (m[3] || "").trim();
      if (m[1] && under) under[m[2]] = value(v); else if (!m[1]) { if (v) { o[m[2]] = value(v); under = null; } else under = o[m[2]] = {}; }
    }
    return o;
  }

  function fromState(s) {
    const v = {};
    if (s.charge_pc !== undefined) v.charge_pC = s.charge_pc;
    for (const [n, x] of Object.entries(s.solenoids_a || {})) v[`${n}_current`] = x;
    const lags = s.lags_deg || {};
    if (lags.Gun !== undefined) v.Gun_phid = lags.Gun;
    for (const [l, k] of Object.entries(LINACS)) if (lags[k] !== undefined && (Runs.index.knobs[`${l}_phid`] || lags[k])) v[`${l}_phid`] = lags[k];
    if (Array.isArray(s.linacs_off)) for (const l of Object.keys(LINACS)) v[`${l}_P_actual`] = s.linacs_off.includes(l) ? 0 : 1;
    for (const [n, x] of Object.entries(s.quads_k1 || {})) v[`${n}_K1`] = x;
    return v;
  }

  // Lines of a table: commas, semicolons or tabs between, a cell may be in quotes
  function cells(line) { const by = line.includes("\t") ? "\t" : line.includes(",") ? "," : ";", r = [""]; let q = false; for (const c of line) { if (c === '"') q = !q; else if (c === by && !q) r.push(""); else r[r.length - 1] += c; } return r.map((x) => x.trim()); }

  function read(text) {
    const t = text.replace(/^\uFEFF/, "").trim();
    let found, from;
    if (!t) throw new Error("There is nothing in it.");
    if (/^https?:\S+$/.test(t) || /^\?\S+$/.test(t)) {
      from = "a link"; const q = new URL(t, location.href).searchParams;
      found = Object.fromEntries([...q].filter(([k]) => !["screen", "picture", "tracker", "mode", "view", "plane", "place", "z", "hold", "task"].includes(k)));
    } else if (t[0] === "{") {
      from = "JSON"; let o; try { o = JSON.parse(t); } catch (e) { throw new Error(`This is not whole JSON: ${e.message}`); }
      found = o.knobs || (o.charge_pc !== undefined || o.solenoids_a ? fromState(o) : o);
    } else if (/^pvs:/m.test(t)) {
      throw new Error("This is a state of the virtual accelerator: it has control-system values, which need the laboratory's calibration to become settings. awa-twin-viewer can read it.");
    } else if (/^\w+:(\s|$)/m.test(t) && !/^[\w.]+\s*[,;\t]/.test(t)) {
      from = "a state in YAML"; const o = plain(t);
      found = { ...fromState(o), ...(typeof o.knobs === "object" ? o.knobs : Object.fromEntries(Object.entries(o).filter(([k]) => Setting.known(k)))) };
    } else {
      from = "a table"; const rows = t.split(/\r?\n/).filter((l) => l.trim() && l[0] !== "#").map((l) => (/[,;\t]/.test(l) ? cells(l) : l.trim().split(/\s*=\s*|\s+/))), head = rows[0].map((x) => x.toLowerCase()), a = Math.max(0, head.indexOf("knob")), b = head.indexOf("value") < 0 ? 1 : head.indexOf("value");
      found = Object.fromEntries(rows.slice(head.includes("knob") ? 1 : 0).map((r) => [r[a], r[b] ?? ""]));
    }
    const values = {}, left = [];
    for (const [k, x] of Object.entries(found || {})) {
      const v = typeof x === "number" ? x : typeof x === "string" && x.trim() ? Number(x) : NaN;
      if (k in Setting.DEAD) continue;
      const no = Setting.known(k) ? Setting.refused(k, v) : "There is no such setting.";
      if (no) left.push(`${String(k).slice(0, 40)}: ${no}`); else values[k] = v;
    }
    if (!Object.keys(values).length) throw new Error(left.length ? `It has no setting this page knows. ${left[0]}` : "It has no setting in it.");
    return { values, from, left };
  }

  function take(values) { Setting.reset(); for (const [k, v] of Object.entries(values)) if (Math.abs(v - Setting.start(k)) > 1e-9 * Math.max(1, Math.abs(v))) Setting.values[k] = v; }

  return { json, csv, yaml, particles, table, read, take };
})();
