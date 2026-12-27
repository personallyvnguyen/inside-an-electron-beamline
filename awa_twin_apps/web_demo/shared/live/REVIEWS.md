# Outside reviews of the tracker

Two language models read the tracker (our own, not RF-Track) for faults. Each finding was tested before it counted.
"Real" means a test failed before the repair and passes after it.

| finding | verdict | evidence |
|---|---|---|
| A charge at the edge of the space-charge grid pushes itself (one-sided slope of the potential) | real, repaired | `review::a_charge_does_not_push_itself`: 2,600 times the push of its neighbour before; charges now stay one node inside |
| The last survivor keeps the field of the lost | real, repaired | `review::last_one_does_not_keep_the_field_of_the_lost` |
| A new electron feels no space charge in its first step | real, repaired | `review::a_new_one_sees_the_bunch`: it now takes the field of the last solution where it is born |
| Vertical trims steer the wrong way | real, repaired | RF-Track at +0.15 T mm: -7.38 mm in x, +7.39 mm in y at YAG1; `review::a_positive_trim_steers_to_minus_x_and_plus_y` |
| Trims and quads change the energy | real, repaired | `review::magnets_keep_the_energy` |
| No space charge after YAG4 | real, as the twin | now a switch, `spaceChargeAfterYAG4`; off as the twin has it |
| First-order lag of the space charge | real, repaired earlier | the last two solutions are carried on in time, and the magnetic part follows the present speed |
| Solenoids only to first order off the axis | not ours: RF-Track's 1D maps | asked of its own elements: Bz the same at every radius; ours has the next order |
| Published emittance was the horizontal one, not the mean of both planes | open | on the pages, not in the tracker |
| Image grid behind the cathode; one speed for the whole bunch at emission | open | |
| Gun's field off the axis lacks the standing wave's term; a tilted cavity's Bz | open | the same expansion as RF-Track's 1D map, by its own elements |
| Linac's polynomials past 20 mm | open | fitted to 20 mm, used to 60 |
| Bunch length along zone 1 at one time, not at one place; mechanical emittance inside solenoids; no 4D emittance | open | at the screens it is at one place and outside the solenoids |
| Start bunch: FWHM and edges, thermal angles | open | RF-Track's own bunch has 2.4 % less thermal momentum; with 1 ps edges the lengths differ by 4 % |
| Quads' dz, pitch, yaw; phases of L3 to L6 | open | the twin has no knobs for those phases |
