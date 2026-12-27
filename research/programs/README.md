# The programs that made the data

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
