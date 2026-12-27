# What could be changed on this machine: the calculations

Behind the page `better-machine/` and `docs/better-machine.md`. `python gen.py` writes both from `data/`; the page's layout was
redrawn by hand on 27 December, so running it again would bring the older layout back.

| File | What it does |
|---|---|
| `wake.py`, `wtab.py` | the wake in a lined round tube by its TM0n modes, and its comparison with published cases (`data/wtab.txt`) |
| `jobs.py`, `cma.py`, `beam.py` | searches with the small tracker (`awa_twin_apps/web_demo/shared/live`, its library in `FAST_TWIN_LIBRARY`) |
| `full.py`, `post.py` | the searches the page uses, with a laser spot wide enough for the charge; other cathodes and perfect solenoids there |
| `more.py` | the earlier searches, the first linac's phase, the solenoid's limit |
| `quads.py`, `zone2.py` | the narrowest tube with stronger magnets and six linacs |
| `mkrf.py`, `rf.json`, `proof.py` | the runs in RF-Track, 10,000 macroparticles (`data/rf`) |
| `data/fine` | the same runs repeated in RF-Track with 300 emission steps and grid 32 x 32 x 64: the page's numbers since 27 December. `gen.py` still reads the older `data/rf` |
| `data/rf_small` | runs at a very small laser spot, where RF-Track loses electrons at the cathode and the small tracker does not |

Simulated or calculated; nothing here was measured. The sources are listed at the end of `docs/better-machine.md`.
