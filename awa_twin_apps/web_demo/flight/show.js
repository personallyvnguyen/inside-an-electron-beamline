// The way "Show": the machine over the whole window, the bunch flying by itself again and again, one large sentence that says
// what happens to it now. The controls fade while the pointer rests and come back with it.
const REST_MS = 2600, AGAIN_MS = 4500;
const SAYS = {
  Gun: "A flash of laser light frees the electrons, and a radio wave pulls them away.",
  solenoid: "A coil round the pipe squeezes the beam from all sides.",
  cavity: "A radio wave pushes the electrons on: they gain energy.",
  quadrupole: "A four-pole magnet squeezes the beam one way and stretches it the other.",
  corrector: "A steering magnet pushes the whole beam aside.",
  screen: "A screen lights up where the electrons hit it.",
};

export class Show {
  // `on`: {drift(phase): the sentence for an empty stretch, expert(phase): its name for experts, again(): fly from the start}
  constructor(box, on) {
    Object.assign(this, { box, on, now: false });
    this.large = box.querySelector("b");
    this.small = box.querySelector("span");
    const wake = () => this.wake();
    for (const name of ["pointermove", "pointerdown", "keydown", "focusin"]) document.addEventListener(name, wake, { passive: true });
  }
  begin() { this.now = true; this.wake(); }
  end() { this.now = false; clearTimeout(this.late); clearTimeout(this.next); this._rest(false); }

  wake() {
    if (!this.now) return;
    clearTimeout(this.late);
    this._rest(false);
    this.late = setTimeout(() => {
      // not while a panel or the menu is open, or the keyboard stands on a control
      if (this.box.closest("#flight").classList.contains("open") || document.querySelector("dialog[open], :focus-visible")) this.wake(); else this._rest(true);
    }, REST_MS);
  }
  _rest(yes) { document.documentElement.classList.toggle("rests", yes); }

  say(p) {
    const large = p.kind === "free" ? `Nothing acts on the beam here. ${this.on.drift(p)}` : SAYS[p.kind], small = [p.title, this.on.expert(p)].filter(Boolean).join(", ");
    if (this.large.textContent !== large) this.large.textContent = large;
    if (this.small.textContent !== small) this.small.textContent = small;
  }
  landed() { clearTimeout(this.next); this.next = setTimeout(() => { if (this.now) this.on.again(); }, AGAIN_MS); }
}
