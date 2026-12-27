# Open questions

The most useful first. [The page "What next"](https://pocketbeam.pages.dev/next/) explains several of them for everybody.

| Question | What it needs | Start here |
|---|---|---|
| Does the real beam agree? The project notes that measured spots are larger than the twin's; beside data of 2021 ours is [less untidy by about 23 mm mrad](https://pocketbeam.pages.dev/real-beam/), and RF-Track falls short the same way | somebody with measurements; two public data sets of this beamline exist, on an older gun ([`fetch_measurements.py`](../scripts/fetch_measurements.py)) | [compare your own measurement](https://pocketbeam.pages.dev/compare/) |
| How exactly are the electrons pushed in front of the cathode? | being checked | |
| How many electrons really leave the cathode at a small laser spot? | programs disagree by 2 of 100 and more | [the recipe](reference-recipe.md) |
| How good can the emulator get? | 10 to 30 thousand training runs (each 1.5 s), then a correction from some hundred finer ones | `sample_knobs.py --design train`, `emulator_train.py` |
| Do the settings found forgive small errors? | the same settings again with every supply off by a percent | `cases.csv`, `run_rftrack.py` |
| Are there better settings outside the ranges searched? | wider limits in [`goals.py`](../programs/goals.py) | `search_settings.py` |
| What does the push between electrons do after YAG4? | the twin leaves it out; the tracker has a switch | `sample_knobs.py --after 1` |
| Which tolerance, grid and particle number does each result need? | the numerics repeated at other settings than three | `run_rftrack.py` |
| Does the tracker hold on another beamline? | its field maps, positions, settings and a published result | [`machines/`](../../awa_twin_apps/web_demo/shared/live/machines) |
