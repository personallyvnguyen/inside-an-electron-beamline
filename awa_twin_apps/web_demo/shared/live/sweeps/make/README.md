# How the stored sweeps are made
Build `../../rust` (`cargo build --release`), set `FAST_TWIN_LIBRARY` to its library, then for each line of `knobs.txt`
`python sweep.py OUT KNOB:LO:HI` (65 runs, 300 MB, about 1.3 s a run) and `PACK=DIR python fit.py OUT KNOB` (one file of about 100 kB, and its
error at the 32 values it was not made from).
`check.mjs` runs the page's own tracker at 40 values of each sweep and gives `checked` of `../sweeps.json`: [value, largest error of width
or height anywhere along the line, percent]. `slide.js` shows no estimate where that is 5 or more.
