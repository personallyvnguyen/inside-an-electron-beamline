# How accurate is it? Method, numbers, how to repeat

For the page [How accurate is it?](https://pocketbeam.pages.dev/accuracy/). **Programs beside programs and formulas, not beside the machine.** All programs here get the same description of the beamline; if it is wrong, all are wrong together. For real measurements see [findings](findings.md#beside-real-measurements).

Pocketbeam is our own small tracker, RF-Track 2.7.3 the simulation from CERN used as released, Impact-T 3.1.5 a third, independent one. Sizes, emittances and Twiss beta are the geometric mean of x and y; emittance is normalized, rms, all arriving macroparticles.

## 1. Exact formulas

Single parts, where the answer is known: [formulas.csv](../data/accuracy/formulas.csv). Magnets, solenoid and cavity are within 0.022 percent, the push of a charged ball within 0.72 on 32 grid cells, 4.0 on 16, 23 on 8.

![Formulas](../figures/accuracy_formulas.png)

## 2. RF-Track at 130 settings

One knob moved in each run from the start setting of 2 nC; 10,000 macroparticles, 32x32x64 in both: [settings_130.csv.gz](../data/accuracy/settings_130.csv.gz), [summary](../data/accuracy/settings_130_summary.csv). Pocketbeam in percent of RF-Track. One of 131 settings is left out, SolM tilted: its RF-Track run returned no beam. The interval of the mean comes from 4,000 random redraws. The settings were not chosen at random, so it describes this set and not every possible one.

<!--fill:md-settings-->
| Quantity | Screen | Mean, % | Standard deviation | 95 % interval of the mean | Middle 95 % of settings | Largest |
| --- | --- | --- | --- | --- | --- | --- |
| size | YAG1 | -2.90 | 0.26 | -2.95 to -2.86 | -3.25 to -1.94 | -3.57 |
| size | YAG4 | -3.01 | 0.38 | -3.07 to -2.94 | -3.36 to -1.75 | -4.43 |
| size | YAG7 | -2.79 | 0.53 | -2.88 to -2.70 | -3.21 to -1.16 | -4.14 |
| emittance | YAG1 | +0.34 | 0.56 | +0.25 to +0.44 | -0.77 to +1.87 | +3.90 |
| emittance | YAG4 | -0.89 | 0.80 | -1.03 to -0.75 | -3.29 to +0.50 | -3.47 |
| emittance | YAG7 | -1.02 | 0.90 | -1.18 to -0.87 | -3.42 to +0.50 | -4.46 |
| length | YAG1 | +0.54 | 0.21 | +0.51 to +0.58 | +0.42 to +1.32 | +1.55 |
| length | YAG4 | +0.56 | 0.21 | +0.53 to +0.60 | +0.44 to +1.34 | +1.54 |
| length | YAG7 | +0.56 | 0.20 | +0.53 to +0.60 | +0.45 to +1.35 | +1.54 |
| energy | YAG1 | +0.012 | 0.001 | +0.012 to +0.012 | +0.011 to +0.013 | +0.021 |
| energy | YAG4 | +0.005 | 0.001 | +0.005 to +0.006 | +0.002 to +0.006 | +0.014 |
| energy | YAG7 | +0.005 | 0.001 | +0.005 to +0.006 | +0.002 to +0.006 | +0.014 |
| spread | YAG1 | +1.72 | 0.27 | +1.67 to +1.76 | +1.41 to +2.74 | +2.85 |
| spread | YAG4 | +1.24 | 0.29 | +1.20 to +1.29 | +0.85 to +2.22 | +2.36 |
| spread | YAG7 | +1.24 | 0.29 | +1.19 to +1.29 | +0.85 to +2.21 | +2.35 |
| beta | YAG1 | -6.22 | 0.70 | -6.34 to -6.10 | -7.94 to -4.09 | -8.12 |
| beta | YAG4 | -5.17 | 0.95 | -5.32 to -4.99 | -5.99 to -2.00 | -8.84 |
| beta | YAG7 | -4.70 | 1.27 | -4.90 to -4.48 | -5.68 to -0.34 | -6.78 |
<!--/fill:md-settings-->

![130 settings](../figures/accuracy_settings.png)

## 3. By charge

Both programs from the same 10,000 start electrons, three laser spots, only the charge changed: [by_charge.csv](../data/accuracy/by_charge.csv). Pocketbeam in percent of RF-Track, at YAG7.

<!--fill:md-charge-->
8 of 19 runs. The work was stopped on 27 December 2026; the rest is not computed.

| Laser spot | Charge | Size | Emittance | Length | Lost in RF-Track | Lost in Pocketbeam |
| --- | --- | --- | --- | --- | --- | --- |
| 1.88 mm | 10 pC | +1.8 % | +0.2 % | -0.1 % | 0.2 % | 0.0 % |
| 1.88 mm | 30 pC | +2.0 % | +0.2 % | -0.1 % | 0.2 % | 0.0 % |
| 1.88 mm | 100 pC | +2.6 % | +0.1 % | 0.0 % | 0.2 % | 0.0 % |
| 1.88 mm | 300 pC | +6.8 % | +0.7 % | +0.1 % | 0.2 % | 0.0 % |
| 1.88 mm | 1 nC | -3.9 % | -3.5 % | +0.3 % | 0.2 % | 0.0 % |
| 1.88 mm | 3 nC | -3.3 % | -1.6 % | +0.7 % | 0.2 % | 0.0 % |
| 0.50 mm | 1 nC | +6.2 % | +8.4 % | +1.0 % | 0.4 % | 0.0 % |
| 3.50 mm | 50 nC | -19.3 % | -18.0 % | +3.2 % | 1.2 % | 0.0 % |

![By charge](../figures/accuracy_charge.png)
<!--/fill:md-charge-->

## 4. Convergence and noise

One thing changed at a time from 10,000 macroparticles on 32x32x64, against the same program's finest run (Pocketbeam: 200,000 on 64x64x128, steps half as long; RF-Track: 50,000 on 64x64x128): [convergence.csv](../data/accuracy/convergence.csv), settings in [settings.json](../programs/accuracy/settings.json). The RF-Track runs at SolM 440 A are older ones from [rftrack_numerics.csv.gz](../data/rftrack_numerics.csv.gz), without the push behind YAG4; Pocketbeam ran without it there too.

<!--fill:md-convergence-->
113 of 212 RF-Track runs. The work was stopped on 27 December 2026; the rest is not computed.

| Program | Setting | Run | Size at YAG7, against the finest | Emittance | Lost | Seconds x threads |
| --- | --- | --- | --- | --- | --- | --- |
| Pocketbeam | 2 nC, start setting | base | -0.3 % | +2.7 % | 0.00 % | 0.773 |
| Pocketbeam | 2 nC, start setting | n2000 | 0.0 % | +32.5 % | 0.00 % | 0.567 |
| Pocketbeam | 2 nC, start setting | n5000 | -0.3 % | +8.2 % | 0.00 % | 0.618 |
| Pocketbeam | 2 nC, start setting | n20000 | -0.4 % | +0.8 % | 0.00 % | 0.918 |
| Pocketbeam | 2 nC, start setting | n50000 | -0.4 % | +0.4 % | 0.00 % | 1.5 |
| Pocketbeam | 2 nC, start setting | coarse grid | -3.4 % | +5.0 % | 0.00 % | 0.246 |
| Pocketbeam | 2 nC, start setting | fine grid | +0.5 % | +13.1 % | 0.00 % | 5.59 |
| Pocketbeam | 2 nC, start setting | steps twice | +0.5 % | +3.5 % | 0.00 % | 0.449 |
| Pocketbeam | 2 nC, start setting | steps half | -0.7 % | +2.4 % | 0.00 % | 1.25 |
| Pocketbeam | 2 nC, start setting | n2000 coarse grid | -3.3 % | +10.2 % | 0.00 % | 0.097 |
| Pocketbeam | 2 nC, start setting | n50000 fine grid | +0.3 % | +1.2 % | 0.00 % | 6.54 |
| Pocketbeam | 2 nC, start setting | finest | 0.0 % | 0.0 % | 0.00 % | 17.5 |
| Pocketbeam | 2 nC, SolM 440 A | base | -0.5 % | +6.3 % | 0.00 % | 0.499 |
| Pocketbeam | 2 nC, SolM 440 A | n2000 | +4.3 % | +56.8 % | 0.00 % | 0.388 |
| Pocketbeam | 2 nC, SolM 440 A | n5000 | +0.2 % | +15.6 % | 0.00 % | 0.427 |
| Pocketbeam | 2 nC, SolM 440 A | n20000 | -0.8 % | +2.7 % | 0.00 % | 0.667 |
| Pocketbeam | 2 nC, SolM 440 A | n50000 | -0.9 % | +2.5 % | 0.00 % | 1.07 |
| Pocketbeam | 2 nC, SolM 440 A | coarse grid | -5.6 % | +15.4 % | 0.00 % | 0.18 |
| Pocketbeam | 2 nC, SolM 440 A | fine grid | +2.5 % | +25.0 % | 0.00 % | 3.7 |
| Pocketbeam | 2 nC, SolM 440 A | steps twice | +0.5 % | +6.1 % | 0.00 % | 0.289 |
| Pocketbeam | 2 nC, SolM 440 A | steps half | -0.9 % | +6.2 % | 0.00 % | 1.03 |
| Pocketbeam | 2 nC, SolM 440 A | n2000 coarse grid | -4.7 % | +23.2 % | 0.00 % | 0.069 |
| Pocketbeam | 2 nC, SolM 440 A | n50000 fine grid | +0.4 % | +1.9 % | 0.00 % | 4.51 |
| Pocketbeam | 2 nC, SolM 440 A | finest | 0.0 % | 0.0 % | 0.00 % | 13.8 |
| Pocketbeam | 1 nC | base | +1.5 % | +1.4 % | 0.00 % | 0.675 |
| Pocketbeam | 1 nC | n2000 | +50.4 % | +85.3 % | 0.00 % | 0.54 |
| Pocketbeam | 1 nC | n5000 | +12.9 % | +22.3 % | 0.00 % | 0.615 |
| Pocketbeam | 1 nC | n20000 | -2.2 % | -5.7 % | 0.00 % | 1.04 |
| Pocketbeam | 1 nC | n50000 | -3.4 % | -8.4 % | 0.00 % | 1.4 |
| Pocketbeam | 1 nC | coarse grid | -3.3 % | -10.1 % | 0.00 % | 0.238 |
| Pocketbeam | 1 nC | fine grid | +24.4 % | +43.1 % | 0.00 % | 5.19 |
| Pocketbeam | 1 nC | steps twice | +1.4 % | +1.4 % | 0.00 % | 0.439 |
| Pocketbeam | 1 nC | steps half | +1.6 % | +1.5 % | 0.00 % | 1.17 |
| Pocketbeam | 1 nC | n2000 coarse grid | +5.6 % | +6.9 % | 0.00 % | 0.094 |
| Pocketbeam | 1 nC | n50000 fine grid | +2.6 % | +4.9 % | 0.00 % | 6.5 |
| Pocketbeam | 1 nC | finest | 0.0 % | 0.0 % | 0.00 % | 16.2 |
| Pocketbeam | 50 nC | base | -1.8 % | +5.2 % | 0.00 % | 0.726 |
| Pocketbeam | 50 nC | n2000 | +34.1 % | +91.3 % | 0.45 % | 0.727 |
| Pocketbeam | 50 nC | n5000 | +9.3 % | +28.5 % | 0.02 % | 0.615 |
| Pocketbeam | 50 nC | n20000 | -7.5 % | -6.2 % | 0.00 % | 0.903 |
| Pocketbeam | 50 nC | n50000 | -10.2 % | -11.1 % | 0.00 % | 1.47 |
| Pocketbeam | 50 nC | coarse grid | -12.7 % | -11.6 % | 0.00 % | 0.25 |
| Pocketbeam | 50 nC | fine grid | +22.0 % | +55.4 % | 0.27 % | 5.29 |
| Pocketbeam | 50 nC | steps twice | -13.9 % | -1.0 % | 0.00 % | 0.444 |
| Pocketbeam | 50 nC | steps half | +2.3 % | +7.6 % | 0.00 % | 1.2 |
| Pocketbeam | 50 nC | n2000 coarse grid | -2.7 % | +9.3 % | 0.00 % | 0.097 |
| Pocketbeam | 50 nC | n50000 fine grid | 0.0 % | +5.6 % | 0.00 % | 6.01 |
| Pocketbeam | 50 nC | finest | 0.0 % | 0.0 % | 0.00 % | 15.5 |
| Pocketbeam | 2 nC, smallest spot | base | +6.1 % | +6.0 % | 0.00 % | 0.754 |
| Pocketbeam | 2 nC, smallest spot | n2000 | +69.9 % | +70.6 % | 0.00 % | 0.614 |
| Pocketbeam | 2 nC, smallest spot | n5000 | +21.7 % | +21.9 % | 0.00 % | 0.666 |
| Pocketbeam | 2 nC, smallest spot | n20000 | +0.3 % | +0.2 % | 0.00 % | 0.935 |
| Pocketbeam | 2 nC, smallest spot | n50000 | -1.6 % | -1.6 % | 0.00 % | 1.53 |
| Pocketbeam | 2 nC, smallest spot | coarse grid | +5.0 % | +3.2 % | 0.00 % | 0.242 |
| Pocketbeam | 2 nC, smallest spot | fine grid | +37.2 % | +37.7 % | 0.09 % | 6.33 |
| Pocketbeam | 2 nC, smallest spot | steps twice | +5.0 % | +5.7 % | 0.00 % | 0.536 |
| Pocketbeam | 2 nC, smallest spot | steps half | +6.1 % | +5.9 % | 0.00 % | 1.35 |
| Pocketbeam | 2 nC, smallest spot | n2000 coarse grid | +18.8 % | +16.9 % | 0.00 % | 0.105 |
| Pocketbeam | 2 nC, smallest spot | n50000 fine grid | +4.7 % | +4.9 % | 0.05 % | 7.03 |
| Pocketbeam | 2 nC, smallest spot | finest | 0.0 % | 0.0 % | 0.03 % | 18.2 |
| RF-Track 2.7.3 | 2 nC, SolM 440 A | push every 1 mm, 10 emission steps | -0.1 % | +5.5 % | 0.16 % | 922 |
| RF-Track 2.7.3 | 2 nC, SolM 440 A | push every 1 mm | -0.2 % | +3.0 % | 0.11 % | 973 |
| RF-Track 2.7.3 | 2 nC, SolM 440 A | push every 1 mm, 30 emission steps | 0.0 % | +3.2 % | 0.01 % | 956 |
| RF-Track 2.7.3 | 2 nC, SolM 440 A | push every 1 mm, 300 emission steps | -0.6 % | +3.4 % | 0.44 % | 1.09e+03 |
| RF-Track 2.7.3 | 2 nC, SolM 440 A | push every 2 mm | -0.4 % | +2.9 % | 0.11 % | 641 |
| RF-Track 2.7.3 | 2 nC, SolM 440 A | base | -0.5 % | +3.1 % | 0.11 % | 388 |
| RF-Track 2.7.3 | 2 nC, SolM 440 A | n50000 | -0.5 % | -0.8 % | 0.04 % | 1.74e+03 |
| RF-Track 2.7.3 | 2 nC, SolM 440 A | finest | 0.0 % | 0.0 % | 0.04 % | 3.2e+03 |
<!--/fill:md-convergence-->

Noise: one standard deviation of the usual run, of runs with 9,990 to 10,010 macroparticles and of other quasi-random draws. RF-Track's fully random draws are no part of it: they are another way to start, not only another draw.

<!--fill:md-noise-->
| Setting | Pocketbeam, emittance | Pocketbeam, size | RF-Track, emittance | RF-Track, size |
| --- | --- | --- | --- | --- |
| 2 nC, start setting | 0.60 % | 0.02 % | 0.08 % | 0.01 % |
| 2 nC, SolM 440 A | 1.13 % | 0.09 % | not run | not run |
| 1 nC | 0.78 % | 0.47 % | 0.05 % | 0.03 % |
| 50 nC | 0.44 % | 0.32 % | 0.05 % | 0.05 % |
| 2 nC, smallest spot | 0.68 % | 0.68 % | 0.04 % | 0.04 % |
| 10 pC | 0.07 % | 0.00 % | 0.01 % | 0.01 % |
| 100 pC | 0.09 % | 0.01 % | not computed | not computed |
| 1 nC, start setting | 0.55 % | 0.03 % | 0.04 % | 0.02 % |
| 10 nC, wide laser spot | 0.59 % | 0.13 % | 0.30 % | 0.05 % |
<!--/fill:md-noise-->

![Convergence](../figures/accuracy_convergence.png)

- Few macroparticles make the emittance larger. In Pocketbeam at 1 nC and 50 nC a coarse grid makes it smaller, and the two errors partly cancel in the usual run.
- A finer grid needs more macroparticles: Pocketbeam's emittance with 10,000 on 64x64x128 is further from the finest run than on 32x32x64, at every setting.
- The finest run is the best we have, not the truth.

## 5. Computing time

`seconds` and `threads` in [convergence.csv](../data/accuracy/convergence.csv). Pocketbeam: one core of an Apple M5 Pro. RF-Track: one to four cores of Intel processors under Linux, beside other work; seconds times threads is an upper bound. Different processors, so read it as an order of magnitude.

![Computing time](../figures/accuracy_seconds.png)

## 6. Where the programs do not agree

[disagree.csv](../data/accuracy/disagree.csv), [three_smallest_spot.csv](../data/accuracy/three_smallest_spot.csv), [three programs](../data/three_programs/runs.csv). At YAG7:

<!--fill:md-disagree-->
| Run | What | Laser spot off centre | RF-Track: lost, emittance, size | Pocketbeam: lost, emittance, size |
| --- | --- | --- | --- | --- |
| 1000_gauss | straight machine, other laser spot | 0.00 mm | 0.6 %, 6.22 mm mrad, 0.480 mm | 0.0 %, 6.01 mm mrad, 0.476 mm |
| 1000_m0_after | crooked machine, steered | not kept | 1.8 %, 1.01 mm mrad, 0.111 mm | 0.0 %, 1.05 mm mrad, 0.117 mm |
| 1000_m0_before | crooked machine | 0.13 mm | 1.8 %, 1.01 mm mrad, 0.109 mm | 0.0 %, 1.05 mm mrad, 0.116 mm |
| 1000_m1_after | crooked machine, steered | not kept | 4.4 %, 1.10 mm mrad, 0.114 mm | 0.0 %, 1.06 mm mrad, 0.116 mm |
| 1000_m1_before | crooked machine | 0.42 mm | 4.4 %, 1.10 mm mrad, 0.114 mm | 0.0 %, 1.06 mm mrad, 0.116 mm |
| 1000_m2_after | crooked machine, steered | not kept | 2.2 %, 1.02 mm mrad, 0.110 mm | 0.0 %, 1.05 mm mrad, 0.116 mm |
| 1000_m2_before | crooked machine | 0.14 mm | 2.2 %, 1.02 mm mrad, 0.110 mm | 0.0 %, 1.05 mm mrad, 0.116 mm |
| 1000_m3_after | crooked machine, steered | not kept | 7.1 %, 1.24 mm mrad, 0.124 mm | 0.0 %, 1.06 mm mrad, 0.116 mm |
| 1000_m3_before | crooked machine | 0.45 mm | 7.1 %, 1.22 mm mrad, 0.122 mm | 0.0 %, 1.07 mm mrad, 0.117 mm |
| 1000_m4_after | crooked machine, steered | not kept | 6.2 %, 1.22 mm mrad, 0.122 mm | 0.0 %, 1.05 mm mrad, 0.116 mm |
| 1000_m4_before | crooked machine | 0.43 mm | 6.2 %, 1.21 mm mrad, 0.121 mm | 0.0 %, 1.06 mm mrad, 0.116 mm |
| 1000_m5_after | crooked machine, steered | not kept | 1.5 %, 0.98 mm mrad, 0.108 mm | 0.0 %, 1.05 mm mrad, 0.116 mm |
| 1000_m5_before | crooked machine | 0.22 mm | 1.5 %, 0.98 mm mrad, 0.108 mm | 0.0 %, 1.05 mm mrad, 0.116 mm |
| 1000_m6_before | crooked machine | 0.54 mm | 14.5 %, 1.91 mm mrad, 0.187 mm | 0.0 %, 1.06 mm mrad, 0.117 mm |
| 1000_m7_before | crooked machine | 0.70 mm | 14.0 %, 1.60 mm mrad, 0.158 mm | 0.0 %, 1.06 mm mrad, 0.115 mm |
| 1000_m8_before | crooked machine | 0.17 mm | 2.0 %, 1.00 mm mrad, 0.109 mm | 0.0 %, 1.05 mm mrad, 0.116 mm |
| 1000_m9_before | crooked machine | 0.64 mm | 10.3 %, 1.37 mm mrad, 0.134 mm | 0.0 %, 1.06 mm mrad, 0.116 mm |
| 1000_off05 | laser spot off centre | 0.50 mm | 8.1 %, 1.34 mm mrad, 0.133 mm | 0.0 %, 1.06 mm mrad, 0.116 mm |
| 1000_off1 | laser spot off centre | 1.00 mm | 25.1 %, 2.57 mm mrad, 0.271 mm | 0.0 %, 1.08 mm mrad, 0.115 mm |
| 1000_patches | straight machine, other laser spot | 0.00 mm | 1.7 %, 4.84 mm mrad, 0.392 mm | 0.0 %, 4.95 mm mrad, 0.407 mm |
| 1000_ring | straight machine, other laser spot | 0.00 mm | 1.2 %, 6.92 mm mrad, 0.537 mm | 0.0 %, 7.03 mm mrad, 0.547 mm |
| 1000_straight | straight machine | 0.00 mm | 0.4 %, 0.97 mm mrad, 0.109 mm | 0.0 %, 1.05 mm mrad, 0.116 mm |
| 50000_gauss | straight machine, other laser spot | 0.00 mm | 10.5 %, 42.32 mm mrad, 1.152 mm | 18.0 %, 31.51 mm mrad, 1.002 mm |
| 50000_m0_before | crooked machine | 0.13 mm | 4.3 %, 23.11 mm mrad, 0.929 mm | 0.1 %, 16.38 mm mrad, 0.735 mm |
| 50000_m1_before | crooked machine | 0.42 mm | 9.4 %, 26.64 mm mrad, 1.022 mm | 0.0 %, 16.24 mm mrad, 0.743 mm |
| 50000_straight | straight machine | 0.00 mm | 1.2 %, 19.28 mm mrad, 0.904 mm | 0.0 %, 15.80 mm mrad, 0.730 mm |
<!--/fill:md-disagree-->

- Start setting, 2 nC, beam size at YAG7: RF-Track 3.71 mm, Pocketbeam 3.63, Impact-T 3.60. The difference arises close to the cathode; without the push between electrons RF-Track and Impact-T agree within 0.1 percent.
- With the laser spot off centre RF-Track loses electrons before the first screen, more the further it is off; Pocketbeam loses none. **The reason is open.**

![Where the programs part](../figures/accuracy_disagree.png)

## Repeat it

```bash
python3 research/scripts/accuracy.py out                  # every figure from the tables, needs numpy and matplotlib
(cd awa_twin_apps/web_demo/shared/live/rust && cargo build --release)
python3 research/programs/accuracy/pocketbeam_runs.py runs.jsonl awa_twin_apps/web_demo/shared/live/rust/target/release/fast_twin start
cd research/programs/accuracy && PYTHONPATH=../library LANES=2 python3 rftrack_runs.py out start   # needs RF-Track and the twin, hours
```

The runs by charge and of the crooked machines: [`programs/imperfect/rf5.py`](../programs/imperfect/rf5.py). How many runs are in, and how many are planned: [runs.csv](../data/accuracy/runs.csv).
