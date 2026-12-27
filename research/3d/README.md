# The beamline in 3D

A reconstruction of the Argonne Wakefield Accelerator's drive beamline, from the electron gun to the last screen, 17.8 m.
**It is drawn, not measured and not photographed.** The positions and lengths along the beam are those of the machine's
published lattice; the shapes follow photographs, and some parts are our guess (list below).

| | |
|---|---|
| ![The line with its side cut open](pictures/line.jpg) The line, one side taken off | ![Gun and first cavity](pictures/gun.jpg) The gun and the first accelerating cavity |
| ![Four-pole magnets](pictures/quadrupoles.jpg) The four-pole magnets | ![From the far end](pictures/far-end.jpg) Seen from the far end, closed |

[Walk through it in the browser](https://pocketbeam.pages.dev/room/) · [Take single parts apart](https://pocketbeam.pages.dev/parts/)

## What is there

| What | Files | How to open |
|---|---|---|
| **Single pieces**, each whole and cut open: gun, gun solenoids, cavity, solenoid, quadrupole, steering magnet, screen, pump, klystron | [`shared/models/*.glb`](../../awa_twin_apps/web_demo/shared/models), 0.2 to 0.7 MB each | Blender: File, Import, glTF 2.0. Windows 3D Viewer and most web viewers open them too. Metres, x along the beam, y up. The parts have names such as `coils_cut`; hide `..._whole` to look inside |
| **The whole photorealistic line and its bunker**, 1.7 million triangles, with its computed light | [`shared/real/line/`](../../awa_twin_apps/web_demo/shared/real/line), 6 stretches, about 20 MB; described in [its README](../../awa_twin_apps/web_demo/shared/real/README.md) | made for our viewer, [`shared/beam3d/hall.js`](../../awa_twin_apps/web_demo/shared/beam3d/hall.js) |
| **The first three metres**, lit for the place where a photographer stood in 2012 | [`shared/real/data/`](../../awa_twin_apps/web_demo/shared/real/data) | [`shared/real/real.js`](../../awa_twin_apps/web_demo/shared/real/real.js) |
| **The surfaces**: 16 scans of concrete, copper, steel, paint, dust | not copied: [`textures.csv`](textures.csv) has maker, licence (all CC0 1.0), link and checksum | `python3 research/3d/fetch_textures.py tex` |

## Build it again

| To make | Command | Needs |
|---|---|---|
| the single pieces | `python3 awa_twin_apps/web_demo/shared/models/make.py` | numpy |
| the shapes of the whole line, about 10 seconds | `bash research/3d/build_line.sh WORK` | numpy, Pillow |
| shapes and light | `BLENDER=/path/to/blender bash research/3d/build_line.sh WORK` | Blender 4 or 5, a graphics card; 27 minutes on an 18-core Apple computer with 32 samples |

The shapes are programs, not drawings: change a number in
[`stretch.py`](../../awa_twin_apps/web_demo/shared/real/make/stretch.py) (table, valves, crosses) or
[`line.py`](../../awa_twin_apps/web_demo/shared/real/make/line.py) (everything along 17.8 m) and run it again.
We ran the shapes again on Linux from this folder; the light was computed only on the Apple computer.

## Seen on photographs, and guessed

| Part | From where |
|---|---|
| Positions and lengths along the beam | the lattice in [`lattices/`](../../lattices) |
| Turquoise pair of coils at the gun, copper tank under its sheet, bright-blue solenoid, crosses with windows, valves, table, wall, ceiling and lamps | photographs of 2012 and 2013: [LINAC 2012, MOPLB11](https://epaper.kek.jp/LINAC2012/papers/moplb11.pdf), Fig. 1 and 4, and [IPAC 2013, TUOCB101](https://accelconf.web.cern.ch/IPAC2013/papers/tuocb101.pdf), Fig. 1 (both CC BY 3.0) |
| Ring-shaped four-pole magnets with cream-coloured coils, hanging cables, ducts | talks of 2013 and 2017, only linked in [the list of photographs](../notes/photographs.md) |
| Cells inside the accelerating cavities | [IPAC 2010, THPD016](https://accelconf.web.cern.ch/IPAC10/papers/thpd016.pdf), table 1 |
| Cells of the gun | proportions after its field map |
| **Guessed, on no photograph** | housing of the solenoid SolM, all steering magnets, windings, wall thicknesses, everything between 14.5 and 16 m and under the table, the cabinets, the way of every cable |

The machine is rebuilt from time to time, so today's may look different. If you know better, please
[tell us](https://github.com/personallyvnguyen/inside-an-electron-beamline/issues).

## Licence

Our shapes, light and programs: Apache 2.0, pictures CC BY 4.0. The scans are CC0. No photograph is in this folder.

## The photorealistic machine as .glb files

[`glb/`](glb/README.md) holds the bunker and every part alone; the whole machine (28 MB) is in the [release of 27 December 2026](https://github.com/personallyvnguyen/inside-an-electron-beamline/releases/tag/data-2026-12-27). They open in Blender, in three.js and in most 3D viewers.
