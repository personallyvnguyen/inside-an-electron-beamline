# Inside an Electron Beamline

A website, a fast simulation and some exploratory research about the electron beamline of the Argonne Wakefield
Accelerator (AWA), built on top of RadiaSoft's [awa-twin-apps](https://github.com/radiasoft/awa-twin-apps).

**[Open the website](https://pocketbeam.pages.dev)** · [Turn the magnets](https://pocketbeam.pages.dev/simulator/) · [Watch the film](https://pocketbeam.pages.dev/story/) ·
[Original viewer](https://pocketbeam.pages.dev/original/) · [Original repository](https://github.com/radiasoft/awa-twin-apps)

[![The front page: an open electron beamline with a bunch flying through it](../docs/pictures/front.jpg)](https://pocketbeam.pages.dev/)

A friend works on this beamline simulation. I had no clue about accelerators, so I am trying to understand it, and to
make it a bit better, with Claude. The research, the programs and the texts of this whole project were made with Claude,
an AI, so take what is useful and check it before you rely on it. Corrections are very welcome in the
[issues](https://github.com/personallyvnguyen/inside-an-electron-beamline/issues) or by mail to vnnguyen (at) utexas (dot) edu.

> **Unofficial, and simulated.** Nothing here was measured, checked by the laboratory or peer reviewed. "Research" means
> that we run the simulation in ways we did not find in the original, and write down what we see.

## What you can do with it

<table>
<tr>
<td width="50%"><a href="https://pocketbeam.pages.dev/simulator/"><img src="../docs/pictures/simulator.jpg" alt="Turn the magnets"></a><br><b>Turn the magnets.</b> See the beam at every place of the line, sharp, in phase space and in 3D.</td>
<td width="50%"><a href="https://pocketbeam.pages.dev/simulator/?compare=solenoid"><img src="../docs/pictures/compare3d.jpg" alt="Compare settings"></a><br><b>Compare settings.</b> Up to seven beams fly side by side.</td>
</tr>
<tr>
<td width="50%"><a href="https://pocketbeam.pages.dev/explore/"><img src="../docs/pictures/explore.jpg" alt="Ride along with the beam"></a><br><b>Ride along with the beam.</b> Through the open machine, at any speed, with the forces on it.</td>
<td width="50%"><a href="https://pocketbeam.pages.dev/wakefield/"><img src="../docs/pictures/wakefield.jpg" alt="Let a second bunch chase the first"></a><br><b>Let a second bunch chase the first.</b> What such a beam is made for.</td>
</tr>
<tr>
<td width="50%"><a href="https://pocketbeam.pages.dev/compare/"><img src="../docs/pictures/measurement.jpg" alt="Bring your own measurement"></a><br><b>Bring your own measurement.</b> It is compared in your browser and never uploaded.</td>
<td width="50%"><a href="https://pocketbeam.pages.dev/parts/"><img src="../docs/pictures/parts.jpg" alt="Take the machine apart"></a><br><b>Take the machine apart.</b> Each magnet and chamber, how it is built and what its field does.</td>
</tr>
</table>

## All our work and data

[**research/**](../research/README.md) holds everything behind the website, to check it, use it or go on with it.

<table>
<tr>
<td width="50%"><a href="../research/3d/README.md"><img src="../research/3d/pictures/gun.jpg" alt="The gun and the first cavity in 3D, cut open"></a><br><b><a href="../research/3d/README.md">3D models.</a></b> The whole machine and its single pieces, and what is guessed.</td>
<td width="50%"><a href="../research/notes/findings.md"><img src="../research/figures/source.png" alt="Emittance against size for many settings"></a><br><b><a href="../research/notes/findings.md">Findings.</a></b> What we found, how sure it is, one command for each figure.</td>
</tr>
</table>

[Data: about 55,000 simulated runs](../research/data/README.md) · [Programs](../research/programs/README.md) · [Open questions](../research/notes/open-questions.md) ·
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
| [/explore/](https://pocketbeam.pages.dev/explore/) | The machine in 3D, to turn and open | [`explore/`](../awa_twin_apps/web_demo/explore) |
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
| [`research/`](../research) | new | data, 3D models, programs, findings, open questions |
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

- The simulator page varies four knobs, at settings that were run ahead of time. More are being added.
- Pocketbeam, our tracker, is an approximation of RF-Track, not a replacement. With one knob changed at a time (130 runs) the rms size
  at YAG1 differs by 0.5 percent in the median, and the emittance by 3.5 percent; at YAG7 single cases differ by far
  more. The runs it is compared with used 2,000 particles, so they are not a converged reference either.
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
