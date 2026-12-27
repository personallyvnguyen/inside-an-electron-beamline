# How the stored sweeps are made
Build `../../rust` (`cargo build --release`), set `FAST_TWIN_LIBRARY` to its library, then for each line of `knobs.txt`
`python sweep.py OUT KNOB:LO:HI` (65 runs, 300 MB, about 1.3 s a run) and `PACK=DIR python fit.py OUT KNOB` (one file of about 100 kB, and its
error at the 32 values it was not made from). `grid.py` does the same for SolM, SolBF and the charge against each other.
