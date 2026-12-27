# The beamline's pieces in 3D

`make.py` builds each file from numbers (`python3 make.py`, needs numpy); `models.js` reads them. glTF 2.0 with
`KHR_mesh_quantization`, so other viewers open them too. Metres, x along the beam, y up.

**The shapes are ours, positions and lengths are the machine's.** What the magnets of the Argonne Wakefield Accelerator
look like outside is not public in numbers; these are drawn in the proportions of published ones:

| Piece | From this machine | Proportions after |
|---|---|---|
| `steering-magnet` | 85.9 mm long (the long trims, DT7 to ET2); small and iron-yoked (`hints.yaml` `trim_types`) | window-frame correctors, [Zickler](https://arxiv.org/abs/1103.1119) |
| `quadrupole` | 168.4 mm long (DQ4 to DQ7) | hyperbolic poles: Zickler; [linac quadrupoles, Australian Synchrotron](https://commons.wikimedia.org/wiki/File:Aust.-Synchrotron,-Quadrupole-Magnets-of-Linac,-14.06.2007.jpg) and [LCLS](https://commons.wikimedia.org/wiki/File:LCLS_quadrupole.jpg) |
| `solenoid` | 273 mm long, 0.286 T at 440 A (SolM's field map), which needs about 145 turns: 8 pancakes of 18 | pancakes of hollow copper with iron plates: the LCLS gun's, [An Engineering Guide to Photoinjectors](https://arxiv.org/abs/1403.7539), chapter 2 |
