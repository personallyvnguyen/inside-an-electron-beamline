# parts/: the page [/parts/](https://pocketbeam.pages.dev/parts/)

The machine piece by piece: how each part looks, how it is built, what its field does.

| File | What it does |
|---|---|
| `pieces.js` | the drawings, and what a wrong setting does |
| `stage.js` | draws a piece into its canvas while it is in view; not the same as `../shared/stage.js` |
| `real.js` | one piece alone out of the real machine (`../shared/beam3d/hall.js`), closed to cut open |
| `pictures/` | photographs, and stills for a browser without 3D |
| `open.js` | one piece at a time, with `../shared/sheets.js`; on a phone the list of all pieces behind one button |
| `pieces.css` | the look |

The 3D models are in [`../shared/models/`](../shared/models/README.md).
