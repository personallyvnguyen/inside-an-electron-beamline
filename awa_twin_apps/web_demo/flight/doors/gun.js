// Which electron gun the machine has: the switch in the door "Settings", at the electron gun. It is there once a second gun
// can be computed: a gun is its name, its field maps (`file`, a machine file for ../../live/live.js; none: today's, which the
// tracker has in itself) and a note on what differs and what is not known.
export const GUNS = [
  { id: "today", name: "Gun of today", file: "", note: "The gun as RadiaSoft's digital twin has it." },
];

export function gunSwitch(machine) {
  const box = document.createElement("div"), note = document.createElement("p"), tabs = document.createElement("div");
  box.hidden = GUNS.length < 2;
  tabs.className = "tabs";
  note.className = "door-source";
  const show = () => { for (const b of tabs.children) b.setAttribute("aria-pressed", String(b.gun.id === machine.gun.id)); note.textContent = machine.gun.note; };
  for (const gun of GUNS) {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: gun.name, gun });
    b.addEventListener("click", () => { machine.gun = gun; show(); machine.ask(false); });
    tabs.append(b);
  }
  box.append(tabs, note);
  show();
  return box;
}
