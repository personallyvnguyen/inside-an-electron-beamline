# What we tried and dropped

So that nobody has to try it again without a reason.

| Tried | What happened | What we do instead |
|---|---|---|
| **Computing** | | |
| RF-Track inside a web page | only compiled packages are public, and its licence does not allow it | a small tracker of our own |
| The whole way to YAG4 on a graphics card | 12,000 settings a second, no more than four processor threads do; only the four magnets alone gain from the card | the processor |
| A step of 2 mm through the gun's field map | the map has a sharp feature 99 mm from the cathode; the emittance jumped by several percent | the push is taken from the field's difference over the step |
| Emission in 10 steps, the usual number | up to 18 percent of the electrons lost by the calculation, not by physics | 100 steps or more for 6 ps, more for a longer flash |
| A random start bunch | needs far more than 50,000 macroparticles for the same emittance | the quasi-random one |
| Repeating a run with another random seed to see its error | the start bunch is quasi-random, so the seed changes nothing | change the number of macroparticles |
| A finer grid with the same 10,000 particles | the small spot grew by noise from 0.020 to 0.026 mm | finer grid and more particles together |
| Keeping every fourth macroparticle for a picture | a false ring: the particles are in a quasi-random order | keep the first ones |
| **Searching** | | |
| Trying all combinations | about 10^120 can be told apart; the ten strongest knobs alone would take 260 billion years at 0.33 ms each | leave out bad regions, then search |
| Learning a box that holds the good settings | half the space stays and 9 percent of the good ones are lost | the quick model decides setting by setting |
| Searching by the emittance at YAG1 | the beam is lost later, 39 to 60 percent at 50 nC | judge by the next screen |
| All 14 knobs at once with CMA-ES | 0.23 mm after 600 runs | ten knobs, the four magnets solved for each |
| Bayesian search around the fast tracker | it thinks for about 5 seconds between runs of 0.1 | for RF-Track or the machine, where a run is dear |
| Searching with very small laser spots | the cathode cannot release so much charge; the search found settings that do not exist | a wider smallest spot, and a check of the electrons lost |
| The quick model as judge | its least emittance is 2.6 times too small, because it leaves out what does not grow evenly outwards | it only proposes |
| **Learning from data** | | |
| Learning from about 200 RF-Track runs | errors of 10 to 20 percent in the middle on runs the model had not seen, up to 76 percent for sizes at YAG5 | thousands of runs of the small tracker |
| Twice as many training runs | half of the sizes at YAG4 within 5 in place of 7 percent; at YAG7 still far off | good for ranking knobs only |
| Turning all 63 knobs through their whole ranges at once | most bunches never reach YAG7 (`whole_ranges_2000pC` in `knobs_together.csv.gz`) | each knob alone through its whole range, all together in narrower ranges |
| **Rules** | | |
| One straight line of best SolM current against charge | misses by up to 16.5 A between 100 and 3,500 pC | a logarithm of the charge, with spot and flash in it |
| Straight flight from YAG4 to YAG7 | up to 29 percent too small at 1,000 pC, because the electrons go on pushing | the push on along the whole line |
| **The machine** | | |
| A field left in the four-pole magnets at zero | somebody who works at the machine says there is none | another cause must flatten the beam |
| Finding the source's five unknowns from sizes at one setting | only two combinations are fixed | scan SolM |
| A quadrupole scan at 50 nC, fitted with either formula | no beam found | open |
| Trusting signs | vertical steering was turned round until each knob was compared with RF-Track | every knob is compared at two values, sign included |
| **Pictures** | | |
| One computed light for the whole 3D machine from one place | wrong as soon as one walks | light computed along one direction for the whole line |
