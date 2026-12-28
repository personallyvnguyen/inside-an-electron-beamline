# Data: what each file holds

Everything here was **computed, nothing was measured**. In most tables one row is one run of a simulation. The first tables below are from the start of the work, the [tables by study](#tables-by-study) from 27 December 2026. Licence: [CC BY 4.0](../../DATA-LICENSE).
All tables are plain CSV, most of them compressed:

```python
import pandas as pd
d = pd.read_csv("research/data/stored_grid.csv.gz")
d.plot.scatter("set.SolM_current", "YAG4.rms_x_mm")
```

## Which file

| File | Rows | Program | What was run | Made with |
|---|---|---|---|---|
| `stored_grid.csv.gz` | 6,125 | RF-Track | The grid behind the website: 7 currents of SolM, 5 charges, 3 gun phases (one with 2,000 macroparticles), 5 values each of DQ4 and DT8 | `awa-web-demo-runs` |
| `search_best_settings.csv.gz` | 36,900 | our tracker | Every setting tried in the search for the narrowest tube (500, 1,000, 2,000, 3,000 pC) and the lowest emittance (3,000 pC) | [`search_settings.py`](../programs/search_settings.py) |
| `rftrack_source_study.csv.gz` | 639 | RF-Track | Laser, gun and solenoids: a spread of settings, one knob at a time, solenoid scans, two rounds of proposals and winners | [`run_rftrack.py`](../programs/run_rftrack.py) |
| `rftrack_numerics.csv.gz` | 66 | RF-Track | The same few settings with other numerics: macroparticles, grid, steps, start bunch | `run_rftrack.py` |
| `rftrack_knob_by_knob.csv.gz` | 155 | RF-Track | One knob changed (131) and many knobs changed (24) | `run_rftrack.py` |
| `tracker_knob_by_knob.csv.gz` | 189 | our tracker | The same settings, to compare | [`sample_knobs.py`](../programs/sample_knobs.py) |
| `knobs_alone.csv.gz` | 1,768 | our tracker | Each of 63 knobs alone through its range, two charges, and again finer | `sample_knobs.py --design alone` |
| `knobs_together.csv.gz` | 2,560 | our tracker | All knobs at once, in groups in which one knob changes from row to row | `sample_knobs.py --design radial` |
| `emulator_training.csv.gz` | 6,416 | our tracker | What the emulator learns from (5,824), and 592 of these settings again, finer | `sample_knobs.py --design train` |
| `knob_shares.csv` | 3,720 | emulator | Share of each knob in the variance (Sobol indices), with the lowest and highest of three members | |
| `knobs.csv` | 63 | | Name, unit, start value and range of each knob, and where the range comes from | |
| `times.csv` | 9 | | Seconds a run took, with processor and threads | |
| `emulator/` | | | The trained emulator, see below | [`emulator_train.py`](../programs/emulator_train.py) |

The particles of the stored grid (each run's envelope and 1,800 or 2,000 macroparticles at every screen) are too large for the
repository: [release files](RELEASE-FILES.md). The runs of the engineering study are in
[`studies/better_machine/data`](../../studies/better_machine/data), the best settings in
[`results/cases.csv`](../../awa_twin_apps/web_demo/results/cases.csv).

## All final numbers in one place

[`values/values.csv`](values/values.csv) holds the final numbers of twelve studies, one a line; the same, study by study, as JSON beside it (`values/STUDY.json`).

| Column | Meaning |
|---|---|
| `id` | name of the number: study, then what it is |
| `value`, `unit` | a number, or a list as JSON when several belong together; the unit says in which order |
| `what` | one plain sentence |
| `program`, `version` | which simulation; for our own programs the day |
| `particles`, `grid`, `steps` | macroparticles, cells of the grid for the push between electrons, time steps |
| `error` | how far off it may be, or why we do not know |
| `file` | the table it comes from; empty where it comes from a run that is not stored here |

| Study | About |
|---|---|
| `smallest_spot` | the smallest spots on the last screen, floors, errors of the magnets |
| `distribution` | one setting in how many is good |
| `sections` | the 1 nC and 50 nC settings, search in sections, the race with Xopt, checks in RF-Track |
| `imperfect` | uneven laser spots, crooked machines and their mending, four-pole scans |
| `three_programs`, `two_programs` | Impact-T, RF-Track and Pocketbeam on the same settings; 131 settings in two of them |
| `goals` | narrow tubes and small spots with the magnets alone or with everything |
| `improve` | what changes of the machine would bring |
| `rules` | rules that hold beyond single settings |
| `measured_2021` | our fit of open measurements of 2021, and a second gun |
| `source`, `emulator` | what measured sizes say about the source; errors of the trained model |

"Pocketbeam" is our own small tracker, "the start setting" the one stored in [`lattices/state_2026-11-19.yaml`](../../lattices/state_2026-11-19.yaml).

## Tables by study

Made on 27 December 2026. Pocketbeam means our own tracker. Where nothing else is said: 2,000 macroparticles and a grid of 16x16x32 while searching ("coarse"), 10,000 and 32x32x64 for
the numbers to state ("fine"), the push between electrons on to the last screen, no wakefields. RF-Track is 2.7.3 with 0.05 mm steps (`rk2`).
`set.KNOB` and `SCREEN.*` are explained [below](#columns); only the other columns are listed here. `charge_pC` is the charge asked for, `seed` and `draw` count repeats with other random numbers.

### `smallest_spot/`: how small can the beam get on the last screen?

A pipe of 15 mm radius is assumed. A setting counts if at least 96.56 percent of the electrons arrive and only DQ4 to DQ7 are used, each with K1 up to 10.
The size is `sqrt((x² + y²)/2)` of the two rms sizes.

| File | Rows | What |
|---|---|---|
| `searches.csv.gz` | 8,072 | every setting tried by five kinds of search with Pocketbeam, coarse |
| `quick_starts.csv.gz` | 5,000 | the best places of the quick model, from which one search began; its small spots are 1.3 to 2.3 times too small |
| `rftrack.csv` | 15 | the best ones in RF-Track, with 10,000 and once 50,000 macroparticles |
| `rftrack_magnet_choices.csv` | 24 | other settings of the four magnets for RF-Track's beams, chosen to lose fewer electrons |
| `floors.csv` | 12 | what the four magnets cannot get below, beam by beam |
| `tolerance.csv` | 776 | the same settings with errors, 24 draws each |
| `combinations.csv` | 62 | how many values of each knob a measurement could tell apart |

| Column | Unit | Meaning |
|---|---|---|
| `method`, `run` | | the search and its how manieth try |
| `pipe_mm` | mm | radius of the pipe in the search; 13.5 leaves room against losses |
| `spot_mm`, `spot_x_mm`, `spot_y_mm` | mm | size at YAG7, both planes as one and apart; empty if nothing useful arrived |
| `cost` | mm | what the search made small: the size plus 5 mm times the part missing below 97 percent |
| `widest_rms_mm` | mm | largest rms size on the way |
| `quick_spot_mm` | mm | size in the quick model |
| `choice` | 1 | number of the magnet setting |
| `setting` | | our name of a setting: a search's letter, the charge, a number |
| `emission_steps`, `space_charge_step_mm`, `grid` | 1, mm | numerics in RF-Track |
| `magnets` | | the search's four magnets, or set again for RF-Track's own beam, or all ten magnets (which do not count) |
| `r50_mm`, `r95_mm` | mm | radius with 50 and 95 of 100 arriving electrons |
| `arriving` | 1 | part that reaches YAG7 |
| `counts`, `chosen` | 0, 1 | keeps the rule above; taken as the best choice |
| `found_spot_mm`, `found_without_push_mm` | mm | best found by Pocketbeam, fine, with and without the push between electrons |
| `floor_all_electrons_mm` | mm | follows from the emittance and the pipe's width at DQ7 when there is no push |
| `floor_by_slices_mm` | mm | the same slice by slice; holds with the push if the push does not lower a slice's own emittance |
| `proven_without_push_mm` | mm | no four magnets give less without the push (branch and bound); empty where the computer did not finish |
| `emittance_4d_mm_mrad`, `slice_emittance_mm_mrad` | mm mrad | of all electrons, and the mean of 24 slices, at YAG4 |
| `rms_at_YAG4_mm`, `energy_spread_kev`, `length_ps` | mm, keV, ps | the beam at YAG4 |
| `boxes` | 1 | regions of magnet settings looked at by branch and bound |
| `moved`, `error_percent`, `draw` | %, 1 | what was put off its value, by how much (rms; phases by a tenth of a degree or a degree), which draw |
| `emittance_mm_mrad`, `spot_finer_grid_mm` | mm mrad, mm | at the setting itself; its size with a grid twice as fine |
| `spot_magnets_set_again_mm` | mm | after the four magnets were set again |
| `knob`, `rank`, `low`, `high` | | setting, its place among the strongest, its range |
| `values_cautious`, `values_middle`, `values_upper` | 1 | values that can be told apart: by size and place at YAG7 at the less and at the more sensitive charge, and by everything on every screen |

### `distribution/`: one setting in how many is good?

Settings drawn evenly over their whole ranges, ten million for each of three ways, by the quick model; 3,607 of them again with the tracker, by which the counts were put right.

| File | Rows | What |
|---|---|---|
| `shares.csv` | 42 | the answer: the share of settings under each size, with its range |
| `counts.csv` | 383 | histograms of the quick model alone |
| `checked_settings.csv.gz` | 3,873 | settings computed with both, in 21 groups (strata) |
| `what_leads_there.csv` | 344 | where the good settings lie along each knob's range |

| Column | Unit | Meaning |
|---|---|---|
| `way` | | which knobs were drawn: 61 with steering, 33 with a centred beam, 62 with the charge |
| `goal`, `spot_under_mm` | mm | what a setting must reach at YAG7, with 97 percent of the electrons arriving |
| `share`, `low`, `high` | 1 | part of all settings, and its 95 percent range |
| `one_in`, `one_in_low`, `one_in_high` | 1 | the same as "one in so many"; empty if none was found |
| `share_quick_model_alone` | 1 | before it was put right |
| `drawn`, `checked`, `settings` | 1 | settings drawn, checked with the tracker, in this bin or group |
| `quantity`, `bin_from`, `bin_to` | | what is counted; edges of the bin. The first bin of the arriving part is from 0 to 5 percent, the last is all |
| `stratum` | | 0 to 13 by the quick model's size (from over 10 mm to under 0.05), 14 to 20 by the part it lost |
| `quick_arriving`, `quick_spot_mm` | 1, mm | the quick model's answer |
| `arriving`, `spot_mm` | 1, mm | the tracker's answer with `macroparticles` |
| `rank`, `information` | 1 | place among the knobs, and how much the good settings crowd in some part of the range (relative entropy) |
| `low`, `high` in `what_leads_there.csv` | | ends of the knob's range |
| `part_01` to `part_20` | 1 | the range in twenty parts: 1 means as many good settings as by chance, 2 twice as many |

### `search_race/`: which search needs the fewest runs?

| File | Rows | What |
|---|---|---|
| `spot_and_emittance_runs.csv.gz` | 8,088 | every run of our ladder (quick model first) and of CMA-ES, on Argonne's line and on a made-up one |
| `xopt_race_runs.csv.gz` | 9,311 | every run of eight methods, five of them from Xopt 3.3.0: 1 nC, eight knobs, least emittance at YAG4 without a loss |
| `xopt_race.csv` | 24 | what each repeat had after so many runs |

| Column | Unit | Meaning |
|---|---|---|
| `judge` | | how a try was computed: 14 settings at once, or ten with the four magnets solved for each |
| `beamline`, `goal`, `method`, `seed`, `run` | | which line, what was wanted, which search, which repeat, how manieth try |
| `value`, `best_so_far` | mm or mm mrad | the try's cost (goal plus the price of lost electrons), and the smallest until then |
| `quick_model_said` | | the quick model's own number for this try |
| `seconds_so_far`, `threads` | s | since the start of the search, on a shared computer |
| `emittance_YAG4_mm_mrad`, `energy_mev` | | geometric mean of both planes; kinetic energy |
| `lost`, `off_screen` | 1 | part of the electrons lost; part that misses the screen |
| `counts` | 0, 1 | nothing lost, all on the screen, energy at least 61.94 MeV |
| `cost` | mm mrad | the emittance with a price for breaking these rules |
| `best_after_16`, `best_after_40`, `best_after_120`, `best_after_240`, `best_after_480`, `runs_to_1_30` | mm mrad, 1 | best after so many runs; runs until 1.30 mm mrad; empty: not reached or not run so far |

### `sections/`: the 1 nC and 50 nC settings

All six linac cavities on, SolBF at 550 A, pipe assumed: 25 mm radius to YAG4 and 15 mm behind it.

| File | Rows | What |
|---|---|---|
| `sections.csv` | 204 | searches in sections from screen to screen, and of the whole line at once |
| `best_so_far.csv.gz` | 2,495 | each search's best, where it changed |
| `numerics.csv` | 38 | the same beams with other macroparticles, grids and steps, in both programs |
| `solenoid_scan.csv.gz` | 320 | SolM alone, for several laser spots |
| `charge_that_leaves.csv` | 30 | how much of 1 nC and 50 nC leaves the cathode |
| `energy.csv` | 17 | the energy with stronger fields |
| `parallel.csv` | 13 | runs a minute with three ways to compute side by side |
| `two_programs_twiss.csv` | 80 | eight winners in RF-Track and Pocketbeam with Twiss parameters |
| `emittance_by_charge.csv` | 5 | the smallest emittance found from 2 to 8 nC with a 6 ps pulse and SolM up to 440 A, and its setting; Pocketbeam alone |
| `rftrack_where_lost.csv` | 144 | where RF-Track loses electrons on the way to YAG4 |

| Column | Unit | Meaning |
|---|---|---|
| `limits` | | free, or "room": laser spot at least 0.5 mm (1 nC) or 3.5 mm (50 nC), so that the cathode is not near its limit |
| `loss_allowed`, `lost` | 1 | part of the electrons |
| `section`, `runs`, `seconds` | s | what was searched; tries; time on one thread |
| `best`, `best_so_far` | mm mrad or mm | smallest cost of the coarse search |
| `fine.lost`, `fine.SCREEN.*` | | the winner again with 10,000 macroparticles on 32x32x64 through the whole line |
| `case`, `steps` | | the setting; how the time steps differ from the usual ones |
| `SCREEN.r95_mm` | mm | radius with 95 of 100 arriving electrons |
| `charge_asked_pC`, `laser_sigma_mm`, `laser_length_ps`, `part_that_leaves`, `charge_that_leaves_pC` | pC, mm, ps, 1 | asked for; laser spot (rms) and pulse; what leaves the cathode for good |
| `field_scale`, `scaled` | 1 | factor on the accelerating field of all cavities, or of the six linacs |
| `computer`, `way`, `workers`, `seconds_a_run`, `runs_a_minute`, `waiting` | | which of two Linux machines; how the runs were spread; part of the time in which the workers waited |
| `gamma_x_per_m`, `gamma_y_per_m` | 1/m | (1 + alpha²)/beta |
| `z_mm` | mm | distance from the cathode |

### `imperfect/`: when laser and machine are not perfect

`rftrack_crooked.csv`: 25 runs (starting beams, ten crooked machines before steering and six after, 50 nC) in RF-Track 2.7.3 and Pocketbeam from the same start electrons: `run`, `program`, `screen`, `share_arriving`, place `x_mm`, `y_mm`, rms size `rms_x_mm`, `rms_y_mm`, normalized emittance `emit_x_mm_mrad`, `emit_y_mm_mrad`. The two disagree on the loss; see the findings.

Two settings of ours at 1 nC and 50 nC (`settings.csv`), not set again for each case. Pocketbeam, pipe as in `sections/`.

| File | Rows | What |
|---|---|---|
| `starting_beams.csv.gz` | 528 | 22 kinds of starting beam, 12 draws each, every draw |
| `crooked_machines.csv.gz` | 3,202 | 100 random machines for each size of the errors, nothing mended |
| `mending.csv.gz` | 2,912 | the same machines mended step by step by a program that sees one spot on one screen at a time |
| `quadrupole_scans.csv.gz` | 468 | scans of DQ4 and DQ7, 13 strengths each |
| `quadrupole_fits.csv` | 140 | what a fit of such scans finds, over the true beam |
| `two_programs.csv` | 22 | some of these beams and machines in RF-Track too |
| `moved_parts_two_programs.csv` | 524 | one part moved or tilted at a time, without charge, in both programs |

| Column | Unit | Meaning |
|---|---|---|
| `beam`, `draw` | | how the laser spot or its flash is filled; "shot to shot" shakes charge 2 %, spot 1 %, place 0.05 mm, phases 0.3 degrees and cavities 0.1 % (our guess) |
| `off_rms_mm`, `tilt_rms_mrad` | mm, mrad | how far linacs, solenoids, four-pole magnets, laser spot and screens stand from their places, cut at three times that |
| `parts`, `machine` | | which parts are off; number of the random machine (its errors come from [`machine.py`](../programs/imperfect/machine.py)) |
| `laser_spot_may_move` | 0, 1 | the program may move the laser spot to centre the beam in SolM |
| `step`, `shots` | | nothing done, at the end, centred, focused; shots used so far |
| `centred_PART` | 0, 1 | in the end the spot moves less than 0.1 mm when this magnet is scanned |
| `magnet`, `screen`, `K1` | 1/m² | the scanned magnet and its strength (for 60 MeV/c) |
| `true_before_magnet.*` | | the beam in front of the magnet |
| `errors`, `fits`, `fit`, `plane` | | which errors the scan had; repeats; the textbook's formula without the push, or with it |
| `emittance_over_true`, `beta_over_true`, `gamma_over_true` | 1 | mean of the fits over the truth; 1 is right |
| `scatter`, `own_error_bar`, `beta_scatter` | 1 | standard deviation of the repeats; the error the fit itself gives |
| `alpha_minus_true`, `misfit`, `without_answer` | 1 | mean difference of alpha; chi² a point; repeats in which the fit gave no beam |
| `moved` | | part and direction, by 1 mm or 1 mrad; `all0` to `all5`: every part at once |

### `three_programs/` and `two_programs/`: how far programs differ

| File | Rows | What |
|---|---|---|
| `three_programs/runs.csv` | 188 | the start setting and the smallest spot in Impact-T 3.1.5, RF-Track 2.7.3 and Pocketbeam, case by case |
| `three_programs/magnets_set_again.csv` | 12 | the four magnets set again for Impact-T's own beam |
| `three_programs/against_formulas.csv` | 27 | Impact-T against exact formulas for single pieces |
| `two_programs/pairs.csv.gz` | 393 | 131 settings, one knob moved at a time, in RF-Track and twice in Pocketbeam |
| `two_programs/how_far_apart.csv` | 36 | the differences, screen by screen |

| Column | Unit | Meaning |
|---|---|---|
| `case`, `setting`, `numerics` | | which comparison; start setting, or small spot (`m2000-2`, whose four magnets were set a little differently for the runs with 50,000); what differs from the usual steps |
| `size_both_planes_mm` | mm | `sqrt((x² + y²)/2)` |
| `piece`, `quantity`, `largest_difference`, `rms_of_the_beam` | | drift, magnet or cavity; the largest difference of one electron; the beam's own spread, to compare |
| `knob`, `value` | | the knob that was moved and where to |
| `pocketbeam_macroparticles`, `settings`, `numbers` | 1 | which of the two runs; settings and numbers compared |
| `mean_percent` | % | mean difference, below 0: Pocketbeam is smaller |
| `half_within_percent`, `of_100_95_within_percent`, `worst_percent` | % | size of the difference |

### `accuracy/`: how accurate is it?

What the page [How accurate is it?](https://pocketbeam.pages.dev/accuracy/) shows; method and numbers in [the note](../notes/accuracy.md).

| File | Rows | What |
|---|---|---|
| `formulas.csv` | 42 | Pocketbeam and Impact-T against exact formulas for single parts |
| `settings_130.csv.gz` | 2,340 | 130 settings, one knob moved at a time, in RF-Track and Pocketbeam, both with 10,000 macroparticles on 32x32x64: six quantities on three screens |
| `settings_130_summary.csv` | 18 | mean, spread and largest difference of these |
| `by_charge.csv` | 6 a run | both programs from the same start electrons, 10 pC to 60 nC, three laser spots |
| `convergence.csv` | 1 a run | the same settings with other macroparticles, grids, steps and start electrons, both programs, with the time each run took |
| `disagree.csv` | 156 | straight and crooked machines, and a laser spot off centre, in both programs |
| `three_smallest_spot.csv` | 6 | the setting of the smallest spot in three programs |
| `runs.csv` | 3 | how many runs are in, and how many are planned |

| Column | Unit | Meaning |
|---|---|---|
| `formula`, `program_says`, `difference_percent` | as in `check`, % | the exact value, the program's, and the difference; for Impact-T the largest difference of one electron in percent of the beam's own spread |
| `rftrack`, `pocketbeam` | mm, mm mrad, ps, MeV, keV, m | the value in each program: size, emittance, length, energy, spread, beta; x and y as their geometric mean |
| `mean_percent`, `standard_deviation`, `standard_error` | % | Pocketbeam in percent of RF-Track, over the 130 settings |
| `mean_low_95`, `mean_high_95`; `middle_95_low`, `middle_95_high` | % | 95 percent interval of the mean, from 4,000 redraws; the range that holds the middle 95 percent of the settings |
| `setting`, `case`, `changed` | | the setting ([settings.json](../programs/accuracy/settings.json)), what the run is called, and what is changed from the usual run (`base`) |
| `start_electrons` | | usual: evenly spread (quasi-random), the same in every run; a number: another draw |
| `time_step` | | RF-Track: mm of flight at the speed of light; Pocketbeam: 1 is the usual steps, 2 twice as long |
| `push_step_mm`, `tolerance`, `emission_steps` | mm, , 1 | how often the push between electrons is worked out, the integrator's tolerance, steps while electrons leave the cathode; RF-Track only |
| `seconds`, `threads` | s | time of the run; see [the note](../notes/accuracy.md#5-computing-time) for the processors |
| `laser_off_centre_mm` | mm | how far the laser spot is from the cathode's centre; empty where it was moved while steering |

### `goals/`, `improve/`, `rules/`, `measured_2021/`, `emulator_tests.csv`

| File | Rows | What |
|---|---|---|
| `goals/rftrack_runs.csv.gz` | 79 | narrow tubes and small spots in RF-Track, whole line |
| `goals/magnets_tried_hard.csv.gz` | 380 | the same beams from YAG4 on with other grids, pipes and magnet errors |
| `goals/magnets_alone.csv` | 56 | best four-pole magnets for a stored beam, by which magnets may be used |
| `goals/refined.csv` | 84 | the magnets once more with the push behind YAG4 |
| `goals/sensitivities.csv` | 1,050 | how much each screen's numbers move with each knob |
| `improve/rftrack_runs.csv` | 25 | changes of the machine in RF-Track, with 10 and with 300 emission steps |
| `improve/pocketbeam_runs.csv` | 34 | the searches behind them |
| `improve/magnets_before_the_tube.csv` | 24 | four or six linacs, stronger and permanent magnets |
| `rules/solenoid_scans.csv.gz` | 6,960 | 290 scans of SolM behind the rules |
| `rules/emittance_and_length.csv.gz` | 2,048 | emittance and length of sampled settings |
| `measured_2021/fit_answers.csv` | 20 | what our fit of [51 measured settings](../scripts/fetch_measurements.py) says about ten unknowns |
| `measured_2021/fit_hide_each_other.csv` | 10 | correlation of the unknowns: near 1 or -1, one hides the other |
| `measured_2021/how_far_from_the_measurement.csv` | 24 | the simulated beam against the measured one, also on settings held back |
| `measured_2021/second_gun_apex.csv` | 6 | Pocketbeam on the APEX gun of Berkeley Lab |
| `emulator_tests.csv` | 72 | errors of two trained models on runs they had not seen |

| Column | Unit | Meaning |
|---|---|---|
| `run`, `numerics` | | name of the run; fine or usual steps, emission steps, push behind YAG4 |
| `tube_*_r95_mm`, `tube_*_r99_mm` | mm | as explained below, for tubes of 0.1, 0.3 and 1 m |
| `beam`, `magnets`, `variation` | | beam at YAG4: `e` 300, `f` 100, `t` and `q` 10 emission steps, `r` another draw; 10 or 50 thousand macroparticles; charge if not 2,000. `w`, `x`, `y`: laser, gun and solenoids changed too. Then the magnets, and what was varied |
| `magnets_free`, `goal`, `value_mm`, `rms_YAG7_x_mm`, `rms_YAG7_y_mm` | mm | which magnets may be used, what was made small, and what came out |
| `with_push_mm`, `without_push_mm` | mm | tube radius or size at YAG7 |
| `setting`, `unit`, `step`, `assumed_error` | | the knob, its unit, the step tried, the error we assume for the machine |
| `nominal`, `change_per_unit`, `change_for_error`, `curvature_term_for_error`, `sd_of_random_draws` | | value at the start setting and its changes; scatter of six random draws |
| `case` in `improve/` | | `today`: start setting; `new`: laser, gun and solenoids searched; `gun100`, `gun120`: a gun of 100 or 120 MV/m; `pulse20`, `long20`: a flash of up to 20 ps; `copper`, `best_cste`, `antimonide`, `antihigh`, `zero`: cathodes with 0.55, 1.05, 0.56, 0.83 and 0.01 mm mrad per mm of laser spot; `sol440`: SolM at most 440 A; `wide`: a laser spot of at least 0.65 mm at 1 nC and 0.92 mm at 2 nC, `small`: the first search, with smaller laser spots; `full`, `again`: searched again with finer steps |
| `emittance_YAG4_mm_mrad`, `emittance_YAG7_mm_mrad`, `emittance_YAG7_with_push_mm_mrad` | mm mrad | the last one with the push behind YAG4 |
| `linacs`, `largest_K1`, `permanent_magnets_T_per_m` | 1/m², T/m | which linacs run; limit of the magnets; field gradient of permanent ones (0: none) |
| `group`, `scan` | | which set of settings, which scan in it (24 currents each) |
| `fit`, `unknown` | | with an emittance added in quadrature, or without; the unknown with its unit ("A a unit": amperes for each control unit) |
| `low_5`, `low_16`, `middle`, `high_84`, `high_95` | | percentiles of the answers |
| `width_over_range_allowed` | 1 | near 1: the measurement says nothing about it |
| `best_single_answer` | | on an inner scale of the fit |
| `settings`, `answer`, `off_rms`, `off_mean`, `correlation`, `off_rms_best_single_answer` | | which settings, whose answer; difference to the measurement: 0.1 is 10 percent for height and divergence, 1/m for the slope |
| `other`, `other_is`, `pocketbeam` | | the number to compare with, where it is from, ours |
| `training_runs`, `tested_runs`, `half_within`, `of_100_90_within`, `of_100_95_within`, `worst` | | runs learned from and tested on; errors in `unit` against Pocketbeam, not against RF-Track |

The runs of the older gun of 2021 used field maps that have no licence: the maps are not here, and what an uneven laser spot adds for that gun is left out of the tables.
All tables are below 5 MB, so none of them had to go to the release.

## Columns

`set.KNOB` is a setting, with the twin's name; [`knobs.csv`](knobs.csv) explains all of them. The screens stand at 2.99 m (YAG1),
6.29 (YAG2), 9.53 (YAG3), 11.37 (YAG4), 16.48 (YAG5) and 17.79 m (YAG7) from the cathode. An empty cell means: not computed, or nothing arrived.

| Column | Unit | Meaning |
|---|---|---|
| `SCREEN.arriving` | 1 | part of the macroparticles that reach the screen |
| `SCREEN.charge_pc` | pC | charge that reaches the screen |
| `SCREEN.mean_x_mm`, `mean_y_mm` | mm | middle of the beam |
| `SCREEN.rms_x_mm`, `rms_y_mm` | mm | rms size of all arriving particles, no cut |
| `SCREEN.emit_x_mm_mrad`, `emit_y_mm_mrad` | mm mrad | normalized rms emittance, sqrt(<x²><p²> - <x p>²) with p = p_x / (m c), all arriving particles |
| `SCREEN.emit_4d_mm_mrad` | mm mrad | fourth root of the determinant of the 4 x 4 covariance |
| `SCREEN.alpha_x`, `beta_x_m` and y | 1, m | Twiss parameters from the same moments |
| `SCREEN.length_ps` | ps | rms length |
| `set.*` in the tables by study | | an empty cell: the knob stays at the start setting |
| `SCREEN.energy_mev`, `spread_kev` | MeV, keV | mean kinetic energy and its rms spread |
| `tube_0p3m_r95_mm`, `_r99_` | mm | radius within which 95 (99) of 100 started particles stay over a tube of 0.3 m (also 0.1 and 1.0 m), 4.6 m after YAG4: an assumed place |
| `widest_rms_mm` | mm | largest rms size on the way |
| `cost` | mm or mm mrad | what the search made small: the goal plus penalties for lost particles and a wide beam |
| `start`, `steps` | | which of three starts of the search; rough or fine steps |
| `grid`, `macroparticles`, `seed`, `bunch` | | numerics. A quasi-random start bunch is the same in every run; a random draw differs with its seed |
| `numerics` | | what differs from the twin's usual numerics: grid 16x16x32, space-charge step 1 mm, adaptive integrator with tolerance 1e-6, 10 emission steps |
| `seconds`, `threads` | s | time of the run on a shared computer |
| `design`, `part`, `run`, `id`, `zone1_run`, `zone2_run` | | which group a row belongs to; the zone numbers are those in the names of the release files |

## Before you use a number

- **Emittances with 2,000 macroparticles are too large**, by 5 to 20 percent at the settings we checked, and with a random start bunch by up to 60
  percent (`rftrack_numerics.csv.gz`). Use them to compare settings, not as values.
- **The programs differ.** In these tables our tracker gives sizes about 2 percent smaller than RF-Track at 2,000 pC, nearly the same everywhere. How the
  electrons are pushed just in front of the cathode is open, in both programs.
- **Small laser spots lose electrons at the cathode**, and how many depends on the numerics. The tracker version used here loses none.
- **After YAG4 there is no push between the electrons** in these tables, as in the twin.
- The tracker has been improved since. At five settings the newer version gave sizes up to 4 percent smaller, and
  emittances up to 2 percent larger. Computed finely in both programs, its sizes at the last screen are 2.9 percent
  smaller than RF-Track's at the middle one of 130 settings, 4.2 at worst; emittances differ by 0.8 and 6.4 percent.
- RF-Track 2.7.3 through the [twin](../../awa_twin_apps/twin.py) at commit 093de36; our tracker as it was on 26 December 2026 (the search
  with a version a few hours older); Python 3.12 to 3.14, numpy 2.5; Linux. All runs are from 26 and 27 December 2026.

## The emulator

`python3 research/programs/emulator.py SolM_current=430 charge_pC=1500` answers in milliseconds, with numpy only.

| File | What |
|---|---|
| `emulator/model.npz` | three trained networks, 298,236 weights in all |
| `emulator/training.json` | how it was trained |
| `emulator/training_moments.npz` | 5,824 runs: `X` settings (order: `knob_names.json`), `S` 11 numbers at 6 screens (macroparticles, charge, mean x y, rms x y, emittance x y, length, energy, spread), `M` means and `C` covariances of x, y [mm], slopes [mrad], time [ps], energy [MeV] |
| `emulator/start.json` | the start setting |

**It is a first version.** It learned from 4,096 runs. On 1,672 later runs half of the sizes at YAG4 are within 7 percent and 90 of 100
within 24; at YAG7 it is 12 and 58 percent. Good for finding out which knobs matter, not for a number.
More training runs are the next step.
