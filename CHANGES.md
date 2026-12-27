# What changed

What the website adds to awa-twin-apps and how it is done, newest first within each part. Unofficial. The same text is on the site at /changes/.

## The tracker in the browser

### A full run in 0.7 seconds on one thread: half of the settings within about 1 percent of RF-Track, 95 of 100 within about 4.

*Coming, Usable without the website*

Settings between the stored ones could then be computed on the spot. RF-Track took 60 to 72 seconds on four threads for the same line.

**How.** It is a small tracker of our own in Rust, meant to compile to WebAssembly for the page and to a native module for Python. RF-Track's source is not public, so it was used only as a program to compare with. Space charge is solved on a grid that moves with the bunch. The table is the error in rms size over all 875 stored settings, with nothing fitted to RF-Track. The largest errors are at spots of 0.13 to 0.56 mm.

| Screen | Median | 95 of 100 below | Worst |
|---|---|---|---|
| YAG1 | 1.4 % | 4.1 % | 7.2 % |
| YAG2 | 1.0 % | 2.7 % | 6.1 % |
| YAG3 | 0.8 % | 3.4 % | 7.1 % |
| YAG4 | 0.8 % | 3.3 % | 4.5 % |
| YAG5 | 0.7 % | 2.8 % | 4.2 % |
| YAG7 | 0.7 % | 3.5 % | 7.8 % |

Not on the site yet, and its code is not public yet.

### A gun phase wrong by 1.65 degrees was found by comparing a whole phase scan.

*Coming*

One matching number proves little; a curve shows what is wrong.

**How.** The first version started the emission at time zero, where RF-Track centres it on zero. At one setting the two still agreed to 1.3 percent. A scan over the gun phase showed the shift; a test now guards it.

Not on the site yet, and its code is not public yet.

## Data and speed

### Angles, time and energy of every kept particle, not only its position.

*Coming, Usable without the website*

With these the page can show emittance, bunch length and phase space.

**How.** The next set of runs tracks 6,000 macroparticles and keeps 2,000. Neighbouring settings are stored as differences and packed with gzip. A third axis, the gun phase, makes it 105 runs of zone 1 instead of 35.

Not on the site yet, and its code is not public yet.

### 875 settings from 35 full runs: about an hour of computing.

*Usable without the website*

Tracking each of the 875 from the cathode would take roughly 15 times as long.

**How.** The grid is split where the machine is. Seven SolM currents times five charges need zone 1, about a minute each. The 25 combinations of DQ4 and DT8 come after it and reuse its beam, a fraction of a second each. A finished run leaves a small file, so an interrupted grid carries on.

