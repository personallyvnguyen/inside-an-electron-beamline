// "Back to the middle": a button over a graph or a 3D view, there only while the view has been moved. Key 0 does the same
// for every view of the page.
//
//   import { recenter } from "../recenter.js";
//   const button = recenter(box, { moved: () => view.x !== 0, back: () => { view.x = 0; draw(); } });
//   button.show();   // after each move; `box` needs a position of its own (relative)
const all = new Set();

export function recenter(box, { moved, back, name = "Back to the middle" }) {
  const e = document.createElement("button");
  e.type = "button";
  e.className = "recenter";
  e.textContent = name;
  e.title = "Key 0";
  e.hidden = true;
  box.append(e);
  const one = {
    show() { const no = !moved(); if (e.hidden !== no) e.hidden = no; },
    back() { if (moved()) back(); one.show(); },
  };
  e.addEventListener("click", () => one.back());
  // the drag of the view below must not begin on the button
  e.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  all.add(one);
  return one;
}

addEventListener("keydown", (ev) => {
  if (ev.key !== "0" || ev.ctrlKey || ev.metaKey || ev.altKey || ev.target.closest?.("input, select, textarea")) return;
  for (const one of all) one.back();
});
