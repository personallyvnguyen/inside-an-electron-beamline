# The first three metres, after a photograph

`open(canvas, { size: 4096 | 2048 })` from `real.js` draws the stretch from the gun to YAG1 with its bunker; `to(turn, tilt, nearness)`
moves the view inside its limits (30 degrees to each side), `home()` goes back to the photographer's place. WebGL 2; ask `possible()` first.
Nothing moves by itself, the horizon is level, `prefers-reduced-motion` turns gliding off.

**A reconstruction after photographs, not a photograph.** Positions along the beam are the machine's (`index.json`). Shapes, colours and room
follow Fig. 1 and 4 of [LINAC2012 MOPLB11](https://epaper.kek.jp/LINAC2012/papers/moplb11.pdf) (CC BY 3.0) and the other photographs on /parts/.
Ours, on no photograph: SolM's housing, DT1 and DT2, the pump stack's exact place, what stands under the table, the room beyond the gun.

| File in `make/` | What it does |
|---|---|
| `kit.py`, `stretch.py` | the shapes, as numbers in metres (numpy) |
| `mats.py`, `scene.py` | surfaces and room for Blender; the scans in `tex/` are not kept here: ambientCG PaintedPlaster017, Metal009, Metal012, Metal035, Fingerprints002, SurfaceImperfections003, 014 and 015, Poly Haven concrete_wall_008 and concrete_floor_painted, all CC0 |
| `vis.py`, `pack.py` | what can be seen from the allowed places, and its place in the texture |
| `bake.py`, `dn.py` | the light, path-traced in Cycles as seen from the photographer's place, then cleaned |
| `export.py` | `data/`: shapes, texture in two sizes, a round picture of the room for the reflections |

The light in the texture is right from the photographer's place. From elsewhere only the difference of the reflections is added: small mirrors
far from that place are not exact.

`show(await (await fetch("data/bunch.json")).json())` takes a stored bunch, `inside(1)` makes the machine see-through round the beam, `at(z)` puts the
bunch there, `play(metres a second, each)` and `pause()` let it fly, `numbers(z)` gives its size and energy. It is drawn 2 times wider and 30 times
longer than it is. Its light on the metal is worked out while drawing, not path-traced; the electrons' order along the bunch is drawn by chance.
The insides (cells, coils) are not modelled yet: one looks through the outsides.

## The whole line (`line/`, drawn by `../beam3d/hall.js`)

`make/line.py` builds all 17.8 m with `saw.py`, which takes the side towards the aisle off as a lid and closes the cut with real sections.
`make/linebake.py` finds what can be seen, places it in six textures and computes the light from one direction for the whole line, so that no seam
shows; `make/lineexport.py` packs it. The ring-shaped quadrupoles with cream coils, the stripe on the wall, the silver duct and the hanging leads
follow photographs of 2017 that may not be shown (list: PHOTOS.md of the working folder). Cells of the tanks: IPAC10 THPD016, table 1.
Ours: steering magnets, SolM's housing, coils' windings, wall thicknesses, what stands between 14.5 and 16 m, all supplies and the cables' ways.

## The names of all things (`names.js`, `names.json`, `names.css`)

`make/names.py` holds every thing that does work for the machine (wall, floor, lamps and small things have no name: the owner, 27 Dec 2026) with its place, its name and a card of at most 12 words, and writes `names.json`. `sure` says
where the name comes from: `photo`, `paper`, `probably` (inferred: the name or the card says "probably") or `ours` (we put it there). The
expert's word behind a name is the one of `terms.json`. How to call it stands at the top of `names.js`. A thing hidden behind another gets no name:
a small picture of the distances is drawn about four times a second while the view moves. No camera is drawn at the screens, only its window.

`measures.js` lays the lengths over the same scene: the floor line of 17.79 m with a mark at each metre, the distances between cavities,
screens and the first magnets of each group (all from `index.json`), the beam's height ("about 1.2 m": from the fit to the photograph of
2012, the lattice does not say it) and a bar of one metre. While it is on, only the main parts keep their names.

The switch "Names" has three positions: All, On hover (On tap where there is no pointer) and Off; the choice is remembered. `own` and `zone` in
`names.json` say how far each thing reaches; the smallest one that holds the place under the pointer is what one points at. The place comes from
the picture of the distances, so nothing is searched while the pointer moves. The thing is lit by `lit*` in `../beam3d/hall.js`, its box in the shader.

`inventory.js` is the list of the same things in groups, with a search field, in /room/, Show and Watch. It takes its words from `names.js`. Pointing at a
line lights the thing, pressing it flies there; "Before" and "Next" in the card lead to the others of its kind.

`pictures/` has a picture of each of them, out of this room: `small.webp` for the list (loaded when it opens), the others for the card. Made anew by
`node make/pictures.mjs <OUT/new> pictures`; which side and which one of its kind is shown stands there.
