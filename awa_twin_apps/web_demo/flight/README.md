# The simulator (/simulator/)

The machine over the whole window with the beam flying through it; in the console the part the beam is in, how strong it is
set and what becomes of the beam; the line at the foot. `flight.js` wires it, its head says what stands in the address.

| File | What |
|---|---|
| `machine.js` | the setting and its beam: a stored run (`../shared/beams.js`), or computed here (`../shared/live`) |
| `phases.js` | the flight as a row of phases; their names, signs and the verdict on a setting |
| `stage.js` | the 3D scene and its camera; `REAL` changes over to the photorealistic machine |
| `show.js` | the way "Show": the sentence, the flight again and again, controls that fade while the pointer rests |
| `doors/edge.js` | the edge one drags to make the panel wider |
| `analyse/` | the way "Analyse": emittance, energy, Twiss parameters, size and loss along the line, four pictures of the beam, the table; kept runs are laid over |
| `eye.js` | the beam looking down the pipe |
| `gauge.js`, `bar.js` | the strength of a part; play, line and speed |
| `doors/` | Settings, Beam, Compare; `gun.js`: which electron gun computes, with its notes |
| `doors/compare.json`, `doors/answers.js` | the pictures that Compare shows at once, by `make/compare.mjs`; the others, estimated and then computed |
| `strengths.json` | what each setting alone does to the last screen, by `make/strengths.mjs` (Pocketbeam, 2,000 particles) |

"Right" on the gauge of a focusing coil is the stretch of currents whose spot at the last screen is within 15 percent of the
smallest, all else as set. While other settings are changed it is not known until "Find the right strength" has computed it.

The guns come from `../shared/live/machines/machines.json`: another gun there is another button. The stored runs and
`strengths.json` are of the gun of today. `machine.beamsOf(id)` keeps the runs of each gun apart, with the gun in their name.
A gun has its own start values and wider sliders (`Setting.machine()` in `../shared/setting.js`), and `?gun=` in the address. A
page that cannot compute another gun says so under its head when it gets such an address.

The view Side by side, the simulator before 27 December 2026, is at /side-by-side/ (`../simulator/`). To put it back: change the directory of
"simulator" in `PAGES` of `../export.py`.
