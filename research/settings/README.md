# Settings to load

Each file holds the knobs of one setting. **Simulated, not measured; we have not tried them on the machine.** Load one in [Pocketbeam's Workbench](https://pocketbeam.pages.dev/simulator/?way=bench)
(Save and load, Load a file), or read `knobs` into RadiaSoft's twin; `pipe_front_mm` and `pipe_back_mm` are the pipe's radius to YAG4 and behind it, which we had to assume.

| File | Charge | Wish | RF-Track | Impact-T | Pocketbeam | Arrive in RF-Track | |
|---|---|---|---|---|---|---|---|
| [`least-emittance-1nC-6ps`](least-emittance-1nC-6ps.yaml) | 1,000 pC | least emittance at YAG7, nothing lost in Pocketbeam, mm mrad | 1.397 |  | 1.455 | 99.93 % | SolM at 440 A, the current its field map is made for |
| [`least-emittance-1nC-6ps-SolM-500A`](least-emittance-1nC-6ps-SolM-500A.yaml) | 1,000 pC | least emittance at YAG7, nothing lost in Pocketbeam, mm mrad | 1.445 |  | 1.46 | 99.92 % | SolM above its map's 440 A |
| [`least-emittance-1nC-12ps`](least-emittance-1nC-12ps.yaml) | 1,000 pC | least emittance at YAG7, nothing lost in Pocketbeam, mm mrad | 0.935 |  | 0.9977 | 99.85 % | long laser pulse; SolM above its map's 440 A |
| [`least-emittance-1nC-small-laser-spot`](least-emittance-1nC-small-laser-spot.yaml) | 1,000 pC | least emittance at YAG7, nothing lost in Pocketbeam, mm mrad | 1.034 |  | 1.049 | 99.54 % | laser spot 0.36 mm rms: the cathode is close to its limit |
| [`least-emittance-50nC-6ps`](least-emittance-50nC-6ps.yaml) | 50,000 pC | least emittance at YAG7, nothing lost in Pocketbeam, mm mrad | 21.89 |  | 19.08 | 99.36 % | with a finer grid RF-Track's numbers at 50 nC still grow: not settled |
| [`least-emittance-50nC-12ps`](least-emittance-50nC-12ps.yaml) | 50,000 pC | least emittance at YAG7, nothing lost in Pocketbeam, mm mrad | 19.48 |  | 17.12 | 99.41 % | with a finer grid RF-Track gives 29.8 |
| [`least-emittance-50nC-6ps-SolM-440A`](least-emittance-50nC-6ps-SolM-440A.yaml) | 50,000 pC | least emittance at YAG7, nothing lost in Pocketbeam, mm mrad | 30.53 |  | 26.01 | 99.14 % | SolM at 440 A; not settled at 50 nC |
| [`emittance-5-at-5.5nC`](emittance-5-at-5.5nC.yaml) | 5,500 pC | an emittance of about 5 mm mrad at YAG7, mm mrad | 4.84 |  | 5 | 99.1 % | at 5 nC the same search gives 4.46 and 4.63; [by charge](../data/sections/emittance_by_charge.csv) |
| [`smallest-spot-100pC`](smallest-spot-100pC.yaml) | 100 pC | smallest spot at YAG7, mm rms, both planes | 0.0044 |  | 0.0048 | 96.85 % |  |
| [`smallest-spot-500pC`](smallest-spot-500pC.yaml) | 500 pC | smallest spot at YAG7, mm rms, both planes | 0.0087 |  | 0.0098 | 97.39 % |  |
| [`smallest-spot-2000pC`](smallest-spot-2000pC.yaml) | 2,000 pC | smallest spot at YAG7, mm rms, both planes | 0.0147 | 0.0181 | 0.0193 | 99.01 % | with 50,000 macroparticles; RF-Track with 10,000: 0.0159. So about 0.02 mm |
| [`narrow-tube-100pC`](narrow-tube-100pC.yaml) | 100 pC | narrowest tube for 95 of 100 electrons, mm radius | 0.237 |  | 0.2353 | 99.53 % | only the four magnets differ from the start setting |
| [`narrow-tube-500pC`](narrow-tube-500pC.yaml) | 500 pC | narrowest tube for 95 of 100 electrons, mm radius | 0.3097 |  | 0.3127 | 99.53 % | only the four magnets differ from the start setting |
| [`narrow-tube-1000pC`](narrow-tube-1000pC.yaml) | 1,000 pC | narrowest tube for 95 of 100 electrons, mm radius | 0.3287 |  | 0.3153 | 99.56 % | only the four magnets differ from the start setting |
| [`narrow-tube-2000pC`](narrow-tube-2000pC.yaml) | 2,000 pC | narrowest tube for 95 of 100 electrons, mm radius | 0.2438 |  | 0.258 | 99.87 % |  |
| [`narrow-tube-3000pC`](narrow-tube-3000pC.yaml) | 3,000 pC | narrowest tube for 95 of 100 electrons, mm radius | 0.2919 |  | 0.2923 | 99.8 % |  |
| [`study-of-errors-1nC`](study-of-errors-1nC.yaml) | 1,000 pC | least emittance at YAG7, mm mrad | 0.9674 |  | 1.053 | 99.62 % | mean of 12 draws; used in data/imperfect |
| [`study-of-errors-50nC`](study-of-errors-50nC.yaml) | 50,000 pC | least emittance at YAG7, mm mrad |  |  | 15.71 |  | mean of 12 draws; used in data/imperfect |

All with 10,000 macroparticles, where nothing else is said, on a grid of 32x32x64; an empty cell means: not computed. The same table for programs: [`settings.csv`](settings.csv). More numbers, screen by screen, are in
[`data/sections/two_programs_twiss.csv`](../data/sections/two_programs_twiss.csv), [`data/smallest_spot/rftrack.csv`](../data/smallest_spot/rftrack.csv), [`data/three_programs/runs.csv`](../data/three_programs/runs.csv) and
[`data/goals/rftrack_runs.csv.gz`](../data/goals/rftrack_runs.csv.gz).

- **Try 1 nC first**, with `least-emittance-1nC-6ps`: SolM stays at the current its field map is made for, and the programs differ by 4 percent there.
- **At 50 nC the programs do not agree yet**: treat these as places to begin.
- **The smallest spots are hard to hold.** They need the four magnets right to better than 0.1 percent ([tolerance](../data/smallest_spot/tolerance.csv)).
- An uneven laser spot makes the emittance far larger at any of these settings ([starting beams](../data/imperfect/starting_beams.csv.gz)).
