// The spot at the last screen for any setting and gun, for the pictures of the door "Compare", so that none is ever empty:
// what the site has stored (compare.json, by ../make/compare.mjs) is there at once; anything else is first a quick estimate
// with few particles, which the full run then replaces. All in workers of their own: nothing here stops the machine's run.
//
//   const a = new Answers(machine, () => paint());   // called when something new is known
//   a.want([[gun, values, near], ...]);              // the ones to be computed now, instead of those before; near: the page
//                                                   // has an estimate of its own, so only the full run is needed
//   a.get(gun, values)   // {at, part}: at {x, y, numbers} or null, rough; part: 0 to 1, how much of the full run is done
//   a.run(values)        // a stored run of RF-Track with the gun of today, as get(), or null
const QUICK = { particles: 200, rough: true }, FULL = { particles: 2000 }, WORKERS = [14, 15], MOST = 60;
const same = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a));

export class Answers {
  constructor(machine, told) {
    Object.assign(this, { base: machine.data.index.base, told, full: new Map(), quick: new Map(), part: new Map(), wish: [], hands: WORKERS.map((worker) => ({ worker })) });
    this.opened = fetch("doors/compare.json").then((r) => { if (!r.ok) throw new Error(`the stored pictures did not load (${r.status})`); return r.json(); }).then((d) => { this.stored = d.spots; told(); }).catch((e) => { console.error(e); this.stored = {}; });
  }
  // The name of a setting: the gun, and all that is not as in the stored runs' base
  key(gun, values) { return gun + JSON.stringify(Object.entries(values).filter(([k, v]) => !same(v, this.base[k])).map(([k, v]) => [k, Number(v.toPrecision(6))]).sort()); }
  _stored(key) { const s = this.stored?.[key]; return s && (s.at ||= { ...unpacked(s.xy), numbers: s.numbers }); }
  get(gun, values) {
    const k = this.key(gun, values), done = this._stored(k) || this.full.get(k);
    return done ? { at: done, part: 1 } : { at: this.quick.get(k) || null, rough: true, part: this.part.get(k) || 0 };
  }
  run(values) { const at = this._stored(this.key("run ", values)); return at ? { at, part: 1 } : null; }

  async want(list) {
    this.wish = list.map(([gun, values, near]) => ({ key: this.key(gun, values), gun, near, values: { ...this.base, ...values } }));
    // a quick run is let end, a full one that nobody waits for is given up
    for (const h of this.hands) if (h.job && !h.quick && !this.wish.some((w) => w.key === h.key)) h.job.cancel();
    if (!this.wish.length) return;
    this.warm?.cancel();
    await this.opened;
    this._wake();
  }
  _wake() { for (const h of this.hands) if (!h.busy) this._work(h); }
  // Loads the tracker and another gun's fields before they are needed, by a tiny run that nobody waits for
  async ready(gun) {
    if (this.live) return;
    this.live = await import("../../live/live.js");
    if (this.hands.some((h) => h.busy)) return;
    this.warm = this.live.run(this.base, { particles: 50, rough: true, machine: gun, worker: this.hands[0].worker });
    this.warm.catch(() => {});
  }
  _next() {
    const open = this.wish.filter((w) => !this._stored(w.key) && !this.full.has(w.key) && !this.hands.some((h) => h.key === w.key)), w = open.find((q) => !q.near && !this.quick.has(q.key));
    // the estimates have the computer for themselves
    return w ? { ...w, quick: true } : this.hands.some((h) => h.job && h.quick) ? null : open[0];
  }
  async _work(h) {
    h.busy = true;
    for (let w; (w = this._next());) {
      const into = w.quick ? this.quick : this.full;
      Object.assign(h, { key: w.key, quick: w.quick });
      try {
        this.live ||= await import("../../live/live.js");
        h.job = this.live.run(w.values, { ...(w.quick ? QUICK : FULL), machine: w.gun, worker: h.worker }, ({ progress }) => { if (!w.quick) { this.part.set(w.key, progress); this.told(); } });
        const r = await h.job;
        into.set(w.key, { ...r.screens.YAG7, numbers: r.stats.YAG7 });
      } catch (e) { if (e.name !== "AbortError") { console.error(e); into.set(w.key, { x: [], y: [], numbers: {} }); } }
      h.job = h.key = null;
      this.part.delete(w.key);
      for (const m of [this.quick, this.full]) while (m.size > MOST) m.delete(m.keys().next().value);
      this.told();
    }
    h.busy = false;
    if (this._next()) this._wake();
  }
}

// A spot small enough to be kept in the browser, and back: `spot` {x, y, numbers}
export function packed({ x, y, numbers }, most = 400) {
  const i = Array.from(x.keys()).filter((q) => x[q] === x[q]).slice(0, most), v = Int16Array.from([...i.map((q) => x[q]), ...i.map((q) => y[q])], (q) => Math.max(-32767, Math.min(32767, Math.round(q * 100))));
  return { numbers, xy: btoa(String.fromCharCode(...new Uint8Array(v.buffer))) };
}
export const spotOf = (s) => ({ ...unpacked(s.xy), numbers: s.numbers });

// Places in steps of 0.01 mm, two bytes each, all x and then all y, as text
function unpacked(text) {
  const b = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), v = Float32Array.from(new Int16Array(b.buffer), (q) => q / 100);
  return { x: v.subarray(0, v.length / 2), y: v.subarray(v.length / 2) };
}
