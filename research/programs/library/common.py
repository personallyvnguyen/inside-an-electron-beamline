"""What all scripts of this study share: the pipe (25 mm to YAG4, 15 mm behind it, as sections/ assumes), all six linac cavities on at crest, SolBF 550 A, the electrons' push all the way"""
import numpy as np
PIPE = 'pipe at 0 radius 25\npipe at 11372.85 radius 15\n'; R_SCREEN = 25.
ON = dict(SolBF_current=550., **{f'L{i}_P_actual': 1. for i in range(1, 7)})
geo = lambda m: float(np.sqrt(m['ex'] * m['ey']))
