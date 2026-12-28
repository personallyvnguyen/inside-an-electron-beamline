# Continue this work: a guide for researchers

As of 27 December 2026. For a physicist who has never seen this repository. Everything is **simulated, not measured**.
[README.md](README.md) is the index of all documents, data and programs; [research/](../research/README.md) holds the data, the 3D models and the notes.

## Where the work was left

Our work on this repository stopped on 27 December 2026. This page is for whoever goes on. Nothing is computing. Where a page says that
something is open, nobody is working on it now.

| Left unfinished | What is there | Where to go on |
|---|---|---|
| RF-Track beside Pocketbeam by charge | 8 of 19 runs | [accuracy.md](../research/notes/accuracy.md), [`rf5.py`](../research/programs/imperfect/rf5.py) |
| Convergence and noise of RF-Track | 113 of 212 runs | [`rftrack_runs.py`](../research/programs/accuracy/rftrack_runs.py) |
| Why RF-Track loses electrons when the laser spot is off centre | the numbers: 8 percent at 0.5 mm, 25 at 1 mm, Pocketbeam none | the same start electrons in a third program |
| Crooked machines after steering, in RF-Track | six machines at 1 nC | [`disagree.csv`](../research/data/accuracy/disagree.csv) |
| 50 nC | the two programs differ by 18 percent in emittance | finer runs in both |
| The tracker's own Rust tests | not run again after the speed changes of 26 and 27 December | `cargo test --release` in `awa_twin_apps/web_demo/shared/live/rust` |
| Trying a setting on the machine | not done by us | begin with [`least-emittance-1nC-6ps`](../research/settings/least-emittance-1nC-6ps.yaml) |

The last result: an emittance of about 5 mm mrad at YAG7 is reached at about 5.5 nC (RF-Track 4.84, Pocketbeam 5.00 mm mrad, 61.9 MeV, 99 percent
arrive in RF-Track): [the setting](../research/settings/emittance-5-at-5.5nC.yaml).

## The question

The Argonne Wakefield Accelerator's drive beamline sends bunches of up to several nanocoulomb from a photocathode gun
through up to six cavities to a row of screens. RadiaSoft's digital twin computes that beam with RF-Track. We ask:

1. Which of the twin's 63 settings really move the beam, and which act together?
2. Can a much faster program answer for all of them at once, and how wrong is it?
3. Which settings are best for a purpose, and would they survive on the real machine?

## What is there, in one picture

```mermaid
flowchart LR
  S[Settings: 63 knobs] --> R["RF-Track twin<br>(RadiaSoft): the reference<br>1 to 4 minutes a setting"]
  S --> F["Our small tracker (Rust)<br>about 1 second a setting,<br>also in a browser"]
  R -->|checks| F
  F -->|thousands of runs| M["Emulator, a trained model<br>(first version)"]
  R -->|corrects| M
  M --> A[Answer at once, then<br>replaced by the computed one]
```

## What is known, and how sure

