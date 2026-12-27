# The beamline in the browser

`live.js` runs the beamline at any setting in the visitor's browser, with no server. It is **our own small tracker, not
RF-Track**: written from the physics in Rust (`rust/`), compiled to WebAssembly, run in a Web Worker. RF-Track, through
`awa_twin_apps/twin.py`, stays the reference; `COMPARISON.md` says how near the two are.

```html
<script type="module">
  import { run, SAYS } from "./live/live.js";

  const job = run(
    { SolM_current: 412.5, charge_pC: 1300, DT8_strength_x: 0.07 },
    { preview: true },
    ({ progress, preview }) => {
      bar.value = progress;
      if (preview) draw(preview); // once, a rough answer with 500 macroparticles
    },
  );
  stopButton.onclick = () => job.cancel();
  try {
    const r = await job;
    draw(r);
    note.textContent = `${SAYS}; ${r.seconds.toFixed(1)} s`;
  } catch (e) {
    if (e.name !== "AbortError") note.textContent = e.message;
  }
</script>
```

## `run(state, options, onProgress)`

`state`: any of the twin's knobs (`KNOBS`) and their values, numbers or what a visitor typed; the rest are at the web
demo's start state. Some of them are ours and not the twin's: `pipe_front_mm`, `pipe_back_mm` (the pipe's radius up to YAG4 and behind
it) and `laser_shape` (how the laser spot is filled: 0 even, 1 Gaussian, 2 cut Gaussian, 3 ring, 4 one side brighter,
5 patches). An unknown knob, no number or an impossible value rejects with a `RangeError` that can be shown.

| option | |
|---|---|
| `particles` | 50 to 20000; 2000, or 800 on a phone |
| `preview` | a rough answer first, once, as `onProgress`'s `preview` |
| `grid` | the space charge's grid: 1 for 16 x 16 x 32 (default), 2 for 32 x 32 x 64, about 3 times as slow; use 2 with 10000 or more particles for emittance |
| `spaceChargeAfterYAG4` | `true`: the bunch's own field goes on to YAG7. The twin leaves it out, so the default is `false` |
| `rough` | coarser steps throughout |
| `misalignments` | `{SolM: {dx_mm, dy_mm, dz_mm, roll_mrad, pitch_mrad, yaw_mrad}, ...}`: the solenoids and linacs (`SolBF`, `SolM`, `L1`, ..., turned about the start of their maps), the four-pole magnets (`DQ1` to `DQ10`, about their middle) and the steering magnets (`DT1`, ..., `ET2`: only `roll_mrad` and `dz_mm` matter). Checked part by part against RF-Track |
| `worker` | a number, 0 by default: runs in different workers go on side by side, such as a quick one and a full one. One bunch stays in one worker, because its own field needs all of it |
| `planes` | true: every macroparticle at 96 places before YAG4 as well, as the result's `planes` (`z` [m], `all`: `PARTICLE`'s six for each of `n` at each place, NaN where it did not come) |
| `machine` | `"gun-2016"`: the older gun and its matching solenoid. Its file is fetched when it is first asked for (9 kB packed). What `state` leaves out is then at that machine's own `start`; the notes for people are in `machines/machines.json`, which `machines()` gives. A machine file: `rust/src/line.rs`, `Machine::read()` |
| `points` | the envelope's points, `{z1: 160, z2: 90}` |
| `signal` | an `AbortSignal` |

How long it takes, 2,000 macroparticles on a Mac mini (M5 Pro): about 0.1 s. A run starts where the one before it in the same
`worker` was still the same, so a setting far down the line costs less: 0.04 s for the first linac, 0.02 s for the fifth, 0.016 s
for a quadrupole after YAG4; the numbers are those of a whole run. For this, move one setting at a time and keep to one
`worker`, `particles`, `grid` and `planes`. The laser, the charge, the gun, SolBF and SolM always take a whole run.

