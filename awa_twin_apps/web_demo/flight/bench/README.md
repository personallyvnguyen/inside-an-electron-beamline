# The workbench (/simulator/, "Workbench")

Settings at the left, everything that comes out at the right, every run a line below. `bench.js` holds the state; the head of each file says how it is used.

| File | What |
|---|---|
| `engine.js`, `beam.js`, `sketch.js` | the beam in four steps: estimate, 500, 2,000, 10,000 particles; magnets behind YAG4 by their formulas |
| `today.js`, `today.json`, `today.bin`, `make/` | today's beam, computed ahead of time; to be made again after a change of the tracker |
| `table.js`, `words.js` | the settings; names and number formats |
| `pictures.js`, `glow.js`, `line.js`, `space.js`, `numbers.js`, `large.js` | the results |
| `runs.js` | the list of runs, kept in the visitor's browser |
| `card.js`, `told.js`, `signs.js` | explanations beside the pointer: at most nine words, the rest behind "More" |
| `scan.js` | one setting in 11 steps, or two as a map |
| `find.js`, `goals.js`, `cma.js` | "Find it for me": goals, in sections from screen to screen; SolBF is held at 550 A until it is freed |
| `quad.js`, `measure.js` | "Four-pole scan": size squared against strength, the fit, and the truth beside it |
| `menus.js` | settings to begin with, the gun, files and links |
