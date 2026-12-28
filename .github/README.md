# Inside an Electron Beamline at Argonne

A website, a fast simulation and some exploratory research about the electron beamline of the Argonne Wakefield
Accelerator (AWA), built on top of RadiaSoft's [awa-twin-apps](https://github.com/radiasoft/awa-twin-apps).

**The goal:** send as many electrons as possible through a very narrow tube. There one bunch can push the next one, which
may make accelerators much shorter; that is what Argonne tests with this machine. We search for the settings in a simulation.

**[Open the website](https://pocketbeam.pages.dev)** · [Turn the magnets](https://pocketbeam.pages.dev/simulator/) · [Watch the film](https://pocketbeam.pages.dev/story/) ·
[Original viewer](https://pocketbeam.pages.dev/original/) · [Original repository](https://github.com/radiasoft/awa-twin-apps)

[![A bunch of electrons flies through the machine, cut open, in the 3D model of the Argonne beamline](https://pocketbeam.pages.dev/github/front.jpg)](https://pocketbeam.pages.dev/simulator/?way=show)

*Our 3D model of the beamline, rebuilt from published photographs. It is not a photograph.*

A friend works on this beamline simulation. I had no clue about accelerators, so I am trying to understand it, and to
make it a bit better, with Claude. The research, the programs and the texts of this whole project were made with Claude,
an AI, so take what is useful and check it before you rely on it. Corrections are very welcome in the
[issues](https://github.com/personallyvnguyen/inside-an-electron-beamline/issues) or by mail to vnnguyen (at) utexas (dot) edu.

> **Unofficial, and simulated.** Nothing here was measured, checked by the laboratory or peer reviewed. "Research" means
> that we run the simulation in ways we did not find in the original, and write down what we see.

## What you can do with it

<table>
<tr>
<td width="50%"><a href="https://pocketbeam.pages.dev/simulator/?way=bench"><img src="https://pocketbeam.pages.dev/github/workbench.jpg" alt="Change settings, see everything at once"></a><br><b>Change settings, see everything at once.</b> 62 settings in a table, a run in about 0.14 seconds, scans, and a search for the best setting.</td>
<td width="50%"><a href="https://pocketbeam.pages.dev/simulator/?way=analyse"><img src="https://pocketbeam.pages.dev/github/analyse.jpg" alt="Analyse a beam"></a><br><b>Analyse a beam.</b> Size, emittance, energy and phase space along the whole line, several runs over each other.</td>
</tr>
<tr>
<td width="50%"><a href="https://pocketbeam.pages.dev/room/"><img src="https://pocketbeam.pages.dev/github/room.jpg" alt="Walk through the machine"></a><br><b>Walk through the machine.</b> Every part has its name and one line about what it does; an inventory leads to each one.</td>
<td width="50%"><a href="https://pocketbeam.pages.dev/side-by-side/?compare=solenoid"><img src="https://pocketbeam.pages.dev/github/side-by-side.jpg" alt="Fly settings side by side"></a><br><b>Fly settings side by side.</b> Up to seven beams in 3D, with their graphs.</td>
</tr>
<tr>
<td width="50%"><a href="https://pocketbeam.pages.dev/how-it-computes/"><img src="https://pocketbeam.pages.dev/github/simulators.jpg" alt="Look inside the simulators"></a><br><b>Look inside the simulators.</b> The same beam in five simulators, how they work, and how ours became 16 times faster.</td>
<td width="50%"><a href="https://pocketbeam.pages.dev/results/"><img src="https://pocketbeam.pages.dev/github/results.jpg" alt="Read the results"></a><br><b>Read the results.</b> How narrow the beam can get in the simulation, how we tried to break that, and how sure it is.</td>
</tr>
</table>

Also there: [the film](https://pocketbeam.pages.dev/story/), [lessons](https://pocketbeam.pages.dev/learn/), [every part taken apart](https://pocketbeam.pages.dev/parts/), [a second bunch that rides the wave of the first](https://pocketbeam.pages.dev/wakefield/), [your own measurement beside the simulation](https://pocketbeam.pages.dev/compare/), [seven rules from 55,000 runs](https://pocketbeam.pages.dev/what-we-learned/).

## Where this stands (27 December 2026)

The work stopped here on 27 December 2026; nothing is computing. **To go on with it, start with [Continue this work](../docs/CONTINUE.md).**

| Done | Left open | To do |
|---|---|---|
| Pocketbeam, our own simulator, in three sizes: fine, coarse and quick | How small the spot can get at best, and what is proven about the limit | Compare with OPAL and ASTRA on a published case; Impact-T is done at two settings |
| The smallest spot found on the last screen: about 0.02 mm at 2,000 pC, simulated; three programs give 0.015 to 0.019 mm; [how sure it is](https://pocketbeam.pages.dev/results/#limit) | Why the three programs differ close to the cathode | Find a small spot that is easier to hold |
| 875 stored runs of RF-Track, about 100,000 runs in all, [public as tables](../research/data/README.md) with [every final number](../research/data/values/values.csv) and [how rare a good setting is](../research/notes/findings.md#searching) | RF-Track beside the crooked machines and at 50 nC | A check by the people who run the machine |
| [Best settings at 1 nC and 50 nC](https://pocketbeam.pages.dev/results/), the charges the machine mostly runs at: about 1.4 mm mrad at 1 nC in two programs | 50 nC: the two programs do not agree yet | Try the 1 nC setting on the real machine |
| The narrowest beams for five charges, computed with two programs | A search that needs few runs, and works for other machines too; [in sections, as at the machine](https://pocketbeam.pages.dev/finding-the-best/#sections) | Put wakefields into the model |
| [If laser and machine are not perfect](https://pocketbeam.pages.dev/not-perfect/): 20 other starting beams and 100 crooked machines, simulated; an uneven laser spot costs far more than parts that are 0.3 mm off | The same in RF-Track: a part is computed, and the programs disagree | Set the machine again for each starting beam; a picture of the real laser spot |
| [How accurate is it?](https://pocketbeam.pages.dev/accuracy/) Pocketbeam beside exact formulas, RF-Track and Impact-T, with [method and numbers](../research/notes/accuracy.md): 2.8 percent smaller than RF-Track in beam size at 130 settings; which one is right is open | RF-Track by charge (8 of 19 runs) and how far it settles (113 of 212); why RF-Track loses electrons when the laser spot is off centre | Compare with the real machine at known settings |
| The machine in 3D, [as files](../research/3d/README.md) | What makes the real beam less orderly than the simulated one; an uneven laser spot is a possible cause | Run the tracker's own tests again after the changes of 26 and 27 December |
| A first [comparison with real measurements](https://pocketbeam.pages.dev/real-beam/): beam heights 12.5 percent off at settings the fit had not seen; the real beam is less orderly, in RF-Track as in ours, at all 51 settings of the scan | Finer RF-Track runs, and the push of the electrons close to the cathode | A paper; the [draft 0.4](https://pocketbeam.pages.dev/report/) is not verified |

### The simulators, from quick to slow

| | What it follows | One run | Beam size off by |
|---|---|---|---|
| Pocketbeam, quick | 12 slices of the bunch | 0.4 ms | 1.9 % usually, 7.1 % or less in 90 of 100 settings |
| Pocketbeam, coarse | 2,000 particles | about 0.1 s | 2.7 % usually, 8.4 % at worst |
| Pocketbeam, fine | 10,000 particles | about 0.6 s | 0.5 % usually, 1.2 % at worst |
| RF-Track (CERN) | 10,000 particles | about 3 minutes | not known; 2.9 % from Pocketbeam, fine, usually, 4.2 % at worst (130 settings) |

Ours ran in a browser on a Mac mini (Apple M5 Pro), RF-Track on an Intel Core Ultra 9. The quick one was compared with the fine one at 415 new settings, the other two with 50,000 particles at nine settings. All this says how far they are from a slower calculation, not from the real beam.

## All our work and data

[**research/**](../research/README.md) holds everything behind the website, to check it, use it or go on with it.

<table>
<tr>
<td width="50%"><a href="../research/3d/README.md"><img src="https://pocketbeam.pages.dev/github/gun.jpg" alt="The gun and the first cavity in 3D, cut open"></a><br><b><a href="../research/3d/README.md">3D models.</a></b> The whole machine and its single pieces, and what is guessed.</td>
<td width="50%"><a href="../research/notes/findings.md"><img src="https://pocketbeam.pages.dev/github/source.png" alt="Emittance against size for many settings"></a><br><b><a href="../research/notes/findings.md">Findings.</a></b> What we found, how sure it is, one command for each figure.</td>
</tr>
</table>

[Data: about 100,000 simulated runs](../research/data/README.md) · [Settings to load](../research/settings/README.md) · [What we learned](../research/notes/learnings.md) · [The physics](../research/notes/physics.md) · [Programs](../research/programs/README.md) · [Open questions](../research/notes/open-questions.md) ·
[Continue this work](../docs/CONTINUE.md) · [How to cite](../CITATION.cff)

## What is the original, and what is new here

| | Original, by RadiaSoft | Added here |
|---|---|---|
| Purpose | A digital twin of the beamline for the people who run it | Explaining it to anyone, and trying new questions on it |
| Simulation | RF-Track, run by [`twin.py`](../awa_twin_apps/twin.py) | Stored RF-Track runs, and [Pocketbeam, our own small tracker in Rust](../awa_twin_apps/web_demo/shared/live) that runs in a browser |
| Viewer | [Twin viewer](../awa_twin_apps/twin_viewer), needs a server | [A website](../awa_twin_apps/web_demo) that needs none |
| Written up in | [The original README](../README.md), [`reports/`](../reports) | [Notes for the team](../docs/web_demo_notes.md), [comparison with research](../docs/research.md) |

## Where to start

| You want to | Go to |
|---|---|
| understand what this machine is | [the front page](https://pocketbeam.pages.dev) or [the film](https://pocketbeam.pages.dev/story/) |
| get the data or the 3D models | [research/](../research/README.md) |
| go on with the research | [Continue this work](../docs/CONTINUE.md) |
| try settings | [the simulator](https://pocketbeam.pages.dev/simulator/) |
| see how far the numbers can be trusted | [How far to trust the numbers](../docs/web_demo_notes.md#how-far-to-trust-the-numbers) |
| take something over into the original | [Branches](#branches) and [the notes](../docs/web_demo_notes.md#how-to-take-it-over) |
| run the original programs | [the original README](../README.md) |

## The pages and their code

| Page | What it is | Code |
|---|---|---|
| [pocketbeam.pages.dev](https://pocketbeam.pages.dev/) | Front page: what the machine is for, step by step | [`home/`](../awa_twin_apps/web_demo/home) |
| [/story/](https://pocketbeam.pages.dev/story/) | The film: one bunch of electrons from the laser to the last screen | [`story/`](../awa_twin_apps/web_demo/story) |
| [/explore/](https://pocketbeam.pages.dev/ride/) | The machine in 3D, to turn and open | [`explore/`](../awa_twin_apps/web_demo/explore) |
| [/simulator/](https://pocketbeam.pages.dev/simulator/) | The simulator: turn a magnet and see the beam on every screen, with all the numbers | [`new/`](../awa_twin_apps/web_demo/new) |
| [/original/](https://pocketbeam.pages.dev/original/) | RadiaSoft's own viewer inside this website, on the stored runs, with the setting carried over from the simulator and back | [`original/`](../awa_twin_apps/web_demo/original) and [`old/`](../awa_twin_apps/web_demo/old) |
| [/learn/](https://pocketbeam.pages.dev/learn/) | A learning game and lessons: quadrupole, steering magnet, solenoid, emittance | [`learn/`](../awa_twin_apps/web_demo/learn) |
| [/parts/](https://pocketbeam.pages.dev/parts/) | How each part looks, how it is built and what its field does | [`parts/`](../awa_twin_apps/web_demo/parts) |
| [/how-it-computes/](https://pocketbeam.pages.dev/how-it-computes/) | The calculation, one step at a time | [`computes/`](../awa_twin_apps/web_demo/computes) |
| [/accelerators/](https://pocketbeam.pages.dev/accelerators/) | Accelerators from the beginning, and this one beside others in the world | [`world/`](../awa_twin_apps/web_demo/world) |
| [/argonne/](https://pocketbeam.pages.dev/argonne/) | Argonne and its wakefield accelerator | [`argonne/`](../awa_twin_apps/web_demo/argonne) |
| [/what-we-learned/](https://pocketbeam.pages.dev/what-we-learned/) | Seven rules of thumb from all runs, and what did not hold | [`rules/`](../awa_twin_apps/web_demo/rules) |
| [/research/](https://pocketbeam.pages.dev/research/) | This work beside published research, with sources | [`research/`](../awa_twin_apps/web_demo/research) |
| [/notes/](https://pocketbeam.pages.dev/notes/) | Notes and questions for the original project's team | [`notes/`](../awa_twin_apps/web_demo/notes) |
| [/changes/](https://pocketbeam.pages.dev/changes/) | What was changed, technically, with links to the code | [`changes/`](../awa_twin_apps/web_demo/changes) |
| [/how-it-was-made/](https://pocketbeam.pages.dev/how-it-was-made/) | How the film and the website were made | [`made/`](../awa_twin_apps/web_demo/made) |

## Folders

| Folder | Whose | What |
|---|---|---|
| [`awa_twin_apps/web_demo/`](../awa_twin_apps/web_demo) | new | the whole website, with its stored-run and export scripts |
| [`awa_twin_apps/web_demo/shared/live/`](../awa_twin_apps/web_demo/shared/live) | new | Pocketbeam, the tracker: Rust source and its WebAssembly build |
| [`research/`](../research) | new | data, settings to load, 3D models, programs, findings, learnings, open questions |
| [`docs/`](../docs) | new | notes for the team, the report, best settings, comparison with research |
| the rest of [`awa_twin_apps/`](../awa_twin_apps), [`lattices/`](../lattices), [`notebooks/`](../notebooks), [`reports/`](../reports), [`utils/`](../utils), [`phoebus/`](../phoebus) | original | the twin, its viewers, fits, lattices and virtual accelerator |

## Branches

| Branch | What it holds |
|---|---|
| [`website`](https://github.com/personallyvnguyen/inside-an-electron-beamline/tree/website) | everything described here; this is the one to read |
| [`main`](https://github.com/personallyvnguyen/inside-an-electron-beamline/tree/main) | RadiaSoft's `main` as we took it, without our changes, to compare against |
| [`web-demo`](https://github.com/personallyvnguyen/inside-an-electron-beamline/tree/web-demo) | an earlier state of the website, kept for its history |

[Everything that differs from the original](https://github.com/personallyvnguyen/inside-an-electron-beamline/compare/main...website)

## Known limits

- Everything is simulated. Two programs that agree can still be wrong together, because both use the same description of the machine.
- Pocketbeam is an approximation, not a replacement for RF-Track. Quick runs give the emittance up to 24 percent off.
- We do not have today's measurements of AWA. [One page](https://pocketbeam.pages.dev/real-beam/) compares with two published older sets.

## Run the website yourself

```bash
python3 -m venv .venv
.venv/bin/pip install -e '.[twin]'
.venv/bin/awa-web-demo-runs RUNS             # runs the simulation, about 15 minutes on 20 threads
.venv/bin/awa-web-demo-export RUNS SITES     # writes SITES/old and SITES/new
python3 -m http.server -d SITES/new 8071     # then open http://127.0.0.1:8071
```

## Licence

Programs: Apache 2.0, as the original: [LICENSE](../LICENSE). Our data, figures and pictures: CC BY 4.0, [DATA-LICENSE](../DATA-LICENSE). The original programs are RadiaSoft's work. Photographs and fonts
keep their own licences, named beside them.
