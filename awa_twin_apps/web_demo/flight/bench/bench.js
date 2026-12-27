// The workbench: all settings and all results at once. ../flight.js calls mount() once, with an empty box over the whole
// window below the head, and the state both ways of working share (its list: `shared` in ../flight.js).
export const READY = false; // true: /simulator/ opens with it, and the switch between Workbench and Watch is there

export function mount(box, shared) {
  void box; void shared;
  return { show() {}, hide() {} };
}
