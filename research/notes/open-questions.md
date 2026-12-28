# Open questions

The most useful first. [The page "What next"](https://pocketbeam.pages.dev/next/) explains several of them for everybody.

| Question | What it needs | Start here |
|---|---|---|
| Does the real beam agree? Measured spots are larger than the twin's; beside data of 2021 ours is [less untidy by about 23 mm mrad](https://pocketbeam.pages.dev/real-beam/) | somebody with measurements: a scan of a four-pole magnet with a screen behind it, at 1 nC, beside the simulation | [compare your own measurement](https://pocketbeam.pages.dev/compare/), [`quadrupole_fits.csv`](../data/imperfect/quadrupole_fits.csv) |
| What does the laser spot on the cathode look like? | one picture of it. An uneven spot is the most costly fault we found | [`spots.py`](../programs/imperfect/spots.py) |
| Why do the programs differ close to the cathode? | the same electrons in each program, and their fields compared; ask RF-Track's author | [`three_programs`](../data/three_programs/runs.csv) |
| What are the best settings at 50 nC? | RF-Track with more particles and finer grids until nothing changes, then a search with it | [`two_programs_twiss.csv`](../data/sections/two_programs_twiss.csv), [settings](../settings) |
| How does one measure an emittance at 50 nC? | a fit with the whole tracker inside, or slits | [`qscan.py`](../programs/imperfect/qscan.py) |
| How wide is the pipe? | a drawing. All our losses rest on 25 and 15 mm | [`crooked_machines.csv.gz`](../data/imperfect/crooked_machines.csv.gz) |
| Why does the model give 62.6 MeV and the machine about 65? | the energy measured at YAG1: 18.4 MeV there would mean the gun and the linacs, 18.1 the linacs alone; the model says 17.7 | [`energy.csv`](../data/sections/energy.csv) |
| What do wakefields do? | none are in any of our runs. They matter most at 50 nC and for a beam off centre | |
| Is there a small spot that is easier to hold? | a search that pays for the magnets' errors | [`tolerance.csv`](../data/smallest_spot/tolerance.csv), [`search.py`](../programs/smallest_spot/search.py) |
| How many electrons really leave the cathode at a small laser spot? | programs disagree by 2 of 100 and more | [the recipe](reference-recipe.md) |
| Do crooked machines look the same in RF-Track? | no: in ten machines at 1 nC RF-Track loses 1.5 to 14.5 percent of the electrons, Pocketbeam none, more the further the laser spot is off centre; the reason is open | [`rf5.py`](../programs/imperfect/rf5.py), [`disagree.csv`](../data/accuracy/disagree.csv), [accuracy](accuracy.md#6-where-the-programs-do-not-agree) |
| How good can the emulator get? | more training runs helped a little; next is a correction from some hundred finer ones | `sample_knobs.py --design train`, `emulator_train.py` |
| Does the tracker hold on another beamline? | tried on the older gun and on the APEX gun; next one with published results up to high charge | [`machines/`](../../awa_twin_apps/web_demo/shared/live/machines), [`second_gun_apex.csv`](../data/measured_2021/second_gun_apex.csv) |

## Answered since the first list

By somebody who works at the machine, on 27 December 2026. These are spoken answers, not measurements we have seen.

| Question | Answer |
|---|---|
| What counts? | an emittance as small as possible without losing beam, an energy as high as possible, and known Twiss parameters. A small spot alone is not the goal |
| Which charges? | 100 pC to 60 nC, mostly 1 nC and 50 nC |
| Which knobs do people turn? | solenoids, steering magnets and four-pole magnets. SolBF stays at 550 A; SolM comes first |
| In which order? | bring the beam to the end with the steering magnets, centre it in each magnet by scanning that magnet, then focus with the four-pole magnets; in short sections, each checked on its screen |
| Is a field left in the magnets at zero? | no |
| Is the factor of 2.7 on the linac solenoids real? | there is a normalization error that has to be taken into account |
| Which beam size is quoted? | about midway between edge and centre; for an evenly filled round spot that is the rms size |
| The gun's exact field? | not known |

By our own runs: settings forgive errors of the source but not of the four magnets (0.1 percent); there were better settings outside the first ranges; the push between electrons behind YAG4 matters at 1 nC and above.
