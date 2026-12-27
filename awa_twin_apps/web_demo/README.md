# The web demo

Two web pages of the twin that need no server, no RF-Track and none of AWA's data: anyone with the link can use them.
The twin is run ahead of time at a grid of settings, and the pages show those runs.

- `old`: the [twin viewer](../twin_viewer/README.md), its style and script unchanged. Its `/api/` requests are
  answered in the browser from the stored runs (`old/adapter.js`). AWA's measurements are not in this repository, so
  the measured side is empty and says why.
- `new`: a page for people who have never seen a beamline, with the same runs and every number the viewer has.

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

- **The beam moves.** The viewer draws the beamline as labelled boxes. The new page flies the bunch through it, so what
  a magnet does is seen where it does it.
- **The controls are the magnets.** The viewer asks for a dataset, a step and an edit in a table. The new page has one
  slider for each setting that was varied, with a sentence on what it does and its name in the twin.
- **All six screens at once, at one scale.** The viewer shows one screen at a time. Side by side, the same beam can be
  followed down the line.
- **The start stays in view.** A dashed outline and a column of numbers keep the starting setting beside the current
  one.
- **Beam size and energy along the line.** The twin computes them everywhere, and the viewer shows the screens only.
- **It fits a phone and loads fast.** The viewer's plots need a 4.5 MB library. The new page draws its own.
- **Nothing is estimated.** A slider stops only at settings that were run.

Every element name, setting, unit and beam number of the viewer is still there, in the tables at the bottom of the page.
The two shipped states and the plot of the position against a setting are on the old page only.

What the dots do between two screens is a drawing: each keeps its place in the beam, in rms sizes, while the beam's size
and centre there are the run's own (`get_transport_table()`).
