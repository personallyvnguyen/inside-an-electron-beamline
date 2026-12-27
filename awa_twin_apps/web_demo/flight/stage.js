// The machine over the whole window with the beam flying through it, and the camera that goes along. REAL is the one switch
// between the drawn machine and the photorealistic one (../beam3d/hall.js), the standard; ?machine=drawn has the other. The viewer of the
// real one stands in the aisle, as the photographers did: the beam runs from right to left there, and the line below with it.
import { open, possible } from "../beam3d/beam3d.js";

const asked = new URLSearchParams(location.search);
export const REAL = asked.get("machine") !== "drawn";
// How the camera stands at a phase: metres away, degrees round and above
const VIEWS = {
  Gun: { d: 1.35, az: 14, el: 10 }, solenoid: { d: 1.4, az: 12, el: 9 }, cavity: { d: 1.95, az: 10, el: 9 },
  quadrupole: { d: 1.05, az: 24, el: 12 }, corrector: { d: 0.95, az: 22, el: 12 }, screen: { d: 1.0, az: 26, el: 10 }, free: { d: 1.7, az: 18, el: 9 },
};
const LAST = { d: 0.78, az: 30, el: 8, x: -0.13 };
// So many metres along the beam should be in the picture
const LONG = { cavity: 1.2, solenoid: 0.7, Gun: 0.7 };
// The ride: behind the bunch, and in the pipe with it
const RIDES = { behind: { x: 0, az: -66, el: 9, d: 0.8, fov: 44 }, inside: { x: 0.12, az: -90, el: 0.5, d: 0.3, fov: 66 } };
const smooth = (seconds, dt) => 1 - Math.exp(-dt / seconds);
const mix = (a, b, k) => a + (b - a) * k;

export class Stage {
  static possible = possible;
  constructor(machine) { this.machine = machine; this.z = 0; this.free = false; this.moved = () => {}; }

  async open(canvas, mode) {
    const real = REAL && ({ full: "full", light: "light" }[asked.get("detail")] || true);
    // the lighter files where the screen is small or the device weak: beam3d.js chooses, ?detail=light and ?detail=full by hand
    this.scene = await open(canvas, { index: Runs.index, mode, real, first: Number(asked.get("at")) || 0.4 });
    this.scene.on("turn", () => { this.free = true; this.moved(true); });
    this.scene.on("frame", (dt) => this._follow(dt));
    this.layout();
    this.beam();
    this.scene.camera({ x: 0.4, y: 0, z: 0, fov: 34, ...VIEWS.Gun }, 0).start();
    return this;
  }
  on(name, f) { this.scene.on(name, f); return this; }
  theme(mode) { this.scene.theme(mode); }

  // The part of the window that is free for the machine: right of an open door (or left of it), under the head, above the console
  _free() {
    const box = this.scene.canvas.parentElement.getBoundingClientRect(), door = document.getElementById("panel").getBoundingClientRect();
    const head = document.querySelector("body > .head")?.offsetHeight || 0, low = document.getElementById("console").getBoundingClientRect();
    const open = door.width > 0 && door.width < box.width * 0.8, left = open && door.left + door.right < box.left + box.right;
    return { w: box.width, h: box.height, open, from: open && left ? door.right - box.left : 0, to: open && !left ? door.left - box.left : box.width, top: head, low: low.height ? low.top - box.top : box.height };
  }
  // Where the beam stands in the picture: in the middle of the free part; without a door a little left, clear of the round window
  layout() {
    const f = this._free(), wide = innerWidth > 860;
    this.free_w = (f.to - f.from) / f.h;
    this.scene.shift = wide ? 0.5 - (f.top + f.low) / 2 / f.h : 0.5 * document.getElementById("console").offsetHeight / f.h;
    this.aside = !wide ? 0 : f.open ? 0.5 - (f.from + f.to) / 2 / f.w : 0.07;
    if (this.scene.side === undefined || !this.phase) this.scene.side = this.aside;
    this.scene.dirty = true;
  }

