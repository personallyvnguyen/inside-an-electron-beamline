// Why the beam grows and shrinks: three small pictures with the numbers of the shown setting, each beside the same
// machine with one thing changed (stored runs of RF-Track).
const minus = (t) => String(t).replace("-", "\u2212"), few = (v) => minus(Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)), short = (v) => minus(Number(Number(v).toPrecision(4)));
const fit = (c) => { const k = Math.min(2, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight; if (!W) return null; if (c.width !== Math.round(W * k)) c.width = Math.round(W * k); if (c.height !== Math.round(H * k)) c.height = Math.round(H * k); const g = c.getContext("2d"); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = "#050807"; g.fillRect(0, 0, W, H); g.font = "16px Barlow, sans-serif"; return { g, W, H }; };

export class Why {
  constructor(box, beams) { this.box = box; this.beams = beams; this.art = [...box.querySelectorAll("canvas")]; this.text = [...box.querySelectorAll("p[data-says]")]; }
  // `beam`: the shown Beam; `values`: its setting; `across`: how many times the line's picture is enlarged across over along
  async show(beam, values, across, about) {
    const turn = this.turn = (this.turn || 0) + 1, d = this.beams.data, near = { ...values }, start = d.start(); for (const [k, xs] of Object.entries(d.axes)) near[k] = xs.reduce((a, x) => Math.abs(x - near[k]) < Math.abs(a - near[k]) ? x : a); for (const k of Object.keys(near)) if (!d.axes[k]) delete near[k]; void start;
    const few_ = d.axes.charge_pC[0], least = d.axes.SolM_current[0], [thin, loose] = await Promise.all([this.beams.at({ ...near, charge_pC: few_ }), this.beams.at({ ...near, SolM_current: least })]); if (turn !== this.turn) return;
    this.now = { beam, thin, loose }; const a = beam.stats.YAG1, b = thin.stats.YAG1, e = beam.stats.YAG7, f = loose.stats.YAG7, q = values.charge_pC, s = values.SolM_current, K = Object.entries(values).filter(([k, v]) => k.endsWith("_K1") && Math.abs(v) > 0.001).map(([k, v]) => `${k.slice(0, -3)} (${short(v)} 1/m\u00b2)`);
    const say = [
      q <= few_ * 1.01 ? `This bunch has only ${short(q)} pC, so the push is weak: ${few(a.rms_x_mm)} mm wide at YAG1.` : `All electrons are negative, so they push each other away, most of all while they are still slow, near the gun. With ${short(q)} pC the beam is ${few(a.rms_x_mm)} mm wide at YAG1; with ${short(few_)} pC it is ${few(b.rms_x_mm)} mm.`,
      `${s <= least * 1.001 ? `The solenoid SolM is at its weakest here, ${short(s)} A, and the beam is ${few(e.rms_x_mm)} mm wide at YAG7.` : `The solenoid SolM bends the electrons back towards the middle. At ${short(s)} A the beam is ${few(e.rms_x_mm)} mm wide at YAG7; at ${short(least)} A it is ${few(f.rms_x_mm)} mm.`} ${K.length ? `The quadrupole ${K.join(", ")} squeezes one direction and stretches the other: ${few(e.rms_x_mm)} mm wide, ${few(e.rms_y_mm)} mm high.` : "The quadrupoles are off."}`,
      `Partly it only looks so strong: in the picture of the line above the beam is drawn ${Math.round(across)} times larger across than along. In true proportion it is ${few(Math.max(...beam.line().rms_x_mm) * 4)} mm wide and 17.8 m long, thinner than the line drawn here.`];
    say.forEach((t, i) => { if (this.text[i].textContent !== t) this.text[i].textContent = t; }); void about; this.draw();
  }
  draw() {
    const n = this.now; if (!n) return; const [one, two, three] = this.art, green = (g, a) => { g.fillStyle = `rgba(96,232,92,${a})`; };
    // two bunches at YAG1 at one scale
    let c = fit(one); if (c) { const { g, W, H } = c, z = this.beams.data.where.YAG1, half = Math.max(n.beam.stats.YAG1.rms_x_mm, n.thin.stats.YAG1.rms_x_mm) * 2.3, k = Math.min(W / 4, (H - 30) / 2) / half; [[n.beam, W * 0.27, "this setting"], [n.thin, W * 0.73, `${short(this.beams.data.axes.charge_pC[0])} pC`]].forEach(([b, x, name]) => { const s = b.at(z), y = (H - 26) / 2; green(g, 0.55); for (let i = 0; i < s.x.length; i++) if (s.x[i] === s.x[i]) g.fillRect(x + s.x[i] * k - 0.8, y - s.y[i] * k - 0.8, 1.6, 1.6); g.fillStyle = "#dfe7e0"; g.textAlign = "center"; g.fillText(name, x, H - 9); }); }
    // the widths along the line, with the solenoid as it is and at its weakest
    c = fit(two); if (c) { const { g, W, H } = c, h = H - 26, end = this.beams.data.end, top = Math.max(...n.loose.line().rms_x_mm, ...n.beam.line().rms_x_mm) * 2.1, X = (z) => z / end * W, edge = (l, s) => { for (let j = 0; j < l.z.length; j++) { const i = s < 0 ? l.z.length - 1 - j : j; g.lineTo(X(l.z[i]), h / 2 - (l.x_mm[i] + s * 2 * l.rms_x_mm[i]) / top * h / 2); } };
      g.fillStyle = "rgba(74,134,236,.6)"; g.fillRect(X(0.165), 0, Math.max(5, X(0.274)), h); g.beginPath(); edge(n.beam.line(), 1); edge(n.beam.line(), -1); g.closePath(); green(g, 0.6); g.fill(); g.setLineDash([5, 4]); g.strokeStyle = "#fff"; g.lineWidth = 1.5; for (const s of [1, -1]) { g.beginPath(); edge(n.loose.line(), s); g.stroke(); } g.setLineDash([]); g.fillStyle = "#dfe7e0"; g.textAlign = "left"; g.fillText("SolM", 4, H - 9); g.textAlign = "right"; g.fillText(`dashed: SolM at ${short(this.beams.data.axes.SolM_current[0])} A`, W - 4, H - 9); }
    c = fit(three); if (c) { const { g, W, H } = c, y = Math.round((H - 26) / 2); green(g, 1); g.fillRect(8, y, W - 16, 1); g.fillStyle = "#dfe7e0"; g.textAlign = "center"; g.fillText("the beam in true proportion", W / 2, H - 9); }
  }
}
