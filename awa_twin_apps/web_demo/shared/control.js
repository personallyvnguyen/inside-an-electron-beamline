"use strict";

// A setting as a table for the control room: names of the control values, amperes in place of the twin's own units, and an
// order. READ ONLY: a table for a person. No page writes to a machine, and none knows how. Load after setting.js.
//
//   await Control.open();
//   Control.rows(values, all) -> { rows: [{ order, device, name, set, read, unit, wanted, from, sure, note }], cannot: [{ name, why }] }
//                                 values: {knob: value}; only what differs from the start, or with `all` every magnet
//   Control.csv(values, link)    the file, with a line of warning at its top and the columns a person fills in

const Control = (() => {
  let map = null;
  const open = async () => { map ||= await (await fetch(`${Runs.root}control.json`)).json(); };
  // Our suggestion: what holds the bunch together first, what steers it last
  const HOW = {
    gun_solenoid: { order: 1, sure: "fitted", note: "The twin runs the logged amperes times 1.018, a fitted number (hints.yaml, gun_solenoids)." },
    linac_solenoid: { order: 2, sure: "fitted", note: "The twin runs the logged amperes times 2.7, a fitted number that the laboratory has been asked about (hints.yaml, linac_solenoids)." },
    quadrupole: { order: 3, sure: "provisional", note: "Gradient per unit and sign are not confirmed by the laboratory; the strength is counted for 60 MeV/c (pv_map.py, quad_k1_per_unit; hints.yaml, quad_signs)." },
    trim: { order: 4, sure: "fitted", note: "A change on top of today's value: a centred beam on the machine already needs steering that the simulation does not have. Plane and sign were found from pictures (hints.yaml, trims, trim_signs)." },
  };
  const CANNOT = [
    [/^charge_pC$/, "The laser's energy sets the charge, and no control value for it is listed. Compare with the charge meter AWAVXI11ICT:Ch1; the project took its reading times 1 on 19 November and times 1.8 on 3 December."],
    [/^laser_shape$/, "This is how the laser's light is spread, not a control value. A camera at the laser would show it."],
    [/^laser_|^work_function/, "No control value for it is listed in the project."],
    [/_P_actual$/, "The klystrons' readings are not calibrated to a field; the project reads only on or off from them. One klystron feeds two cavities."],
    [/_phid$/, "The phase readings are not calibrated to the crest."],
    [/^gun_(pitch|yaw)/, "This is how the gun stands, not a setting."],
    [/^pipe_/, "This is how the machine is built, not a setting."],
    [/^EEX_/, "The bending magnet's current is not calibrated to a momentum."],
  ];
  const tidy = (v, q) => { const n = Number((Math.round(v / q) * q).toFixed(4)); return n === 0 ? 0 : n; };
  const total = (values, k) => { const of = (n) => values[n] ?? Setting.start(n); return of(k) + (Setting.isKick(k) ? of(Setting.steeringOf(k)) : 0); };

  function rows(values, all = false) {
    const out = [], cannot = [];
    for (const k of Object.keys(Runs.index.knobs)) {
      const now = total(values, k), start = total({}, k), same = Math.abs(now - start) < 1e-9 * Math.max(1, Math.abs(start)), m = map.knobs[k], name = Setting.about(k).name;
      if (same && !(all && m)) continue;
      if (!m) { cannot.push({ name, why: (CANNOT.find(([x]) => x.test(k)) || [0, "No control value for it is listed in the project."])[1] }); continue; }
      if (!m.per_unit) { cannot.push({ name, why: `No picture has tested ${m.device}, so its kick per ampere is not known.` }); continue; }
      const h = HOW[m.how], trim = m.how === "trim", q = trim ? 0.001 : m.how === "quadrupole" ? 0.0001 : 0.01;
      out.push({ order: h.order, device: m.device, name, set: m.set, read: m.read, unit: m.how === "quadrupole" ? "A, provisional" : "A", change: trim, wanted: tidy((trim ? now - start : now) / m.per_unit, q), from: tidy(trim ? 0 : start / m.per_unit, q), sure: h.sure, note: `${h.note}${m.device === "BFSol" ? " The laboratory's own list says: adjust by hand for now." : ""}`, z: Runs.index.positions[k.split("_")[0]] ?? 0 });
    }
    out.sort((a, b) => a.order - b.order || a.z - b.z || a.device.localeCompare(b.device)); out.forEach((r, i) => { r.order = i + 1; });
    return { rows: out, cannot };
  }
  /** "+0.4 A more than now" for a change, "430 A" for a value. */
  const wanted = (r) => (r.change ? `now ${r.wanted < 0 ? "−" : "+"} ${Math.abs(r.wanted)}` : String(r.wanted));

  function csv(values, link) {
    const { rows: r, cannot } = rows(values, true), cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v)), line = (...c) => c.map(cell).join(",");
    return [
      "# FOR A PERSON TO READ. DO NOT LOAD INTO A CONTROL SYSTEM. Simulated and unofficial.",
      "# An operator must check every value: radiation and lost beam and magnet limits and cooling and interlocks. Limits are not known here.",
      `# Factors from ${map.calibration} and hints.yaml of radiasoft/awa-twin-apps 093de36. Made ${new Date().toISOString()} from ${link}`,
      line("order", "device", "what_it_is", "setpoint_name", "readback_name", "unit", "value_now_READ_AT_THE_MACHINE", "value_wanted", "wanted_is", "same_in_the_page_start", "limit", "how_sure", "note"),
      ...r.map((x) => line(x.order, x.device, x.name, x.set, x.read, x.unit, "", x.wanted, x.change ? "change on top of the value now" : "value", x.from, "UNKNOWN: ask the operator", x.sure, x.note)),
      ...cannot.map((x) => line("", "", x.name, "", "", "", "", "", "cannot be given", "", "", "", x.why)),
    ].join("\n") + "\n";
  }
  return { open, rows, wanted, csv };
})();
