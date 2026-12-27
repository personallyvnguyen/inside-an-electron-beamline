# The best settings found in simulation

Simulated, not measured. We do not know whether the team of the machine knows these settings already.

With 2,000 pC, about 12 billion electrons in one bunch, the simulated machine as it was set on 19 November 2026 needs a tube with a radius of 7.9 mm to let 95 of 100 electrons through. The best setting we found needs 0.24 mm, which is 32 times narrower and confirmed by RF-Track. Switching on only four-pole magnets gives 0.59 mm; the rest of the gain needs the laser, the solenoids and the phases too.

The page with pictures, all knobs and the settings to try: `/results/` of the web demo. The same as files:
[cases.csv](../awa_twin_apps/web_demo/results/cases.csv), [cases.yaml](../awa_twin_apps/web_demo/results/cases.yaml),
[configurations.csv](../awa_twin_apps/web_demo/results/configurations.csv),
[configurations.yaml](../awa_twin_apps/web_demo/results/configurations.yaml). The scripts are on the branch
`study-best-settings`.

| Goal | Charge, pC | Unit | 19 Nov 2026 setting | Best, RF-Track | Best, our fast program | Only the quadrupoles changed |
|---|---|---|---|---|---|---|
| As many electrons as possible through a narrow tube | 100 | mm | 2.58 | 0.237 | not run | not run |
| The smallest spot on the last screen | 100 | mm | 1.56 | 0.101 | not run | not run |
| As many electrons as possible through a narrow tube | 500 | mm | 1.01 | 0.31 | 0.337 | not run |
| The smallest spot on the last screen | 500 | mm | 0.365 | 0.205 | 0.228 | not run |
| As many electrons as possible through a narrow tube | 1000 | mm | 3.63 | 0.329 | 0.326 | not run |
| The smallest spot on the last screen | 1000 | mm | 1.59 | 0.0844 | 0.101 | not run |
| As many electrons as possible through a narrow tube | 2000 | mm | 7.87 | 0.244 | 0.258 | 0.593 |
| The smallest spot on the last screen | 2000 | mm | 3.7 | 0.0737 | 0.0857 | not run |
| As many electrons as possible through a narrow tube | 3000 | mm | 11.2 | 0.292 | 0.82 | 0.869 |
| The smallest spot on the last screen | 3000 | mm | 5.35 | 0.0865 | 0.0952 | not run |
| The most orderly beam (lowest emittance) | 3000 | mm mrad | 7.67 | not run | 1.89 | not run |

10,000 macroparticles each. "Through a narrow tube" is the radius that 95 % of the particles stay within over 30 cm, 4.6 m
after YAG4 (an assumed place). "Not run" means that RF-Track has not confirmed the setting: it is a candidate, not a result.
Space charge is on over the whole line, also after YAG4, where the twin leaves it out.

## How far to trust it

- **Simulated, not measured.** The project itself writes that the real spots on some screens are two to three times larger than the twin's. Expect that the real machine reaches less than this page says.
- **Two programs.** Our own fast program searched through thousands of settings for each charge and goal, three times from different starts. The winners were run again in RF-Track, the simulation the project uses. The table shows both numbers.
- **How exact RF-Track itself is.** At the project's usual accuracy RF-Track's own result has not settled: without the electrons' push its emittance on YAG1 is 2.70 mm mrad, and 2.42 when it is computed 1,000 times more exactly. With the push, a finer grid adds about 6 percent. And it releases the electrons from the cathode in 10 steps; for a small laser spot at 1,000 pC that lost 18 percent of them, where 300 steps lost 0.15 percent. So every setting here is run again with all three improved, and each case says whether that has been done. An exact sum over pairs of electrons gave 2 to 3 percent there, so the share of electrons kept is uncertain by about that much for small laser spots. RF-Track also has one part of the cathode's mirror push the wrong way round; that makes sizes 2 to 3 percent and the emittance 4 to 5 percent too large at 2,000 pC, and it is not corrected here.
- **Which magnets really stand there.** The project's twin has ten upright four-pole magnets in the straight line. The laboratory's papers call the first three, DQ1 to DQ3, [rotated ones](https://proceedings.jacow.org/ipac2019/papers/wepts094.pdf), and the project's own device list puts DQ8 to DQ10 on the side branch. So a setting that needs them may not work on the machine. The settings with only DQ4 to DQ7 do not have this problem.
- **The push after YAG4.** The project's twin leaves out the electrons' push on each other after YAG4. We switched it on, because it matters at these charges. The CSV has the numbers without it too.
- **The settings are precise on paper only.** The simulated beam is centred and every magnet stands exactly in place. A real beam has to be centred first.
- **Units.** The currents are the twin's. The project fits that the real reading of the solenoids between the cavities is the twin's value divided by 2.7, and of the gun's two solenoids divided by 1.018.
- **The laboratory has optimized before.** Neveu and others searched gun and linac settings for [1 nC and 40 nC in 2017](https://proceedings.jacow.org/IPAC2017/papers/thpab155.pdf). The 17.6 mm wide, 30 cm long tube comes from [a structure described in 2013](https://proceedings.jacow.org/ipac2013/papers/wepfi031.pdf). Flat beams: [Xu and others, 2019](https://www.osti.gov/biblio/1568873).
