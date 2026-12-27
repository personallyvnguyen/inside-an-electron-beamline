// The front page's first picture: the machine in its hall, in 3D (beam3d/). The camera glides along the line and comes back,
// bunch after bunch flies through. It begins with just the picture that hall-wide-*.webp or hall-phone-*.webp shows, so
// that it can take that one's place unseen (home.css has the pictures).
import * as T from "./beam3d/three.js";
import { open, possible } from "./beam3d/beam3d.js";
import { piece } from "./models/models.js";

const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, soft = (k) => k * k * (3 - 2 * k);
// Two framings, each cropped at its sides by a narrower window, as `background-size: cover` crops its picture. From x to
// `far` and back in twice `half` seconds; z0: the first bunch's place
const WIDE = { x: 4, far: 14.6, y: -0.4, az: 35, el: 14, d: 5.5, fov: 42, shift: 0.14, z0: 4.8, half: 52, ahead: 4.4 };
const PHONE = { x: 3.4, far: 15.6, y: -0.25, az: 60, el: 10, d: 5.3, fov: 46, shift: 0.18, z0: 2.5, half: 60, ahead: 3 };
const SPEED = 2.3, PERSON = { x: 4.56, z: -0.92, az: 10 };

export { possible };

export async function hero(canvas, Runs) {
  const s = await open(canvas, { index: Runs.index, mode: document.documentElement.dataset.mode, scrolls: true }), [beam, person] = await Promise.all([Runs.beam(Runs.find({})), piece(T, "person", new URL("./models/", import.meta.url).href)]);
  person.position.set(PERSON.x, -1.2, PERSON.z); person.rotation.y = PERSON.az * RAD; s.scene.add(person);
  let t = 0, z, age = 9, on = false, held = false, idle = 0, f, slow = 0;
  // as home.css chooses its picture
  const narrow = matchMedia("(max-aspect-ratio: 9/10)"), end = Math.max(...s.index.elements.map((e) => e.z_m));
  s.show(beam); s.screen("YAG7"); const u = s.tube.material.uniforms; u.k.value = 0.6;

  function place() {
    const a = s.cssw / s.cssh, n = narrow.matches ? PHONE : WIDE, k = (1 - Math.cos(Math.PI * t / n.half)) / 2;
    if (n !== f) { f = n; if (!t) z = f.z0; }
    s.shift = f.shift;
    // the scene steps back in a narrow window; here the window crops
    const back = mix(1, clamp(1.25 / a, 1, 1.9), 0.62);
    s.look({ x: mix(f.x, f.far, k), y: f.y, z: 0, az: f.az + 7 * Math.sin(Math.PI * t / f.half) ** 2, el: f.el, d: f.d / back, fov: f.fov });
    s.light = clamp(age / 0.7, 0, 1); s.at(z); s.flow = t * 0.09; s.field(null);
    for (const e of s.index.elements) if (e.kind === "cavity" || e.kind === "solenoid") { const q = Math.abs(z - e.z_m); if (q < 1) s.field(e.name, 0.28 * s.light * (1 - soft(clamp((q - 0.35) / 0.65, 0, 1)))); }
  }
  // by hand the camera stays on the open side of the machine, in front of the wall
  s.on("turn", () => { const v = s.view.az, w = s.turned; w.az = clamp(w.az, -72 - v, 78 - v); w.el = Math.max(w.el, -6 - s.view.el); });
  s.on("frame", (dt) => {
    if (on) {
      t += dt; z += dt * SPEED; age += dt;
      if (z > Math.min(end + 1.6, s.view.x + f.ahead)) { z = Math.max(-0.1, s.view.x - 9); age = 0; }
      if (held) idle = 0; else if ((idle += dt) > 3.5) s.settle(1 - Math.exp(-dt * 1.1));
      place();
      slow = s.took > 0.055 && s.ratio <= 0.8 ? slow + dt : 0; if (slow > 2.5) { slow = 0; s.emit("weak"); }
    }
  });
  canvas.addEventListener("pointerdown", () => { held = true; }); for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, () => { held = false; idle = 0; });
  document.addEventListener("mode", () => s.theme(document.documentElement.dataset.mode));
  new ResizeObserver(() => { s.size(); place(); if (!s.running) s.render(); }).observe(canvas.parentElement);
  let seen = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? s.start() : s.stop(); }).observe(canvas);
  s.size(); place(); for (const g of s.machine.parts.values()) if (g.userData.plate) g.userData.plate.position.y = g.userData.plate.userData.to;
  s.render(); if (seen) s.start();
  return { scene: s, get t() { return t; }, go(yes) { on = yes; }, seek(x, bunch = z) { t = x; z = bunch; age = 9; place(); s.render(); } };
}
