# The beamline in 3D: how to call it

`shared/beam3d/` goes to `beam3d/` at the site's first address. Nothing is loaded before you import it (three.js 145 kB,
our own files 35 kB, field lines 10 kB, the models of ../models/ 1.3 MB, compressed). It needs WebGL 2: ask `possible()` first and keep your 2D picture if not.

## The film, in any element (the front page)

```html
<link rel="stylesheet" href="./beam3d/film.css">  <!-- after site.css -->
<div id="film" style="height: 100svh"></div>
<script src="./runs.js"></script>
<script type="module">
  import { mount, seen } from "./beam3d/film.js";
  if (seen() && !location.hash.includes("film")) document.getElementById("film").remove(); // shown once; or your still
  else window.film = await mount(document.getElementById("film"), { Runs, root: "./", embed: true, onskip: () => document.querySelector("#start").scrollIntoView(), onend() {} });
</script>
```

`embed`: the wheel and a finger moving up or down scroll the page; "Skip the film" is there. It plays by itself and stops
while it is out of view. Without WebGL it shows `beam3d/story.mp4`. `film.pause()`, `film.run()`, `film.seek(seconds)`.
The film shows the real machine or the simple drawing, as the visitor chose for the website (../machine-view.js); the flight, words and times are the same.
The same setting and place for the simulator: `simulator/?SolM_current=460&DQ4_K1=1&DT8_strength_x=0.15&screen=YAG7`, and
`&hold=DT8_strength_x` names the control the visitor came for (please put the focus on it).

## The scene, with any run (the simulator's 3D view)

```js
import { open, possible } from "../beam3d/beam3d.js";
if (possible()) {
  const s = await open(canvas, { index: Runs.index, mode: document.documentElement.dataset.mode }); // fills canvas's parent
  s.show(await Runs.beam(at));          // or your own arrays, see below; call it again for each new setting
  s.camera("bunch", 0).at(6.3).start(); // start() draws only when something changed; stop() when hidden
  s.screen("YAG7");                     // this screen is in the beam and glows once the bunch is there
  s.on("press", (part) => part && s.camera(part.name)); // a part was pressed: its entry of index.elements
  document.addEventListener("mode", () => s.theme(document.documentElement.dataset.mode));
}
```

| Call | What |
|---|---|
| `show(beam)` | `{z1, z2: {z, rms_x_mm, rms_y_mm, x_mm, y_mm, energy_mev}, screens: {YAG1: {x, y, t, K}, ...}}`, plain arrays, mm, ps and MeV; `z2`, `t`, `K` may be missing; two screens at least |
| `at(z)`, `numbers(z)` | the bunch's middle at z metres; the bunch's numbers there |
| `camera(name or view, seconds)` | `machine`, `gun`, `bunch`, `along`, `screen`, any element's name, or `{x, y, z, az, el, d, fov}` |
| `play(metres a second)`, `pause()` | the bunch flies down the line, again and again |
| `screen(name or null)`, `field(name or null, strength)` | the screen in the beam; a part's field lines (`"SolM current"`: the coil's current) |
| `shade("place", "energy" or "none")`, `real(true or false)` | the points' colour; the bunch in its real proportions, as the machine has them |
| `turn(az, el)`, `nearer(factor)`, `slide(dx, dy)`, `settle(1)` | as by hand: turned by degrees, nearer, the picture moved by so many CSS px (also while a film plays or a flight goes on); `settle` gives the camera back |
| `cut(0 to 1)`, `opened` | the machine from closed (0) to cut open (1, as it is loaded), for one handle; closed, it hides the bunch. `opened` is where it stands |
| `change(beam, ms)`, `apart(name, 1 or 0)` | as `show`, gliding over; a part taken apart |
| `paint(values, [lo, hi], signed)`, `space([[values, [lo, hi]], ...], ms)` | a colour for each point (`null`: its light again); the same points on two or three axes of your own, `null` back to the bunch. The values: `passed().raw`, the last screen's `x_mm, y_mm, xp_mrad, yp_mrad, t_ps, k_kev` (only from `live/live.js`). `properties.js` has the colours, density, emittance, Twiss and axes, and no drawing in it: the simulator can use it too |
| `play(speed)`, `pause()` with the camera flying along | better `ride.js`, below |
| `project(x, y, z)`, `pick(px, py)` | a place on the canvas; the part there |

## The ride along with the bunch (/explore/, and any page with the scene)

```js
import { controls, graph, ride, teller } from "../beam3d/ride.js"; // and beam3d/ride.css, after site.css
const r = ride(s, { strength: (name) => 1, before() {}, calm: false }); // `s` from open(), after its first show()
controls(document.getElementById("ride"), r);   // buttons: play, stop, steps, view, speed, slowing; { play: false } without the first
teller(document.getElementById("now"), r);      // one sentence at each part, and the numbers before and after it
graph(document.getElementById("graph"), r, s);  // how wide and high the bunch is along the line, with a mark; give it a height
r.look("side").play();
```

