# Research: all our work and data on this beamline

What we computed about the drive beamline of the Argonne Wakefield Accelerator, with everything needed to check it or go on.
**Simulated, not measured, not peer reviewed, unofficial.** Made from outside by somebody who is learning, with the help of Claude, an AI.

![The beamline in 3D](3d/pictures/line.jpg)

## Where to look

| You are | Start with |
|---|---|
| curious | [the website](https://pocketbeam.pages.dev), then [the findings](notes/findings.md): 47, by topic, each with its number and how sure it is |
| at the machine, or simulating it | [settings to load](settings/README.md) for 1 nC and 50 nC, small spots and narrow tubes, with what each program says |
| a researcher who wants to go on | [Continue this work](../docs/CONTINUE.md), then [the open questions](notes/open-questions.md) |
| asking how far to trust it | [How accurate is it?](notes/accuracy.md): formulas, RF-Track, Impact-T, convergence, computing time |
| looking for data | [what each file holds](data/README.md); [all final numbers in one table](data/values/values.csv) |
| about to do something like this | [what we learned](notes/learnings.md), mistakes included, and [the physics](notes/physics.md) |
| looking for 3D models | [the beamline in 3D](3d/README.md) |
| about to run RF-Track on this line | [the recipe for a reference run](notes/reference-recipe.md) |
| working with the original twin | [notes for its team](../docs/web_demo_notes.md) |

## What is here

| Folder | What | Size |
|---|---|---|
| [`3d/`](3d/README.md) | the machine rebuilt after photographs, and its single pieces: pictures, how to open and build them, what is guessed | 1 MB, models beside the website |
| [`data/`](data/README.md) | about 100,000 runs as tables, thirteen studies in folders of their own, the final numbers, the trained emulator, times; [larger files](data/RELEASE-FILES.md) in a release | 30 MB |
| [`settings/`](settings/README.md) | the best settings as files to load, and a table of their results | |
| [`programs/`](programs/README.md) | what made the data, a folder for each study: sampling, searches, sections, uneven beams and crooked machines, emulator, RF-Track and Impact-T runs | |
| [`scripts/`](scripts) | `make.py`: one command for each figure and table; `fetch_measurements.py`: two public sets of real measurements | |
| [`figures/`](figures), [`tables/`](tables) | what `make.py` writes: 29 figures and 24 tables | 2 MB |
| [`notes/`](notes) | [findings](notes/findings.md), [accuracy](notes/accuracy.md), [learnings](notes/learnings.md), [physics](notes/physics.md), [tried and dropped](notes/tried-and-dropped.md), [open questions](notes/open-questions.md), [recipe](notes/reference-recipe.md), [how it was made](notes/how-it-was-made.md), [photographs](notes/photographs.md) | |

Elsewhere in this repository: [the report](../docs/report), [the narrowest beams found](../docs/results.md), [what could be changed on the machine](../docs/better-machine.md) with
[its calculations](../studies/better_machine), [comparison with published research](../docs/research.md), [the small tracker](../awa_twin_apps/web_demo/shared/live).

## Make every figure again

```bash
git clone -b website https://github.com/personallyvnguyen/inside-an-electron-beamline.git
cd inside-an-electron-beamline
python3 -m venv .venv && .venv/bin/pip install numpy matplotlib
.venv/bin/python research/scripts/make.py          # or some of them by name: search race smallest beams crooked three ...
```

## Licence and citing

Data, figures and pictures: [CC BY 4.0](../DATA-LICENSE). Programs: [Apache 2.0](../LICENSE). To cite: [CITATION.cff](../CITATION.cff). Checksums: [CHECKSUMS.sha256](CHECKSUMS.sha256).
Please credit RadiaSoft for the twin and A. Latina, CERN, for RF-Track.

Found a mistake? [Tell us](https://github.com/personallyvnguyen/inside-an-electron-beamline/issues), please.
