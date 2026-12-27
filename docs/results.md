# The narrowest beams found in simulation

Simulated, not measured. We do not know whether the team of the machine knows these settings already.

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