A finer grid needs more macroparticles. Largest error at nine settings and four screens, against 50,000 on 64 x 64 x 128: with
2,000 on the default grid size 8 and emittance 24 percent, with 2,000 on 32 x 32 x 32 it is 17 and 55 percent (a fine grid shows
the push of single macroparticles); 20,000 on 32 x 32 x 32 give 1.4 and 4.9 percent. So keep `grid` 1 with 2,000.

The promise has a `cancel()`; a cancelled run rejects with an `AbortError`. For a slider, cancel the run before and start
the next. `stop()` ends the worker.

The result has the stored runs' names and units (`runs.py`), so a page draws both alike:

- `stats1`, `stats2`: as `index.json`'s of one setting, `STATS` at YAG1 to YAG4 and at YAG5, YAG7; `stats`: the same by name,
  `r.stats.YAG7.rms_x_mm`. `null` where nothing arrived.
- `z1`, `z2`: the envelope, `z` [m] and a `Float32Array` for each of `ENVELOPE`.
- `screens`: at each, a `Float32Array` for each of `PARTICLE` (also as `x`, `y`) and `id`, of the macroparticles that arrived.
- `seconds`, and `says`, the sentence to show beside every live result, with a link to the comparison.

Serve this folder as it is (`live.js`, `worker.js`, the two `.wasm`), from the page's own site. The same setting gives the
same numbers each time.

## `follow(beams, answer, more)`: the beam moves with a slider

```js
import { follow } from "./live/live.js";
const f = await follow(beams, (beam, { how, error, ms, values }) => draw(beam), { working: (part) => {}, failed: (e) => {} });
slider.onpointerenter = () => f.take("SolM_current");             // fetches the setting's stored sweep, about 100 kB
slider.oninput = () => f.move({ ...state, SolM_current: v });     // an answer in the same call
slider.onchange = () => f.rest({ ...state, SolM_current: v });    // the same, and then the run
```

`beams`: the page's `Beams` (`../beams.js`); `f.on(beams.of("gun-2016"), "gun-2016")` for another gun. `beam.at(z)`: every
electron there with `numbers`; `beam.line()`, `beam.numbers(z)`, `beam.stats`.

`how` is `"estimate"` or `"computed"`; a page says "estimate" beside the first, with `error`: how far, in percent, the beam's
width or height was at most from the run of this tracker, anywhere along the line, at the measured values beside this one.
An estimate comes only while one setting before YAG4 is off the start and its `error` is under 5. With several settings changed,
near the few values where the error is larger, or with another gun, the tracker runs one time after another while the slider
moves, and the last picture stays until the next run is there. A slider that rests over 80 ms is computed. One answer goes over
into the next within 150 ms (100 ms from run to run); for that `answer` is called in each frame, with `beam.over`.

Behind YAG4 nothing is estimated: the magnets' formulas carry the electrons, as the tracker does. This holds while their own
push is left out there (`spaceChargeAfterYAG4: false`, the default); with it, use `run()`.

The sweeps (`sweeps/`, `sweeps.json` with the tracker's version they belong to) are for today's gun. After a change of the
tracker their errors are to be measured again (`checked`), and if those grew, the sweeps are made anew: `sweeps/make/`.

## What it leaves out

The branch to EYG1; the gun's 3D field map; everything the twin leaves out too. Do not use it for a result to publish: run
the twin.

## When the laser spot is too small for the charge

The bunch's own field and its image then hold electrons back at the cathode, and some fall back: `stats.YAG1` has less charge
than was asked for. A page should say so when it is under 99 percent. The tracker takes this from flat sheets near the cathode
(`rust/src/sheet.rs`) and keeps the short-pulse limit, eps0 E0 an area, within 6 percent (a test).

## Building

`./build.sh`, then `python rust/make_maps.py` only if a field map of `lattices/` changed (before the build). `python/` has the
same tracker for Python.
