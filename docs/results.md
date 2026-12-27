# The best settings and the narrowest beams found in simulation

Simulated, not measured. We do not know whether the team of the machine knows these settings already.

## Best settings at 1 nC and 50 nC

The machine runs mostly at these two charges. We looked for the least emittance at the end of the line.

| At YAG7, RF-Track / Pocketbeam | 1 nC, 6 ps | 50 nC, 6 ps | 1 nC, 12 ps | 50 nC, 12 ps |
|---|---|---|---|---|
| Emittance x, mm mrad | 1.45 / 1.51 | 22.3 / 18.6 | 0.97 / 1.03 | 19.6 / 17.0 |
| Emittance y, mm mrad | 1.34 / 1.40 | 21.5 / 19.6 | 0.90 / 0.97 | 19.3 / 17.2 |
| Energy, MeV | 62.2 / 62.2 | 61.5 / 61.6 | 62.2 / 62.2 | 61.9 / 61.9 |
| Twiss alpha x | -3.17 / -3.43 | 0.56 / 0.73 | -1.47 / -1.56 | 2.41 / 1.28 |
| Twiss alpha y | -10.1 / -9.24 | -0.24 / 0.40 | -4.27 / -4.13 | 1.26 / 0.60 |
| Twiss beta x, m | 3.51 / 3.94 | 0.61 / 0.27 | 1.88 / 2.08 | 11.4 / 6.19 |
| Twiss beta y, m | 38.8 / 35.2 | 2.74 / 1.54 | 17.1 / 16.6 | 10.7 / 5.60 |
| Twiss gamma x, 1/m | 3.14 / 3.24 | 2.15 / 5.75 | 1.68 / 1.65 | 0.60 / 0.42 |
| Twiss gamma y, 1/m | 2.66 / 2.46 | 0.39 / 0.75 | 1.13 / 1.09 | 0.24 / 0.24 |
| Lost, percent | 0.07 / 0.00 | 0.64 / 0.00 | 0.15 / 0.00 | 0.59 / 0.00 |
| Size x, rms, mm | 0.20 / 0.22 | 0.33 / 0.20 | 0.12 / 0.13 | 1.36 / 0.93 |
| Size y, rms, mm | 0.65 / 0.63 | 0.69 / 0.50 | 0.36 / 0.36 | 1.31 / 0.89 |

| Setting | 1 nC, 6 ps | 50 nC, 6 ps | 1 nC, 12 ps | 50 nC, 12 ps |
|---|---|---|---|---|
| SolM, A | 440.00 | 474.83 | 500.00 | 500.00 |
| SolL1, A | 157.82 | 1.83 | 5.12 | 0.28 |
| SolL2, A | 8.87 | 119.31 | 22.15 | 290.24 |
| SolL4, A | 41.61 | 123.85 | 121.45 | 350.00 |
| Laser spot, rms, mm | 0.50 | 3.75 | 0.50 | 3.50 |
| Laser pulse, ps | 5.99 | 6.00 | 12.00 | 12.00 |
| Gun phase, degrees | -12.13 | -22.96 | -2.38 | -16.37 |
| L1 phase, degrees | 6.52 | -8.26 | 2.91 | -1.37 |
| L2 phase, degrees | -11.16 | -6.90 | -17.10 | -6.04 |
| DQ4 K1, 1/m² | -10.00 | -5.70 | -10.00 | 5.30 |
| DQ5 K1, 1/m² | -7.09 | 1.59 | 1.40 | -8.82 |
| DQ6 K1, 1/m² | 10.00 | 5.37 | 9.39 | -0.05 |
| DQ7 K1, 1/m² | 3.50 | -0.73 | -1.27 | 4.08 |

SolBF is 550 A and all six linac cavities are on; every other knob is as in `lattices/state_2026-11-19.yaml`. The numbers at YAG4 and all digits are in [best.json](../awa_twin_apps/web_demo/results/best.json); each setting is a file too: [1 nC, 6 ps](../awa_twin_apps/web_demo/results/best-1nC-6ps.yaml), [50 nC, 6 ps](../awa_twin_apps/web_demo/results/best-50nC-6ps.yaml), [1 nC, 12 ps](../awa_twin_apps/web_demo/results/best-1nC-12ps.yaml), [50 nC, 12 ps](../awa_twin_apps/web_demo/results/best-50nC-12ps.yaml).

