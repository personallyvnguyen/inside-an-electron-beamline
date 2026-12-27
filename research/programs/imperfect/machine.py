"""Random crooked machines. d [mm] rms: x and y of every linac, solenoid and four-pole magnet at its middle, of the laser spot on the cathode and of every screen; t [mrad] rms: pitch, yaw (and a four-pole
magnet's roll) about its middle; every screen's scale off by 2 percent rms in x and in y. The gun is the origin and stays."""
import numpy as np
LEN = dict(SolBF=1500., SolM=1000., SolL1=1000., SolL2=1000., SolL4=1000., **{f'L{i}': 1200. for i in range(1, 7)})
QUADS = [f'DQ{i}' for i in range(1, 11)]
def machine(seed, d, t, screens=True):
    g = np.random.default_rng(1000 + seed); mis = {}; u = lambda: float(np.clip(g.normal(), -3, 3))
    for p in [*LEN, *QUADS]:
        x, y, a, b, r = u() * d, u() * d, u() * t, u() * t, u() * t; h = LEN.get(p, 0.) / 2 * 1e-3
        # linacs and solenoids turn about the start of their map: put back so that the middle is where it was drawn. The axis leans by yaw toward x, by -pitch toward y
        mis[p] = dict(dx_mm=x - b * h, dy_mm=y + a * h, pitch_mrad=a, yaw_mrad=b, roll_mrad=r if p in QUADS else 0.)
    beam = dict(laser_x_mm=u() * d, laser_y_mm=u() * d)
    s = np.array([[u() * d, u() * d, 1 + .02 * u(), 1 + .02 * u()] for _ in range(6)]) if screens else np.array([[0, 0, 1, 1.]] * 6)
    return mis, beam, s
