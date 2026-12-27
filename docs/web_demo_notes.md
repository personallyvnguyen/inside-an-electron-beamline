# Notes for the team

For the people who made [awa-twin-apps](https://github.com/radiasoft/awa-twin-apps), from someone outside who built a website on it. This is unofficial and may be wrong in places; you know the machine and the code, we have only read and run them.

Everything here was read or tried at your commit [093de36](https://github.com/radiasoft/awa-twin-apps/tree/093de36eb3c9bacb2ad2639d16c392b6b25a55be). None of it uses the measurements of your project, which we do not have. Simulated is not measured.

The same text is on the website, under Notes for the team.

- [Questions for you](#questions-for-you)
- [What was built, and why](#what-was-built-and-why)
- [How far to trust the numbers](#how-far-to-trust-the-numbers)
- [Ideas for your code](#ideas-for-your-code)
- [How to take it over](#how-to-take-it-over)

## Questions for you

What only you can answer. The first four are ours, the others you have written down yourselves.

### Which settings would you want to turn on a page like this?

The simulator has stored runs of your twin for four of its 63 knobs: the bunch charge, SolM, DQ4 and DT8. They were picked because they moved the simulated beam most in a quick scan, not because an operator would reach for them first. On the page [Every setting, and the data](https://pocketbeam.pages.dev/data/) 62 of the 63 can be set to any value, and a small tracker of our own computes the beam in the browser. The 63rd, the first dipole of the EEX branch, only acts on EYG1, which the site does not show.

**Why it matters.** Every knob can be turned now, but a visitor cannot tell which of the 62 matter. A few well chosen ones at the front are worth more than a long table.

**What we are doing about it.** We are ranking all of them by how much each moves the simulated beam on each screen, within a range an operator could set. Your word on those ranges, and on the knobs you reach for first, counts for more than our ranking.

### Is anything on the site wrong, or something you would rather not have public?

The names, positions and settings come from your public repository. The explanations in plain words are ours, and so are the mistakes in them.

**Why it matters.** The site carries the name of your project and of the laboratory. A correction from you goes before anything else on this page.

### Which beam size do you compare between the twin and a screen?

We show the rms of all macroparticles. For the camera, `image_stats()` takes moments inside a window of 4 rms sizes ([twin.py](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin.py#L804-L842)), and the size fits use the beam's core.

**Why it matters.** For a beam with tails these are different numbers. The page should show the one you use.

### Could one measured image, with its settings, ever be shown beside the twin's?

One step you consider good would do. If the answer is no, that is fine, and the page keeps saying that everything on it is simulated.

**Why it matters.** It is the first thing a visitor asks: how close is it to the real one?

### Your open question: is the charge really 1.8 times what the ICT reads?

The twin runs 2026-12-03 at 1.8 times the logged charge, because at the logged one its beams are about half as large as the camera's. The hints say the ICT's accuracy is not known ([hints.yaml](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/hints.yaml#L234-L253)).

**Why it matters.** Charge sets how strongly the bunch pushes itself apart, so an error here moves into every other fitted size.

**What would settle it.** One comparison of the ICT with a second charge measurement.

### Your open question: why do the linac solenoids need 2.7 times their field map?

Positions and sizes both prefer a factor near 2.7 ([hints.yaml](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/hints.yaml#L324-L338)), but the measured waists stay about three times wider than the twin's.

**Why it matters.** A factor that large is more likely a unit or a normalization than a calibration, and the page shows these magnets by their current.

**What would settle it.** What current the 0.49 T of the map belongs to, in the units of the logged readback.

### Your open question: what is the gun's field, apart from its phase?

Your solenoid scans fit almost equally well with the gun 21.2 degrees before its crest and a field of 1.17, or 1.5 degrees past it and a field of 1.01 ([hints.yaml](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/hints.yaml#L298-L312)).

**Why it matters.** In our runs at 2000 pC the beam on YAG7 is 3.5 mm rms at 1.5 degrees and 2.2 mm at -20. The choice of phase decides what a visitor sees.

**What would settle it.** An energy measurement right after the gun, or AWA's calibration of the klystron's amplitude.

### Your open question: is there field left in DQ4 to DQ7 when they are set to zero?

The beam on YAG5 is flatter than on YAG4, and your notes estimate a leftover of about -0.35 1/m² in all ([hints.yaml](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/hints.yaml#L234-L241)). The gradient per unit is marked provisional too ([pv_map.py](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/pv_map.py#L190-L195)).

**Why it matters.** DQ4 is one of the four controls, and the page calls its zero "off".

**What would settle it.** A field reading at zero current, or a scan through zero from both sides.

**Answered.** No. There is no field when the magnets are set to zero. So the flatter beam on YAG5 must have another cause.

### Your open question: which trims and quads are wired the other way round?

Several trims move the beam in the plane their name does not say, and some signs come from fits: trims' [planes](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/hints.yaml#L48-L56) and [signs](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/hints.yaml#L117-L127), quads' [signs](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/hints.yaml#L150-L156). ET2 and DQ8 to DQ10 have no data.

**Why it matters.** DT8 is a control on the page. In its x and y the fitted sign is reversed.

**What would settle it.** The coils' connection list, or one small step of each magnet with the beam on a screen.

### Your open question: how wide is the pipe really?

The twin uses 60 mm everywhere, on purpose wider than the machine, so that it never loses a beam the machine keeps ([twin.py](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin.py#L37-L41)).

**Why it matters.** With it, the twin cannot say when a badly steered beam hits something. The page therefore shows no losses on the wall.

## What was built, and why

The new [simulator](https://pocketbeam.pages.dev/simulator/) beside [your viewer](https://pocketbeam.pages.dev/original/). How each piece is made: [what changed](https://pocketbeam.pages.dev/changes/).

### The twin runs ahead of time, and the page shows the stored runs.

**Before.** The viewer runs the twin on a server for every step. That needs Python, RF-Track and the data.

**Now.** 875 combinations of four settings were run once with your `Twin`, at 2000 macroparticles. The page is plain files and opens on a phone.

**Why.** Anyone with the link can use it, and nothing has to be kept running.

**The price.** Your twin's own result exists only at the settings that were run. Any other value is computed by our small tracker, and the page says so.

### Your viewer is online too, with its script and style unchanged.

It is [the original viewer](https://pocketbeam.pages.dev/original/) with the stored runs behind it. Its measured side is empty and says why.

**Why.** So that the two can be compared, and because yours shows things the new page does not.

### The machine is drawn cut open, with the beam flying through it.

**Before.** Labelled boxes to scale, with the values in tables below.

**Now.** Machine, screens and the graph of size and energy share one axis: the distance from the cathode.

**Why.** Somebody who has never seen a beamline can see what a magnet does and where.

**What is drawn, not computed.** Between two screens each dot keeps its place in the beam, in rms sizes. The size and centre there are the run's own.

### Each control stands under the curve of what it does.

**Before.** Choose a dataset, move through its steps, and read the plots.

**Now.** The curve over every computed value is at the control, and a cable leads to the magnet.

**Why.** The question "what happens if I turn it further?" is answered before turning it.

### What each of the two can do

| | Your viewer | New simulator |
|---|---|---|
| Your recorded datasets, step by step | yes | no |
| Measured image and profiles beside the twin's | yes | no |
| Which steps are trusted for calibration | yes | no |
| Calibrations applied (trims, offsets, launch) | yes | no, the nominal machine |
| Settings you can change | 63 knobs, any value | 4 knobs from stored runs, 62 computed in the browser |
| Quality of the twin | quick, standard, slow | standard, 2000 macroparticles |
| A curve against the setting | position, as steps are run | position or size, at each control |
| Beam size and energy along the whole line | no | yes |
| All screens at once | one at a time | yes, six |
| EEX branch to EYG1 | yes | no |
| Image and profiles of the beam | yes | yes |
| The view kept in the address | yes | yes |
| Works without a server | no | yes |
| Phone, light and dark | not its purpose | yes |

"No" means today. Your viewer remains the one for work with recorded data.

## How far to trust the numbers

How they are made, and what they cannot tell.

### What is run: your twin, unchanged, with 2000 macroparticles.

RF-Track 2.7.3; space charge on a 16 x 16 x 32 grid every 1 mm; four threads a run; the generator's seed 5489. The machine state is your [state_2026-11-19.yaml](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/lattices/state_2026-11-19.yaml), with the gun 1.5 degrees past its crest and all trims at 0.

**So it is not a day at the machine.** It is the nominal machine at that day's solenoid currents, without the fitted offsets.

### Five times as many particles change the size by at most 0.1 percent, the emittance by about 5 percent.

One comparison at the starting settings, 2000 against 10,000 macroparticles; size and emittance are the rms in x, the emittance normalized.

| Size [mm] | 2000 | 10,000 | Difference |
|---|---|---|---|
| YAG1 | 4.123 | 4.124 | 0.0 % |
| YAG2 | 3.660 | 3.659 | 0.0 % |
| YAG3 | 3.468 | 3.467 | 0.0 % |
| YAG4 | 3.480 | 3.478 | +0.1 % |
| YAG5 | 3.530 | 3.527 | +0.1 % |
| YAG7 | 3.544 | 3.540 | +0.1 % |

| Emittance [mm mrad] | 2000 | 10,000 | Difference |
|---|---|---|---|
| YAG1 | 6.2 | 6.0 | +3 % |
| YAG2 | 6.4 | 6.1 | +5 % |
| YAG3 | 6.2 | 6.0 | +3 % |
| YAG4 | 6.1 | 5.8 | +5 % |
| YAG5 | 6.1 | 5.8 | +5 % |
| YAG7 | 6.1 | 5.8 | +5 % |

| Energy spread [MeV] | 2000 | 10,000 | Difference |
|---|---|---|---|
| YAG1 | 0.1156 | 0.1154 | +0.2 % |
| YAG2 | 0.1496 | 0.1493 | +0.2 % |
| YAG3 | 0.1696 | 0.1692 | +0.2 % |
| YAG4 | 0.1784 | 0.1780 | +0.2 % |
| YAG5 | 0.1784 | 0.1780 | +0.2 % |
| YAG7 | 0.1784 | 0.1780 | +0.2 % |

**Where the noise is larger.** The macroparticles start in an even, quasi-random pattern, so another seed changes almost nothing. With truly random starting points the sizes differ by about 0.5 percent, and the emittance comes out higher.

### Whether a run repeats to the last digit is still being measured.

Open: the same run twice on one computer, on a second computer, and with another number of threads. Until that is known, please do not read anything into the last digits shown.

### How close the twin is to the machine: your numbers, not ours.

**Positions.** 0.74 mm rms over 432 steps of 2026-12-03, with calibration 28 ([fits/README.md](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/fits/README.md)). The website does not use that calibration.

**Sizes.** Less certain. In the linac solenoid scans the measured waists are about three times the twin's ([hints.yaml](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/hints.yaml#L333-L334)).

### Other codes agree within a few percent, except OPAL at the first screen: 16 percent larger.

That is from your own [comparison report](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/reports/lattice/report.html), made at an earlier gun phase. RF-Track and Impact-T stay within 1 percent of each other up to YAG4.

### Settings that were not stored are computed in your browser by another program.

It is a small tracker of our own, not RF-Track, and the page says so wherever its beam is shown. The simulator and the page with every setting use it wherever there is no stored run, and the 3D page's colours and phase space come from it.

## Ideas for your code

Suggestions from working with it, the most useful first. Take what helps.

### If the twin's worker process dies once, no later run succeeds.

**Today.** `_Worker.run()` returns None both for a cancelled run and for a dead worker ([twin_process.py](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin_process.py#L211-L221)), and `Pool.run()` reports both as "a newer request wanted the twin" ([line 142](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin_process.py#L136-L143)). The dead worker stays the active one. `cancel()` does not replace it either, because the pool is no longer busy ([line 85](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin_process.py#L83-L90)). The virtual accelerator then takes every new setting for a frame without beam ([ioc.py](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/va/ioc.py#L192-L199)).

**Better.** When the process is gone, put the spare in its place and raise an error that says so.

**Size.** About ten lines and a test.

**How we know.** Tried, with a stand-in for the twin: a worker that ended itself, and one whose run raised a RuntimeError. Every run after that failed, also after `cancel()`. We have not seen RF-Track itself crash. The virtual accelerator's part is read, not tried.

### One run already holds emittance, bunch length and energy spread at every screen.

**Today.** `_beams()` asks each screen's bunch for x and y only ([twin.py](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin.py#L560-L570)). The rest is dropped.

**Better.** Keep angles, time and energy as well, and offer one public call that returns all screens of a run. The viewer and the virtual accelerator could then show them.

**Size.** Small in `twin.py`. The stored copies become about three times as large.

**How we know.** Tried: reading them needs no further tracking. We had to reach into `_zone1` and `_zone2` for it. At the starting settings the normalized emittance is about 6 mm mrad at YAG4.

### Asking for a near screen first makes the next, farther one track zone 1 again.

**Today.** A run stops just past the screen asked for, and a farther one starts over from the cathode ([twin.py](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin.py#L478-L506)). That saves time when only the near screen is wanted.

**Better.** An option to track to the end at once, for programs that go through several screens at one setting. All the others then come from the cache.

**Size.** Small.

**How we know.** Tried: a run to YAG7 took us about 55 to 72 seconds at 2000 macroparticles, nearly all of it zone 1.

### The report that compares the codes shows the machine as it was before the gun phase changed.

**Today.** [reports/lattice/report.html](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/reports/lattice/report.html) says the gun is 21.2 degrees before its crest and YAG1 is at 3.010 m. The [state file](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/lattices/state_2026-11-19.yaml#L16-L19) now has 1.5 degrees past the crest, and [YAG1 is at 2.990 m](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/lattices/README.md).

**Better.** Run `awa-lattice-report` again. Its 16 percent between OPAL and RF-Track at YAG1 may have changed.

**Size.** No code. It needs OPAL and Impact-T.

**How we know.** Read. We have neither code installed, so we do not know the new numbers.

### Most of your test files could run on every pull request.

**Today.** The GitHub check looks at formatting only, because the tests need RF-Track, field maps and data ([format.yml](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/.github/workflows/format.yml#L1-L3)).

**Better.** Run the ones that need none of these.

**Size.** One more step in the workflow.

**How we know.** Tried: with only h5py, numpy, pyyaml, scipy and pykern installed, 14 of the 20 test files pass, in 43 seconds in all on a Mac. Five need the optional packages; `fitting_test.py` we did not try. Tests that ask for data are skipped, as they are by default.

### Changing a setting quickly throws away a spare twin that is almost built.

**Today.** `cancel()` ends the active worker even if it is still being built and has not begun to track ([twin_process.py](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/awa_twin_apps/twin_process.py#L83-L90)). The next one starts building from nothing.

**Better.** Keep a worker that is still building, and drop only the request.

**Size.** Small, but it needs care with the lock.

**How we know.** Tried, with a stand-in that takes 4 seconds to build and 1 to run: after five changes 0.7 seconds apart, the last answer came 5.7 seconds after it was asked for. How much it matters depends on the real build time.

### RF-Track is pinned, lume-rftrack is not.

**Today.** The twin needs exactly RF-Track 2.7.3, but takes whatever lume-rftrack is on GitHub that day ([pyproject.toml](https://github.com/radiasoft/awa-twin-apps/blob/093de36eb3c9bacb2ad2639d16c392b6b25a55be/pyproject.toml#L50-L59)).

**Better.** Name the commit you use, so that an installation next year gives the same twin.

**Size.** One line.

**How we know.** Read. The installation worked for us on 26 December 2026.

## How to take it over

If you want it, it is yours.

### Everything is on one branch, `website`, which starts from your main.

[See the branch](https://github.com/personallyvnguyen/inside-an-electron-beamline/tree/website). It adds the directory `awa_twin_apps/web_demo/` with its tests and this text, a line in the README and its entries in pyproject.toml. None of your programs is changed.

**Get it**

```bash
git fetch https://github.com/personallyvnguyen/inside-an-electron-beamline.git website
git switch -c website FETCH_HEAD
```

**Changes to your own programs.** The ideas above are not in this branch. If they become code, each gets a branch of its own from your main, so that you can take one without the others.

### Two commands make the site again.

With the `twin` extra installed, the first runs the twin at every setting, the second writes the pages.

**Commands**

```bash
awa-web-demo-runs RUNS --jobs 5 --threads 4
awa-web-demo-export RUNS SITES
python -m http.server -d SITES/new 8071
```

**How long.** The 37 runs behind the 875 settings took about an hour of computing in all; several run at once. A run that is already in `RUNS` is not made again.

### Other settings need a change in one place.

`ZONE1` and `ZONE2` in `awa_twin_apps/web_demo/runs.py` list the knobs and their values. The pages read them from the stored `index.json`.

**Good to know.** A value in zone 1 costs a full run, about a minute. One in zone 2 costs a second or less, because zone 1 is not tracked again.

### The runs are plain binary files of about 17 MB, and they are not in git.

`index.json` holds the settings, the machine's parts and the numbers at each screen. The `.bin` files hold the macroparticles and the beam's size along the line. A visitor loads well under 1 MB of them.

**Hosting.** Any host for static files will do. The export writes a header file that asks search engines to stay away.

### The licence is yours: Apache 2.0, also for what was added.

You can take all of it, a part, or only an idea. The typeface is Barlow, under the SIL Open Font License.
