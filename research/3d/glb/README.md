# The machine as .glb files

A model of the Argonne Wakefield Accelerator's drive beamline, 17.8 metres long, built by scripts after published photographs and drawings.
It is a reconstruction by somebody outside the laboratory, not the laboratory's own drawing: do not take dimensions for building from it.

| File | What is in it | Size |
|---|---|---|
| `machine.glb`, [in the release](https://github.com/personallyvnguyen/inside-an-electron-beamline/releases/tag/data-2026-12-27) | every part, the pipe, valves, pumps, cables and tables; no walls | 28 MB, 1.6 million triangles |
| `bunker.glb` | floor, walls, ceiling, lamps, what stands under the table and in the aisle | 6 MB |
| `parts/<name>.glb` | one part alone, at its own place on the line: `Gun`, `SolBF`, `SolM`, `SolL1` to `SolL4` (coils), `L1` to `L6` (cavities), `DT1` to `DT12` and `ET2` (steering magnets), `DQ1` to `DQ10` (four-pole magnets), `YAG1` to `YAG7` (screens) | 8 MB together |

**Units and axes.** Metres. x runs along the beam and is 0 at the plate where the electrons start; y is up; the aisle is at negative z.

**Objects.** An object has its part's name and is cut open towards the aisle. The side that was taken off is a second object, `<name>, lid`: hide it to look inside, show it for the closed machine. Cables of a part are `<name>, cables`.

**Programs.** glTF 2.0 with the extension KHR_mesh_quantization. Opened and rendered in Blender; three.js reads the extension too. The surfaces are plain colours with metal and roughness. The computed light of the website is not in these files.

## Where the shapes come from

| What | Source |
|---|---|
| Places and lengths along the beam | the simulation's own list of parts (`index.json`) |
| Gun, blue and turquoise coils, first cavity, crosses with windows, valves, table | Figures 1 and 4 of M. E. Conde and others, LINAC 2012, MOPLB11 (CC BY 3.0) |
| Tanks under half sheets, the end of the line, ring-shaped four-pole magnets with cream coils | other published photographs of 2013 to 2017, looked at and not copied |
| Cells inside the cavities | IPAC 2010, THPD016, table 1 |

**Inferred, on no photograph:** the housing of `SolM`, all steering magnets, the windings of the coils, the thickness of every wall, what stands between 14.5 and 16 metres and under the table, and the way of every cable.

## Licence

The model is new work and is given under CC BY 4.0, like the other data of this repository: use it for anything and say where it comes from. The photographs are not part of it and keep their own licences. No scanned pictures are inside these files.

The files are made by `glb.py` out of the shapes of `line.py`, `saw.py`, `stretch.py` and `kit.py`.
