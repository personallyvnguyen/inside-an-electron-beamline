# What we tried and dropped

So that nobody has to try it again without a reason.

| Tried | What happened | What we do instead |
|---|---|---|
| RF-Track inside a web page | only compiled packages are public, and its licence does not allow it | a small tracker of our own |
| Learning from about 200 RF-Track runs | errors of 10 to 20 percent in the middle on runs the model had not seen, up to 76 percent for sizes at YAG5 | thousands of runs of the small tracker; a correction from few expensive runs is the next step |
| Turning all 63 knobs through their whole ranges at once | most bunches never reach YAG7 (`whole_ranges_2000pC` in `knobs_together.csv.gz`) | each knob alone through its whole range, all together in narrower ranges |
| Repeating a run with another random seed to see its error | the start bunch is quasi-random, so the seed changes nothing | change the number of macroparticles |
| A random start bunch | needs far more than 50,000 macroparticles for the same emittance | the quasi-random one |
| Steps of 2 mm through the gun's field map | the map has a sharp feature 99 mm from the cathode; the emittance jumped by several percent | the push is taken from the field's difference over the step |
| Searching with very small laser spots | the cathode cannot release so much charge; the search found settings that do not exist | a wider smallest spot, and a check of the electrons lost |
| Emission in 10 steps, the usual number | up to 18 percent of the electrons lost by the calculation, not by physics | 100 steps or more |
| Trusting signs | vertical steering was turned round until each knob was compared with RF-Track | every knob is compared at two values, sign included |
| Keeping every fourth macroparticle for a picture | a false ring: the particles are in a quasi-random order | keep the first ones |
| One computed light for the whole 3D machine from one place | wrong as soon as one walks | light computed along one direction for the whole line |
