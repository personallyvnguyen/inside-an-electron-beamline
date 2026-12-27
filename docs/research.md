# Compared with other research

The text of the web demo's page `research/`. Simulated, not measured, where it says so.

## Emittance against charge

Normalized, rms, whole bunch; two planes as their geometric mean. Ours: the small tracker at YAG4, laser disk 3.75 mm in radius.

| Where | What | nC | mm mrad | Note | Source |
|---|---|---|---|---|---|
| PITZ, Germany | measured, other laboratories | 0.02 | 0.108 | Measured, whole bunch, best setting for each charge. |  [13] |
| PITZ, Germany | measured, other laboratories | 0.1 | 0.212 | Measured, whole bunch, best setting for each charge. |  [13] |
| PITZ, Germany | measured, other laboratories | 0.25 | 0.328 | Measured, whole bunch, best setting for each charge. |  [13] |
| PITZ, Germany | measured, other laboratories | 1 | 0.697 | Measured, whole bunch, best setting for each charge. |  [13] |
| PITZ, Germany | measured, other laboratories | 2 | 1.251 | Measured, whole bunch, best setting for each charge. |  [13] |
| SwissFEL test injector, Switzerland | measured, other laboratories | 0.01 | 0.14 | Measured, whole bunch. |  [14] |
| SwissFEL test injector, Switzerland | measured, other laboratories | 0.2 | 0.3 | Measured, whole bunch. |  [14] |
| LCLS, California | measured, central 95 percent only | 0.25 | 0.85 | Measured, central 95 percent only, so the whole bunch is larger. |  [16] |
| LCLS, California | measured, central 95 percent only | 1 | 1.2 | Measured, central 95 percent only. The whole bunch gave 1.5 and more. |  [15] |
| This beamline, 2023 | measured here | 1 | 70.8 ± 14.4 | Measured on a beamline its authors call un-optimized: 54.8 and 91.4, here their geometric mean. |  [7] |
| This beamline, 2019 | measured here | 1 | 20.3 ± 2.1 | Measured on a beam made flat on purpose: 213.2 and 1.93, here their geometric mean. |  [6] |
| This laboratory's gun, OPAL | simulated by the laboratory | 1 | 1.08 | Simulated by the laboratory: gun alone, small laser spot, three settings optimized. |  [2] |
| This laboratory's gun, three codes | simulated by the laboratory | 1 | 1.16 | Simulated by the laboratory with OPAL, GPT and ASTRA: gun alone, small laser spot. |  [1] |
| Planned new gun, ASTRA | simulated by the laboratory | 1 | 1.5 | Simulated by the laboratory, read as “about 1.5” in the text. |  [5] |
| Planned new gun, ASTRA | simulated by the laboratory | 50 | 60 | Simulated by the laboratory, read as “about 60” in the text. |  [5] |
| This website, magnets as they start | simulated on this website, start | 0.1 | 2.36 |  | ours |
| This website, magnets as they start | simulated on this website, start | 0.5 | 2.84 |  | ours |
| This website, magnets as they start | simulated on this website, start | 1 | 4.14 |  | ours |
| This website, magnets as they start | simulated on this website, start | 2 | 6.34 | RF-Track itself gives 6.11 here. | ours |
| This website, magnets as they start | simulated on this website, start | 3 | 8.28 |  | ours |
| This website, best of 13 focusing currents | simulated on this website, best focusing | 0.1 | 2.36 | Focusing coil SolM at 399 A. | ours |
| This website, best of 13 focusing currents | simulated on this website, best focusing | 0.5 | 2.68 | Focusing coil SolM at 415 A. | ours |
| This website, best of 13 focusing currents | simulated on this website, best focusing | 1 | 2.9 | Focusing coil SolM at 445 A. | ours |
| This website, best of 13 focusing currents | simulated on this website, best focusing | 2 | 3.34 | Focusing coil SolM at 475 A. | ours |
| This website, best of 13 focusing currents | simulated on this website, best focusing | 3 | 4.09 | Focusing coil SolM at 490 A. | ours |

