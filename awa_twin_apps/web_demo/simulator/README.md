# simulator/: the page [/simulator/](https://awa-twin-new.funplannrweb.workers.dev/simulator/)

The simulator: turn a magnet, see the beam along the line and on every screen, and compare up to seven settings.

| File | What it does |
|---|---|
| `sim.js` | the page: its state, and `paint()`, which draws every view from the same beam |
| `beam.js` | the beam shown: a stored run, or Pocketbeam where a setting was not run. `/explore/` uses it too |
| `controls.js` | a card for every part, and all settings on one desk |
| `pictures.js` | the beam at a screen, and its width along the line |
| `bunches.js` | several bunches in 3D in one canvas (WebGL 2, no library) |
| `big.js`, `big.css` | the comparison filling the screen: how near the camera is, the outline of the size at the start, the curve of the width, the slim row |
| `layout.js` | the rows in which the pictures are largest |
| `why.js` | three small pictures: why the beam grows and shrinks |
| `light.js` | a beam as light on a screen; not used here, but by [`../learn/`](../learn) |
| `style.css, machine-*.webp` | the look, the machine from the side |

The stored runs are read by [`../lab/data.js`](../lab/data.js), and the way behind the screen YAG4 by [`../lab/carry.js`](../lab/carry.js): a change there
changes this page. The simulator before this one is in [`../new/`](../new).
