# The physics behind the simulation

What rules this beam, the formulas we use with our own numbers in them, and how our program compares with a textbook. In our words, after
**S. Y. Lee, *Accelerator Physics*, 4th edition, World Scientific (open access, CC BY 4.0): [OAPEN library](https://library.oapen.org/handle/20.500.12657/50490)**. "Lee (2.57) p. 56" means its equation and printed page. What the book does not cover is marked.

## The push between electrons rules the line

The rms radius *s* of a round beam follows (Lee (2.80) p. 64, written for the rms radius)

    s'' + k s - K/(4 s) - e²/s³ = 0,      K = 2 (Q/L) r0 / (beta² gamma³),      e = en / (beta gamma)

The third term is the electrons' push, the fourth the beam's own untidiness. Their ratio, R = K s²/(4 e²), says which one rules: above 1 it is the push. At the start setting, which is not tuned for these charges:

| Charge, laser spot rms | Screen | Energy, MeV | rms size, mm | Emittance, mm mrad | R | What rules |
|---|---|---|---|---|---|---|
| 100 pC, 1.875 mm | YAG1 / YAG4 / YAG7 | 17.7 / 44.6 / 44.6 | 1.65 / 0.43 / 1.62 | 2.35 / 2.28 / 2.34 | 7.5 / 0.2 / 2.9 | push / emittance / both |
| 1 nC, 1.875 mm | YAG1 / YAG4 / YAG7 | 17.7 / 44.6 / 44.6 | 2.90 / 1.75 / 1.46 | 4.13 / 3.92 / 3.35 | 66 / 11 / 10 | push everywhere |
| 50 nC, 3.0 mm | YAG1 / YAG4 / YAG7 | 17.6 / 44.5 / 44.5 | 15.0 / 17.0 / 20.2 | 118 / 150 / 144 | 30 / 9 / 14 | push everywhere |

Pocketbeam, 10,000 macroparticles, a pipe of 60 mm, no wakefields. The 50 nC rows only show that this setting does not fit that charge: the beam is wider than the pipe can be.
So the push stays switched on along the whole line. Leaving it out behind YAG4 is wrong from 1 nC up.

## Formulas, with our numbers

| What | Formula | Here |
|---|---|---|
| Emittance, Lee (2.57) p. 56 | sqrt(⟨x²⟩⟨x'²⟩ - ⟨x x'⟩²); normalized: times beta gamma (p. 60) | we take the momentum p/(mc) of each electron in place of x'; at YAG1 that is about 1.5 percent more |
| Twiss parameters, (2.40) p. 49, (2.56) p. 55 | beta = ⟨x²⟩/e, alpha = -⟨x x'⟩/e, gamma = (1 + alpha²)/beta | alpha above 0: the beam gets narrower. rms size = sqrt(beta e) |
| Evenly filled round spot, p. 63 | rms in x = half the radius | the size "midway between edge and centre" |
| Beam through a line, (2.36) p. 48, (2.59) p. 57 | S2 = M S1 M^T | behind a waist beta grows as beta0 + d²/beta0 |
| Four-pole magnet, (2.24) p. 39 | x'' + k x = 0, y'' - k y = 0 | our K1 is given for 60 MeV/c: at 44.6 MeV the beam feels 1.33 times the knob's number. K1 of 1 is 0.2 T/m; DQ4 at 1 has a focal length of 4.5 m |
| Solenoid, p. 182 | 1/f = integral of (eB/2p)² | focuses in both planes and turns the beam; off the axis, p. 41, come the terms that spoil it |
| Steering magnet, p. 80 | angle = 299.8 × (T mm)/(MeV/c) mrad | 6.6 mrad a T mm at 44.6 MeV, 17 at YAG1 |
| Part out of its place, (2.98) p. 83 | a four-pole magnet off by d kicks by d/f | 0.5 mm at 4.5 m: 0.47 mm on YAG7. When the magnet is scanned and the spot stands still, the beam is centred |
| Phase, (3.333) p. 386 | energy = peak × cos(phase from crest) | Lee counts from the zero crossing, we from the crest: his phase is ours plus 90 degrees. 1.8 ps are 0.84 degrees, so the cavities spread the energy little |
| Wakefields, (3.346) p. 389 | the tail feels what the head leaves in the pipe | **not in our program**; at 50 nC with a beam off centre they may decide the losses |
| Least emittance from the cathode (not in the book) | laser spot × sqrt((photon energy - work function)/(3 m c²)) | 0.9 mm mrad per mm of spot: 1.7 at 1.875 mm |
| Most charge a cathode gives (not in the book) | field × area × eps0 | 515 pC per mm² at 58 MV/m: about 23 nC from the start setting's spot. Our program lets 27 of 50 nC leave |

## The four-pole scan

    s² at the screen = M11² S11 + 2 M11 M12 S12 + M12² S22        (Lee (2.61) p. 58)

For a thin magnet M11 = 1 - d/f and M12 = d, so s² is a parabola in the magnet's strength, and three strengths or more give the beam in front of it. **The formula has no push between electrons in it.** We tested what that costs by scanning a simulated beam that is known:
at 1 nC the plain formula is off by 2 percent at DQ4 and YAG5 and by 4 at DQ7 and YAG7, less than the errors of such a measurement; at 50 nC it finds no beam at all ([fits](../data/imperfect/quadrupole_fits.csv)). We had expected it to fail at 1 nC already, because R is about 10 there; it does not.

## Our program against the book

| Same | A matter of convention | Not in the book, so not judged by it | Not in our program |
|---|---|---|---|
| emittance and Twiss parameters; magnets, solenoids and steering; the push falls as 1/gamma²; parts out of their places; energy and phase | normalized emittance from each electron's momentum; phase from the crest; K1 for 60 MeV/c | the rf gun, the cathode, how SolM lines the slices up again, hard edges of the four-pole magnets | wakefields, the bend and the exchange line behind it |

The book is about rings and linacs. For the gun's end the judges are other programs ([three of them](findings.md#how-far-the-programs-differ)) and the machine itself.
