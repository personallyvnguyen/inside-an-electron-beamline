// The two ways of drawing the machine, the same switch on every page that has it in 3D: "Real machine" (rebuilt after
// photographs, beam3d/hall.js) and "Simple drawing" (beam3d/parts.js). Everybody gets the real one first, also a weak device.
// The choice (theme.js, `Machine3D`) goes for every picture: made at one of them it holds for the tab, made in the sheet of
// all pages for every visit; all open pictures follow.
//
//   import { machineView, over, which } from "../machine-view.js";
//   const v = machineView(box, { first: "real", change: async (which) => ... });   // box: the picture; it needs a position of its own
//   { cut: (k) => ... }     // also a slider from closed (0) to cut open (1); v.opened(k) puts it there
//   { turns: true }         // also the beam's direction (direction.js): right to left or left to right
//   { shows: "real" }       // what the page has drawn, if it began before this was called: a choice made since then is caught up
//   which("real")            // "real" or "simple", to be asked before the scene is opened; the word: what this page opens without a choice
//   v.weak()                 // the real one is too slow here: says that the simple one is quicker
//   await over(canvas, (c) => ...)   // draws on a new canvas over the old one, which is taken away when the new one is there
//
// ?machine=simple or ?machine=real in the address goes before the remembered choice. Each change also comes as the
// event "machine-view" of the document, with the choice in `detail`.
const NAMES = [["real", "Real machine"], ["simple", "Simple drawing"]];
document.head.appendChild(Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("machine-view.css", import.meta.url).href }));

export const which = (first = "real") => Machine3D.now(first);

export function machineView(box, { first = "real", change, cut, shows, turns }) {
  const e = document.createElement("div"), row = document.createElement("div"), note = document.createElement("p");
  let now = shows || which(first), busy = false, wanted = null;
  e.className = "machine-view";
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "How the machine is drawn");
  note.setAttribute("role", "status");
  const buttons = NAMES.map(([id, name]) => Object.assign(document.createElement("button"), { type: "button", textContent: name, onclick: () => Machine3D.hold(id) }));
  const say = (text) => { note.textContent = text; note.hidden = !text; };
  const mark = () => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(NAMES[i][0] === now)));
  async function go(id) {
    if (busy) { wanted = id; return; }
    if (id === now) return;
    const was = now;
    busy = true; now = id; mark(); say(id === "real" ? "The real machine is loading." : "");
    try { await change(id).catch((x) => { console.warn("once more:", x.message); return new Promise((ok) => setTimeout(ok, 800)).then(() => change(id)); }); say(""); document.dispatchEvent(new CustomEvent("machine-view", { detail: id })); } catch (x) { console.error(x); now = was; mark(); say("The other picture did not load, so this one stays."); }
    busy = false;
    const next = wanted;
    wanted = null;
    if (next && next !== now) await go(next);
  }
  row.append(...buttons);
  e.append(note);
  let slider = null;
  if (cut) {
    const l = document.createElement("label");
    l.innerHTML = '<span>Open</span><input type="range" min="0" max="1" step="0.01" value="1" dir="rtl" aria-label="How far the machine is cut open"><span>Closed</span>';
    slider = l.querySelector("input");
    slider.addEventListener("input", () => cut(Number(slider.value)));
    e.append(l);
  }
  e.append(row);
  if (turns) {
    const d = document.createElement("div");
    d.setAttribute("role", "group");
    d.setAttribute("aria-label", "Which way the beam flies");
    d.className = "machine-turn";
    d.innerHTML = '<span>Beam flies</span><button type="button" data-beam="rtl">Right to left</button><button type="button" data-beam="ltr">Left to right</button>';
    row.before(Direction.buttons(d));
  }
  // a press here is no drag of the picture below
  for (const n of ["pointerdown", "dblclick", "wheel"]) e.addEventListener(n, (x) => x.stopPropagation(), { passive: true });
  box.append(e);
  mark();
  say(now === "real" ? Machine3D.slow() : "");
  document.addEventListener("machine-choice", (x) => go(x.detail));
  go(which(first));
  return {
    element: e, say, go, get now() { return now; }, opened(k) { if (slider) slider.value = k; },
    async weak() { if (now !== "real" || busy || Machine3D.kept() === "real" || Machine3D.asked()) return; say("The real machine moves slowly on this device. The simple drawing is quicker."); },
  };
}

export async function over(canvas, open) {
  const c = canvas.cloneNode(false);
  c.style.cssText += ";position:absolute;inset:0";
  c.style.visibility = "hidden";
  canvas.after(c);
  try { const x = await open(c); c.style.visibility = ""; canvas.remove(); return x; } catch (e) { c.remove(); throw e; }
}
