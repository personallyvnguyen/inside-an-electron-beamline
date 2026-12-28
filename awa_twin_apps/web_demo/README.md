# The web demo

The list of all pages and their folders is in [the overview](../../.github/README.md#the-pages-and-their-code).

The original viewer and a website about the twin, which need no server, no RF-Track and none of AWA's data: anyone with the link can use them.
The twin is run ahead of time at a grid of settings, and the pages show those runs.

- `original`: the page at `/original/` of the new site: the same viewer as `old`, in a frame under the site's head, light or
  dark with it. Beside it a panel explains what is pressed: every setting's name, meaning, more and less, and runs of
  it, from `shared/settings.json` (`shared/settings.js`: `Settings.says("SolM_current", 280)`). The setting goes along between it and the simulator (`carry()` in `shared/way.js`).
- `old`: the [twin viewer](../twin_viewer/README.md), its style and script unchanged. Its `/api/` requests are
  answered in the browser from the stored runs (`old/adapter.js`). AWA's measurements are not in this repository, so
  the measured side is empty and says why.
- `new`: the page at `/simulator/` of the new site (`export.PAGES`; `shared/` has the head, the foot, the colours and
  the light and dark mode of all its pages), for people who have never seen a beamline, with the same runs and every number the viewer has.

```bash
awa-web-demo-runs RUNS [--jobs N] [--threads N] [--particles N]   # about 15 minutes on 20 threads
awa-web-demo-export RUNS SITES                                    # SITES/old and SITES/new
python -m http.server -d SITES/new 8071                           # http://127.0.0.1:8071
```

Each site is about 17 MB of plain files (a visit loads well under 1 MB of them) and works on any static host. The runs
are not kept in git.

## What is run

The state is `lattices/state_2026-11-19.yaml`, with the gun at its nominal phase and the trims at 0. About it, every
combination of

| Knob | Values | What it shows |
|---|---|---|
| `SolM_current` | 280 to 490 A, 7 values | the beam focused, down the whole line |
| `charge_pC` | 100 to 3000 pC, 5 values | space charge swelling it |
| `DQ4_K1` | -1 to 1 1/m^2, 5 values | a quad squeezing one plane and stretching the other |
| `DT8_strength_x` | -0.3 to 0.3 T*mm, 5 values | a trim moving it across the screens |

is tracked to YAG7 with 2000 macroparticles, the source's space charge and its seed: 875 settings, of which 35 track
zone 1. The two states of `notebooks/states/` are run once each, with their calibration, for the old page. The grid is
`ZONE1` and `ZONE2` in `runs.py`; the pages read it from `index.json`, so another grid needs no change to them.

## What changed in the new page, and why

- **One screen.** The machine, its controls, the picture on the chosen screen and the numbers fit a laptop's window
  without scrolling, so a control and what it does are seen in one look. On a phone the line, the controls and the
  picture stay in view together.
- **The beam moves.** The viewer draws the beamline as labelled boxes. The new page shows the machine cut open and
  flies the bunch through it. The line can be dragged to carry the bunch along.
- **Values are read in a fixed place.** The graph's legend is its readout: the part, the place and the numbers at the
  cursor, in columns that do not move. A control's own head shows the setting under the pointer and the beam it would
  make, and the picture its ellipse. Nothing floats over the instrument.
- **The beam's direction.** From right to left, as seen from the aisle, or from left to right, as chosen on any page (`shared/direction.js`).
  A new drawing along the machine is written with the gun on the left and marked `data-along`, or begins with `Direction.canvas(c, w)`; words
  name no side ("towards the last screen"). Phase space and the pictures of a screen are never turned.
- **Light and dark.** As the visitor's system has it, or as chosen (`shared/theme.js`). The pipe and the screens are dark
  in both.
- **One axis.** The screens' windows, the graph of rms size and mean energy, and the machine share the distance from the
  cathode. A cursor reads all of them at one place.
- **A control is joined to its magnet.** Each one that was varied has a cable to its place on the line, and stands
  under the curve of what it does at the chosen screen, over every setting that was run. The curve can be pressed.
- **The picture is the macroparticles.** Each is a grain of light, with the rms ellipse, the profiles along the edges
  and a grid in mm (`new/light.js`: WebGL 2, or 2D without it). It keeps one scale, so that a smaller beam looks smaller;
  a button zooms in.
- **The beam at any place.** A film strip shows its cross-section along the whole line, and the large picture follows the
  pointer, the strip, a drag or the flying bunch. At a part it also shows the beam before it and one metre after it.
  Between two screens the size and the position are the run's own, and the dots are moved to fit them.
- **Every term explains itself.** `shared/terms.json` has one entry a term and unit, shown in one fixed place by
  `shared/terms.js` on every page.
- **Terms and their meaning together.** "Lens for electrons, SolM solenoid": the expert's word and the plain one are both
  always there. A longer sentence comes in one place when a part, a number or a control is pressed, with a link to the
  part's definition in the lattice.
- **All the numbers in one sheet.** Every screen, setting and part, with a search. A dashed line is always the start.
- **Nothing is estimated.** A control stops only at settings that were run.
- **It loads fast.** The viewer's plots need a 4.5 MB library. The new page draws its own; its typeface is Barlow
  (`new/barlow-OFL.txt`).

Every element name, setting, unit and beam number of the viewer is still there. The two shipped states and the plot of
the position against a setting are on the old page only.

What the dots do between two screens is a drawing: each keeps its place in the beam, in rms sizes, while the beam's size
and centre there are the run's own (`get_transport_table()`). So is the picture between two settings.