- **Try 1 nC with a 6 ps pulse first.** SolM is at 440 A there, the current its field map is made for. In the other three it is higher, where we only scaled the map.
- **50 nC is not settled.** RF-Track's spot at YAG7 is about 45 percent larger than Pocketbeam's, and at another 50 nC setting a finer grid still raises RF-Track's emittance at YAG4 by 15 percent. The difference arises close to the cathode; the reason is still being checked. Wakefields are not in the model.
- **All four assume** a straight machine, a round, even laser spot, and a pipe of 25 mm radius to YAG4 and 15 mm behind it. We do not know the real pipe.
- **The energy with all cavities on** is 62.6 MeV at the crest in the model. We were told about 65 MeV.
- **How they were found:** in sections, judged at YAG4 and then at YAG7. Judged at YAG1 alone, a 50 nC beam loses 39 to 60 percent of its electrons later ([the search](https://pocketbeam.pages.dev/finding-the-best/#sections)).

## If laser and machine are not perfect

Pocketbeam alone, 10,000 particles, no wakefields, the pipe as assumed above; two settings of ours for 1 nC and 50 nC, not set again for each case. Pictures, all numbers and what they rest on: [the page](https://pocketbeam.pages.dev/not-perfect/); every number with standard deviation and standard error at YAG1, YAG4 and YAG7: [beams.csv](../awa_twin_apps/web_demo/imperfect/beams.csv).

| Emittance at YAG7 against the even spot, mean of 12 draws ± standard deviation, percent | 1 nC | 50 nC |
|---|---|---|
| Gaussian spot, as wide (rms) | +471 ± 1 | +99 ± 1, 18 percent lost |
| Gaussian spot cut at 1 sigma | +7 ± 1 | -1 ± 1 |
| Ring | +568 ± 0.4 | +381 ± 3, 48 percent lost |
| Patches, 20 percent uneven | +70 ± 15 | +104 ± 30, 3 percent lost |
| One side brighter by 25 percent | +54 ± 4 | +92 ± 12, 1 percent lost |
| Spot 1 mm off centre | +3 ± 1 | +8 ± 1 |

| 100 random machines, every part off by | Bring the beam to YAG7, before / after steering: 1 nC | 50 nC | Emittance before anything is done / after steering, centring and focusing: 1 nC | 50 nC |
|---|---|---|---|---|
| 0.1 mm | 100 / 100 | 100 / 100 | +0.1 / +0.1 percent | +0.9 / +0.9 percent |
| 0.3 mm | 100 / 100 | 97 / 100 | +0.6 / +0.6 percent | +6.8 / +2.0 percent |
| 1 mm | 91 / 100 | 32 / 97 | +6.9 / +6.3 percent | +24 / +14 percent |

- **An uneven laser spot costs far more than parts that are 0.3 mm off.** For crooked machines the two programs disagree: RF-Track loses 1.5 to 14.5 percent of the electrons before the first screen in ten machines at 1 nC, ours none; the reason is being checked. RF-Track computed four of the starting beams at 1 nC; its emittances differ from ours by 2 to 8 percent. At 50 nC and for crooked machines the comparison is still running.
- **A quadrupole scan** of the simulated beam, with errors, finds the emittance within 4 percent on average at 1 nC. At 50 nC neither the textbook formula nor a fit with the push between electrons finds it.
- **The beam of 2021:** about 23 mm mrad are missing in ours. An uneven laser spot adds 7 to 26 in our simulation of that day. It is a possible cause, not shown.

## The narrow tube and the smallest spot

With 2,000 pC, about 12 billion electrons in one bunch, 95 of 100 electrons pass a tube with a radius of 0.24 mm in RF-Track. That is the narrowest we found with the magnets DQ4 to DQ7, and it needs the laser, the gun, the solenoids and the phases changed as well. The four magnets alone reach 0.59 mm.

On one screen the beam gets smaller. With 50,000 particles the same setting gives 0.0147 mm in RF-Track, 0.0181 mm in Impact-T and 0.0193 mm in Pocketbeam. So we say about 0.02 mm. The details that follow are RF-Track's with 10,000 particles: 0.0159 mm rms, 0.0131 mm wide and 0.0182 mm high, and 99.1 percent of the electrons arrive. The laser spot and its length, the gun phase, the solenoids, the cavity phases and the magnets DQ4 to DQ7 change for it. It is hard to hold: magnets off by 0.1 percent typically give 0.036 mm. With the four magnets alone the spot is 0.074 mm.

The start setting in the tables is the machine's state of 19 November 2026. We do not know what it was set for, so it is no measure of how narrow that beam could have been made.

The page with pictures, all knobs and the settings to try: `/results/` of the web demo. The same as files:
[cases.csv](../awa_twin_apps/web_demo/results/cases.csv), [cases.yaml](../awa_twin_apps/web_demo/results/cases.yaml),
[configurations.csv](../awa_twin_apps/web_demo/results/configurations.csv),
[configurations.yaml](../awa_twin_apps/web_demo/results/configurations.yaml). The scripts are on the branch
`study-best-settings`.

| Goal | Charge, pC | Unit | Start setting, 19 Nov 2026 | Found, RF-Track | Same setting, our fast program | Only the quadrupoles changed |
|---|---|---|---|---|---|---|
| Many electrons through a narrow tube | 100 | mm | 2.58 | 0.237 | 0.235 | the same |
| A small spot on the last screen | 100 | mm | 1.56 | 0.0044 | 0.0048 | 0.101 |
| The same, only the quadrupoles | 100 | mm | 1.56 | 0.101 | 0.101 | the same |
| Many electrons through a narrow tube | 500 | mm | 1.01 | 0.31 | 0.313 | the same |
| A small spot on the last screen | 500 | mm | 0.365 | 0.0087 | 0.0098 | 0.205 |
| The same, only the quadrupoles | 500 | mm | 0.365 | 0.205 | 0.221 | the same |
| Many electrons through a narrow tube | 1000 | mm | 3.63 | 0.329 | 0.315 | the same |
| The same, only the quadrupoles | 1000 | mm | 1.59 | 0.0844 | 0.0846 | the same |
| Many electrons through a narrow tube | 2000 | mm | 7.87 | 0.244 | 0.258 | 0.593 |
| A small spot on the last screen | 2000 | mm | 3.7 | 0.0159 | 0.0196 | 0.0737 |
| The same, only the quadrupoles | 2000 | mm | 3.7 | 0.0737 | 0.0726 | the same |
| Many electrons through a narrow tube | 3000 | mm | 11.2 | 0.292 | 0.292 | 0.869 |
| The same, only the quadrupoles | 3000 | mm | 5.35 | 0.0865 | 0.0856 | the same |
| A low emittance (an orderly beam) | 3000 | mm mrad | 7.67 | not run | 2.01 | not run |

10,000 macroparticles each. "Through a narrow tube" is the radius that 95 % of the particles stay within over 30 cm, 4.6 m
after YAG4 (an assumed place). "The same" in the last column means that the setting found changes only the quadrupoles DQ4 to DQ7: for the tube at 100, 500 and
1,000 pC no other setting was run in RF-Track at this accuracy. The three smallest spots are given as sqrt((sx^2 + sy^2) / 2), the others as sqrt(sx sy). "Not run" in the RF-Track column means that only our own program found the setting.
Space charge is on over the whole line, also after YAG4, where the twin leaves it out.

## How far to trust it

- **Simulated, not measured.** The project itself writes that the real spots on some screens are two to three times larger than the twin's. When we computed [measurements of 2021](https://pocketbeam.pages.dev/real-beam/), made with the older gun, our beam heights were 12.5 percent off at settings the fit had not seen, and our beam was more orderly than the real one. So expect the real machine to reach less than this page says.
- **Two programs.** Our own fast program tried about 37,000 settings in all. The lowest ones were run again in RF-Track, the simulation the project uses. The table shows what both give for the same setting. For the tubes and for the spots with four magnets they are at most 8 percent apart. For the smallest spots they are further apart. At 2,000 pC RF-Track gives 0.0159 mm and our program 0.0196 mm.
- **How exact RF-Track itself is.** At the project's usual accuracy RF-Track's own result has not settled: without the electrons' push its emittance on YAG1 is 2.70 mm mrad, and 2.42 with a 1,000 times smaller error allowed in each step. With the push, a finer grid adds about 6 percent. And it releases the electrons from the cathode in 10 steps; for a small laser spot at 1,000 pC that lost 18 percent of them, where 300 steps lost 0.15 percent. So every setting here is run again more finely: 300 steps at the cathode, for the smallest spots 100 (100 pC), 145 (500 pC) and 202 (2,000 pC). For the smallest spot a grid twice as fine behind YAG4 gives the same size; with 50,000 macroparticles the whole run gives 0.0147 mm (0.0120 by 0.0169), and 99.0 percent of the electrons arrive. An exact sum over pairs of electrons gave 2 to 3 percent there, so the share of electrons kept is uncertain by about that much for small laser spots. How the electrons' push right in front of the cathode is computed is still being checked.
- **Which magnets really stand there.** The project's twin has ten upright four-pole magnets in the straight line. The laboratory's papers call the first three, DQ1 to DQ3, [rotated ones](https://proceedings.jacow.org/ipac2019/papers/wepts094.pdf), and the project's own device list puts DQ8 to DQ10 on the side branch. So a setting that needs them may not work on the machine. The settings with only DQ4 to DQ7 do not have this problem.
- **The push after YAG4.** The project's twin leaves out the electrons' push on each other after YAG4. We switched it on, because it matters at these charges.
- **The settings are precise on paper only.** The simulated beam is centred and every magnet stands exactly in place. A real beam has to be centred first.
- **Units.** The currents are the twin's. The project fits that the real reading of the solenoids between the cavities is the twin's value divided by 2.7, and of the gun's two solenoids divided by 1.018.
- **The laboratory has optimized before.** Neveu and others searched gun and linac settings for [1 nC and 40 nC in 2017](https://proceedings.jacow.org/IPAC2017/papers/thpab155.pdf). The 17.6 mm wide, 30 cm long tube comes from [a structure described in 2013](https://proceedings.jacow.org/ipac2013/papers/wepfi031.pdf). Flat beams: [Xu and others, 2019](https://www.osti.gov/biblio/1568873).