  // The electrons of the machine's beam, each at its own place all along the line
  beam() {
    const { beam, data } = this.machine;
    if (!beam) return;
    const far = (z) => { const b = beam.at(z), n = b.numbers; return { x: whole(b.x, n.x_mm), y: whole(b.y, n.y_mm), t: b.dt }; };
    const first = far(0.5), last = far(data.end), zones = beam.ways.map((w) => w.beam);
    const t = first.t?.every((v) => v === v) ? first.t : undefined;
    const zone = (k) => (beam.ways.length < 2 ? zones[0][k] : Object.fromEntries(Object.entries(zones[0][k]).map(([c, v]) => [c, v.map((q, i) => mix(q, zones[1][k][c][i], beam.t))])));
    this.scene.show({ z1: zone("z1"), z2: zone("z2"), screens: { YAG1: { ...first, t }, YAG7: last } });
    this.scene.exact = (z) => { const q = far(Math.min(data.end, Math.max(0.002, z))); return q.x.length === this.scene.count ? q : null; };
    this.scene.at(this.z);
  }

  // The bunch at `z`, at the phase `p`
  go(z, p) {
    this.z = z;
    this.phase = p;
    if (this.scene.inserted !== (p.kind === "screen" ? p.name : null)) this.scene.screen(p.kind === "screen" ? p.name : null);
    this.scene.at(z);
  }
  // The field of the part one looks at shines, as strong as it is set
  shine(p) {
    this.scene.field(null);
    if (p.kind === "solenoid") this.scene.field(`${p.name} current`, this.machine.get(`${p.name}_current`) / 500);
    if (p.kind === "quadrupole") this.scene.field(`${p.name} K1`, this.machine.get(`${p.name}_K1`) / 3);
    if (p.kind === "cavity" || p.kind === "Gun") this.scene.field(p.name, 0.6);
  }
  _follow(dt) {
    const s = this.scene, p = this.phase;
    if (!p) return;
    if (Math.abs(s.side - this.aside) > 1e-4) { s.side = mix(s.side, this.aside, smooth(0.18, dt)); s.dirty = true; }
    if (RIDES[this.ride]) return this._ride(RIDES[this.ride], dt);
    // behind the last screen there is only the wall: there the camera comes nearer and looks at the machine before it
    const last = REAL && p.kind === "screen" && p.z > this.machine.end - 0.3, to = last ? LAST : VIEWS[p.kind], k = smooth(0.55, dt);
    // a part that is longer than the free part of the window is seen from further away
    const narrow = innerWidth <= 860 ? 1.12 : Math.min(1.5, Math.max(1, (LONG[p.kind] || 0.5) / (2 * Math.tan(17 * Math.PI / 180) * to.d * this.free_w)));
    // near a part the camera rests on it, between parts it goes with the bunch
    const x = p.kind === "free" ? this.z : mix(this.z, p.z, this.z > p.to + 0.25 ? 0 : 0.55);
    const v = s.view, was = v.x + v.d + v.az;
    v.x = mix(v.x, x + (to.x ?? 0.05), k);
    v.fov = mix(v.fov, 34, k);
    v.d = mix(v.d, to.d * narrow, k);
    v.az = mix(v.az, to.az, k * 0.6);
    v.el = mix(v.el, to.el, k * 0.6);
    if (Math.abs(v.x + v.d + v.az - was) > 1e-5) s.dirty = true;
  }
  // In the pipe the machine is closed, else it is cut open
  look(view) { this.ride = view; this.scene.cut(view === "inside" ? 0 : 1); this.back(); }
  // Never from behind the plate the electrons start from
  _ride(to, dt) {
    const s = this.scene, v = s.view, k = smooth(0.3, dt), inside = this.ride === "inside";
    v.x = mix(v.x, Math.min(17.7, this.z + to.x), inside ? 1 - (1 - k) ** 3 : k);
    v.d = mix(v.d, inside ? Math.min(to.d, Math.max(0.03, v.x - 0.004)) : to.d, k);
    v.az = mix(v.az, to.az, k);
    v.el = mix(v.el, to.el, k);
    v.fov = mix(v.fov, to.fov, k);
    s.dirty = true;
  }
  // The camera as it was before a hand moved it
  back() {
    this.free = false;
    this.moved(false);
    const f = () => { if (!this.free && !this.scene.settle(0.16)) requestAnimationFrame(f); };
    f();
  }
}
const whole = (v, mid) => (v.some((q) => q !== q) ? v.map((q) => (q === q ? q : mid)) : v);
