// What is happening to the beam at the place shown: the same words as in the simulator, from the same beam (its beam.js: the
// stored run's numbers, and our tracker's electrons fitted to them) by ../happens.js.
import { Beams } from "../simulator/beam.js";
import { Happens } from "../happens.js";

export function story(page) {
  const st = { flight: null, beam: null, values: null, failed: false }; let beams = null, line = null, turn = 0, made = null;
  // for the page's setting, each time it has changed
  st.set = async () => {
    const id = ++turn, values = { ...page.values };
    try {
      if (!beams) { const b = new Beams("../data2/"); beams = b.open().then(() => { const d = b.data; line = new Happens({ elements: d.index.elements, stops: d.stops, end: d.end }); return b; }); }
      const b = await beams, beam = await b.at(values, false); if (id !== turn || !beam?.arrives) return; st.beam = beam; st.values = values; st.base = b.data.index.base; st.end = b.data.end; made = null; b.want([values]);
    } catch (e) { console.error(e); st.failed = true; }
  };
  // the flight is told anew once the tracker's electrons have come
  const flight = () => { const b = st.beam; if (!b) return null; if (!made || made.ready !== b.ready) made = { ready: b.ready, flight: line.flight(b, (k) => st.values[k] ?? st.base[k]) }; return made.flight; };
  const on = (z) => Math.min(st.end, Math.max(0, z));
  st.at = (z) => flight()?.at(on(z)) || null; st.shape = (z) => flight()?.shape(on(z)) || ""; st.reads = (z, kind) => flight()?.reads(on(z), kind) || "";
  return st;
}
