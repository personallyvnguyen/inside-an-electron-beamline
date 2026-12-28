# The programs that made the data

First the ones of 26 December, which made the tables directly in `data/`; [below](#the-programs-of-each-study) the ones of 27 December, a folder for each study.

Build the small tracker once (needs [Rust](https://rustup.rs)), then run from this folder:

```bash
(cd ../../awa_twin_apps/web_demo/shared/live/rust && cargo build --release)
export FAST_TWIN_LIBRARY=$(ls $PWD/../../awa_twin_apps/web_demo/shared/live/rust/target/release/libfast_twin.{so,dylib} 2>/dev/null)
export LANES=4                      # how many runs side by side
pip install numpy scipy             # torch too, for emulator_train.py
```

| Program | Example | Time |
|---|---|---|
| `emulator.py`: the beam at a setting at once | `python3 emulator.py SolM_current=430 charge_pC=1500` | under a second |
| `sample_knobs.py`: many runs at sampled settings | `python3 sample_knobs.py out trial --design train --bases 64` | about 1.5 s a run and thread |
| `search_settings.py`: the best settings for a goal | `python3 search_settings.py out 4 structure 2000`; `ROUNDS=4,2` for a quick look | 8,100 runs: about 20 minutes on 10 threads |
| `emulator_train.py`: trains the emulator | `python3 emulator_train.py ../data/emulator/training_moments.npz out --members 3` | 8 minutes on a processor |
| `run_rftrack.py`: settings in RF-Track | see its first lines and [the recipe](../notes/reference-recipe.md) | 1 to 25 minutes a run |

`knob_ranges.py`, `goals.py`, `beam_numbers.py` and `emulator_parts.py` are parts of these: ranges and where they come from, the goals, the beam's numbers, the exact magnets behind YAG4.

`sample_knobs.py` writes blocks `b000000.npz` with `X` settings, `S` numbers at the screens, `T` Twiss parameters, `M` means and `C` covariances, and `meta.json`; a stopped job goes on where it was.
The tracker has been improved since the data were made, so new runs differ a little from the stored ones.

## The programs of each study

The tables of 27 December 2026 were made by the programs in these folders. They are cleaned copies: paths, machines and job control are gone, the arithmetic is unchanged.
They were written fast, for one use each, and are dense; read the first lines of a file for its arguments. Results go to the folder given as `OUT`, one JSON file a run, and most programs go on where they stopped.

### Set up once

```bash
cd research/programs
cp -r ../../awa_twin_apps/web_demo/shared/live/rust /tmp/tracker && (cd /tmp/tracker && patch -p1 < $OLDPWD/library/tracker-sections.patch && cargo build --release)
R=/tmp/tracker/target/release
export FAST_TWIN_LIBRARY=$(ls $R/libfast_twin.{so,dylib} 2>/dev/null) FAST_TWIN=$R/fast_twin ENVELOPE=$R/envelope FIND=$R/find COUNT=$R/count
export PYTHONPATH=$PWD/library LANES=4        # LANES: how many runs side by side
pip install numpy scipy                       # xopt, torch and pandas for the race; pandas for measured_2021
mkdir -p out
```

`tracker-sections.patch` lets a run begin from a stored beam, end at a screen, and repeat the part behind YAG4 with other four-pole magnets; the website's tracker does without it.
Programs marked RF need [RF-Track through the twin](../notes/reference-recipe.md) as well, the ones marked IT [Impact-T](https://github.com/impact-lbl/IMPACT-T) 3.1.5 (`IMPACT`: the folder of its program and of `mpirun`).

### `library/`: shared by all

| File | What |
|---|---|
| `beam.py`, `fast.py`, `inner.py`, `zones.py` | a run's numbers; the part behind YAG4 again and again; the best four magnets for a beam, by formula, then with the push between electrons |
| `sectioned.py`, `pocketbeam.py`, `common.py` | the line in sections from screen to screen; runs with a starting beam of one's own and parts out of their places; the pipe |
| `reflib.py`, `rftrack_line.py` (RF) | RF-Track with chosen numerics; the whole line with the push behind YAG4 and Twiss parameters, for the lists of `sections/` and `three_programs/` |

### Run from inside each folder

| Folder | Program | Example |
|---|---|---|
| `smallest_spot/` | `search.py`: ten settings searched, four magnets solved for each | `python3 search.py ../out 4 cma,gp,random 2000 600 1 4 10` |
| | `tolerance.py`: errors; `floors.py`, `bnb.py`: what the magnets cannot get below | `python3 tolerance.py ../out 4 LIST.json` |
| | `confirm.py`, `hold.py` (RF): the best ones in RF-Track, and magnets that lose less | `python3 confirm.py ../out/confirm 2 LIST.json 10000` |
| `distribution/` | `$COUNT` draws settings evenly and counts, one million in about 7 minutes a thread | `$COUNT even n=1000000 seed=1 threads=4 ranges=ranges.txt charge=2000 out=data/count/all.1` |
| | then `share.py`, `strata.py` (which settings the tracker checks), `split.py`, `correct.py`, `leads.py` | `python3 share.py all` |
| `search_race/` | `anyline.py`: our ladder, CMA-ES or random, on any beamline given as a [machine file](../../awa_twin_apps/web_demo/shared/live/machines) | `python3 anyline.py ../out/ladder.jsonl ladder spot 2000 1 240` |
| `sections/` | `sect.py`: sections against the whole line; `room.py`: with room at the cathode | `python3 sect.py ../out 1000,50000 0,0.01 1,2,3` |
| | `conv.py`, `scan.py`, `scanf.py`, `left.py`: numerics, SolM alone, charge that leaves | `python3 left.py ../out` |
| | `race.py`: eight searches on one problem, five from Xopt; `par.py`: runs side by side with Dask and libEnsemble | `python3 race.py ../out 120 1,2,3 ladder,cma,ei` |
| `imperfect/` | `spots.py`, `crooked.py`, `mend.py`: uneven laser spots, crooked machines, their mending | `python3 crooked.py ../out nom.json 1000` |
| | `qscan.py`, then `qfit.py`: four-pole scans and their fits | `python3 qscan.py ../out nom.json` |
| | `rf5.py`, `offs.py`, `offs2.py` (RF): the same in RF-Track | |
| `three_programs/` | `exact.py` (IT): Impact-T against formulas; `fields.py` (RF), then `line.py` and `again.py` (IT) | `python3 exact.py ../out` |
| `accuracy/` | `pocketbeam_runs.py`: other macroparticles, grids, steps and draws; `rftrack_runs.py` (RF): the same | `python3 pocketbeam_runs.py ../out/runs.jsonl $FAST_TWIN start` |
| `goals/` | `hard.py` (RF), `only.py`, `refine.py`, `zone2.py`: the magnets alone, tried hard | `python3 only.py ../out/only` |
| `improve/` | `jobs.py`, `more.py`, `quads.py`: changes of the machine; `wake.py`: the wave behind a bunch | `python3 jobs.py ../out 4 3000` |
| `rules/` | `make_in.py` writes the settings, the tracker computes them, `judge.py` and `judge2.py` fit the rules | |
| `measured_2021/` | `fit21.py`, `hold21.py`: our fit of the measurements that [`fetch_measurements.py`](../scripts/fetch_measurements.py) brings; `instrument.py`: what the slits would show | |

A list (`LIST.json`) is `[{"id": "name", "k": {"charge_pC": 2000, ...}, "q": [K1 of DQ1 to DQ10]}]`; `k` takes the `knobs` of [`settings/`](../settings) without the four-pole magnets.

**Checked after the cleaning**, on a Mac mini: the patch applies and builds, and short runs of `prob.py`, `left.py`, `scanf.py`,
`crooked.py`, `tolerance.py`, `search.py`, `anyline.py` (also on the made-up line), `wake.py`, `$COUNT` and `share.py` went through. `left.py` gave the stored table to the last digit, `scanf.py` within a millionth.
**Not run again after the cleaning:** the programs marked RF and IT, the race with Xopt, `measured_2021/` (it also needs field maps of the older gun, which are not here because they have no licence) and `goals/`.

### Beamlines as text

[`search_race/pipe-15.txt`](search_race/pipe-15.txt) and [`imperfect/pipe-25-15.txt`](imperfect/pipe-25-15.txt) set the pipe's radius; whole beamlines are in
[`machines/`](../../awa_twin_apps/web_demo/shared/live/machines). The format is described at `Machine::read` in the tracker's `line.rs`; pages and programs take the same files.
