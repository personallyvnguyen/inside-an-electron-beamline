// The transport bar, as in a film editor: play, the line with its parts, the speed. Nothing else.
import { which } from "../machine-view.js";

const COLOURS = { screen: "screen" };
const HEIGHTS = { cavity: 14, solenoid: 24, quadrupole: 20, corrector: 10, screen: 28 };
export const SPEEDS = [["Slow", 0.35], ["Normal", 1], ["Fast", 2.6]];

export class Bar {
  // `turned`: the beam in the picture runs from right to left, so the line does too
  // `on`: {play(), go(z), pick(name), speed(factor)}
  constructor(box, machine, on) {
    Object.assign(this, { box, machine, on, end: machine.end, speed: 1, turned: which() === "real" });
    box.classList.toggle("turned", this.turned);
    box.innerHTML = `<button type="button" class="btn main round" id="play" aria-label="Fly the beam"><svg viewBox="0 0 20 20" width="20" height="20" fill="currentColor" aria-hidden="true"><path class="go" d="M5 2.5v15l12.5-7.5z"/><path class="hold" d="M4 3h4v14H4zM12 3h4v14h-4z"/></svg></button>
      <div id="line" tabindex="0" role="slider" aria-label="Place of the beam on the line, in metres" aria-valuemin="0" aria-valuemax="${this.end.toFixed(1)}"><svg preserveAspectRatio="none" viewBox="0 0 1000 44" aria-hidden="true"></svg><i id="passed"></i><i id="head"></i></div>
      <output id="place"></output><button type="button" class="btn plain" id="speed" title="How fast the beam flies"></button>`;
    this.play = box.querySelector("#play");
    this.line = box.querySelector("#line");
    this.passed = box.querySelector("#passed");
    this.head = box.querySelector("#head");
    this.place = box.querySelector("#place");
    const speed = box.querySelector("#speed");
    this.play.addEventListener("click", () => on.play());
    speed.addEventListener("click", () => { this.speed = (this.speed + 1) % SPEEDS.length; say(); on.speed(SPEEDS[this.speed][1]); });
    const say = () => { speed.textContent = SPEEDS[this.speed][0]; };
    say();
    this._hands();
    this.parts();
    document.addEventListener("machine-view", (e) => { this.turned = e.detail === "real"; box.classList.toggle("turned", this.turned); this.parts(this.line.querySelector(".now")?.dataset.part); this.show(this.z, this.playing, true); });
  }

  parts(now) {
    const { machine, end } = this, x = (z) => z / end * 1000, put = (z) => this.turned ? 1000 - x(z) : x(z);
    this.line.querySelector("svg").innerHTML = machine.elements.filter((e) => e.name !== "SolBF" && HEIGHTS[e.kind] && e.z_m <= end + 0.01).map((e) => {
      const w = e.kind === "screen" ? 1.8 : Math.max(3.4, x(e.width_m)), h = HEIGHTS[e.kind];
      return `<rect data-part="${e.name}" class="${COLOURS[e.kind] || "part"}${e.name === now ? " now" : ""}" x="${Math.max(0, Math.min(1000 - w, put(e.z_m) - w / 2))}" y="${22 - h / 2}" width="${w}" height="${h}"/>`;
    }).join("");
  }
  // `yes`: the line runs from right to left, as the beam in the picture of the real machine
  turn(yes) { if (this.turned === yes) return; this.turned = yes; this.box.classList.toggle("turned", yes); this.parts(this.line.querySelector(".now")?.dataset.part); }
  now(name) { for (const r of this.line.querySelectorAll("rect")) r.classList.toggle("now", r.dataset.part === name); }

  _hands() {
    const at = (e) => { const b = this.line.getBoundingClientRect(); const k = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)); return (this.turned ? 1 - k : k) * this.end; };
    let held = false, from = 0;
    this.line.addEventListener("pointerdown", (e) => { held = true; from = e.clientX; this.line.setPointerCapture(e.pointerId); this.on.hold(); });
    this.line.addEventListener("pointermove", (e) => { if (held && Math.abs(e.clientX - from) > 3) this.on.go(at(e)); });
    this.line.addEventListener("pointerup", (e) => {
      if (!held) return;
      held = false;
      if (Math.abs(e.clientX - from) > 3) return;
      // a press takes the part under it, or the nearest within 9 px
      const z = at(e), px = this.end / this.line.clientWidth;
      const near = this.machine.elements.filter((q) => q.name !== "SolBF").map((q) => [Math.max(0, Math.abs(q.z_m - z) - q.width_m / 2) / px, q]).sort((a, b) => a[0] - b[0])[0];
      if (near[0] < 9) this.on.pick(near[1].name); else this.on.go(z);
    });
    this.line.addEventListener("pointercancel", () => { held = false; });
    this.line.addEventListener("keydown", (e) => {
      const way = this.turned ? -1 : 1, step = { ArrowLeft: -0.05 * way, ArrowRight: 0.05 * way, PageUp: -1, PageDown: 1 }[e.key];
      if (step) { e.preventDefault(); this.on.hold(); this.on.go(Math.min(this.end, Math.max(0, this.z + step))); }
    });
  }

  show(z, playing, words) {
    this.z = z;
    const k = z / this.end;
    this.passed.style.transform = `scaleX(${k})`;
    this.head.style.transform = `translateX(${(this.turned ? 1 - k : k) * this.line.clientWidth}px)`;
    if (words) { this.place.textContent = `${z.toFixed(2)} m`; this.line.setAttribute("aria-valuenow", z.toFixed(2)); }
    if (this.playing !== playing) { this.playing = playing; this.play.classList.toggle("on", playing); this.play.setAttribute("aria-label", playing ? "Hold the beam" : "Fly the beam"); }
  }
}
