# Index: every document, data set and program

As of 27 December 2026. Everything here is **simulated, not measured**, and unofficial. "Open" means that work
exists and its result is not settled.

New here? Read [the overview](../.github/README.md) first. Want to go on with the work? Read [CONTINUE.md](CONTINUE.md).
**All data, 3D models, programs and research notes: [research/](../research/README.md).**

## Documents

| Document | What it answers | State |
|---|---|---|
| [CONTINUE.md](CONTINUE.md) | How another researcher can take this over: what is known, what is open, how to set up and extend it | 27 Dec 2026, grows |
| [research.md](research.md) | How our numbers compare with 25 published sources, and which claims hold | published |
| [web_demo_notes.md](web_demo_notes.md) | Questions, reasons and ideas for the team behind the twin | published |
| [The tracker: USE.md](../awa_twin_apps/web_demo/shared/live/USE.md) | How to run our small tracker from a web page, and what it leaves out | published |
| [The tracker: REVIEWS.md](../awa_twin_apps/web_demo/shared/live/REVIEWS.md) | Faults that reviews found in the tracker, repaired and still open | published |
| [The website: README](../awa_twin_apps/web_demo/README.md) | How the pages are made and which runs they show | published |
| [Findings](../research/notes/findings.md) | What we found, by topic, each with its number, how sure it is, the table and the page | published |
| [How accurate is it?](../research/notes/accuracy.md) | Pocketbeam beside formulas, RF-Track and Impact-T; convergence, noise, computing time; how to repeat it | 8 of 19 runs by charge and 113 of 212 for convergence and noise; the rest is not computed |
| [Learnings](../research/notes/learnings.md), [physics](../research/notes/physics.md) | How we worked and what went wrong; what rules this beam, after a textbook | published |
| [Settings](../research/settings/README.md) | The best settings as files to load, with what each program says | simulated, not measured |
| [Tried and dropped](../research/notes/tried-and-dropped.md), [open questions](../research/notes/open-questions.md), [how it was made](../research/notes/how-it-was-made.md) | What not to repeat, what to do next | published |
| [The narrowest beams found](results.md) | What to set for a small beam, for five charges | computed with two programs, not measured |
| [The report](report/README.md) | Method, checks and results as a paper | draft |
| [What could be changed on the machine](better-machine.md) | Materials and engineering, with sources | simulated, not measured |
| [The recipe for a reference run](../research/notes/reference-recipe.md) | Which numerics an RF-Track run needs | published, one point open |
| [The beamline in 3D](../research/3d/README.md) | The models, how to open and build them, what is guessed | published |
| Verification of the tracker, converged | Whether emittance and Twiss parameters are within 1 percent | open |

Written by RadiaSoft, and the base of all this:
[README](../README.md), [the lattice and its sources](../lattices/README.md), [the fits](../awa_twin_apps/fits/README.md),
[what the data has wrong or leaves out](../awa_twin_apps/hints.yaml), [the twin's viewer](../awa_twin_apps/twin_viewer/README.md),
[comparing codes](../awa_twin_apps/codes/README.md).

## Programs

| Program | What it does | Needs |
|---|---|---|
| [`twin.py`](../awa_twin_apps/twin.py) (RadiaSoft) | **The reference.** The beamline in RF-Track, 63 knobs | Python, RF-Track 2.7.3 |
| [`web_demo/shared/live/rust/`](../awa_twin_apps/web_demo/shared/live/rust) | Our small tracker, written from the physics | Rust |
| [`web_demo/shared/live/live.js`](../awa_twin_apps/web_demo/shared/live/live.js) | The same tracker in a browser | nothing to install |
| [`web_demo/shared/live/python/fast_twin.py`](../awa_twin_apps/web_demo/shared/live/python/fast_twin.py) | The same tracker from Python, one setting or thousands | numpy, the Rust build |
| `awa-web-demo-runs` ([runs.py](../awa_twin_apps/web_demo/runs.py)) | The stored RF-Track runs of the website | RF-Track |
| `awa-web-demo-export` ([export.py](../awa_twin_apps/web_demo/export.py)) | Writes the website as plain files | the stored runs |
| [Search, sampling, emulator, RF-Track runs](../research/programs/README.md) | What made the data | numpy; Rust or RF-Track |
| [`make.py`](../research/scripts/make.py) | One command for each figure and table of the findings | numpy, matplotlib |
| [Tests](../tests) | `web_demo_test.py`, `web_demo_live_test.py` for our part, the rest for the twin | pykern |

## Data

| Data | What it holds | Where |
|---|---|---|
| Stored runs of the website | 875 settings of 4 knobs, RF-Track, 2,000 macroparticles, seed 5489; the same grid with 10,000 | [numbers](../research/data/README.md), [particles](../research/data/RELEASE-FILES.md); `awa-web-demo-runs` makes them again, about 15 minutes on 20 threads |
| Knobs with units, meaning and the page's ranges | 63 entries | [knobs.json](../awa_twin_apps/web_demo/shared/live/python/knobs.json) |
| Published values with their sources | tables | [research.md](research.md) |
| The machine state everything starts from | solenoid currents of 19 November 2026 | [state_2026-11-19.yaml](../lattices/state_2026-11-19.yaml) |
| About 48,000 runs of the search, the ranking and the emulator | settings and beam numbers of each run | [research/data](../research/data/README.md) |
| 860 RF-Track runs: laser, gun and solenoids; numerics; knob by knob | the same | [research/data](../research/data/README.md) |
| The trained emulator | a first version with its test | [research/data](../research/data/README.md#the-emulator) |
| AWA's measurements | camera pictures and logged settings | **we do not have them**; ask the laboratory. Two older sets are public: [`fetch_measurements.py`](../research/scripts/fetch_measurements.py) |

## Words used the same way everywhere

- **Knob**: one setting of the twin. 63 exist; the one of the side branch (`EEX_D1_P_MeV`) does nothing on the six screens used here.
- **Macroparticle**: one computed particle that stands for millions of electrons.
- **Emittance**: normalized, rms, all particles that arrive, `sqrt(<x²><p²> - <x p>²)` with `p = p_x / (m c)`, in mm mrad.
- **Size**: rms of all particles that arrive, in mm.