Sources 1 and 2 find 1.16 and 1.08 mm mrad for the older gun at 1 nC. Our tracker gives 1.04 and 0.96 with that gun's fields, rebuilt from a figure of source 1, and 50,000 macroparticles: 10 and 11 percent less. One degree of gun phase changes it by about 5 percent. Emittances of small laser spots are therefore not absolute numbers.

## Difference in emittance between programs, percent

| Which two | Usual | Largest | Note | Source |
|---|---|---|---|---|
| OPAL and Impact-T, 0.1 nC, wide laser spot | 0.3 |  | End of the line. |  [4] |
| OPAL and GPT, 0.1 nC, wide laser spot | 12 |  | End of the line. |  [4] |
| OPAL and Impact-T, 10 nC | 3 |  | End of the line. |  [4] |
| OPAL and GPT, 10 nC | 16 |  | End of the line. |  [4] |
| All three, 0.1 nC, small laser spot |  | 30 | Behind the gun. The paper gives only the largest difference. |  [4] |
| Our tracker and RF-Track, first screen | 0.4 | 6.8 | 130 runs, each with one setting changed or one part moved, 10,000 macroparticles in both. | ours |
| Our tracker and RF-Track, last screen | 0.8 | 6.4 | 130 runs, each with one setting changed or one part moved, 10,000 macroparticles in both. | ours |

## Seconds for one setting

The first four are this beamline, the others another one.

| Program | Seconds | On | Note | Source |
|---|---|---|---|---|
| OPAL, 40 nC | 590 | 8 cores | The laboratory's own runs. |  [12] |
| RF-Track, 2 nC | about 60 | 4 threads of a Linux PC | 2,000 macroparticles, 55 to 72 s. | ours |
| Our small tracker, 2 nC | 0.2 | 1 thread, Chrome on a Mac mini, M5 Pro | 2,000 macroparticles. | ours |
| Neural network trained on OPAL | 0.001 | 1 core | The paper says under one millisecond. Before that it needed hundreds of OPAL runs. |  [12] |
| ASTRA | 264 | 1 laptop | With the electrons' own push. |  [19] |
| Ocelot | 22.1 | 1 laptop | With the electrons' own push. |  [19] |
| Cheetah | 0.00079 | 1 laptop | Without the electrons' own push, magnets as simple lenses. |  [19] |

## Claims on the site

