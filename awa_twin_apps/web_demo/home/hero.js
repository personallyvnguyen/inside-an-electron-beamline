// The front page's first picture: the machine in its hall, in 3D (beam3d/). All of it follows from the time alone and
// begins again after LOOP seconds: bunch after bunch flies from the gun to a screen and lights up what it passes, while the
// camera travels along the open machine and back. hall-*.webp is its picture at 0 s, hall-*.webm and .mp4 are one round of
// it as a film: the page shows these first, and the scene takes over at the film's own time.
import * as T from "./beam3d/three.js";
import { open } from "./beam3d/beam3d.js";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, soft = (k) => k * k * (3 - 2 * k), near = (q, a, b) => 1 - soft(clamp((q - a) / (b - a), 0, 1));
export const LOOP = 16;
// Two framings, each cropped at its sides by a narrower window, as `background-size: cover` crops its picture. The camera
// goes `way` metres to each side of x
const WIDE = { x: 1.55, way: 0.35, y: -0.10, az: 42, el: 12, d: 2.5, fov: 36, shift: 0.19 }, PHONE = { x: 1.5, way: 0.3, y: -0.12, az: 60, el: 11, d: 3.1, fov: 44, shift: 0.2 };
// A bunch each PASS seconds; it needs FLIGHT to the screen AIM. At 0 s one is under way
const PASS = 4, FLIGHT = 2.7, FIRST = 1.75, AIM = "YAG1";

