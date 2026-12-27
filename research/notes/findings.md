# What we found, and how sure it is

Simulated, not measured, not peer reviewed. Each finding names its data and the command that makes its figure again.

| Finding | How sure |
|---|---|
| [1. Few of the 63 knobs decide most](#1-few-of-the-63-knobs-decide-most) | likely; the ranking for knobs turned alone agrees between two programs |
| [2. The narrowest beams a search found](#2-the-narrowest-beams-a-search-found) | computed with two programs for five charges; not tried on the machine |
| [3. More charge needs a stronger solenoid](#3-more-charge-needs-a-stronger-solenoid) | computed with RF-Track |
| [4. 2,000 macroparticles are not enough for an emittance](#4-2000-macroparticles-are-not-enough-for-an-emittance) | computed with RF-Track |
| [5. Our small tracker follows RF-Track within a few percent](#5-our-small-tracker-follows-rf-track-within-a-few-percent) | 130 settings compared, both programs computing finely; the cause of a steady difference in size is being checked |
| [6. A small trained model finds the important knobs, not yet the numbers](#6-a-small-trained-model-finds-the-important-knobs-not-yet-the-numbers) | tested on 1,672 unseen runs |
| [7. Sizes at one setting leave the source open](#7-sizes-at-one-setting-leave-the-source-open) | likely |

Findings on single questions have pages of their own: [what we found](https://pocketbeam.pages.dev/results/),
[the report](https://pocketbeam.pages.dev/report/), [three ideas tried](https://pocketbeam.pages.dev/tried/),
[what could be changed on the machine](../../docs/better-machine.md), [comparison with published research](../../docs/research.md).

## 1. Few of the 63 knobs decide most

![Ten strongest knobs](../figures/knobs.png)

Each knob went alone through its range. At YAG7 the solenoids between the cavities, the matching solenoid SolM and the power of the gun change the
size most, up to 25 times. For the emittance at YAG4 it is SolM, SolL1, the gun's phase and the length of the laser pulse.

![Shares of the variance](../figures/shares.png)

With everything turned at once, most of a knob's effect on the size comes from acting **together** with others: tuning one knob at a time misses it.
For the emittance the gun's phase alone explains a quarter of the variance.

- Depends on the ranges, and some of these are our guess ([`knobs.csv`](../data/knobs.csv) says which).
- The second figure comes from the emulator, which is a first version; its three members agree on the order of the first ones.
- `python3 research/scripts/make.py knobs shares`

## 2. The narrowest beams a search found

![Best setting so far](../figures/search.png)

A search with our tracker tried 8,100 settings for each of four charges. The goal: the narrowest tube that 95 of 100 electrons fly through. The narrowest were run
again in RF-Track; [the table](../../docs/results.md) has both numbers.

A second search looked for the smallest spot on the last screen, YAG7. With 50,000 particles the same setting at 2,000 pC gives 0.0147 mm in RF-Track, 0.0181 mm in Impact-T and 0.0193 mm in Pocketbeam, so we say about 0.02 mm. At 2,000 pC RF-Track gives 0.0159 mm rms for its best setting,
with 10,000 macroparticles; 99.1 percent of the electrons arrive. With 50,000 it is 0.0147 mm, and 99.0 percent of the electrons arrive. Our tracker gives 0.0196 mm at the same
setting. Magnets off by 0.1 percent typically give 0.036 mm.

![Order against size](../figures/source.png)

A separate study in RF-Track itself turned only laser, gun and solenoids. At 2,000 pC it reached a 4D emittance of 2.6 mm mrad and,
at other settings, a size at YAG5 of about 0.3 mm.

- Several of them lie at the edge of the range that was searched, so narrower ones may exist.
- `python3 research/scripts/make.py search source`

## 3. More charge needs a stronger solenoid

![Solenoid scan](../figures/solenoid.png)

Electrons push each other apart, so a fuller bunch needs more focusing: the smallest size at YAG4 moves from about 400 A at 100 pC to about
490 A or more at 3,000 pC. `python3 research/scripts/make.py solenoid`

## 4. 2,000 macroparticles are not enough for an emittance

![Numerics](../figures/numerics.png)

The beam's size hardly changes with the number of computed particles, but the emittance does: 4.3 mm mrad with 2,000 on the coarse grid and 3.55 with 50,000
on the finer one, at the same setting. A bunch drawn at random needs far more particles than a quasi-random one. [The recipe](reference-recipe.md) says what to use.
`python3 research/scripts/make.py numerics`

## 5. Our small tracker follows RF-Track within a few percent

![Two programs](../figures/programs.png)

| 130 settings, 10,000 macroparticles and a fine grid in both, tracker of 27 December | Half of the settings below | 95 of 100 below | Worst |
|---|---|---|---|
| size at YAG7 | 2.9 % | 3.3 % | 4.2 % |
| emittance at YAG7 | 0.8 % | 3.6 % | 6.4 % |

With 2,000 macroparticles and the coarse grid our tracker is 5.9, 6.3 and 7.7 percent in size and 2.8, 7.1 and 22 percent in emittance from the same RF-Track runs.
The figure shows an older comparison, with our tracker of 26 December and few particles in both:

| 125 settings, 2,000 macroparticles in both | Half of the settings below | 95 of 100 below | Worst |
|---|---|---|---|
| size at YAG7 | 2.2 % | 2.4 % | 3.4 % |
| emittance at YAG4 | 0.9 % | 3.1 % | 5.7 % |

The difference in size is nearly the same everywhere, so it does not disturb a comparison of settings. How the electrons are pushed just in front of the
cathode is being checked, in both programs. At settings with a sharp focus or a small laser spot the differences are larger.
The version of the tracker used here needed 1.5 seconds on one thread where RF-Track needed 56 ([times](../data/times.csv)); today's is faster.
`python3 research/scripts/make.py programs times`

## 6. A small trained model finds the important knobs, not yet the numbers

![Emulator](../figures/emulator.png)

Three small neural networks learned the beam up to YAG4 from 4,096 runs; behind YAG4 the magnets are computed exactly. An answer takes milliseconds. Errors are still
large. When the three members disagree, the error is large too, so the model can say when it is unsure. At YAG7 one size in ten is off by more than 58 percent.
`python3 research/scripts/make.py emulator`

## 7. Sizes at one setting leave the source open

Charge, pulse length, gun power and solenoid strength change the sizes on all screens in nearly the same pattern. With 10 percent error on each size, one setting fixes only two
of five unknown values of the source. Scanning SolM fixes them together. The runs are the solenoid scans and single steps in `rftrack_source_study.csv.gz`; [the report](https://pocketbeam.pages.dev/report/) has the numbers.
