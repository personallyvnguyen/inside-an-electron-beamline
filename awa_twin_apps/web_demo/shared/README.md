# shared/: what several pages use

`../export.py` puts these files at the site's own address, so a page writes `{{root}}runs.js` and a module `../happens.js`.

| File | What it does |
|---|---|
| `header.html`, `footer.html` | the head and the foot of every page (`{{header}}`, `{{footer}}`) |
| `site.css`, `theme.js` | the colours, the lettering, light and dark |
| `way.js` | the menu, the sidebar, the search |
| `terms.json`, `terms.js` | every word and unit, and its explanation where it stands |
| `settings.json`, `settings.js` | every setting of the machine in plain words |
| `runs.js` | reads the stored runs of `/data/` |
| `setting.js` | the setting of the machine: each knob's value, and its beam, stored or computed |
| `files.js` | a setting and its beam as files |
| `control.js`, `control.json` | a setting as a table for the control room: names, amperes, order; it only shows, no page writes to a machine. Made by `../control.py` |
| `moments.js` | the numbers of a beam from its macroparticles: emittance, Twiss parameters |
| `clock.js` | the bunch's time at a place, and its place at a time |
| `happens.js` | what is happening to the beam at a place, in words |
| `stage.js`, `stage.css` | the machine and the beam as a flat drawing, for the front page and the lessons |
| `spot.js`, `glow.js` | macroparticles as a sharp picture, and the glow's colours |

| Folder | What is in it |
|---|---|
| [`live/`](live) | Pocketbeam, our tracker: Rust, WebAssembly, and its way into a page and into Python |
| [`beam3d/`](beam3d/README.md) | the 3D scene, the ride and the film |
| [`models/`](models/README.md) | the 3D models of the parts, and the program that makes them |
| [`photos/`](photos) | the photographs and their credits |

Without `import` or `export` in it, a script is loaded with `<script src>` and leaves its names to those after it: the line "Load after" at its
top says which it needs.
