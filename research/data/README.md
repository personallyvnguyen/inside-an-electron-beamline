# Data: what each file holds

Everything here was **computed, nothing was measured**. One row is one run of a simulation. Licence: [CC BY 4.0](../../DATA-LICENSE).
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
  electrons are pushed just in front of the cathode is being checked, in both programs.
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
