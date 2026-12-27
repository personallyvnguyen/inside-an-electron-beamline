# What we learned about the method

Short paragraphs for whoever goes on, person or AI. The numbers behind them are in [findings](findings.md) and [the data](../data/README.md); everything was simulated.

**Judge a section by the next screen, not by YAG1.** The beam with the least emittance at YAG1 comes to a waist there and flies apart behind it. At 50 nC the searches that took it lost 39 to 60 percent of the electrons on the way to YAG7.
Gun to YAG4 as one section, then the four magnets, did as well as turning all 13 knobs at once, in 53 to 64 percent of the computing time, because the second search starts from a stored beam.

**An even laser spot matters more than 0.3 mm of alignment.** We expected crooked parts to be the trouble. They cost 0.6 percent of emittance at 1 nC in Pocketbeam (RF-Track loses electrons there, which is being checked); a spot that is 20 percent patchy costs 70. So a picture of the laser on the cathode is worth more to a simulation than a better survey.
Crooked parts lose the beam before they spoil it: steer first, then look at the emittance.

**How many particles, cells and steps a number needs.** For a look, 2,000 macroparticles on 16x16x32. For a comparison of settings, 10,000 on 32x32x64, the same in all. For a number to keep, 50,000. With too few particles the emittance is too large at 1 and 2 nC, by 5 to 30 percent;
at 50 nC it is mostly too small instead. A finer grid needs more particles with it: with 10,000 on 64x64x128 the small spot grew from 0.020 to 0.026 mm by noise. Too few emission steps lose electrons that should have left the cathode: 100 for 6 ps are the least.
Change one of these at a time until nothing changes, and do it at the setting you want to quote, not at an easy one.

**A start bunch in a fixed order beats a random one.** Quasi-random macroparticles give with 10,000 what a random draw does not reach with 50,000. The price: another seed does not show the error, so change the number of particles instead.

**Programs differ, and a third one helped.** Two programs that differ by 3 percent do not say which is off. A third one, which shares no code with them, did two things: without the push between electrons it agreed with RF-Track within 0.1 percent on every screen, so fields, signs and phases were carried over rightly;
with the push it showed that the difference is made in the first centimetres behind the cathode. Why is still being checked. What all three share, the description of the machine, no program can test. Give every program the same electrons, or you compare the draws.

**A fast model first, a slow one for the last word.** A formula-like model tries hundreds of settings in the time of one tracked run and points to a few; the tracker computes those, and its answers teach the quick one where it is off. That saved most runs at the start and less later on.
The quick model must not judge: its small spots are 1.3 to 2.3 times too small. And the tracker must not have the last word either: our winner at 1,000 pC lost 8 percent of its electrons in RF-Track, more than we allow, and does not count.

**Solve what has a formula, search only the rest.** The four magnets behind YAG4 can be found for any beam in a fraction of a second, so the search turned ten knobs in place of 14. With all 14 at once CMA-ES was still at 0.23 mm after 600 runs; with the magnets solved inside it reached 0.018.

**What a four-pole scan can and cannot say.** At 1 nC it gives the emittance within 4 percent on average, and the textbook's formula, which leaves out the push between electrons, is good enough. The error bar of the fit is too small: it says 1 percent where the scans scatter by 4 to 5, because the screen's scale is not in it.
At 100 pC the spot becomes so small that its own error decides, about 20 percent. At 50 nC neither fit finds the beam: the push changes the bunch inside the scan. There one needs the whole tracker in the fit, or another method.

**Watch the losses next to every number.** An emittance falls when the outer electrons are lost. So every number here stands beside the part that arrives, and a search must pay for each electron lost.

**Look for settings that forgive.** The smallest spot at 2,000 pC doubles when the four magnets are off by 0.1 percent. A wider one that holds may be worth more; we have not searched for it yet.

## Mistakes we made, and how each was found

| Mistake | How it was found |
|---|---|
| **Half-size angles.** We read the beam's spread of directions in the data of 2021 as it stands in the file. It is half the real one | our simulated emittance looked right for the wrong reason. The slope of the beam agreed with ours only when doubled; the authors' own figure multiplies by 2; and the program that took the data divides a radius by a full width |
| **Too few emission steps.** The usual 10 steps lost up to 18 percent of the electrons at a small laser spot, and a winner was thrown out for it | the loss changed with the number of steps. With 300 steps the same setting kept its electrons |
| **A correction that was wrong.** To explain a flat beam we reckoned with a field left in the four-pole magnets at zero current, as the project's notes estimate | somebody who works at the machine: no field is left at zero. Ask before you add a free number |
| **Losses not counted.** The twin's pipe is 60 mm wide, so nothing ever hit it. Searches went to beams of 5.7 mm rms | the widest place of the beam was printed beside each result. Since then the pipe is 15 mm, or 25 mm to YAG4 and 15 behind, and still an assumption |
| **A flash that was 2.6 percent too short** in our tracker: its profile had been squared | by comparing the programs' starting electrons, not only their final sizes |
| **The wrong half compared.** Two programs' results were paired by line, but one writes in the order of finishing | a few settings differed wildly. Now they are paired by their knobs |
| **An old program used after a failed build** | results that could not be, with a 60 mm pipe. Now a run stops when the build fails, and four minutes of runs were thrown away |
| **Signs trusted.** Vertical steering, and the side to which a bend throws fast electrons, were turned round | one knob at a time against RF-Track; real pictures from another published experiment |
| **A race watched by its judge.** The quick search was improved after we had seen its first repeat on this beamline | noted, and run again on a made-up beamline it had never seen, where it kept its lead |
| **Sounding better than it is.** Early pages compared our settings with the start setting, which was not tuned for that goal | we were asked why. Now we say what was reached, without "times smaller" |
