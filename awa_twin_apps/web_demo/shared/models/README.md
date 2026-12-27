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
| `cavity` | L1 to L6: seven cells of 115.305 mm, iris radius 46 mm and thickness 32.755 mm, cell radius 97 to 98 mm: [the design of this machine's tanks](https://accelconf.web.cern.ch/IPAC10/papers/thpd016.pdf), table 1; 0.923 m long (the lattice) | outside: the photographs of [2012](https://epaper.kek.jp/LINAC2012/papers/moplb11.pdf) and [2013](https://accelconf.web.cern.ch/IPAC2013/talks/tuocb101_talk.pdf), page 7; its size guessed |
| `gun` | one cell and a half, the wall between them at 68.8 mm (its field map), 209 mm long, cathode 31 mm across; the cathode at x = -104.6 mm | outside: [the photograph of 2009](https://www.flickr.com/photos/argonne/4013994639/); sizes and the hole guessed |
| `screen` | crystal, mirror, camera (`hints.yaml`, "cameras") | outside: the photograph of 2012; sizes, plate holder and camera guessed |
| `pump` | nothing: whether the beamline has this kind is not published | principle: [V. Baglin](https://arxiv.org/abs/2601.11361), sputter ion pump; shape and size guessed |
| `klystron` | nothing but its power and what it feeds (`hints.yaml`, "klystrons") | order of the parts: [R. G. Carter](https://arxiv.org/abs/1112.3209), Fig. 17; sizes guessed |

SolM is on no picture we could make out: its field is 103 mm long at half height, about 63 turns.
