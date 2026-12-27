# The beamline's pieces in 3D

`make.py` builds each file from numbers (`python3 make.py`, needs numpy); `models.js` reads them. glTF 2.0 with
`KHR_mesh_quantization`, so other viewers open them too. Metres, x along the beam, y up.

**The shapes are ours, positions and lengths are the machine's.** What the magnets of the Argonne Wakefield Accelerator
look like outside is not public in numbers; these are drawn in the proportions of published ones:

| Piece | From this machine | Proportions after |
|---|---|---|
| `steering-magnet` | 85.9 mm long (the long trims, DT7 to ET2); small and iron-yoked (`hints.yaml` `trim_types`) | window-frame correctors, [Zickler](https://arxiv.org/abs/1103.1119) |
| `quadrupole` | 168.4 mm long (DQ4 to DQ7) | hyperbolic poles: Zickler; [linac quadrupoles, Australian Synchrotron](https://commons.wikimedia.org/wiki/File:Aust.-Synchrotron,-Quadrupole-Magnets-of-Linac,-14.06.2007.jpg) and [LCLS](https://commons.wikimedia.org/wiki/File:LCLS_quadrupole.jpg) |
| `solenoid` | a linac solenoid (SolL2, SolL4): 130 mm of field at half height, about 108 turns at 500 A (its field map, added up along the axis) | outside: the bright-blue drum on [the photograph of 2012](https://epaper.kek.jp/LINAC2012/papers/moplb11.pdf), Fig. 1; size and inside guessed, the flat coils after [An Engineering Guide to Photoinjectors](https://arxiv.org/abs/1403.7539), chapter 2 |
| `gun-solenoids` | SolBF: two coils against each other, peaks 65 mm before and behind the cathode, zero at the cathode (its field map); the origin is the cathode | outside: the turquoise pair of discs on [the photograph of 2009](https://www.flickr.com/photos/argonne/4013994639/); size and inside guessed |

SolM is on no picture we could make out: its field is 103 mm long at half height, about 63 turns.
