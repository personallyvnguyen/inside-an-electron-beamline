"""names.json: every thing in the 3D room, where it is [m: along the beam, up, away from the aisle], its name and a card of at most 12 words."""
import json, pathlib
O = pathlib.Path(__file__).resolve().parent.parent / 'names.json'
r = lambda a, b, s: [round(a + i * s, 3) for i in range(int((b - a) / s + 1e-6) + 1)]
L = [1.187, 3.854, 5.404, 7.522, 8.858, 10.268]
# id: name, card, how sure (photo, paper, probably, ours), picture, section of /parts/, term, rank 0..1, size [m], how many at once, places, side the name stands on
K = {}
def k(id, name, say, sure, pic='', more='', term='', rank=.4, size=.3, most=1, at=(), side='up', **o):
    assert len(say.split()) <= 12, (id, len(say.split())); K[id] = dict(name=name, say=say, sure=sure, pic=pic, more=more, term=term, rank=rank, size=size, most=most, side=side, at=[list(p) for p in at], **o)
# the machine's own parts: their places come from index.json; `top` is how far above the beam the line begins
k('gun', 'Electron gun', 'A laser flash frees electrons here; a radio wave pulls them away.', 'photo', 'gun', 'gun', 'gun', 1, .5, top=.03)
k('cavity', 'Accelerating cavity', 'Radio waves in its copper cells push the electrons on.', 'photo', 'cavity', 'cavity', 'cavity', .95, .92, 6, top=.166)
k('solenoid', 'Focusing coil', 'Its current draws the electrons together from all sides.', 'photo', 'solenoid', 'solenoid', 'solenoid', .9, .4, 5, top=.186)
k('around-gun', 'Pair of coils around the gun', 'Two coils that hold the slow, young bunch together.', 'photo', 'gun-solenoids', 'gun-solenoids', 'SolBF', .9, .54, top=.27)
k('behind-gun', 'Main focusing coil', 'It focuses the beam behind the gun. Its housing is our drawing.', 'ours', 'solenoid', 'solenoid', 'solenoid', .92, .32, top=.16)
k('corrector', 'Steering magnet', 'Pushes the whole beam aside. No photograph: its shape is ours.', 'ours', 'steering-magnet', 'steering-magnet', 'corrector', .62, .16, 4, top=.077)
k('quadrupole', 'Four-pole magnet', 'Squeezes the beam one way and stretches it the other way.', 'photo', 'quadrupole', 'quadrupole', 'quadrupole', .88, .32, 6, top=.158)
k('screen', 'Glowing screen', 'A crystal plate glows where electrons hit; a camera takes the picture.', 'photo', 'screen', 'screen', 'YAG', .86, .5, 5, top=.40)
# what stands on the beam pipe
k('cathode', 'Cathode', 'The metal plate that the electrons start from.', 'paper', 'gun', 'gun', 'cathode', .8, .06, 1, [(0, 0, 0)], 'down')
k('pipe', 'Beam pipe', 'An empty steel tube: air would scatter the electrons.', 'photo', 'pump', 'vacuum', '', .5, .12, 1, [(x, .027, 0) for x in (.46, 2.22, 4.44, 5.92, 8.24, 9.72, 11.9, 12.98, 14.5, 15.7, 16.95)], 'down')
k('bellows', 'Bellows', 'A folded steel tube that gives way when parts are adjusted.', 'photo', '', 'vacuum', '', .5, .12, 2, [(x, .04, 0) for x in (4.82, 6.86, 8.06, 11.625, 12.695, 15.105, 17.565)])
k('valve', 'Gate valve', 'Shuts the pipe, so that air reaches only one section.', 'photo', '', 'vacuum', '', .6, .6, 2, [(x, .52, 0) for x in (1.835, 3.185, 8.19, 10.865, 14.955)])
k('cross', 'Steel cross with a window', 'A branch of the pipe, probably for a mirror or a meter.', 'probably', '', 'vacuum', '', .55, .25, 1, [(x, .0, -.10) for x in (2.60, 15.44)], 'down')
k('window', 'Window for the camera', 'Glass in steel: through it one sees the glowing screen.', 'photo', 'screen', 'screen', 'YAG', .5, .13, 1, [(x, .0, -.10) for x in (2.99, 6.293, 9.525, 11.373, 16.485, 17.793)], 'down')
k('charge', 'Charge meter, probably', 'Probably counts how many electrons pass. No photograph names it.', 'probably', '', '', 'ICT', .5, .12, 1, [(x, .057, 0) for x in (2.82, 11.80)])
k('stack', 'Pump connection with gauges', 'Air is pumped out here. Its exact place is our guess.', 'ours', 'pump', 'vacuum', '', .55, .5, 1, [(x, .45, 0) for x in (.605, 11.03)])
k('pump', 'Vacuum pump, probably', 'Probably an ion pump that keeps the pipe empty. No photograph tells.', 'probably', 'pump', 'vacuum', '', .5, .3, 1, [(x, -.62, -.15) for x in (1.05, 6.06, 14.79)], 'down')
k('foil', 'Aluminium foil', 'Kept a joint warm while the pipe was baked. Our addition.', 'ours', '', 'vacuum', '', .3, .12, 1, [(8.33, .05, 0), (15.865, .05, 0)])
k('end', 'End of the line', 'After 17.79 metres the pipe ends at a window.', 'photo', '', '', '', .7, .13, 1, [(17.92, .06, 0)])
k('foot', 'Stand of the pipe', 'Holds the pipe on the straight line of the beam.', 'photo', '', 'alignment', '', .3, .15, 1, [(x, -.15, -.03) for x in (2.40, 4.72, 6.45, 9.70, 12.39, 13.23, 15.62, 16.3)], 'down')
# radio power, water, current
k('waveguide', 'Waveguide', 'A hollow metal duct that brings radio waves to the cavity.', 'photo', '', 'klystron', '', .72, .4, 3, [(x - .02, .60, .21) for x in L])
k('rubber', 'Bendable piece of the waveguide', 'Black folds that let the duct move a little.', 'photo', '', 'klystron', '', .4, .2, 1, [(x - .02, .33, .20) for x in L])
k('hoses', 'Hoses for cooling water', 'Cold water goes in, warm water comes out: coils get hot.', 'photo', '', 'water', '', .66, .35, 1, [(-.05, .50, .13)])
k('manifold', 'Water distributor', 'Splits the cooling water into one hose for each coil.', 'photo', '', 'water', '', .5, .3, 1, [(.15, .57, .31)])
k('cables', 'Cables', 'Bring current to magnets and signals back. Their exact way is ours.', 'ours', '', 'supplies', '', .6, .4, 2, [(.15 + .53 * i, .42, .88) for i in range(2, 34, 3)])
k('bundle', 'Cables under the table', 'Photographs show cables hanging here; each single one is our drawing.', 'ours', '', 'supplies', '', .38, .3, 1, [(x, -.58, .30) for x in r(.8, 17.8, 1.7)], 'down')
k('tray', 'Cable tray', 'A steel ladder under the ceiling that carries the cables.', 'photo', '', 'supplies', '', .55, .4, 1, [(x, 1.14, -.13) for x in r(-1.5, 19, 1.3)] + [(x, 1.07, .83) for x in r(-1.1, 19, 1.3)], 'down')
k('spare', 'Rolled-up spare cable', 'Left on the table by us, as laboratories do.', 'ours', '', '', '', .25, .2, 1, [(4.95, -.25, .30), (12.2, -.25, .30), (15.1, -.25, .30)])
# the table and what lies under it
k('table', 'Table of aluminium beams', 'Carries the machine; its feet can be raised to align it.', 'photo', '', 'alignment', '', .62, .5, 1, [(x, -.37, -.405) for x in r(.4, 18.2, .9)], 'down')
k('under', 'Box, probably electronics', 'Probably runs a pump or a meter. No photograph tells.', 'probably', '', '', '', .45, .4, 1, [(2.02, -.75, -.09), (.35, -.72, -.13), (-.45, -.7, -.19), (4.5, -.74, -.18), (5.0, -.73, -.05), (8.3, -.73, -.17), (9.6, -.75, -.13), (12.5, -.73, -.20), (13.2, -.75, -.23), (16.6, -.72, -.17)], 'down')
k('spanner', 'Spanner', 'Forgotten on the table: by us, not by the laboratory.', 'ours', '', '', '', .25, .2, 1, [(8.1, -.255, -.33)], 'down')
k('meter', 'Yellow hand meter', 'Our addition, to make the table look used.', 'ours', '', '', '', .25, .16, 1, [(15.72, -.235, -.30)], 'down')
# the room
k('wall', 'Concrete wall', 'Stops the X-rays that fast electrons make in metal.', 'photo', 'bunker-inside-2012.jpg', 'shielding', '', .6, .9, 1, [(x, .62, 1.14) for x in (-.3, 2.35, 4.45, 7.0, 9.4, 10.1, 13.4, 15.0, 18.6)])
k('pier', 'Concrete pillar', 'Stands out from the wall, as on the photograph of 2013.', 'photo', 'drive-line-2013.jpg', 'shielding', '', .5, .5, 1, [(-.95, .6, .86), (12.35, .6, .83), (17.25, .6, .83)])
k('floor', 'Concrete floor, painted grey', 'The floor of the bunker, about 1.2 metres below the beam.', 'photo', 'bunker-inside-2012.jpg', 'shielding', '', .5, .9, 1, [(x, -1.2, -1.15) for x in r(-.5, 18.5, .95)], 'up')
k('lamp', 'Ceiling lamp', 'Rows of long lamps, as on the photograph of 2012.', 'photo', 'bunker-inside-2012.jpg', '', '', .5, .7, 1, [(x, 1.18, -.95) for x in r(-4.78, 19.5, 1.55)], 'down')
k('ceiling', 'Steel beams under the ceiling', 'Black beams that carry the roof of the bunker.', 'photo', 'bunker-inside-2012.jpg', 'shielding', '', .42, .5, 1, [(x, 1.27, -.55) for x in r(-3.4, 19, 2.44)], 'down')
k('duct', 'Silver air duct', 'Probably brings fresh air. Photographs of 2017 show it.', 'photo', '', '', '', .5, .5, 1, [(x, 1.13, .47) for x in r(-1, 19, 1.4)], 'down')
k('stripe', 'Black and yellow stripe', 'A warning colour along the wall, seen on several photographs.', 'photo', 'bunker-inside-2012.jpg', '', '', .4, .5, 1, [(x, .90, 1.12) for x in r(-1.6, 19, 1.4)])
k('blackpipe', 'Black pipe', 'Runs up the wall on the photographs. We do not know why.', 'photo', 'gun-and-first-tank-2012.jpg', '', '', .35, .4, 1, [(x, .40, 1.04) for x in (.965, 3.02, 5.95, 10.75, 15.55)])
k('redpipe', 'Red and copper pipes', 'Low on the wall in 2012; probably for cooling water.', 'photo', 'bunker-inside-2012.jpg', 'water', '', .35, .4, 1, [(x, -.95, 1.09) for x in r(.3, 18, 1.7)], 'down')
k('rail', 'Mounting rail', 'A steel strip with holes: pipes and boxes are screwed to it.', 'photo', 'gun-and-first-tank-2012.jpg', '', '', .3, .4, 1, [(x, .55, 1.10) for x in (1.075, 6.45, 11.25, 16.05)])
k('conduit', 'Steel tube for electric wires', 'Protects the wires that lead to the box on the wall.', 'ours', '', 'supplies', '', .28, .3, 1, [(x, .98, 1.09) for x in (.62, 4.95, 7.95, 11.35, 14.25, 16.35)])
box = 'Grey box, probably a switch'
k('wallbox', box, 'Probably switches the current. The 2013 photograph shows similar boxes.', 'probably', 'drive-line-2013.jpg', 'supplies', '', .72, .4, 2, [(.62, .60, 1.01), (5.0, .42, .995), (8.0, .40, .995), (11.4, .45, .995), (14.3, .42, .995), (16.4, .42, .995)])
k('joint', 'Small box, probably a cable joint', 'Wires probably meet inside. No photograph tells what it is.', 'probably', '', 'supplies', '', .4, .2, 1, [(1.78, 1.10, 1.07), (1.45, 1.02, 1.0)])
k('sign', 'Green exit sign', 'Shows the way out. Its place is our guess.', 'ours', '', '', '', .4, .3, 1, [(18, 1.05, -.95)], 'down')
# the aisle, behind the viewer, and the space behind the gun
k('supply', 'Cabinet, probably power supplies', 'Probably feeds the magnets with current. No photograph shows this place.', 'probably', '', 'supplies', '', .8, .9, 2, [(7.7, .25, -2.40), (8.32, .25, -2.40), (18.8, .15, -2.37), (-2.6, .2, -2.35)], back=1)
k('bench', 'Bench or low cabinet', 'Probably for tools and work. No photograph shows this place.', 'probably', '', '', '', .5, .9, 1, [(3.5, -.45, -2.45), (14.5, -.45, -2.45)], back=1)
k('extinguisher', 'Fire extinguisher', 'Every such room has one. Its place is our guess.', 'ours', '', '', '', .45, .5, 1, [(11.2, -.75, -2.9)], back=1)
k('older', 'Older beamline', 'Vessels and valves behind the gun, at the edge of a photograph.', 'photo', 'gun-and-first-tank-2012.jpg', '', '', .6, .8, 1, [(-2.05, .30, .23)])
k('rack', 'Cabinet, probably for controls', 'Probably holds electronics that steer the machine. No photograph tells.', 'probably', '', 'supplies', '', .6, .9, 1, [(-3.6, .3, .6)])
O.write_text(json.dumps(K, indent=1, ensure_ascii=False) + '\n'); print(len(K), 'kinds', sum(len(v['at']) for v in K.values()), 'places', O.stat().st_size)