export async function hero(canvas, Runs) {
  const s = await open(canvas, { index: Runs.index, mode: document.documentElement.dataset.mode, scrolls: true, quiet: true, hands: false, real: true, first: 1.2 }), beam = await Runs.beam(Runs.find({})); await s.rest(true);
  // as home.css chooses its picture
  const narrow = matchMedia("(max-aspect-ratio: 9/10)"), aim = s.index.elements.find((e) => e.name === AIM).z_m;
  let visit = false, t = 0, on = false, slow = 0, other = null, off = 0, was = null, home = false;
  s.show(beam); await s.rest(true); s.screen(AIM); for (const g of s.machine.parts.values()) if (g.userData.plate) g.userData.plate.position.y = g.userData.plate.userData.to;
  const lamp = new T.PointLight(0x9cff60, 0, 3, 1.3); lamp.position.set(aim - 0.12, 0.06, -0.3); s.scene.add(lamp); s.sweep.distance = 2.4;

  // the bunch's glow and the streak behind it, seen from far: light added to what the scene draws near by
  const glow = (w, h, more) => { const g = new T.Mesh(new T.PlaneGeometry(w, h), s._glowing({ k: { value: 1 } }, "varying vec2 p; void main() { p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", `uniform float k; varying vec2 p; void main() { ${more} gl_FragColor = vec4(vec3(0.42, 1.0, 0.2) * f * 1.5 + vec3(0.9) * f * f * f, min(1.0, f * cover)); }`, { side: T.DoubleSide })); g.frustumCulled = false; g.renderOrder = 7; s.scene.add(g); return g; };
  const flare = glow(1, 1, "float q = dot(p, p), f = k * (0.55 * exp(-q * 26.0) + 0.9 * exp(-q * 160.0) + 0.16 * exp(-q * 6.0)) * smoothstep(1.0, 0.6, q);"), streak = glow(1.5, 0.12, "float f = k * pow(max(0.0, p.x * 0.5 + 0.5), 2.4) * exp(-p.y * p.y * 7.0) * smoothstep(1.0, 0.98, p.x);");

  function state(t) {
    const f = narrow.matches ? PHONE : WIDE, back = mix(1, clamp(1.25 / (s.cssw / s.cssh), 1, 1.9), 0.62);
    // moved by hand, the camera no longer travels; given back, it returns to its way. Far away one looks at the whole machine
    const w = s.turned, moved = Math.abs(w.az) + Math.abs(w.el) + Math.abs(Math.log(w.d)) + Math.abs(w.x || 0) + Math.abs(w.y || 0) + Math.abs(w.z || 0) > 1e-6, way = f.x - f.way * Math.cos(2 * Math.PI * t / LOOP + 0.8);
    if (moved && !home && was !== null) off = was - way; was = way + off; const away = soft(clamp(Math.log(w.d) / Math.log(3.4), 0, 1));
    if (!visit) s.shift = mix(f.shift, 0.02, away);
    // the scene steps back in a narrow window; here the window crops
    if (!visit) s.look({ x: mix(was, 8.9, away), y: f.y, z: 0, az: f.az, el: f.el, d: f.d / back, fov: f.fov });
    const u = (t + FIRST) % PASS, q = u - FLIGHT, hit = q > 0 ? Math.exp(-q * 3.4) : 0, z = Math.min(aim + 0.012, -0.1 + (aim + 0.1) * u / FLIGHT);
    s.light = q > 0 ? 1.7 * hit : 1.5; s.at(z); s.spots.visible = u > FLIGHT - 0.1; const trail = s.tube.material.uniforms; trail.k.value = q > 0 ? 0.7 * hit : 0.7;
    const born = clamp(u / 0.15, 0, 1), side = s._side(f.az) * Math.PI / 180, size = q > 0 ? 0.62 + 0.5 * Math.sqrt(hit) : 0.6; flare.position.set(z + 0.1 * Math.sin(side), 0.02, 0.1 * Math.cos(side)); flare.rotation.set(0, side, 0); flare.scale.setScalar(size); flare.material.uniforms.k.value = 0.8 * (q > 0 ? hit : born) * s.opened;
    streak.scale.x = clamp(z / 1.5, 0.01, 1); streak.position.set(z - 0.75 * streak.scale.x, 0, -0.03); streak.material.uniforms.k.value = 0.8 * (q > 0 ? hit : born) * s.opened; flare.visible = streak.visible = (q > 0 ? hit : born) > 0.01;
    lamp.intensity = 1.1 * hit; s.flash.intensity = 0.3 * Math.exp(-u * 5);
    // a whole number of dashes of every kind of line goes by in one round
    s.flow = 4.95 * t / LOOP; s.field(null); let warm = 0; const dim = q > 0 ? hit : 1;
    for (const e of s.index.elements) if (e.kind === "cavity" || e.kind === "solenoid") {
      const k = 0.35 * dim * near(Math.abs(z - e.z_m), 0.3, 1); if (!k) continue;
      s.field(e.name, (e.kind === "cavity" ? 0.6 : 1) * k); if (e.kind === "cavity") warm = Math.max(warm, dim * near(Math.abs(z - e.z_m), 0.2, 0.75)); else s.field(`${e.name} current`, 0.9 * k);
    }
    s.sweep.position.set(z, 0.28, 0.6); s.sweep.intensity = 3.6 * warm;
  }
  // by hand the camera stays on the open side of the machine, in front of the wall
  s.on("turn", () => { const v = s.view.az, w = s.turned; w.az = clamp(w.az, -72 - v, 78 - v); w.el = Math.max(w.el, -6 - s.view.el); home = false; });
  s.on("frame", (dt) => {
    if (home) { const k = 1 - Math.exp(-dt * 5), there = s.settle(k); off *= 1 - k; if (there && Math.abs(off) < 0.002) { off = 0; home = false; } }
    if (!on && !s.dirty) return;
    if (on) t = (other ? other() : t + dt) % LOOP; state(t);
    slow = s.took > 0.055 && s.ratio <= 0.8 ? slow + dt : 0; if (slow > 2.5) { slow = 0; s.emit("weak"); }
  });
  document.addEventListener("mode", () => s.theme(document.documentElement.dataset.mode));
  s.size(); state(0); await s.seen(); await s.warm();
  new ResizeObserver(() => { s.size(); state(t); if (!s.running) s.render(); }).observe(canvas.parentElement);
  let seen = true; new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? s.start() : s.stop(); }).observe(canvas);
  if (seen) s.start();
  return { scene: s, get t() { return t; }, go(yes) { on = yes; },
    // from closed (0) to cut open (1): inside the closed machine the bunch cannot be seen
    cut(k) { s.cut(k); state(t); if (!s.running) s.render(); }, back() {
      if (visit) { // from the thing that was visited the camera glides back to its way
        const v = s._held(); visit = false; s.fly = null; was = null; off = 0; s.turned = { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }; state(t); const w = s.view, k = Math.tan(v.fov * Math.PI / 360) / Math.tan(w.fov * Math.PI / 360);
        s.turned = { az: v.az - w.az, el: v.el - w.el, d: v.d * k / w.d, x: v.x - w.x, y: v.y - w.y, z: v.z - w.z };
      }
      home = true; s.dirty = true; },
    // to a thing of the room, away from the way of the film
    visit(to) { const v = s._held(); visit = true; home = false; s.view = v; s.turned = { az: 0, el: 0, d: 1, x: 0, y: 0, z: 0 }; s.shift = 0; s.camera(to, 1.4); s.dirty = true; }, follow(clock) { other = clock; }, seek(x) { t = x % LOOP; state(t); s.render(); } };
}
