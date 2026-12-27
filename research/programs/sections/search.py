"""what search_race/'s ladder.py asks of smallest_spot/'s search.py: the free knobs and their ranges, here those of prob.py"""
import numpy as np, prob, xp
Q0 = 1000.; NAMES = list(xp.V8); LO = np.array([prob.bounds(Q0)[n][0] for n in NAMES], float); HI = np.array([prob.bounds(Q0)[n][1] for n in NAMES], float)
