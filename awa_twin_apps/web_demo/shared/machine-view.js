// The two ways of drawing the machine, the same switch on every page that has it in 3D: "Real machine" (rebuilt after
// photographs, beam3d/hall.js) and "Simple drawing" (beam3d/parts.js). Everybody gets the real one first, also a weak device.
//
//   import { machineView, over, which } from "../machine-view.js";
//   const v = machineView(box, { first: "real", change: async (which) => ... });   // box: the picture; it needs a position of its own
//   { cut: (k) => ... }     // also a slider from closed (0) to cut open (1); v.opened(k) puts it there
//   which("real")            // "real" or "simple", to be asked before the scene is opened; the word: what this page opens without a choice
//   v.weak()                 // the real one is too slow here: takes the simple one and says so
//   await over(canvas, (c) => ...)   // draws on a new canvas over the old one, which is taken away when the new one is there
//
// ?machine=simple or ?machine=real in the address goes before the remembered choice. Each change also comes as the
// event "machine-view" of the document, with the choice in `detail`.
const KEPT = "machine-view", NAMES = [["real", "Real machine"], ["simple", "Simple drawing"]];
const OLD = { photo: "real", drawn: "simple", real: "real", simple: "simple" };
const WEAK = (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2 || Boolean(navigator.connection?.saveData);
document.head.appendChild(Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("machine-view.css", import.meta.url).href }));

// a press on the picture's own buttons holds for this tab; the website's setting (localStorage, "machine-default") for all visits
const kept = () => { try { return OLD[sessionStorage.getItem(KEPT)] || OLD[localStorage.getItem("machine-default")]; } catch { return undefined; } };
const asked = () => OLD[new URLSearchParams(location.search).get("machine")];
export const which = (first = "real") => asked() || kept() || first;

export function machineView(box, { first = "real", change, cut }) {
  const e = document.createElement("div"), row = document.createElement("div"), note = document.createElement("p");
  let now = which(first), busy = false;
  e.className = "machine-view";
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "How the machine is drawn");
  note.setAttribute("role", "status");
  const buttons = NAMES.map(([id, name]) => Object.assign(document.createElement("button"), { type: "button", textContent: name, onclick: () => go(id, true) }));
  const say = (text) => { note.textContent = text; note.hidden = !text; };
  const mark = () => buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(NAMES[i][0] === now)));
  async function go(id, chosen) {
    if (busy || id === now) return;
    if (chosen) {
      try { sessionStorage.setItem(KEPT, id); } catch { /* a browser that keeps nothing */ }
      const u = new URL(location.href);
      if (u.searchParams.has("machine")) { u.searchParams.delete("machine"); history.replaceState(history.state, "", u); }
    }
    const was = now;
    busy = true; now = id; mark(); say(id === "real" ? "The real machine is loading." : "");
    try { await change(id).catch((x) => { console.warn("once more:", x.message); return new Promise((ok) => setTimeout(ok, 800)).then(() => change(id)); }); say(""); document.dispatchEvent(new CustomEvent("machine-view", { detail: id })); } catch (x) { console.error(x); now = was; mark(); say("The other picture did not load, so this one stays."); }
    busy = false;
  }
  row.append(...buttons);
  e.append(note);
  let slider = null;
  if (cut) {
    const l = document.createElement("label");
    l.innerHTML = '<span>Closed</span><input type="range" min="0" max="1" step="0.01" value="1" aria-label="The machine, from closed to cut open"><span>Cut open</span>';
    slider = l.querySelector("input");
    slider.addEventListener("input", () => cut(Number(slider.value)));
    e.append(l);
  }
  e.append(row);
  // a press here is no drag of the picture below
  for (const n of ["pointerdown", "dblclick", "wheel"]) e.addEventListener(n, (x) => x.stopPropagation(), { passive: true });
  box.append(e);
  mark();
  say(now === "real" && WEAK ? "The real machine loads slowly on this device. The simple drawing is quicker." : "");
  return {
    element: e, say, go, get now() { return now; }, opened(k) { if (slider) slider.value = k; },
    async weak() { if (now !== "real" || busy || kept() === "real" || asked()) return; say("The real machine moves slowly on this device. The simple drawing is quicker."); },
  };
}

export async function over(canvas, open) {
  const c = canvas.cloneNode(false);
  c.style.cssText += ";position:absolute;inset:0";
  c.style.visibility = "hidden";
  canvas.after(c);
  try { const x = await open(c); c.style.visibility = ""; canvas.remove(); return x; } catch (e) { c.remove(); throw e; }
}