**Look.** [_run() in runs.py](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/runs.py#L233-L283), [commit 89a99b0](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/89a99b0), [the original: Twin](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin.py#L282-L287)

### Turning DQ4 loads 18 kB, a new charge 53 kB.

*Usable without the website*

int16 is half the size of float32, and its steps are far finer than a camera's pixel.

**How.** A file starts with the beam's curves along the line as float32, then holds x and y of 2,000 macroparticles at each screen as int16, in steps of 0.002 mm. The browser reads it into typed arrays without parsing. Each file is fetched once and kept.

**Look.** [pack() in runs.py](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/runs.py#L104-L117), [runs.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/shared/runs.js#L65-L81), [commit 89a99b0](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/89a99b0)

### 4.5 MB of plotting library became none.

*Website only*

On a phone the library alone would weigh more than everything else on the page.

**How.** The curves are short SVG strings and the pictures are canvas. The original viewer draws with Plotly, which is worth its size there: it brings zoom and values at the pointer for any plot.

**Look.** [simulator](https://awa-twin-new.funplannrweb.workers.dev/simulator/), [drawCurves() in app.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/new/app.js#L475-L489), [commit 218d638](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/218d638), [the original: its plots](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin_viewer/static/app.js#L174-L265)

## Simulator page

### Values are read in a fixed place, and nothing covers the beam.

*Website only*

A box that follows the pointer hides just what one is looking at.

**How.** One cursor belongs to graph, machine and beam together, because they share one axis in metres. The numbers stand in columns that do not move. Pointing at a control's curve shows that setting's beam as an ellipse on the picture before it is chosen.

**Look.** [simulator](https://awa-twin-new.funplannrweb.workers.dev/simulator/), [writeReadout() in app.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/new/app.js#L621-L627), [aim() in app.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/new/app.js#L490-L495), [commit 0097f3b](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/0097f3b)

### Light and dark, following the visitor's system or their choice.

*Website only*

A control room is dark and an office is not.

**How.** Every colour is a CSS variable with two values. A small script in the head sets the mode before the first paint, so nothing flashes, and sends an event to the canvases, which read the same variables. The choice is kept in the browser and in the address.

**Look.** [light](https://awa-twin-new.funplannrweb.workers.dev/simulator/?mode=light), [dark](https://awa-twin-new.funplannrweb.workers.dev/simulator/?mode=dark), [theme.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/shared/theme.js#L6-L36), [site.css](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/shared/site.css#L15-L21), [commit 0097f3b](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/0097f3b)

### A page 2,970 px long became one screen of 900.

*Website only*

A control and its effect belong in one look.

**How.** Machine, curves and screens share the distance from the cathode as their axis, so three pictures became one. Each control stands under the curve of what it does. The tables moved to one sheet with a search. Measured in a window of 1440 by 900.

**Look.** [simulator](https://awa-twin-new.funplannrweb.workers.dev/simulator/), [lay() in app.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/new/app.js#L339-L359), [commit 218d638](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/218d638)

### Each macroparticle is a point of light, and light adds up.

*Usable without the website*

This is how a screen looks to a camera, and it shows shape better than equal dots.

**How.** The points are drawn with WebGL 2 into a half-float texture with additive blending. A second pass turns the sum into colour, with a curve that keeps a dense core from burning out and lets a single particle show. Where WebGL 2 is missing, a simpler 2D drawing takes over. The class needs no other file.

**Look.** [a small spot](https://awa-twin-new.funplannrweb.workers.dev/simulator/?SolM_current=460), [light.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/new/light.js#L64-L109), [light.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/new/light.js#L67-L85), [commit 218d638](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/218d638)

### A ring in the beam that was not real is gone.

*Usable without the website*

Worth knowing for anyone who thins the twin's bunches.

**How.** To draw fewer particles, the page first took every fourth. RF-Track's generator places them in a quasi-random order, and every fourth of such a sequence is not a fair sample. Now it takes the first ones.

**Look.** [app.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/new/app.js#L239-L240), [commit 218d638](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/218d638)

## Front page

### A front page with small experiments, and real runs where it matters.

*Website only*

Most visitors have never heard of a beamline.

**How.** Each experiment is a canvas that runs only while it is in view and stops demonstrating when it is touched. Beams on a screen come from the stored runs; what is a sketch is called a sketch. Visitors who ask for less motion get still pictures, and the text reads without JavaScript.

**Look.** [front page](https://awa-twin-new.funplannrweb.workers.dev/), [home.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/home/home.js#L14-L34), [commit d956096](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/d956096), [commit 675bbb4](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/675bbb4)

## Original viewer

### Your viewer works without its server, its script and style unchanged.

*Usable without the website*

It keeps following your version instead of becoming a copy of it.

**How.** The page asks for /api/ as always. A small script answers those requests in the browser, in the server's own form, from the stored runs. A value that was not run is refused with a sentence, never estimated. The export stops with an error if your page changes where it adds something.

**Look.** [the viewer online](https://awa-twin-new.funplannrweb.workers.dev/original/), [adapter.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/old/adapter.js#L8-L20), [_old_page() in export.py](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/export.py#L121-L132), [commit 89a99b0](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/89a99b0), [the original: the server's answers](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin_viewer/server.py#L104-L135)

## Notes

### Questions, reasons and ideas for the team, each with an address of its own.

*Website only*

So that one can send exactly the entry that matters.

**How.** Every entry says its point in one line and opens for the rest. An address with an entry's name opens that entry. The page and the text file in the repository come from one source.

**Look.** [notes](https://awa-twin-new.funplannrweb.workers.dev/notes/), [openNamed() in notes.js](https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/3a659d794719b165848210f90115714fea12430c/awa_twin_apps/web_demo/notes/notes.js#L6-L12), [commit a363d38](https://github.com/personallyvnguyen/inside-an-electron-beamline/commit/a363d38)

## Take only this

**The whole website**

```bash
git fetch https://github.com/personallyvnguyen/inside-an-electron-beamline.git website
git switch -c website FETCH_HEAD
```

**Only the stored runs of the twin**

```bash
git fetch https://github.com/personallyvnguyen/inside-an-electron-beamline.git website
git checkout FETCH_HEAD -- awa_twin_apps/web_demo/__init__.py awa_twin_apps/web_demo/runs.py
python -m awa_twin_apps.web_demo.runs RUNS
```

**Only the drawing with light**

```bash
git fetch https://github.com/personallyvnguyen/inside-an-electron-beamline.git website
git checkout FETCH_HEAD -- awa_twin_apps/web_demo/new/light.js
```

Changes to your code: nothing yet. No file of your programs is changed. When there is one, it gets a branch of its own from your main.
