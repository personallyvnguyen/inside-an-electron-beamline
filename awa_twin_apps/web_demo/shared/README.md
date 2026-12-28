# shared/: what several pages use

`../export.py` puts these files at the site's own address, so a page writes `{{root}}runs.js` and a module `../happens.js`.

| File | What it does |
|---|---|
| `header.html`, `footer.html` | the head and the foot of every page (`{{header}}`, `{{footer}}`) |
| `site.css`, `theme.js` | the colours, the lettering, light and dark |
| `direction.js` | which way the beam flies on every picture, from right to left or the other way: the setting, and the helper that turns a drawing, a row or a film (`data-along`, `data-flies`, `Direction.canvas()`) |
| `way.js` | the menu, the sidebar, the search |
| `reading-aid.js`, `reading-aid.css` | on a page that is read: the line of progress, the section one is in and the minutes left, the list of sections, the keys J and K, and each section's conclusion at its heading and in the list. The conclusions are written by hand in `../summaries.json`; when the site is built, a heading without one, or one without its heading, is named, and one of more than 14 words stops it. `../export.py` counts the words and writes the sections in (`_reading_aid()`) |
| `terms.json`, `terms.js` | every word and unit, and its explanation where it stands |
| `settings.json`, `settings.js` | every setting of the machine in plain words |
| `runs.js` | reads the stored runs of `/data/` |
| `setting.js` | the setting of the machine: each knob's value, and its beam, stored or computed |
| `files.js` | a setting and its beam as files |
| `control.js`, `control.json` | a setting as a table for the control room: names, amperes, order; it only shows, no page writes to a machine. Made by `../control.py` |
| `moments.js` | the numbers of a beam from its macroparticles: emittance, Twiss parameters |
| `twiss.js` | Twiss parameters at a screen and along the line, the electrons lost up to a place, and where |
| `screen.js` | the edge of a screen, and whether a beam fits on it |
| `clock.js` | the bunch's time at a place, and its place at a time |
| `happens.js` | what is happening to the beam at a place, in words |
| `sheets.js`, `sheets.css` | a page of several views, one at a time: the frozen row, Back and Next, arrow keys, a swipe (/learn/, /parts/) |
| `smaller.html`, `smaller.css`, `smaller.js` | why a smaller beam is wanted: a slider and three uses, on the front page and in the results (`{{smaller}}`) |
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

## The beginning of a reporting page

Such a page begins with `<section class="answer" id="answer" data-number="0.24 mm radius">`: `h1` the question, `p.answer-say` the answer in under twelve
words, `figure.answer-picture` a picture (bars: `ul.answer-bars`), `ul.answer-lines` one or two facts, and `p.answer-sure` with `is-sure`, `is-again` (being checked
again) or `is-open` and its words in `<b>`. `../export.py` reads it from every page in `ANSWERS` and makes the table of all: `{{answers}}`, or
`{{answers:results,report}}` for some. So an answer is written once, on its own page.