`strength(name)`: 0 where a part is off in this run (it is then not slowed down for, and the sentence says so). `before()` is
called before it plays or takes the camera: put away what is in the way. `calm`: reduced motion, the camera jumps.
All that the buttons do can be called: `play()`, `stop()`, `step(metres)`, `go(z)`, `look("side", "behind", "inside", "still")`,
`faster(metres a second)`, `slowing(true or false)`; `on(f)` tells of each change, `r.said` has the sentence and the numbers,
`slower(speed)` says how many times slower than in reality. A drag turns the view while it follows. `s.camera(...)` from
elsewhere ends the following. If no screen is in the beam, `play()` puts the last one in, and the bunch ends there.

`r.ns(z)`: the nanoseconds after the laser flash at `z` metres (../clock.js, from the run's own energy).
`story(z)`, an option of `ride()`: what `teller()` says at each place, {title, text, rows}, the same object while it stays, or null.
/explore/story.js gives ../happens.js's words from ../simulator/beam.js's beam, so that both pages say the same.

## Every electron at its own place, and the forces

`s.exact = (z) => ({ x, y })` (mm, one for each point, or null): the bunch is drawn from these places instead of the filled-in
ones; set it after `show()`, which clears it. /explore/paths.js makes it from live.js's `planes`. `s.spot3(x_mm, y_mm, along)` and
`s.projects([[x, y, z], ...])` say where such a place is in the scene and on the canvas. `s.on("press", (part, [px, py]) => ...)`.
`forces.js` has numbers only: `own(charge_pC, [rms x, y, along], energy_mev)`, `machine(z, knobs, s.index.elements, s.fields, energy_mev)`,
`wave(z, energy)`, all as the electric field in MV/m that would push as hard.

By hand: one finger or the left button turns, two fingers, the right or middle button, or Shift and drag move, the wheel or a pinch comes nearer.

Say once on your page: "Positions, lengths and proportions are the machine's as far as they are known; the outsides are drawn by us after photographs of 2012 and 2013 (a link to /parts/), cut open. The beam is drawn 4 times
wider and the bunch 30 times longer than they are." Axes: X along the beam, Y up, Z is minus the lab's x.

For a soft change from the film to the simulator, both pages' styles may say `@view-transition { navigation: auto; }`; one alone gives an error in the console.

`index.json` marked `"z_is": "middle"` has every part's middle as `z_m`; in an older one a corrector's and a quadrupole's is its entrance, and the scene adds half the length (`index.elements` of the scene has the
middles: use those). `show()` takes the bunch's length from `z2.length_ps`, or from `length_mm` beside `z1`, else 0.59 mm (2,000 pC).
`field(name, strength)`: strength below 0 turns the field round.

## The photorealistic machine (`real`)

`open(canvas, { index, real: true, first: 1.5 })` draws the same beam in the machine and bunker rebuilt after photographs, with light computed
ahead of time (`hall.js`, files in `../real/line/`). All calls stay as they are. What is different:

| | |
|---|---|
| `real` | `true`: chosen for the device; `"full"`: up to 20.5 MB, little by little; `"light"`: about 4 MB, textures of 1024, without bolts |
| `first` | the place [m] whose piece is loaded first; `open()` is done when it is there, `s.machine.rest` when all six are |
| side | the room can be seen only from its aisle, where the beam flies from right to left. For the other direction (`../direction.js`) the picture is shown mirrored, by itself; the simple drawing is mirrored for right to left. All calls, angles `az` and places on the canvas are as in the simple drawing. `open(canvas, { direction: "rtl" })` or `"ltr"` holds one of them; `s.direction("ltr")` turns it round at once. A picture or film taken from the scene has the direction it was taken with: mark it `data-flies="ltr"` or `"rtl"` |
| `cut(k)` | takes the side towards the aisle off, round the beam |
| `apart(name)` | lays the piece that was cut off into the aisle |
| `wires(name)` | lights one part's own cables up to their supply and gives `{way, to, kind}`; null puts them out. The ways are ours |
| `wiring(true)` | only cables and hoses, all else as thin glass |
| `theme("dark")` | the same room with its lamps turned down |

`s.machine.shared.end.value = 17.79` takes away what stands round the beam beyond that place, so that the last screen can be seen from behind (99: nothing). `s.deep = -2.25` keeps the camera before the cabinets.

No depth of field and no shadows of the page's own. The light is right from one direction (22 degrees to the end of the line, 14 above the beam);
from others the change of the reflections is added. /lab/hall.js reaches into the old machine's parts and still uses that one.