| Statement | Evidence | How sure |
|---|---|---|
| The small tracker's beam sizes at the last screen are 2.9 percent smaller than RF-Track's in the middle, 4.2 percent at worst | 130 settings, one knob changed at a time, 10,000 macroparticles and a fine grid in both | good for size; why they differ is still open |
| Its beam position is within 0.32 mm and its energy within about 0.02 percent | 24 settings with up to 46 knobs changed, 2,000 macroparticles in both | good |
| Its emittance differs by 0.8 percent in the middle, 6.4 percent at worst | the same 130 settings | good at these settings; with 2,000 macroparticles and a coarse grid it is 2.8 and 22 percent |
| 2,000 macroparticles are a quick look only | at small spots they overstate emittance by 30 to 40 percent in our tracker | good; use 10,000 or more, and a 32 x 32 x 64 grid, for any emittance |
| Our tracker gives about 10 percent less emittance than published for the laboratory's older gun at 1 nC | 1.04 and 0.96 mm mrad against 1.16 and 1.08 ([research.md](research.md)), 50,000 macroparticles | fields rebuilt from a figure of the paper; one degree of gun phase changes the emittance by about 5 percent |
| The twin leaves out space charge after YAG4 | read in the code; a switch in our tracker puts it in | at 2 nC and strong focusing it changes sizes at the last screens noticeably |
| Few of the 63 knobs decide most, and mostly together with others | [findings, rules](../research/notes/findings.md#rules-that-hold-beyond-one-setting) | likely |
| With laser, gun, solenoids, phases and four magnets changed, the simulated spot at YAG7 is about 0.02 mm rms at 2 nC (RF-Track 0.0147, Impact-T 0.0181, Pocketbeam 0.0193 mm with 50,000 macroparticles) | [results.md](results.md), three programs, the same start electrons | about 0.02 mm, not the third digit; magnets off by 0.1 percent typically give 0.036 mm; we have not tried it on the machine |
| At 1 nC the best setting found gives an emittance of about 1.4 mm mrad at YAG7, at 62.2 MeV, with all six cavities on | [results.md](results.md): RF-Track 1.40, Pocketbeam 1.46 mm mrad, 10,000 macroparticles | two programs, a straight machine and an assumed pipe; not measured by us |
| At 50 nC it is about 20 mm mrad, not settled | RF-Track 21.9, Pocketbeam 19.1 mm mrad, 6 ps pulse | open: RF-Track's spot is about 45 percent larger, and a finer grid still changes its result |
| Without the electrons' push, Impact-T and RF-Track agree within 0.04 percent in size; with it RF-Track's beam is about 3 percent larger at the start settings | [the report](https://pocketbeam.pages.dev/report/#third), the same start electrons in three programs | the difference arises close to the cathode; the reason is still open |
| Judging the first section by YAG1 alone misleads: 39 to 60 percent of a 50 nC beam are lost later | three searches with Pocketbeam ([the search](https://pocketbeam.pages.dev/finding-the-best/#sections)) | our program alone |
| An uneven laser spot costs far more than parts that are 0.3 mm off: +70 against +0.6 percent emittance at 1 nC, +104 against +7 at 50 nC (spot 20 percent uneven) | [the page](https://pocketbeam.pages.dev/not-perfect/): 12 draws of each starting beam, 100 random machines | our program alone, no wakefields; RF-Track agrees within 2 to 8 percent for four starting beams at 1 nC |
| An uneven laser spot could explain the 23 mm mrad that are missing beside the beam of 2021 | it adds 7 to 26 mm mrad in our simulation of that day | a possible cause, not shown; the heights then fit less well |
| With only four magnets changed, the simulated spot at YAG7 is 0.074 mm rms at 2 nC | [findings, small spots](../research/notes/findings.md#small-spots-and-narrow-tubes), RF-Track with 300 emission steps | two programs agree within 2 percent; we have not tried it on the machine |
| The emulator is within 7 percent for the size at YAG4 in half of 1,672 unseen runs, 24 percent in 90 of 100 | [findings, the trained model](../research/notes/findings.md#the-trained-model) | good for ranking, not for a number |

All of it, 47 findings by topic, each with its number and its table: [findings](../research/notes/findings.md). How we worked, and ten mistakes with how each was found: [learnings](../research/notes/learnings.md). What rules this beam: [physics](../research/notes/physics.md).

## What was tried and did not work

- **Building RF-Track for the browser.** Only compiled packages are public and its licence does not allow it. Hence Pocketbeam, our own tracker.
- **Few RF-Track runs as training data.** About 200 runs over six settings gave typical errors of 10 to 20 percent on runs
  the model had not seen. Many cheap runs of the small tracker work better; a correction from few expensive ones is the next step.
- **A step of 2 mm through the gun's field map.** The map has a sharp feature near 99 mm from the cathode, and emittance jumped
  by several percent with the number of macroparticles until the kick was taken from the field's difference over the step.
- **Trusting signs.** Vertical steering had the wrong sign until every knob was compared with RF-Track one at a time. Do that after every change.

More of this: [tried and dropped](../research/notes/tried-and-dropped.md).

## Open questions, the most useful first

1. **Does the real beam agree?** The project's notes say that measured spots are larger than the twin's. Beside [open measurements of 2021](https://pocketbeam.pages.dev/real-beam/), made with the older gun, our beam heights are 12.5 percent off at settings the fit had not seen, and the real beam's directions spread more than in either program.
2. Why is our emittance about 10 percent lower than the published one at 1 nC? The same case in RF-Track with 50,000 or more macroparticles would tell whose fault it is.
3. Is RF-Track's own emittance converged at its usual steps? Its answer sets how good any copy of it can be.
4. **50 nC:** RF-Track with more macroparticles and finer grids until nothing changes, and a search with RF-Track itself.
5. **Energy:** with all cavities on the model gives 62.6 MeV, and we were told about 65. An energy measured at YAG1 would tell whether the gun's field or the linacs' is too low.
6. **Wakefields** are not in the model. They matter most at 50 nC.
7. The pipe's true radii. And why RF-Track loses electrons in crooked machines, and when the laser spot is off centre, that
   Pocketbeam keeps ([numbers](../research/notes/accuracy.md#6-where-the-programs-do-not-agree)); open.
8. **A picture of the real laser spot** at the cathode. The largest losses in emittance we found come from uneven spots, and one could explain the beam of 2021.
9. **A quadrupole scan at 50 nC** that can be fitted: both our fits fail there.
10. The project's own questions: the gun's phase or its field, the linac solenoids' factor of 2.7, the charge's factor of 1.8
   ([hints.yaml](../awa_twin_apps/hints.yaml), and [our notes](web_demo_notes.md)). Answered since: no field is left when the magnets are set to zero.
11. What does space charge after YAG4 change once a second code has checked it?
12. The tracker's open findings in [REVIEWS.md](../awa_twin_apps/web_demo/shared/live/REVIEWS.md).

More, with what each needs and where to start: [open questions](../research/notes/open-questions.md).

## Data and 3D models

| What | Where |
|---|---|
| About 100,000 runs as tables: settings, sizes, emittances at every screen, study by study | [research/data](../research/data/README.md) |
| All final numbers, each with unit, program, numerics, error and table | [values.csv](../research/data/values/values.csv) |
| How accurate it is: against formulas, RF-Track and Impact-T, by charge, and how finely one must compute | [accuracy.md](../research/notes/accuracy.md) |
| The best settings as files to load | [research/settings](../research/settings/README.md) |
| Each figure and table again with one command | [make.py](../research/scripts/make.py) |
| The programs behind them, a folder for each study: searches, sections, crooked machines, emulator, RF-Track, Impact-T | [research/programs](../research/programs/README.md) |
| The machine and its pieces in 3D, how to open and rebuild them | [research/3d](../research/3d/README.md) |
| Which numerics an RF-Track run needs | [the recipe](../research/notes/reference-recipe.md) |

## Set it up

The commands for the small tracker were run once in an empty folder on Linux (27 December 2026, Python 3.12, Rust 1.99): the tests passed, and
the last command gave an rms size of 2.494 mm at YAG1. The commands for RF-Track and the website were not repeated in that test.

**The small tracker, about 2 minutes** (Linux or macOS, [Rust](https://rustup.rs), Python 3.10 or newer):

```bash
git clone -b website https://github.com/personallyvnguyen/inside-an-electron-beamline.git
cd inside-an-electron-beamline
python3 -m venv .venv && .venv/bin/pip install numpy
(cd awa_twin_apps/web_demo/shared/live/rust && cargo test --release && cargo build --release)
PYTHONPATH=awa_twin_apps/web_demo/shared/live/python .venv/bin/python -c "
import fast_twin
b = fast_twin.run({'SolM_current': 412.5, 'charge_pC': 1000}, particles=10000)
print(b['stats']['YAG1'])"
```

**The reference, RF-Track:** `.venv/bin/pip install -e '.[twin]'`, then `awa_twin_apps.twin.Twin`. It needs RF-Track 2.7.3; the project
found that newer versions fail. **The website:** see [the overview](../.github/README.md#run-the-website-yourself).

## How to add something

**A knob of the tracker.** Add a line to `knobs!` in [`knobs.rs`](../awa_twin_apps/web_demo/shared/live/rust/src/knobs.rs), in the twin's order and
with its name and start value. Use it in [`line.rs`](../awa_twin_apps/web_demo/shared/live/rust/src/line.rs) (fields and magnets) or
[`bunch.rs`](../awa_twin_apps/web_demo/shared/live/rust/src/bunch.rs) (the start). Add it to `KNOBS` in `live.js` and to `python/knobs.json`, run
`build.sh`, then compare it with RF-Track at two values, all screens, sign included.

**A screen.** `SCREENS` in `line.rs` holds name and distance from the cathode. The number of screens is also written in
`fast_twin.py` and `live.js`.

**Another accelerator.** General: particles, space charge, solenoids, standing-wave cavities, quadrupoles, steering magnets.
Special to this line: positions, field maps (`make_maps.py` packs them from `lattices/`), start values and the start bunch. Today
they are constants in the source; a text format for a beamline does not exist yet. Not covered: rings, protons, bending magnets,
wakefields, synchrotron radiation.

**Measured data.** Turn logged readings into twin knobs with [`pv_map.settings()`](../awa_twin_apps/pv_map.py); it applies the project's
factors and signs. Then compare the same quantity: the project's `image_stats()` takes a window of 4 rms sizes, our numbers take
all particles. Start with position and charge, then size, and emittance last. Say which steps were left out and why.

## Where the tracker ends

- It has no branch to EYG1 and no 3D field map of the gun. A particle counts as lost 60 mm from the axis, as in the twin. The real pipe is narrower, so the tracker loses too few.
- Its cavity fields are fitted to 20 mm from the axis and used beyond that. Do not trust beams that far out.
- Space charge after YAG4 is off unless switched on, as in the twin.
- The same setting always gives the same bunch (a quasi-random sequence), so noise does not show by repeating a run. Change the number of macroparticles instead.
- Do not publish a number from it alone. Run the twin at that setting.

## Whom to credit

The twin, its lattice, its fits and its viewer are **RadiaSoft's** work (Apache 2.0), on data and lattices of the **Argonne Wakefield
Accelerator** group. RF-Track is by A. Latina, CERN. The tracker, the website and the studies were added from outside, with the help of
Claude, by somebody who is learning. Papers used are listed in [research.md](research.md#sources).

## Report a mistake

[Open an issue](https://github.com/personallyvnguyen/inside-an-electron-beamline/issues) with the page or file, the setting, what you expected and why.
A correction from someone who knows the machine goes before anything else.
