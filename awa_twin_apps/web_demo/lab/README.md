# lab/: the page [/lab/](https://awa-twin-new.funplannrweb.workers.dev/lab/)

The laboratory: the machine in 3D as a stage, its controls in front of it, the beam at any place. Its state is its address.

| File | What it does |
|---|---|
| `lab.js` | the page and its controls |
| `data.js` | reads the stored runs with all six values of a macroparticle (`/data2/`). `/simulator/` uses it too |
| `carry.js` | carries macroparticles behind YAG4 by the magnets' formulas. `/simulator/` and `/explore/` use it too |
| `one.js` | one beam along the whole line, for every view |
| `look.js` | pictures of the beam at a place |
| `side.js` | the machine and the beam as a flat drawing |
| `hall.js` | what this page adds to the 3D scene of `../shared/beam3d/` |
| `style.css, hall-*.jpg` | the look, and the still shown while the scene loads |