| Claim | Verdict | Why |
|---|---|---|
| 300 MeV per metre have been reached | True, but not at this laboratory | A second bunch gained 320 ± 17 MeV per metre at SLAC in 2016 [23]. At Argonne electrons gained 150 MeV per metre [22]. The laboratory's “above 300 MV/m” is the strength of the field in one test cell, worked out from the radio power; no beam rode on it [21]. |
| Wakefields could make accelerators shorter | Supported as an aim, not yet as a machine | The people who work on it list what is still missing, among it many stages one after another and a better share of the energy [24]. Two stages have been shown [22]. Most of these authors build such accelerators, so they are not neutral. |
| There are about 30,000 accelerators | Out of date | A 2024 lecture for the CERN Accelerator School says over 50,000, most of them not for physics [25]. The 30,000 is an older count. |
| The beam reaches about 45 MeV with four cavities | Near | Papers give 40 to 43 MeV for this way of running it, or near it, and 63 to 65 MeV with all six cavities [6] [8] [5] [4] [3]. |
| The digital twin is close to the real machine | Open for beam quality | Beside open measurements of 2021, made with the older gun, our beam heights are [12.5 percent off](https://pocketbeam.pages.dev/real-beam/) at settings the fit had not seen, and our beam lacks about 23 mm mrad of emittance. We found no published emittance of today's beamline at settings one could repeat. The two published values at 1 nC are 5 and 17 times ours [6] [7]. |

## Sources

1. N. Neveu and others. [Benchmark of RF photoinjector and dipole using ASTRA, GPT, and OPAL](https://accelconf.web.cern.ch/napac2016/papers/thpoa46.pdf). NAPAC 2016, THPOA46. Read in full. Took: 1.16 mm mrad at 1 nC for this laboratory's gun (page 1195), and the settings of Table 2.
2. N. Neveu, J. Larson, J. G. Power, L. Spentzouris. [Photoinjector optimization using a derivative-free, model-based trust-region algorithm for the Argonne Wakefield Accelerator](https://accelconf.web.cern.ch/IPAC2017/papers/thpab155.pdf). IPAC 2017, THPAB155. Read in full. Took: 1.08 mm mrad at 1 nC, gun alone, after optimizing three settings (page 4101).
3. N. Neveu, L. Spentzouris, J. Larson, S. Hudson. [Comparison of model-based and heuristic optimization algorithms applied to photoinjectors using libEnsemble](https://doi.org/10.18429/JACoW-ICAP2018-SAPAF03). ICAP 2018, SAPAF03. Read in full. Took: 65 MeV with all six cavities; a random sample of settings did almost as well as two optimizers.
4. S.-Y. Kim and others. [Benchmarking simulation for AWA drive linac and emittance exchange beamline using OPAL, GPT, and Impact-T](https://accelconf.web.cern.ch/napac2022/papers/wexd5.pdf). NAPAC 2022, WEXD5. Read in full. Took: how far three codes differ on this beamline (pages 553 and 554); up to 63 MeV.
5. E. Frame and others. [Simulations of the upgraded drive-beam photoinjector at the Argonne Wakefield Accelerator](https://accelconf.web.cern.ch/ipac2022/papers/wepopt065.pdf). IPAC 2022, WEPOPT065. Read in full. Took: ASTRA, a planned gun: about 1.5 mm mrad at 1 nC and 60 at 50 nC, near 40 MeV with four cavities (page 2016).
6. T. Xu and others. [Generation high-charge of flat beams at the Argonne Wakefield Accelerator](https://www.jacow.org/proceedings/ipac2019/papers/wepts094.pdf). IPAC 2019, WEPTS094. Read in full. Took: measured 213.2 ± 31.9 and 1.93 ± 0.28 mm mrad at 1.0 nC (Table 3), 43 MeV, laser disk 3.2 mm in radius (Table 1).
7. R. Roussel and others. [Demonstration of autonomous emittance characterization at the Argonne Wakefield Accelerator](https://arxiv.org/abs/2307.14963). arXiv 2307.14963, 2023. Read in full. Took: measured 54.8 ± 14.6 and 91.4 ± 28.0 mm mrad at 1 nC, called reasonable for an un-optimized beamline (pages 7 and 8).
8. R. Roussel and others. [Turn-key constrained parameter space exploration for particle accelerators using Bayesian active learning](https://arxiv.org/abs/2106.09202). arXiv 2106.09202, 2021. Main text read. Took: 77 percent of the learning program's measurements were usable, against 52 percent on a plain grid; about 42 MeV.
9. J. P. Gonzalez-Aguilera and others. [Beam diagnostics for multi-objective Bayesian optimization at the Argonne Wakefield Accelerator facility](https://epaper.kek.jp/ipac2021/papers/mopab304.pdf). IPAC 2021, MOPAB304. First two pages read. Took: about 42 MeV at 5 nC.
10. L. Zheng and others. [Experimental demonstration of the correction of coupled-transverse-dynamics aberration in an rf photoinjector](https://arxiv.org/abs/1902.05185). Phys. Rev. Accel. Beams 22, 072805, 2019. Read in full (arXiv version). Took: the cathode alone gives 1.05 ± 0.04 mm mrad for every millimetre (rms) of laser spot.
11. R. Fiorito and others. [Validation of a novel emittance diagnostic method for beams with significant space charge](https://accelconf.web.cern.ch/ipac2017/papers/mopab137.pdf). IPAC 2017, MOPAB137. Read in full. Took: the laboratory's other, smaller line: about 6 mm mrad at 1 nC, measured earlier and quoted here.
12. A. Edelen and others. [Machine learning for orders of magnitude speedup in multi-objective optimization of particle accelerator systems](https://arxiv.org/abs/1903.07759). Phys. Rev. Accel. Beams 23, 044601, 2020. Read in parts: speed, method, tables. Took: 590 s on 8 cores for one OPAL run at 40 nC, under 1 ms for the network; 132 times fewer simulations.
13. M. Krasilnikov and others. [PITZ experience on the experimental optimization of the RF photo injector for the European XFEL](https://accelconf.web.cern.ch/FEL2013/papers/tuoano04.pdf). FEL 2013, TUOANO04. Read in parts: method and Table 3. Took: Table 3: 0.108, 0.212, 0.328, 0.697 and 1.251 mm mrad at 0.02, 0.1, 0.25, 1 and 2 nC.
14. T. Schietinger and others. [Commissioning experience and beam physics measurements at the SwissFEL Injector Test Facility](https://arxiv.org/abs/1606.02586). Phys. Rev. Accel. Beams 19, 100702, 2016. Read in parts: Tables I and II, emittance section. Took: about 0.14 mm mrad at 10 pC and 0.30 at 200 pC, whole bunch.
15. R. Akre and others. [Commissioning the Linac Coherent Light Source injector](https://www.osti.gov/biblio/920276). Phys. Rev. ST Accel. Beams 11, 030703, 2008. Read in parts: emittance sections. Took: about 1.2 mm mrad at 1 nC with the outer 5 percent of the picture cut away; 1.5 and more without the cut.
16. H. Loos and others. [Commissioning of the LCLS linac](https://accelconf.web.cern.ch/LINAC08/papers/fr102.pdf). LINAC 2008, FR102. Read in parts. Took: 0.85 mm mrad at 250 pC, central 95 percent.
17. A. Latina. [Update of the tracking code RF-Track](https://epaper.kek.jp/ipac2021/papers/thpab203.pdf). IPAC 2021, THPAB203. Read in full. Took: following the bunch in time is the right mode where electrons push each other.
18. A. Latina. [The tracking code RF-Track and its application](https://epaper.kek.jp/hb2023/papers/wea3c1.pdf). HB 2023, WEA3C1. Read in parts. Took: under 0.5 percent from the code PATH in a proton machine, without the electrons' or protons' own push.
19. J. Kaiser, C. Xu, A. Eichler, A. Santamaria Garcia. [Cheetah: bridging the gap between machine learning and particle accelerator physics with high-speed, differentiable simulations](https://arxiv.org/abs/2401.05815). Phys. Rev. Accel. Beams 27, 054601, 2024. Read in parts: speed and limits. Took: Table I: 264 s for ASTRA, 22.1 s for Ocelot, 0.8 ms for Cheetah on one laptop.
20. L. Gupta and others. [Improving surrogate model accuracy for the LCLS-II injector frontend using convolutional neural networks and transfer learning](https://arxiv.org/abs/2103.07540). arXiv 2103.07540, 2021. Read in parts: abstract and results. Took: 112.7 percent error on measured data after training on simulations alone, 7.6 after adding measurements.
21. J. Shao and others. [Demonstration of gradient above 300 MV/m in short pulse regime using an X-band single-cell structure](https://epaper.kek.jp/ipac2022/papers/froxsp2.pdf). IPAC 2022, FROXSP2. Read in full. Took: 270 MV/m in the normal cell, 308 in the cell before it, worked out from the radio power.
22. J. Shao and others. [Recent two-beam acceleration activities at Argonne Wakefield Accelerator facility](https://accelconf.web.cern.ch/ipac2017/papers/wepva022.pdf). IPAC 2017, WEPVA022. Read in full. Took: electrons gained 150 MeV per metre in one stage and 70 in two.
23. B. D. O'Shea and others. [Observation of acceleration and deceleration in gigaelectron-volt-per-metre gradient dielectric wakefield accelerators](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5027279/). Nature Communications 7, 12763, 2016. Read in parts: results. Took: 320 ± 17 MeV per metre gained by the second bunch, at SLAC.
24. C. Jing and others. [Continuous and coordinated efforts of structure wakefield acceleration development for an energy frontier machine](https://arxiv.org/abs/2203.08275). arXiv 2203.08275, 2022. Read in parts. Took: the laboratory's own account of what has and has not been reached.
25. S. Sheehy. [Applications of particle accelerators](https://arxiv.org/abs/2407.10216). arXiv 2407.10216, 2024. Read in parts. Took: over 50,000 accelerators worldwide, most of them not for physics.
