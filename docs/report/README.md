# The report (draft)

`report.pdf`, written with LaTeX from `report.tex`. `data/` holds the results as computed, `make_numbers.py` writes every macro
and table from them, `make_figures.py` the figures, `build.sh` all of it. `collect.py` gathered `data/` from the raw runs, which
are not in the repository. DRAFT, not verified; only beam heights and directions were put beside
measurements, on the page /real-beam/. In `data/comparison.json` the settings with one knob changed are the finer runs of 27 December;
`collect.py` still gathers the older, coarser ones.
`turn.py` (called by `make_web.py`) writes the website's second drawing of the machine, with the gun on the right.
