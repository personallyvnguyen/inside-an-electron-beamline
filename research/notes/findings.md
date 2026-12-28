# What we found, and how sure it is

One list, by topic. **Simulated, not measured, not peer reviewed. We have not tried these settings on the machine.** Each finding has its number, how sure it is, the table that holds it and the page that shows it.
Pocketbeam is our own small tracker. How we worked and what went wrong: [learnings](learnings.md). What is still open: [open questions](open-questions.md).

[The settings for 1 nC and 50 nC](#the-settings-for-1-nc-and-50-nc) · [When laser and machine are not perfect](#when-laser-and-machine-are-not-perfect) · [Small spots and narrow tubes](#small-spots-and-narrow-tubes) · [Searching](#searching) · [Rules that hold beyond one setting](#rules-that-hold-beyond-one-setting) · [How far the programs differ](#how-far-the-programs-differ) · [How finely one must compute](#how-finely-one-must-compute) · [Beside real measurements](#beside-real-measurements) · [Changing the machine](#changing-the-machine) · [The trained model](#the-trained-model)

## The settings for 1 nC and 50 nC

The charges the machine mostly runs, as somebody who works at the machine told us. All six linac cavities on.

| Finding | How sure | Data | Page |
|---|---|---|---|
| **1 nC: an emittance of 1.40 mm mrad** (RF-Track; 1.46 in Pocketbeam) on the last screen, with a flash of 6 ps and SolM at 440 A. RF-Track loses 0.07 percent of the electrons, all at the cathode. | two programs; straight machine, even laser spot | [twiss](../data/sections/two_programs_twiss.csv), [setting](../settings/least-emittance-1nC-6ps.yaml) | [results](https://pocketbeam.pages.dev/results/#best-1nC-6ps) |
| A flash of 12 ps brings 1 nC to 0.93 (RF-Track) and 1.00 mm mrad (Pocketbeam). | two programs; SolM above the current its field map is made for | [setting](../settings/least-emittance-1nC-12ps.yaml) | [results](https://pocketbeam.pages.dev/results/) |
| **50 nC: about 20 mm mrad, not settled.** 6 ps: RF-Track 21.9, Pocketbeam 19.1. 12 ps: 19.5 and 17.1, but 29.8 in RF-Track on a finer grid. | open: grid and particles do not suffice yet | [twiss](../data/sections/two_programs_twiss.csv) | [results](https://pocketbeam.pages.dev/results/) |
| 50 nC needs a wider laser spot than the start setting's: from 1.875 mm rms only 26.9 nC leave the cathode, from 3 mm all 50. | Pocketbeam; agrees with the simple limit, field times area | [charge](../data/sections/charge_that_leaves.csv) | [results](https://pocketbeam.pages.dev/results/) |
| With all cavities on at crest the model gives 62.6 MeV; we were told about 65. Fields 3.9 percent higher would explain it. | two programs agree; the 65 is a spoken number | [energy](../data/sections/energy.csv) | [report](https://pocketbeam.pages.dev/report/) |
| **A section must be judged by the next screen.** At 50 nC a beam made as good as possible at YAG1 loses 39 to 60 percent of its electrons on the way to YAG7. | Pocketbeam, six searches | [sections](../data/sections/sections.csv) | [finding-the-best](https://pocketbeam.pages.dev/finding-the-best/#sections) |
| Gun to YAG4 as one section, then the four magnets, does as well as all 13 knobs at once: 1.13 against 1.07 mm mrad at 1 nC, 16.7 against 16.8 at 50 nC. | Pocketbeam, three repeats each; the repeats overlap | [sections](../data/sections/sections.csv) | [finding-the-best](https://pocketbeam.pages.dev/finding-the-best/#sections) |

![Judging a section by its own screen](../figures/sections.png)

## When laser and machine are not perfect

Settings not set again for each case; no wakefields.

| Finding | How sure | Data | Page |
|---|---|---|---|
| **An even laser spot matters more than 0.3 mm of alignment.** A spot 20 percent patchy raises the emittance by 70 percent at 1 nC and 104 at 50 nC; every part off by 0.3 mm rms and tilted by 0.1 mrad raises it by 0.6 and 6.8. | Pocketbeam, 12 draws and 100 machines; RF-Track agrees on the uneven spots at 1 nC | [beams](../data/imperfect/starting_beams.csv.gz), [machines](../data/imperfect/crooked_machines.csv.gz) | [not-perfect](https://pocketbeam.pages.dev/not-perfect/) |
| **For crooked machines the two programs disagree, and it is open which is right.** In ten machines at 1 nC, parts off by 0.3 mm rms, RF-Track loses 1.5 to 14.5 percent of the electrons before the first screen, more the further the laser spot is off centre; Pocketbeam loses none. The spot lands at the same place within 0.2 mm. | RF-Track and Pocketbeam, 10,000 macroparticles, the same start electrons; being checked | [table](../data/imperfect/rftrack_crooked.csv) | [If not perfect](https://pocketbeam.pages.dev/not-perfect/) |
| A Gaussian spot of the same rms size gives 471 percent more emittance at 1 nC, 99 at 50 nC and loses 18 percent there; cut at one sigma it costs only 7 percent at 1 nC. | Pocketbeam | [beams](../data/imperfect/starting_beams.csv.gz) | [not-perfect](https://pocketbeam.pages.dev/not-perfect/) |
| The direction in which electrons leave (0.2 to 1 eV) changes the emittance by -3 to +9 percent at 1 nC, a spot 1 mm off centre by +3. | Pocketbeam | [beams](../data/imperfect/starting_beams.csv.gz) | [not-perfect](https://pocketbeam.pages.dev/not-perfect/) |
| With every part off by 1 mm rms and tilted by 0.5 mrad, 91 of 100 machines bring 1 nC to YAG7 and 32 bring 50 nC. Steering, as people do it, makes that 100 and 97, with 27 shots. | Pocketbeam, one spot seen at a time; the pipe is assumed | [mending](../data/imperfect/mending.csv.gz) | [not-perfect](https://pocketbeam.pages.dev/not-perfect/) |
| **A four-pole scan finds the emittance within 4 percent on average at 1 nC**, with the push between electrons in the fit or without it. At 100 pC single scans scatter by 19 to 24 percent, because the spot is small against its error. | Pocketbeam, 60 scans with errors | [fits](../data/imperfect/quadrupole_fits.csv) | [not-perfect](https://pocketbeam.pages.dev/not-perfect/) |
| At 50 nC such a scan finds nothing: the textbook's formula gives no beam in 60 of 60 scans, the fit with the push 0.08 times the true emittance. | Pocketbeam | [fits](../data/imperfect/quadrupole_fits.csv) | [not-perfect](https://pocketbeam.pages.dev/not-perfect/) |

![Uneven laser spots](../figures/beams.png)

![Crooked machines, mended step by step](../figures/crooked.png)

![What a four-pole scan finds](../figures/quadscan.png)

## Small spots and narrow tubes

| Finding | How sure | Data | Page |
|---|---|---|---|
| **The smallest spot on the last screen is about 0.02 mm at 2,000 pC**: 0.0147 mm in RF-Track, 0.0181 in Impact-T, 0.0193 in Pocketbeam, with 50,000 macroparticles. | three programs, the same start electrons; the number still falls with more particles | [runs](../data/three_programs/runs.csv), [setting](../settings/smallest-spot-2000pC.yaml) | [results](https://pocketbeam.pages.dev/results/#limit) |
| At 100 pC RF-Track gives 0.0044 mm, at 500 pC 0.0087 mm. At 1,000 pC no setting we found keeps enough electrons. | two programs | [RF-Track](../data/smallest_spot/rftrack.csv) | [results](https://pocketbeam.pages.dev/results/) |
| The four magnets decide whether it can be held: off by 0.1 percent they make 0.036 mm out of 0.019. Everything off by 1 percent costs little once the four magnets are set again (0.020). | Pocketbeam, 24 draws | [tolerance](../data/smallest_spot/tolerance.csv) | [results](https://pocketbeam.pages.dev/results/) |
| For that one beam no four magnets get below 0.020 mm if the push between electrons is left out; the best found is 0.021. With the push the proven floor is only 0.004, if the push does not lower a slice's own emittance. | proven for one beam under the assumptions named; nothing is proven over all settings | [floors](../data/smallest_spot/floors.csv) | [results](https://pocketbeam.pages.dev/results/#limit) |
| 95 of 100 electrons pass a tube of 0.3 m with a radius of 0.24 mm at 2,000 pC and 0.29 at 3,000. With the four magnets alone it is 0.59 mm at 2,000 pC, and the spot at YAG7 0.074 mm. | RF-Track, 300 emission steps; Pocketbeam agrees within 6 percent; the tube's place is assumed | [runs](../data/goals/rftrack_runs.csv.gz) | [results](https://pocketbeam.pages.dev/results/) |
| A separate study in RF-Track turned only laser, gun and solenoids at 2,000 pC: a 4D emittance of 2.6 mm mrad at YAG4 and, at other settings, 0.27 mm at YAG5. | RF-Track with 10 emission steps: to be repeated with more; several lie at the edge of the range | [source](../tables/source.csv) | [results](https://pocketbeam.pages.dev/results/) |

![The smallest spots in three programs](../figures/smallest.png)

![Errors of the four magnets](../figures/tolerance.png)

![Order against size, laser, gun and solenoids alone](../figures/source.png)

## Searching

| Finding | How sure | Data | Page |
|---|---|---|---|
| **One setting in 250 keeps its electrons, one in 1,900 gives a spot under 1 mm, one in 230,000 under 0.3 mm and one in 2.6 billion under 0.1 mm**, if 61 knobs are drawn evenly at 2,000 pC. With a centred beam it is one in 47 for 1 mm. | Pocketbeam: 10 million counted by the quick model, 1,250 checked; the last number may be 2 to 3 times off | [shares](../data/distribution/shares.csv) | [finding-the-best](https://pocketbeam.pages.dev/finding-the-best/) |
| There are about 10^120 combinations of the 62 settings that a measurement could tell apart, so no computer can try them all. | a rough count | [combinations](../data/smallest_spot/combinations.csv) | [finding-the-best](https://pocketbeam.pages.dev/finding-the-best/) |
| **A quick model first saves runs.** After 40 runs our ladder has 1.29 mm mrad (1 nC, eight knobs), Xopt's Bayesian search 1.61, CMA-ES 1.68. After 120 runs it is 1.23, and Nelder-Mead has 1.32. | Pocketbeam, three repeats: a lead for few runs, none proven for many | [race](../data/search_race/xopt_race.csv) | [finding-the-best](https://pocketbeam.pages.dev/finding-the-best/#race) |
| Bayesian search thinks for about 5 seconds a step. That pays when a run takes minutes or is a shot at the machine, not around a tracker that needs 0.1 to 0.2 seconds. | timed on one thread of a Linux machine | [race](../data/search_race/xopt_race.csv), [parallel](../data/sections/parallel.csv) | [finding-the-best](https://pocketbeam.pages.dev/finding-the-best/#race) |

![One setting in how many is good](../figures/distribution.png)

![Eight searches on one problem](../figures/race.png)

## Rules that hold beyond one setting

| Finding | How sure | Data | Page |
|---|---|---|---|
| Doubling the charge raises the best SolM current by 24 A; a laser spot 10 percent wider lowers it by 7 A, 10 percent more gun power raises it by 23 A. | Pocketbeam, judged on settings held out (middle error 4.5 A) and on RF-Track | [scans](../data/rules/solenoid_scans.csv.gz), [values](../data/values/rules.json) | [what-we-learned](https://pocketbeam.pages.dev/what-we-learned/) |
| Two sizes at YAG1, about 60 and 30 A below the best current and extended in a straight line to zero, give the best current within 1 A in the middle case. | Pocketbeam, 125 settings, no reading errors | [values](../data/values/rules.json) | [what-we-learned](https://pocketbeam.pages.dev/what-we-learned/) |
| If spot and flash grow with the cube root of the charge, the best current stays: it moves by at most 2.6 A while the charge changes 6.3 times. | Pocketbeam | [values](../data/values/rules.json) | [what-we-learned](https://pocketbeam.pages.dev/what-we-learned/) |
| Few of the 63 knobs decide most. Alone, the strongest changes the size at YAG7 up to 25 times; with all turned at once the gun's phase alone explains 25 percent of the emittance's variance at YAG4, and most of a knob's effect on the size comes from acting together with others. | likely; the shares come from a trained model | [knobs](../tables/knobs.csv), [shares](../tables/shares.csv) | [table](https://pocketbeam.pages.dev/table/) |
| More charge needs a stronger solenoid: the smallest size at YAG4 lies near 399 A at 100 pC and at 490 A or more at 3,000 pC. | RF-Track | [solenoid](../tables/solenoid.csv) | [what-we-learned](https://pocketbeam.pages.dev/what-we-learned/) |

![The best SolM current](../figures/rules.png)

![The ten strongest knobs](../figures/knobs.png)

![Shares of the variance, all knobs together](../figures/shares.png)

![SolM and charge](../figures/solenoid.png)

## How far the programs differ

The same electrons and fields in all; agreement speaks for the programs, not for the machine.

| Finding | How sure | Data | Page |
|---|---|---|---|
| Without the push between electrons Impact-T and RF-Track agree within 0.09 percent in size on every screen; Pocketbeam is up to 2.4 percent off, most near the waist. | two independent programs, and ours | [runs](../data/three_programs/runs.csv) | [report](https://pocketbeam.pages.dev/report/#third) |
| **With the push, at the start setting, Impact-T's beam is 2.8 to 3.1 percent smaller than RF-Track's and 0.3 to 0.7 percent smaller than Pocketbeam's.** The difference arises close to the cathode; why is still being checked. | three programs | [runs](../data/three_programs/runs.csv) | [report](https://pocketbeam.pages.dev/report/#third) |
| Over 131 settings, one knob moved at a time, Pocketbeam's size at YAG7 is 2.9 percent from RF-Track's in the middle and 4.2 at worst, its emittance 0.8 and 6.4 percent. The size differs nearly the same everywhere, so comparisons of settings are not disturbed. | two programs, 10,000 macroparticles, 32x32x64 in both | [differences](../data/two_programs/how_far_apart.csv) | [how-it-computes](https://pocketbeam.pages.dev/how-it-computes/) |
| **Pocketbeam's beam at YAG7 is 2.8 percent smaller than RF-Track's on average over 130 settings**, standard deviation 0.5; its emittance 1.0 percent smaller, standard deviation 0.9. | two programs, 10,000 macroparticles, 32x32x64 in both; which is right is open | [summary](../data/accuracy/settings_130_summary.csv), [note](accuracy.md) | [accuracy](https://pocketbeam.pages.dev/accuracy/) |
| Single parts match exact formulas: magnets and cavity within 0.022 percent, the push of a charged ball within 0.72 on 32 grid cells and 4.0 on 16. | Pocketbeam against formulas | [formulas](../data/accuracy/formulas.csv) | [accuracy](https://pocketbeam.pages.dev/accuracy/) |
| **With the laser spot off centre the programs part.** 1 nC, 0.5 mm rms: RF-Track loses 8 percent of the electrons at 0.5 mm and 25 at 1 mm, Pocketbeam none. In ten crooked machines RF-Track loses 1.5 to 14.5 percent. | open: the reason is being checked | [runs](../data/accuracy/disagree.csv) | [accuracy](https://pocketbeam.pages.dev/accuracy/) |

![Three programs](../figures/three.png)

![131 settings in two programs](../figures/pairs.png)

## How finely one must compute

| Finding | How sure | Data | Page |
|---|---|---|---|
| At 50 nC 2,000 macroparticles on 16x16x32 give an emittance 11 percent too low at YAG1 against 100,000 on 64x64x128, and lose none of the 0.4 percent that are lost. At 1 nC they give one 31 percent too high at YAG7. At 50 nC 10,000 on 32x32x64 come within 3 percent at every screen. | Pocketbeam at one setting | [numerics](../data/sections/numerics.csv) | [report](https://pocketbeam.pages.dev/report/) |
| At 2,000 pC and SolM 440 A, the most sensitive setting we found, RF-Track gives 4.30 mm mrad with 2,000 macroparticles on the coarse grid, 3.69 with 10,000 and 3.55 with 50,000 on the finer one. | RF-Track; [the recipe](reference-recipe.md) | [numerics](../data/rftrack_numerics.csv.gz) | [how-it-computes](https://pocketbeam.pages.dev/how-it-computes/) |
| Too few emission steps lose electrons by the calculation, not by physics: with a small laser spot (1 nC, 0.37 mm rms) 12 percent are gone with 30 steps, 1.9 with 100 and 0.2 with 300. | RF-Track; which of the last two is right is open | [numerics](../data/rftrack_numerics.csv.gz) | [how-it-computes](https://pocketbeam.pages.dev/how-it-computes/) |
| A finer grid with too few particles is worse, not better: the small spot is 0.0201 mm with 10,000 on 32x32x64, 0.0260 on 64x64x128, and 0.0197 there with 50,000. | Impact-T; Pocketbeam does the same | [runs](../data/three_programs/runs.csv) | [report](https://pocketbeam.pages.dev/report/#third) |
| Pocketbeam's usual run (10,000 macroparticles, 32x32x64) lies within 6.3 percent in emittance and 6.1 in size of its finest (200,000, 64x64x128, half the steps) at five settings. At 1 nC and 50 nC partly by luck: with 50,000 on the usual grid the emittance is 8 and 11 percent too small. | Pocketbeam; RF-Track's runs are still computing | [runs](../data/accuracy/convergence.csv), [note](accuracy.md) | [accuracy](https://pocketbeam.pages.dev/accuracy/) |
| 2,000 macroparticles on 32x32x64 give an emittance 33 to 91 percent too large at these five settings. | Pocketbeam | [runs](../data/accuracy/convergence.csv) | [accuracy](https://pocketbeam.pages.dev/accuracy/) |

![Particles and grid at 50 nC](../figures/numerics50.png)

![Particles and grid at 2 nC](../figures/numerics.png)

## Beside real measurements

Open data of 15 April 2021, made with the older gun; the laboratory has not confirmed our reading.

| Finding | How sure | Data | Page |
|---|---|---|---|
| Fitted to 51 settings, our beam's height is 9.5 percent off; at 37 settings the fit had not seen, the best single answer is 12.5 percent off. | one program, open data | [comparison](../data/measured_2021/how_far_from_the_measurement.csv) | [real-beam](https://pocketbeam.pages.dev/real-beam/) |
| **The real beam is less tidy: 23 mm mrad (21 to 25) are missing in ours.** Without them the spread of directions is 49 percent off, whatever the eight unknowns are. An uneven laser spot could make it; that is not shown. | the cause is unknown | [fit](../data/measured_2021/fit_answers.csv) | [real-beam](https://pocketbeam.pages.dev/real-beam/) |
| The scan settles the matching solenoid (99 to 105 A a control unit) but not the gun's phase (-22 to +7 degrees): strength, phase and flash hide each other. | our fit | [fit](../data/measured_2021/fit_answers.csv) | [real-beam](https://pocketbeam.pages.dev/real-beam/) |
| Sizes at one solenoid setting fix only 2 of 5 unknowns of the source; a scan of SolM from 320 to 510 A fixes them together. | RF-Track, 10 percent error on each size | [values](../data/values/source.json) | [report](https://pocketbeam.pages.dev/report/) |
| On another gun (APEX, Berkeley Lab) Pocketbeam and RF-Track agree within 1 percent at 100 pC; near the most that cathode can give, at 300 pC, our emittance is 15 percent lower. | which is nearer to the real gun is unknown | [second gun](../data/measured_2021/second_gun_apex.csv) | [real-beam](https://pocketbeam.pages.dev/real-beam/) |

![Beside the measurements of 2021](../figures/measured.png)

## Changing the machine

| Finding | How sure | Data | Page |
|---|---|---|---|
| At 2 nC, with laser, gun and solenoids searched each time: 1.97 mm mrad at YAG4 as the machine is, 1.69 with a flash of up to 20 ps, 1.84 with a cathode as cool as copper, 1.97 with a gun of 120 MV/m. | RF-Track, 300 emission steps, one run each | [runs](../data/improve/rftrack_runs.csv) | [better-machine](https://pocketbeam.pages.dev/better-machine/) |

![Changes of the machine](../figures/improve.png)

## The trained model

| Finding | How sure | Data | Page |
|---|---|---|---|
| Twice the training runs help a little: half of the sizes at YAG4 within 5.0 in place of 7.0 percent, 90 of 100 within 16 in place of 20; at YAG7 90 of 100 are still 44 percent off or less. Good for ranking knobs, not for a number. | against Pocketbeam, on runs it had not seen; the smaller one is published | [tests](../data/emulator_tests.csv) | [table](https://pocketbeam.pages.dev/table/) |

![The trained model](../figures/emulator_tests.png)

Make every figure again: `python3 research/scripts/make.py`. All final numbers in one table: [`values.csv`](../data/values/values.csv).
