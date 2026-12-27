# How to make an RF-Track run that can serve as a reference

RF-Track 2.7.3 through RadiaSoft's twin, run with [`run_rftrack.py`](../programs/run_rftrack.py). RF-Track has its own licence and is not part of this
repository; `pip install -e '.[twin]'` in the repository's folder installs it from its maker's package.

| What | Value | Why (2,000 pC, SolM 440 A, at YAG4, the most sensitive setting we found, unless another is named) |
|---|---|---|
| macroparticles | 10,000 to compare, 50,000 for a number to keep | emittance 4.30 with 2,000 on the coarse grid, 3.69 with 10,000 and 3.55 mm mrad with 50,000 on the finer one |
| start bunch | the twin's own, quasi-random | a random draw of 50,000 gives 3.87, worse than 10,000 quasi-random ones |
| grid | 32x32x64 | 16x16x32 gives sizes 2 to 3 percent smaller; 64x64x128 with 50,000 changes size and emittance by less than 1 percent more |
| integrator | `rk2` with steps of 0.05 mm | the usual adaptive one (tolerance 1e-6) steps over a sharp feature of the gun's field map: without space charge the emittance is 2.70 in place of 2.42 at the start setting |
| emission steps | 100 for a pulse of 6 ps, 400 for 20 ps | the usual 10 lose up to 18 percent of the electrons at a small laser spot (1,000 pC, 0.37 mm rms), 100 lose 2 percent, 300 lose 0.2; which is right is open. At 2,000 pC on the wide spot 30 to 100 agree within 0.2 percent |
| push behind YAG4 | on: a 3D grid of 64x64x32, a push every 5 cm | the twin leaves it out. At 1 nC and above, and for any small spot, sizes at the last screen are wrong without it |
| pipe | 25 mm radius to YAG4, 15 mm behind | assumed; the twin's 60 mm hides losses |
| space-charge step | 1 mm, or 4 to save time | 4 changes size by 0.2 and emittance by 0.1 percent and takes 194 in place of 487 seconds |

**Error to state beside such a number** (2,000 pC): with 50,000 macroparticles about 1 to 2 percent in emittance for their number and 1 percent for the
grid; with 10,000 about 5 to 7 percent. The push in front of the cathode is still being checked and is not in these errors.

**At other charges.** At 50 nC nothing here suffices yet: a grid of 64x64x128 raised the emittance at YAG7 from 19.5 to 29.8 mm mrad at one setting, with 10,000 macroparticles. With a laser spot under 0.5 mm rms at 1 nC the charge that leaves the cathode is
uncertain by about 2 of 100, whatever the program. Take 400 emission steps for a flash of 20 ps, and in general 100 for each 6 ps.

**How to set these numbers.** The twin builds its volume again when the gun is tilted, so set them just before the tracking begins (`twin.on_track`); [`reflib.py`](../programs/library/reflib.py) does it. A run of 10,000 takes 3 to 4 minutes
on 2 threads of a fast desktop processor to YAG4, and about 20 minutes on one busy thread for the whole line; 50,000 take 15 to 40. Print beside every number: the part that arrives, macroparticles, grid, emission steps.

**To compare two settings**, take the same number of macroparticles, the same grid and the same kind of start bunch: most of the error then
falls out. The runs behind this page: `rftrack_numerics.csv.gz`; `python3 research/scripts/make.py numerics` makes the table.

How a second and a third program are run on the same electrons: [`three_programs`](../programs/README.md#run-from-inside-each-folder). What went wrong before we had this list: [learnings](learnings.md).
