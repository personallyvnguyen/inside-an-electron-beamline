# What could be changed on this machine?

The text of the web demo's page `better-machine/`, with the tables of 27 December 2026 (RF-Track runs in `studies/better_machine/data/fine`). Simulated or calculated, nothing measured.

| Change | Brings | How we know | How sure | Takes |
|---|---|---|---|---|
| Other settings of laser, gun and main solenoid | Emittance 1.97 mm mrad at 2 nC and 1.21 at 1 nC, with a bunch of 3.5 and 3.2 ps | Simulated with two programs | Our program gives 8 percent less than RF-Track | No new part; beam time |
| A quartz tube with a 2 mm hole | Wake of 12 MV/m behind a 2 nC bunch | Formula, checked against published cases | 10 percent below a measured case; unknown whether the beam stays steady | A new small tube |
| A bunch four times shorter | Wake from 12 to 38 MV/m | Formula | Unsure: the compressor is only simulated, at 100 pC | A bunch compressor |
| All six linacs on, and permanent magnets before the tube | Beam 21 to 23 percent narrower; each alone 3 to 10 | Simulated with our small programs | Not checked with RF-Track | Radio power; three small magnets |
| A laser flash of up to 20 ps | Emittance 13 to 14 percent lower than with new settings alone; the bunch gets longer | Simulated with two programs | About as much as two of our searches differ | Laser optics |
| Another cathode: copper, or an antimonide | Emittance 7 to 9 percent lower for one like copper | Simulated with RF-Track | A fresh cathode of the present kind may do as much | Copper: far more laser light. Antimonide: a better vacuum |
| A gun with 120 MV/m instead of 80 | The bunch is 23 to 24 percent shorter than with new settings alone. Emittance hardly changes. | Simulated with RF-Track | Simulated only; unknown whether a gun can hold it | 2.25 times the radio power, or a new gun |
| Solenoids without lens errors | Emittance at most 2 to 3 percent lower | Simulated with our small tracker | Not checked with RF-Track | New magnets |

| Case | nC | RF-Track, mm mrad | Our tracker | Bunch, ps | Kept |
|---|---|---|---|---|---|
| Start setting | 1 nC | 3.99 | 3.89 | 1.79 | 0.995 |
| New settings, search 1 | 1 nC | 1.21 | 1.12 | 3.20 | 0.999 |
| New settings, search 2 | 1 nC | not run | 1.19 | not run | not run |
| Flash up to 20 ps, search 1 | 1 nC | not run | 0.97 | not run | not run |
| Flash up to 20 ps, search 2 | 1 nC | 1.05 | 0.96 | 4.78 | 0.998 |
| Gun 120 MV/m, search 1 | 1 nC | 1.23 | 1.11 | 2.48 | 0.996 |
| Gun 120 MV/m, search 2 | 1 nC | not run | 1.16 | not run | not run |
| New settings, cathode 0.55 | 1 nC | 1.11 | not run | 3.20 | 0.998 |
| Start setting | 2 nC | 6.06 | 5.86 | 2.00 | 0.995 |
| New settings, search 1 | 2 nC | 1.97 | 1.80 | 3.54 | 0.999 |
| New settings, search 2 | 2 nC | not run | 1.94 | not run | not run |
| Flash up to 20 ps, search 1 | 2 nC | not run | 1.51 | not run | not run |
| Flash up to 20 ps, search 2 | 2 nC | 1.69 | 1.51 | 4.70 | 0.999 |
| Gun 120 MV/m, search 1 | 2 nC | not run | 1.92 | not run | not run |
| Gun 120 MV/m, search 2 | 2 nC | 1.97 | 1.76 | 2.70 | 0.998 |
| New settings, cathode 0.55 | 2 nC | 1.84 | not run | 3.54 | 0.998 |

## Sources

1. [J. Shi and others, Development of an X-band metallic power extractor for the Argonne Wakefield Accelerator](https://accelconf.web.cern.ch/IPAC2013/papers/wepfi031.pdf). IPAC 2013, WEPFI031. Read in parts. Bore 17.6 mm, 30 cm, 11.7 GHz.
2. [B. D. O'Shea and others, Observation of acceleration and deceleration in gigaelectron-volt-per-metre gradient dielectric wakefield accelerators](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5027279/). Nature Communications 7, 12763, 2016. Read in parts. The published case for our formula.
3. [M. E. Conde and others, dielectric loaded wakefield structures at this laboratory](https://accelconf.web.cern.ch/l06/PAPERS/THP065.PDF). LINAC 2006, THP065. Read in parts. Cordierite tubes, 14 and 10 GHz, up to 86 MV/m, no breakdown seen.
4. [Preliminary simulations on chirp-less bunch compression](https://accelconf.web.cern.ch/ipac2017/papers/thpab062.pdf). IPAC 2017, THPAB062. Read in parts. Simulated at 100 pC: 3.5 times shorter, 0.2 mm.
5. [L. Zheng and others, correction of coupled-transverse-dynamics aberration in an rf photoinjector](https://arxiv.org/abs/1902.05185). Phys. Rev. Accel. Beams 22, 072805, 2019. Read in full. This laboratory's cathode: 1.05 mm mrad for each millimetre of laser spot.
6. [K2CsSb photocathodes in a radio-frequency gun above 100 MV/m](https://arxiv.org/abs/2610.01398). arXiv 2610.01398. Read in parts. Green light, 0.83 mm mrad for each millimetre at 65 MV/m; over 1 percent yield for more than two weeks.
7. [Thermal emittance and quantum efficiency at the SwissFEL test injector](https://jacow.org/FEL2014/papers/THC02.pdf). FEL 2014, THC02. Read in parts. Copper 0.43 to 0.55; caesium telluride 0.55 and 0.71, with about 100 times the electrons for the same light.
8. [Characterization and tuning of ultra high gradient permanent magnet quadrupoles](https://arxiv.org/abs/0902.2371). Phys. Rev. ST Accel. Beams, 2009. Read in parts. Up to 500 T/m in a 6 mm opening.
9. [N. Neveu and others, Comparison of optimization algorithms applied to photoinjectors](https://doi.org/10.18429/JACoW-ICAP2018-SAPAF03). ICAP 2018, SAPAF03. Read in full. 65 MeV with all six linacs.
10. [N. Neveu and others, Photoinjector optimization for the Argonne Wakefield Accelerator](https://accelconf.web.cern.ch/IPAC2017/papers/thpab155.pdf). IPAC 2017, THPAB155. Read in full. The laboratory's own search: 1.08 mm mrad at 1 nC, gun alone, main solenoid at most 440 A.
11. [Cryogenic Copper Collider, technical page](https://web.slac.stanford.edu/c3/technical). SLAC. Page read. Copper at 77 K needs about 2.5 times less radio power; over 120 MeV per metre reached.
12. [International Linear Collider, technical design report](https://arxiv.org/abs/1306.6328). arXiv 1306.6328, 2013. Summary read. Niobium cavities at 2 K: 31.5 MV/m on average.
