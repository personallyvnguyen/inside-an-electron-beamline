"""Writes the web demo's two sites from the stored runs (`runs.py`), as plain files any web server can serve:

- `OUT/old`: the twin viewer's own page, style and script (`twin_viewer/static/`), with the server's answers made in
  the browser from the stored runs (`old/adapter.js`) and a note, a line where the measured image would be and the
  credit added to its page (`_old_page()`);
- `OUT/new`: the web demo's own pages (`PAGES`), each in its directory, with one head and foot (`shared/`), and the runs
  once for all of them. Its page `original/` shows the same viewer in a frame (`original/viewer/`), on those runs.

Each is complete on its own: the runs (`data/`), the license and headers that keep it out of search engines.

Usage: awa-web-demo-export RUNS OUT

:copyright: Copyright (c) 2026 RadiaSoft LLC.  All Rights Reserved.
:license: http://www.apache.org/licenses/LICENSE-2.0.html
"""

from __future__ import annotations

import subprocess
import sys
import datetime
import argparse
import gzip
import hashlib
import html
import html.parser
import json
import os
import pathlib
import re
import shutil
import textwrap

from awa_twin_apps import twin_viewer

# Cloudflare's and Netlify's file of response headers: no search engine; the old site's runs are kept by the browser for
# an hour, and what has its content's hash in its name (`_fixed()`, `_packed()`) for good
HEADERS = {
    "old": "/*\n  X-Robots-Tag: noindex\n/data/*\n  Cache-Control: public, max-age=3600\n",
    "new": "/*\n  X-Robots-Tag: noindex\n"
    + "".join(
        f"{p}\n  Cache-Control: public, max-age=31536000, immutable\n"
        for p in ("/*.v-:hash", "/packed/*")
    ),
}
# How long one run takes in the visitor's browser, with 2,000 macroparticles, in whole seconds: `{{seconds}}` on the pages.
# Measured on an Apple M5 Pro on the live page, 27 Dec 2026; to be measured again when shared/live gets faster
SECONDS = "0.14"
# The files named by their content (`_fixed()`), and those a page's scripts read as soon as they run (`_ahead()`)
_FIXED = (
    ".js",
    ".css",
    ".json",
    ".woff2",
    ".jpg",
    ".webp",
    ".png",
    ".svg",
    ".wasm",
    ".glb",
)
_AT_ONCE = ("data/index.json", "terms.json", "beam3d/fields.json")
# A file's name in quotes or in `url()`, after a place that a script puts in or a relative one: `${root}terms.json`
_NAMED = re.compile(
    r"""(?:(?<=["'`])|(?<=url\())((?:\$\{[\w.]+\})?)((?:\.{0,2}/)*(?:[\w-]+/)*)([\w.-]+\.(?:"""
    + "|".join(x[1:] for x in _FIXED)
    + r"""))(?=["'`)])"""
)
# Where the new site is, for the old one's way to it
SITE = "https://pocketbeam.pages.dev/"
# Where this directory is on GitHub
CODE = "https://github.com/personallyvnguyen/inside-an-electron-beamline/blob/website/awa_twin_apps/web_demo/"
LICENSE = pathlib.Path(__file__).resolve().parents[2] / "LICENSE"
SITES = ("old", "new")
# The new site's pages in reading order {address: (its directory here, its name, its group)}. One whose directory is not
# there is left out everywhere: the sidebar, the head, next and back, the search
PAGES = {
    "": ("home", "Front page", "Start"),
    "story": ("story", "The film", "Start"),
    "simulator": ("flight", "Simulator", "Simulate"),
    "room": ("real", "3D room", "Simulate"),
    "data": ("table", "Every setting, and the data", "Simulate"),
    "compare": ("compare", "Compare with your measurement", "Simulate"),
    "wakefield": ("wakefield", "The beam that chases", "Simulate"),
    "original": ("original", "Original simulator", "Simulate"),
    "results": ("results", "What we found", "Results"),
    "accuracy": ("accuracy", "How accurate is it?", "Results"),
    "best-settings": ("best", "Best settings", "Results"),
    "findings": ("findings", "Findings", "Results"),
    "real-beam": ("measured", "Against real measurements", "Results"),
    "report": ("report", "The report", "Results"),
    "accelerators": ("world", "What an accelerator is", "Learn"),
    "learn": ("learn", "Lessons and riddles", "Learn"),
    "play": ("play", "Try each part", "Learn"),
    "crooked": ("crooked", "A crooked machine", "Learn"),
    "parts": ("parts", "Every part, one by one", "Learn"),
    "argonne": ("argonne", "Argonne, and what it is for", "Learn"),
    "words": ("words", "Words", "Learn"),
    # everything that is not needed first: one page that lists it, in the parts of `PARTS`
    "wiki": ("wiki", "Wiki", "Wiki"),
    "what-we-learned": ("rules", "What we learned: seven rules", "Wiki"),
    "not-perfect": ("imperfect", "If laser and machine are not perfect", "Wiki"),
    "finding-the-best": ("finding", "How rare is a good setting", "Wiki"),
    "better-machine": ("better", "Possible changes", "Wiki"),
    "how-it-computes": ("computes", "Inside the simulators", "Wiki"),
    "from-pictures-to-twin": ("pictures", "From pictures to a twin", "Wiki"),
    "tried": ("tried", "Three methods we tried", "Wiki"),
    "research": ("research", "Compared with other research", "Wiki"),
    "next": ("next", "What to investigate next", "Wiki"),
    "notes": ("notes", "Notes for the team", "Wiki"),
    "continue": ("continue", "Continue this work", "Wiki"),
    "photographs": ("photographs", "Photographs of the real one", "Wiki"),
    "changes": ("changes", "What changed", "Wiki"),
    "how-it-was-made": ("made", "How it was made", "Wiki"),
}
# A group in parts, each with a small heading: {the part's first page: its name}. The first page must be there
PARTS = {
    "what-we-learned": "New: from our own runs",
    "how-it-computes": "The work: how it was done",
    "next": "Still open: what comes next",
    "photographs": "About this website",
}
# The pages' names in the row under the head, where they stand beside each other; the others keep their own
# The simulator's own views stand in that row in its place, in the order of shared/views.js: [id, name, address]
VIEWS = (
    ("show", "Show", "simulator/?way=show"),
    ("watch", "Watch", "simulator/?way=watch"),
    ("analyse", "Analyse", "simulator/?way=analyse"),
    ("bench", "Workbench", "simulator/?way=bench"),
    ("side", "Side by side", "side-by-side/?compare=solenoid"),
)
SHORT = {
    "accuracy": "How accurate",
    "not-perfect": "If not perfect",
    "finding-the-best": "How rare is a good one",
    "data": "Settings and data",
    "compare": "Compare yours",
    "wakefield": "Beam that chases",
    "argonne": "Argonne",
    "parts": "Every part",
    "photographs": "Photographs",
    "what-we-learned": "Seven rules",
    "real-beam": "Against real measurements",
    "research": "Other research",
    "tried": "Methods we tried",
    "next": "What to do next",
    "learn": "Lessons and riddles",
    "accelerators": "Accelerators",
    "from-pictures-to-twin": "From pictures to a twin",
}
# One line for each page in the menu that opens under a group's name
ABOUT = {
    "wiki": "Everything else, in one list",
    "simulator": "Change settings, see the beam",
    "data": "All 63 settings, stored runs, download",
    "compare": "Load your pictures and compare",
    "wakefield": "A second bunch rides the first one's wave",
    "original": "The viewer of the project's own team",
    "argonne": "The laboratory near Chicago, and its aim",
    "room": "Walk through it, with names and measures",
    "parts": "Open each magnet and cavity, take it apart",
    "photographs": "What the 3D model was built from",
    "results": "How small the beam can get, and how sure",
    "accuracy": "Beside formulas, RF-Track and Impact-T",
    "best-settings": "The best setting for each wish",
    "findings": "What came out, one by one",
    "better-machine": "Eight changes that might help",
    "what-we-learned": "Seven rules from 55,000 runs",
    "not-perfect": "Uneven laser spots and crooked parts, simulated",
    "finding-the-best": "One in how many, and which knobs decide",
    "real-beam": "Our beam beside real measurements",
    "research": "What papers say, beside our numbers",
    "tried": "What helped, and what did not",
    "next": "What should be measured first",
    "report": "The draft paper, with every check",
    "learn": "Seven small missions, then riddles",
    "play": "Turn one part at a time",
    "crooked": "Steer, centre and focus as an operator does",
    "accelerators": "What they are, and where they are used",
    "words": "Every word and unit, in plain language",
    "how-it-computes": "Five ways to compute one beam",
    "from-pictures-to-twin": "How camera pictures became a simulation",
    "model": "The network that learned from runs",
    "notes": "Ten questions the team may ask",
    "continue": "Everything needed to go on with it",
    "changes": "What is new beside the original",
    "how-it-was-made": "Who made it, and how",
}
# Pages with an address and no place in the menu, the search, or next and back
HIDDEN = {
    # what the simulator links for experts: the forces, the slices, one electron alone; the laboratory with its own axes
    "ride": ("explore", "Forces, slices, one electron", "Simulate"),
    "laboratory": ("lab", "The laboratory in 3D", "Simulate"),
    # several settings fly beside each other in 3D, with all graphs
    "side-by-side": ("simulator", "Side by side in 3D", "Simulate"),
    "system": ("system", "How this website looks", "Resources"),
}
# Addresses of pages that became a part of another one: they lead there with what stands behind them, {address: (where its
# files are here, for the scripts others take from there, the page it leads to)}
MOVED = {
    "simulator-before": ("simulator", "side-by-side"),
    "lab": ("lab", "simulator"),
    "explore": ("explore", "simulator"),
}
# Addresses that became a part of a page: {address: where they lead}
INSIDE = {"model": "how-it-computes/#emulator"}
# The pages that are read. The menu of all pages is the same everywhere: the bar at the top, and a sheet behind Pages
READING = (
    "accelerators",
    "how-it-computes",
    "from-pictures-to-twin",
    "argonne",
    "words",
    "next",
    "results",
    "accuracy",
    "best-settings",
    "findings",
    "what-we-learned",
    "real-beam",
    "not-perfect",
    "finding-the-best",
    "research",
    "better-machine",
    "notes",
    "changes",
    "continue",
    "how-it-was-made",
    "photographs",
    "tried",
    "report",
    "system",
)
# How long reading takes: words in a minute, and seconds for a look at a figure or a listing
_WORDS_A_MINUTE = 220
_LOOK = 10
# The most words that the summary of a section may have
_SUMMARY = 14
# The boxes of a page that its script fills with the texts of its data.json: {address: {box's id: key there}}
_FILLED = {
    "results": {
        "lead": "lead",
        "reason": "reason",
        "honest": "honest",
        "results-table": "found",
        "steps-words": "steps",
        "tries": "tries",
        "wants": "wants",
        "fights": "fights",
        "trust": "trust",
        "attack-table": "attack",
        "curves": "fronts",
    },
}
# The pages that begin with their conclusion (`_answer()`), in the order of the table of all answers on results/
ANSWERS = (
    "results",
    "accuracy",
    "what-we-learned",
    "better-machine",
    "report",
    "real-beam",
    "not-perfect",
    "finding-the-best",
    "research",
    "next",
    "tried",
    "argonne",
    "wakefield",
    "compare",
    "how-it-computes",
    "notes",
    "changes",
    "how-it-was-made",
)
# The pages that fill the window: without next and back, which would make them longer
# The reports, which say when they were written
DATED = (
    "next",
    "what-we-learned",
    "real-beam",
    "not-perfect",
    "research",
    "notes",
    "changes",
    "continue",
    "argonne",
    "results",
    "accuracy",
    "better-machine",
    "report",
)
WHOLE = (
    "room",
    "ride",
    "laboratory",
    "story",
    "simulator",
    "side-by-side",
    "data",
    "explore",
    "original",
    "lab",
    "compare",
)
# The pages with a place of their own for a word's explanation; on the others terms.js finds the words and shows a card
OWN_PLACE = (
    "laboratory",
    "simulator",
    "side-by-side",
    "data",
    "original",
    "lab",
    "words",
)
# The page of words: terms.json's groups, in this order
WORDS = {
    "units": "Units",
    "beam": "The beam",
    "graphs": "The graphs of the beam",
    "machine": "The machine",
    "computing": "Computing and code",
    "names": "Laboratories and programs",
}
# What the sidebar links after a page
OUTSIDE = {
    "how-it-was-made": (
        (
            "https://github.com/personallyvnguyen/inside-an-electron-beamline/tree/website",
            "Code on GitHub",
        ),
    ),
}
# At the first address, while it has no page of its own: on to the simulator, with the settings in the address
_FORWARD = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Inside an Electron Beamline</title>
<script>location.replace("simulator/" + location.search + location.hash)</script></head>
<body><p><a href="simulator/">Inside an Electron Beamline</a></p></body></html>
"""
STATIC = pathlib.Path(__file__).resolve().parent
VIEWER = pathlib.Path(twin_viewer.__file__).resolve().parent / "static"
# What is added to the twin viewer's page: (the text of it, what is put before it)
_ADDED = (
    (
        '<link rel="stylesheet" href="style.css">',
        '<meta name="robots" content="noindex">\n',
    ),
    (
        "</head>",
        '<link rel="stylesheet" href="adapter.css">\n<script src="framed.js"></script>\n',
    ),
    (
        "<header>",
        f'<nav class="demo-site" aria-label="The website this belongs to"><span>Part of <a href="{SITE}">Inside an '
        f'Electron Beamline</a></span><a href="{SITE}original/">Open this viewer inside the website</a></nav>\n',
    ),
    (
        "<main>",
        '<div class="demo-note"><p>This is RadiaSoft\'s viewer for its digital twin of a real electron beamline, the '
        "Argonne Wakefield Accelerator. It normally runs the simulation on a server, beside the laboratory's "
        "measurements. Here it shows simulation results that were computed ahead of time, and no measurements, "
        "because those are not public. Pick a dataset, then move the step slider to turn one setting.</p></div>\n",
    ),
    (
        '<div class="plot" id="plot-m"></div>',
        '<div class="demo-measured"><p>The laboratory\'s measurements are not public, so there is no measured image '
        "to show here.</p>",
    ),
    (
        '<div class="plot" id="plot-t"></div>',
        "</div>",
    ),
    (
        '<script src="app.js"></script>',
        '<footer class="demo-credit">Made from <a href="https://github.com/radiasoft/awa-twin-apps">awa-twin-apps by '
        'RadiaSoft</a>, <a href="LICENSE.txt">Apache License 2.0</a>. The viewer\'s style and script are unchanged; its '
        "page has this line, the note at the top and the stored results added. An unofficial demo, not run by "
        'RadiaSoft or Argonne.</footer>\n<script src="runs.js"></script>\n<script src="adapter.js"></script>\n',
    ),
)


def export(runs, out) -> list:
    """The two sites (`SITES`) written in the directory `out` from the stored runs' directory `runs`; their directories.
    A site already there is written over.

    Raises:
        ValueError: `runs` has no index.json (`runs.compute()` writes it last), or the twin viewer's page has changed
            where the demo adds to it
    """
    runs = pathlib.Path(runs)
    if not (runs / "index.json").is_file():
        raise ValueError(f"no index.json in {runs}: run awa-web-demo-runs first")
    # runs stored before `middles()` was there are put right here
    index = middles(json.loads((runs / "index.json").read_text()))
    res = []
    for n in SITES:
        d = pathlib.Path(out) / n
        (d / "data").mkdir(parents=True, exist_ok=True)
        if n == "old":
            _viewer(d)
            shutil.copyfile(STATIC / "shared" / "runs.js", d / "runs.js")
        else:
            _pages(d, index)
        shutil.copyfile(LICENSE, d / "LICENSE.txt")
        (d / "data" / "index.json").write_text(json.dumps(index, separators=(",", ":")))
        for f in sorted(runs.glob("*.bin")):
            shutil.copyfile(f, d / "data" / f.name)
        # the runs in the packed format with all six values of a macroparticle (`runs.py`), beside the first ones
        packed = runs.with_name(runs.name + "2")
        if n == "new" and (packed / "index.json").is_file():
            shutil.copytree(packed, d / "data2", dirs_exist_ok=True)
        (d / "_headers").write_text(HEADERS[n])
        res.append(d)
    for x in _older(res[1]):
        print(f"OLDER THAN THE SITE: simulator/doors/compare.json, {x}. Run flight/make/compare.mjs", file=sys.stderr)
    _kept(res[1])
    _packed(res[1])
    _fixed(res[1])
    return res


def _older(site) -> list:
    """What has changed since the stored pictures of the door Compare were made (flight/make/compare.mjs), in words"""

    def total(f):
        return hashlib.sha256(f.read_bytes()).hexdigest()[:16]

    f = site / "simulator" / "doors" / "compare.json"
    if not f.is_file():
        return []
    d, live = json.loads(f.read_text()), site / "live"
    res = []
    if d["tracker"] != total(live / "fast_twin.wasm"):
        res.append(f"made with the tracker of {d['version']}, which has changed")
    guns = json.loads((live / "machines" / "machines.json").read_text())["machines"]
    if d["guns"] != {
        g["id"]: {
            "file": total(live / "machines" / g["file"]) if g.get("file") else "",
            "start": g.get("start", {}),
        }
        for g in guns
    }:
        res.append("a gun has changed or is new")
    x = site / "data2" / "index.json"
    if x.is_file() and json.loads(x.read_text()).get("made") != d["runs"]:
        res.append("the stored runs are newer or others")
    return res


def middles(index: dict) -> dict:
    """`index.json` with every element's `z_m`, and `positions`, at its middle. `layout.elements()` gives a cavity's, a
    solenoid's and a screen's middle, but a corrector's and a quadrupole's entrance (the lattice's `elemedge`). An index
    that has it done already, `z_is`, comes back as it is.
    """
    if index.get("z_is") == "middle":
        return index
    e = [
        (
            {**x, "z_m": round(x["z_m"] + x["width_m"] / 2, 6)}
            if x["kind"] in ("corrector", "quadrupole")
            else x
        )
        for x in index["elements"]
    ]
    return {
        **index,
        "z_is": "middle",
        "elements": e,
        "positions": {**index["positions"], **{x["name"]: x["z_m"] for x in e}},
    }


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("runs", type=pathlib.Path, help="awa-web-demo-runs' directory")
    p.add_argument("out", type=pathlib.Path, help="the directory the two sites go in")
    a = p.parse_args()
    for d in export(a.runs, a.out):
        print(f"wrote {d}")


def _old_page(page: str, root: str = "") -> str:
    """The twin viewer's `page` with the demo's additions (`_ADDED`), nothing taken out; the stored runs, their script
    and the license are at `root` from it.

    Raises:
        ValueError: a place the demo adds to is not there once
    """
    for at, added in _ADDED:
        if page.count(at) != 1:
            raise ValueError(f"the twin viewer's page has not one {at!r}")
        for f in ("runs.js", "LICENSE.txt"):
            added = added.replace(f'"{f}"', f'"{root}{f}"')
        page = page.replace(at, added + at)
    return page


def _pages(out, index):
    """The new site's `PAGES` and what they share, in `out`; `index` is the stored runs' index."""
    s = STATIC / "shared"
    for f in s.iterdir():
        if f.is_dir():
            # of the tracker only what a browser runs
            shutil.copytree(
                f,
                out / f.name,
                dirs_exist_ok=True,
                ignore=shutil.ignore_patterns(
                    "rust",
                    "python",
                    "beamline",
                    "build.sh",
                    "make",
                    "*.md",
                    "*.rs",
                    "Cargo.*",
                    ".gitignore",
                ),
            )
        elif f.suffix != ".html":
            shutil.copyfile(f, out / f.name)
    here = {k: v for k, v in PAGES.items() if (STATIC / v[0]).is_dir()}
    if "" not in here:
        (out / "index.html").write_text(_FORWARD)
    found, counts = [], _counts(here, index)
    counts.update(_best(STATIC / "results" / "data.json"), seconds=SECONDS)
    answers = _answers(here, counts)
    for k, (n, name, _) in {**here, **HIDDEN}.items():
        shutil.copytree(STATIC / n, out / k, dirs_exist_ok=True)
        root = "../" if k else "./"
        p = (out / k / "index.html").read_text()
        if k in here:
            found += _headings(k, name, p)
        for x, t in (
            ("header", (s / "header.html").read_text()),
            ("footer", _next(k, here) + (s / "footer.html").read_text()),
            ("smaller", (s / "smaller.html").read_text()),
            ("groups", _groups(k, here)),
            ("siblings", _siblings(k, here)),
            ("wiki", _wiki(here) if k == "wiki" else ""),
            ("way", _way(k, here)),
            ("beside", ""),
            ("words", _words(s, here) if k == "words" else ""),
            ("seconds", SECONDS),
            ("root", root),
            *(("count-" + a, b) for a, b in counts.items()),
        ):
            p = p.replace("{{" + x + "}}", t)
        # {{answers}} is the table of all, {{answers:PAGE,PAGE}} of some
        p = re.sub(
            r"\{\{answers:?([\w,-]*)\}\}",
            lambda m: _table(answers, m[1].split(",") if m[1] else ANSWERS, k, root),
            p,
        )
        p = _errors(_code(_photographs(p, s, root)))
        # a link to a page that is not there is left out: <a data-needs="its address" ...>
        p = re.sub(
            r'<a data-needs="([\w-]+)"(.*?</a>)',
            lambda m: f"<a{m[2]}" if m[1] in here or m[1] in MOVED else "",
            p,
            flags=re.DOTALL,
        )
        p = p.replace('<html lang="en">', f'<html lang="en" data-kind="{_kind(k)}">', 1)
        p = p.replace(
            "</head>", f'<link rel="stylesheet" href="{root}system.css">\n</head>', 1
        )
        if k in DATED:
            # under the conclusion, or under the title of a page without one
            a = p.find('<section class="answer"')
            end = "</section>" if a >= 0 else "</h1>"
            i = p.index(end, max(a, 0)) + len(end)
            p = p[:i] + _dates(STATIC / n) + p[i:]
        if k in READING:
            p = _reading_aid(p, root, _filled(k, STATIC / n), _summaries(k, counts), k)
        if k == "words":
            # its own list explains the words; only the headings have cards (reading-aid.js)
            p = p.replace(
                "</body>", f'<script src="{root}terms.js"></script>\n</body>', 1
            )
        if k not in OWN_PLACE:
            p = p.replace(
                "</body>",
                f'<script src="{root}terms.js" data-cards="{root}"></script>\n</body>',
                1,
            )
        (out / k / "index.html").write_text(p)
    for k, (n, to) in MOVED.items():
        shutil.copytree(STATIC / n, out / k, dirs_exist_ok=True)
        (out / k / "index.html").write_text(_FORWARD.replace("simulator/", f"../{to}/"))
    for k, to in INSIDE.items():
        (out / k).mkdir(exist_ok=True)
        (out / k / "index.html").write_text(
            _FORWARD.replace(
                '"simulator/" + location.search + location.hash', f'"../{to}"'
            ).replace("simulator/", f"../{to}")
        )
    if "original" in here:
        _viewer(out / "original" / "viewer", "../../")
    (out / "search.json").write_text(
        json.dumps(found + _terms(s, "words" in here), separators=(",", ":"))
    )


def _best(data) -> dict:
    """The radius of the narrow tube at 2,000 pC, out of the results page's own data: with everything changed (RF-Track, and
    our own program), and with only the four magnets."""
    if not data.is_file():
        return {}
    c = next(
        x
        for x in json.loads(data.read_text())["cases"]
        if x["goal"] == "structure" and x["q"] == 2000
    )
    return {
        "tube-best": f"{c['rft']:.2f}",
        "tube-four": f"{c['quads']:.2f}",
        "tube-ours": f"{c['fast']:.2f}",
    }


def _answer(page: str) -> dict:
    """The conclusion that a page begins with, `<section class="answer" data-number="...">`: what is asked, the answer
    in short, its number, and how sure it is: a class (is-sure, is-again or is-open) and its words. Nothing without one.
    """
    m = re.search(
        r'<section class="answer"[^>]*data-number="([^"]*)"[^>]*>(.*?)</section>',
        page,
        re.DOTALL,
    )
    if not m:
        return {}
    ask = re.search(r"<h[12][^>]*>(.*?)</h", m[2], re.DOTALL)[1]
    say = re.search(r'<p class="answer-say">(.*?)</p>', m[2], re.DOTALL)[1]
    state, words = re.search(
        r'<p class="answer-sure is-(\w+)"><b>(.*?)\.?</b>', m[2], re.DOTALL
    ).groups()
    return {"ask": ask, "say": say, "number": m[1], "state": state, "words": words}


def _answers(here: dict, counts: dict) -> dict:
    """{address: its page's `_answer()`} for all of `ANSWERS` that have one."""
    res = {}
    for k in ANSWERS:
        if k in here:
            p = (STATIC / here[k][0] / "index.html").read_text()
            for a, b in counts.items():
                p = p.replace("{{count-" + a + "}}", b)
            if a := _answer(p):
                res[k] = a
    return res


def _table(answers: dict, pages, at: str, root: str) -> str:
    """The table of the `answers` of `pages`, for the page `at`: each question leads to its page."""
    rows = "".join(
        f'<tr><td class="asked"><a href="{"#answer" if k == at else root + k + "/"}">{a["ask"]}</a></td>'
        f'<td class="in-short">{a["say"]}</td><td class="number">{a["number"]}</td>'
        f'<td class="state"><span class="sure-dot is-{a["state"]}">{a["words"]}</span></td></tr>\n'
        for k in pages
        if (a := answers.get(k))
    )
    head = "".join(
        f"<th scope=col>{x}</th>" for x in ("Question", "Answer", "Number", "How sure")
    )
    return f'<table class="all-answers"><thead><tr>{head}</tr></thead><tbody>\n{rows}</tbody></table>'


def _kind(address: str) -> str:
    """How a page stands on the window (shared/system.css): one that is read, a table, or a stage."""
    if address in READING:
        return "read"
    return "table" if address == "data" else "stage"


def _photographs(page: str, shared, root: str) -> str:
    """`page` with its photographs: `{{photo:NAME}}` is the picture in three sizes, `{{by:NAME}}` the line that says who
    took it, and `{{credits}}` the list of all, out of `shared/photos/credits.json`.
    """
    c = json.loads((shared / "photos" / "credits.json").read_text())
    e = html.escape

    def picture(m):
        p, f = c[m[1]], f"{root}photos/{m[1]}"
        return (
            f'<picture><source media="(max-width: 860px)" srcset="{f}-small.webp">'
            f'<source media="(min-width: 1800px), (min-resolution: 1.5dppx)" srcset="{f}-large.webp">'
            f'<img src="{f}.webp" width="{p["size"][0]}" height="{p["size"][1]}" loading="lazy" decoding="async" '
            f'alt="{e(p["alt"])}"></picture>'
        )

    def by(p):
        n = e(p["licence"])
        n = f'<a href="{e(p["licence_url"])}">{n}</a>' if p["licence_url"] else n
        return f'Photo: <a href="{e(p["page"])}">{e(p["author"])}</a>, {n}, {e(p["changes"])}'

    def row(k, p):
        return (
            f'<li id="{k}"><img src="{root}photos/{k}-small.webp" width="{p["size"][0]}" height="{p["size"][1]}" '
            f'loading="lazy" alt=""><div><h2>{e(p["what"])}</h2><p>&ldquo;{e(p["title"])}&rdquo;</p><p>{by(p)}</p></div></li>'
        )

    page = re.sub(r"\{\{photo:([\w-]+)\}\}", picture, page)
    page = re.sub(
        r"\{\{by:([\w-]+)\}\}",
        lambda m: f'<small class="by">{by(c[m[1]])}</small>',
        page,
    )
    return page.replace("{{credits}}", "\n".join(row(k, p) for k, p in c.items()))


def _dates(page) -> str:
    """When the page in the directory `page` first came and last changed, from git; nothing without git's history."""
    t = subprocess.run(
        ["git", "log", "--format=%cI", "--", "."],
        cwd=page,
        capture_output=True,
        text=True,
    ).stdout.split()
    if not t:
        return ""
    d = [datetime.datetime.fromisoformat(x) for x in (t[-1], t[0])]
    a, b = (
        f'<time datetime="{x.isoformat()}">{x.day} {x:%B %Y}, {x:%H:%M}</time>'
        for x in d
    )
    return f'<p class="dated">First written {a}. Last changed {b} (Pacific time). Research by Claude, an AI, not peer reviewed.</p>'


def _fixed(out):
    """Every file of the new site in `out` that others name gets a second name with its content's hash, `x.v-<hash>.js`,
    and is named by that, so that a browser can keep it for good: a changed file has a new name. The hash is of the file
    and of all it names. The plain name stays, for what a script puts together itself. Each page gets its small style
    sheets and its first script in itself, and asks at once for all it needs (`_ahead()`).
    """
    # those of an earlier export
    for f in list(out.rglob("*.v-*")):
        f.unlink()
    raw = {f: f.read_bytes() for f in sorted(out.rglob("*")) if f.suffix in _FIXED}

    def target(at, m):
        # beside the file that names it, or, for a place that a script puts in, in the site's first directory
        for d in (out,) if m[1] else (at.parent, out):
            f = pathlib.Path(os.path.normpath(d / (m[2] + m[3])))
            if f in raw:
                return f
        return None

    def named(at, text):
        return {f for f in (target(at, m) for m in _NAMED.finditer(text)) if f}

    text = {f: b.decode() for f, b in raw.items() if f.suffix in (".js", ".css")}
    needs = {f: named(f, t) for f, t in text.items()}

    # without what a script fetches only when it is wanted
    first = {f: named(f, re.sub(r"\bimport\([^)]*\)", "", t)) for f, t in text.items()}

    def closure(files, needs=needs):
        res, todo = set(), list(files)
        while todo:
            f = todo.pop()
            if f not in res:
                res.add(f)
                todo += needs.get(f, ())
        return res

    new = {}
    for f in raw:
        h = hashlib.sha256()
        for x in sorted(closure([f])):
            h.update(x.relative_to(out).as_posix().encode() + b"\0" + raw[x])
        new[f] = f"{f.stem}.v-{h.hexdigest()[:12]}{f.suffix}"

    def renamed(at, t):
        def one(m):
            f = target(at, m)
            return m[1] + m[2] + new[f] if f else m[0]

        return _NAMED.sub(one, t)

    for f, b in raw.items():
        f.with_name(new[f]).write_bytes(
            renamed(f, text[f]).encode() if f in text else b
        )
    for p in sorted(out.rglob("index.html")):
        t = p.read_text()
        t = t.replace(
            "</head>", _ahead(out, p, closure(named(p, t), first), t) + "</head>", 1
        )
        t = re.sub(r"\{\{run[^}]*\}\}\n?", "", t)
        p.write_text(renamed(p, _within(out, p, t)))


def _ahead(out, page, needs: set, text: str) -> str:
    """The links in the head of the page `text` for what it needs before it can be used, so that all of it is asked for
    at once and not one after another: the modules, what the scripts read first (`needs` is all the page can name) and
    the runs it starts with: `{{run}}`, or `{{run:KNOB=VALUE,...}}` for others than the grid's own start.
    """

    def at(f):
        return os.path.relpath(f, page.parent)

    page_is_lab = 'id="lab"' in text
    a = [
        f'<link rel="modulepreload" href="{at(f)}">'
        for f in sorted(needs)
        if f.suffix == ".js" and re.search(r"(^|;)export\b", f.read_text(), re.M)
    ]
    a += [
        f'<link rel="preload" href="{at(out / f)}" as="fetch" crossorigin>'
        for f in _AT_ONCE
        # the laboratory reads the packed runs' index instead (`data2/`)
        if out / f in needs and not (page_is_lab and "data" in str(f))
    ]
    i = json.loads((out / "data" / "index.json").read_text())
    m = re.search(r"\{\{run:?([^}]*)\}\}", text)
    if m and "packed" in i:
        v = {k: float(x) for k, x in (y.split("=") for y in m[1].split(",") if y)}
        n = [_place(i, z, v) for z in ("zone1", "zone2")]
        a += [
            f'<link rel="preload" href="{at(out)}/{i["packed"]}{x}.pack" as="fetch" crossorigin>'
            for x in (f"z1_{n[0]}", f"z2_{n[0]}_{n[1]}")
        ]
    # the font of the text beside the one of the headings, which the page asks for itself
    if (
        'barlow-600.woff2" as="font"' in text
        and 'barlow-400.woff2" as="font"' not in text
    ):
        a.insert(
            0,
            f'<link rel="preload" href="{at(out / "barlow-400.woff2")}" as="font" type="font/woff2" crossorigin>',
        )
    return "".join(x + "\n" for x in a)


def _place(index: dict, zone: str, values: dict) -> int:
    """The place in the grid of `zone` of `values` {knob: value}, any left out at the state's own, as runs.js has it."""
    n = 0
    for k, xs in index[zone].items():
        v = values.get(k, index["base"][k])
        n = n * len(xs) + min(range(len(xs)), key=lambda i: abs(xs[i] - v))
    return n


def _within(out, page, text: str) -> str:
    """The page `text` with its style sheets and the scripts of the light or dark mode and of the beam's direction in itself: the first picture then
    needs nothing but the page."""

    def style(m):
        f = pathlib.Path(os.path.normpath(page.parent / m[1]))
        if not f.is_file():
            return m[0]
        d = os.path.relpath(f.parent, page.parent)
        t = re.sub(
            r"url\((?!data:|https?:|[\"'#/])",
            f"url({d}/" if d != "." else "url(",
            f.read_text(),
        )
        return f"<style>\n{t.strip()}\n</style>"

    text = re.sub(r'<link rel="stylesheet" href="([^":]+)">', style, text)
    return re.sub(
        r'<script src="(?:\.\.?/)*(theme|direction)\.js"></script>',
        lambda m: f"<script>\n{(out / (m[1] + '.js')).read_text().strip()}\n</script>",
        text,
    )


def _kept(out):
    """What a script asks for by a name it puts together (the real machine's shapes and light, the front page's films)
    once more in `packed/<name>-<hash of all of them>/`, so that a browser may keep it for good as well; the scripts are
    told where. The plain ones stay."""

    def keep(name, files):
        h = hashlib.sha256(b"".join(f.name.encode() + f.read_bytes() for f in files))
        d = f"packed/{name}-{h.hexdigest()[:12]}/"
        (out / d).mkdir(parents=True, exist_ok=True)
        for f in files:
            shutil.copyfile(f, out / d / f.name)
        return d

    def tell(f, old, new):
        t = f.read_text()
        if old not in t:
            raise AssertionError(f"no {old} in {f}")
        f.write_text(t.replace(old, new))

    shutil.rmtree(out / "packed", ignore_errors=True)
    f = out / "beam3d" / "hall.js"
    if f.is_file() and (out / "real" / "line").is_dir():
        d = keep("line", sorted((out / "real" / "line").iterdir()))
        tell(f, '"../real/line/"', f'"../{d}"')
        if (out / "home.js").is_file():
            tell(out / "home.js", '"real/line/"', f'"{d}"')
    films = sorted(x for e in ("webm", "mp4") for x in out.glob(f"*.{e}"))
    if films:
        d = keep("films", films)
        for n in ("index.html", "doors.js"):
            tell(out / n, 'FILMS = ""', f'FILMS = "{d}"')


def _packed(out):
    """The runs of the new site in `out` once more, smaller, in `packed/<hash of all of them>/`, and their place in the
    index: a file's bytes sorted by their place in a number, which are alike, then compressed (`Runs._unpack()`). The 3D
    models are compressed as they are, and models.js is told where. The plain ones stay for a browser that cannot unpack
    them."""
    f = out / "models" / "models.js"
    if f.is_file():
        raw = {x.name: x.read_bytes() for x in sorted(f.parent.glob("*.glb"))}
        h = hashlib.sha256(b"".join(k.encode() + b for k, b in raw.items())).hexdigest()
        d = out / "packed" / f"models-{h[:12]}"
        d.mkdir(parents=True)
        for k, b in raw.items():
            (d / f"{k}.pack").write_bytes(gzip.compress(b, 9, mtime=0))
        f.write_text(
            f.read_text().replace('PACKED = "";', f'PACKED = "../packed/{d.name}/";', 1)
        )
    p = out / "data" / "index.json"
    d = json.loads(p.read_text())
    if "points" not in d:
        return
    raw = {f.stem: f.read_bytes() for f in sorted((out / "data").glob("*.bin"))}
    h = hashlib.sha256(b"1")
    for k, b in raw.items():
        h.update(k.encode() + b)
    d["packed"] = f"packed/{h.hexdigest()[:12]}/"
    (out / d["packed"]).mkdir(parents=True)
    for k, b in raw.items():
        n = (
            4
            * len(d["envelope"])
            * d["points"]["z2" if re.search("^z2|_z2$", k) else "z1"]
        )
        s = [b[i:n:4] for i in range(4)] + [b[n + i :: 2] for i in range(2)]
        (out / d["packed"] / f"{k}.pack").write_bytes(
            gzip.compress(b"".join(s), 9, mtime=0)
        )
    p.write_text(json.dumps(d, separators=(",", ":")))


def _counts(here: dict, index: dict) -> dict:
    """What the page on how it was made says of the site, counted when it is written: {name: number in words}."""
    f = [
        x
        for x in STATIC.rglob("*")
        if x.suffix in (".py", ".js", ".css", ".html") and x.name != "three.js"
    ]
    return {
        "pages": str(len(here)),
        "lines": f"{sum(len(x.read_text().splitlines()) for x in f):,}",
        "runs": str(sum(len(x) for x in index["stats2"])),
        # RF-Track beside Pocketbeam on the real beam: more runs come, the page takes their number from the file
        **json.loads((STATIC / "measured" / "numbers.json").read_text()),
    }


# How far off each simulator is, for the picture on how-it-computes/: its name, its words, its sign, the errors of size and
# emittance in percent (usual, large; None: not known), its time, what it was compared with, as the note under its sign
ERRORS = (
    ("Pocketbeam, fine", "Hard to see", "1", (0.5, 1.2), (0.9, 4.9), "0.6 s"),
    ("Pocketbeam, quick", "Visible at times", "2", (1.7, 7.6), (10, 25), "0.4 ms"),
    ("Pocketbeam, coarse", "Visible at times", "1", (2.7, 8.4), (4.7, 24), "0.1 s"),
    ("RF-Track", "3 percent apart: we do not know who is right", "3", (2.9, 4.2), (0.8, 6.4), "3 min"),
    ("The trained emulator", "Clearly off", "4", (6.9, 24), (7.9, 19), "0.5 ms"),
    ("The real beam of 2021 beside ours", "Clearly off", "5", (None, 26), None, ""),
)
ERROR_NOTES = {
    "1": "Nine settings and four screens, against 50,000 particles of the same program. The line ends at the worst.",
    "2": "415 new settings, at YAG4, against Pocketbeam, fine. 90 of 100 lie within the line.",
    "3": "130 settings, at YAG7, both programs with 10,000 particles. The line ends at the worst.",
    "4": "1,672 new runs, at YAG4, against the coarse Pocketbeam it learned from. 90 of 100 lie within the line.",
    "5": "Beam heights at 37 published settings with the older gun: 12.5 percent away after a fit to other settings, 26 before it.",
}


def _errors(page: str) -> str:
    """`page` with the picture of `ERRORS` for {{errors}}, and their rows as numbers for {{errors:table}}."""
    if "{{errors" not in page:
        return page
    most, rows, table = 35, "", ""
    for name, words, sign, size, emit, time in ERRORS:
        real = size[0] is None
        low, r = 12.5 if real else size[0], 30
        band = "".join(
            f'<circle class="{c}" cx="44" cy="44" r="{r}" stroke-width="{max(0.4, 2 * r * e / 100):.2f}"/>'
            for c, e in (("far", size[1]), ("near", low))
        )
        marks = ""
        for c, e in (("size", size), ("emit", emit)):
            if e:
                a = 12.5 if e[0] is None else 0
                dot = "" if e[0] is None else f'<b style="left:{100 * e[0] / most:.2f}%"></b>'
                marks += f'<div class="{c}"><i style="left:{100 * a / most:.2f}%;width:{100 * (e[1] - a) / most:.2f}%"></i>{dot}</div>'
        rows += (
            f'<li{" class=real" if real else ""}><svg viewBox="0 0 88 88" aria-hidden="true">{band}<circle class="true" cx="44" cy="44" r="{r}"/></svg>'
            f'<div class="who"><b>{name}<sup>{sign}</sup></b><span>{words}</span></div><div class="far-off">{marks}</div><span class="took">{time}</span></li>'
        )
        say = lambda e: "not compared" if not e else "12.5 to 26 %" if e[0] is None else f"usually {e[0]} %, up to {e[1]} %"
        table += f'<tr><th scope="row">{name}</th><td data-of="Beam size">{say(size)}</td><td data-of="Emittance">{say(emit)}</td><td data-of="Compared with">{ERROR_NOTES[sign]}</td></tr>'
    axis = "".join(f'<i style="left:{100 * x / most:.2f}%">{x} %</i>' for x in (0, 10, 20, 30))
    notes = "".join(f"<li><sup>{k}</sup> {v}</li>" for k, v in ERROR_NOTES.items())
    picture = (
        '<div class="offs"><p class="key"><span class="size">Beam size</span> <span class="emit">Emittance</span> The dot is the usual error, the line a large one.</p>'
        f'<div class="offs-head" aria-hidden="true"><span></span><span></span><span class="axis">{axis}</span><span>One run</span></div><ol>{rows}</ol><ul class="notes">{notes}</ul></div>'
    )
    return page.replace("{{errors}}", picture).replace("{{errors:table}}", table)


def _code(page: str) -> str:
    """`page` with real lines of our code where it has {{code:FILE|FIRST|LAST}}: of FILE (from this directory) those from
    the first line with the words FIRST to the next with LAST, and under them the way to them on GitHub. So a page never
    shows code that has changed since. Lines that are not there any more leave only the way to the file.
    """

    def lines(m):
        f, first, last = (html.unescape(x) for x in m[1].split("|", 1)[:1] + m[1].split("|", 1)[1].rsplit("|", 1))
        t = (STATIC / f).read_text().splitlines()
        a = next((i for i, x in enumerate(t) if first in x), None)
        b = None if a is None else next((i for i in range(a, len(t)) if last in t[i]), None)
        u, name = f"{CODE}{f}", f.rsplit("/", 1)[-1]
        if b is None:
            print(f"{f} has no lines from {first!r} to {last!r} any more: the page shows none")
            return f'<a class="code-at" href="{u}">Open {name} on GitHub</a>'
        c = html.escape(textwrap.dedent("\n".join(t[a : b + 1])), quote=False)
        return (
            f'<pre class="code-lines" tabindex="0"><code>{c}</code></pre>'
            f'<a class="code-at" href="{u}#L{a + 1}-L{b + 1}">Open these lines of {name} on GitHub</a>'
        )

    return re.sub(r"\{\{code:(.+?)\}\}", lines, page)


def _groups(page: str, here: dict) -> str:
    """The head's links: each group's first page, the group of `page` marked. Start is the site's name."""
    first = {}
    for k, (_, _, g) in here.items():
        first.setdefault(g, k)
    return "\n".join(
        f'    <a href="{{{{root}}}}{k}/"{" aria-current=true" if g == {**here, **HIDDEN}.get(page, ("", "", ""))[2] else ""}>{g}</a>'
        for g, k in first.items()
        if g != "Start"
    )


def _part(page: str, own: list) -> list:
    """The pages of `own` in the same part (`PARTS`) as `page`."""
    parts = [[]]
    for k in own:
        if k in PARTS:
            parts.append([])
        parts[-1].append(k)
    return next(p for p in parts if page in p)


def _wiki(here: dict) -> str:
    """The list of the page Wiki: its parts, then the pages that the head leads to as well."""
    own = [k for k, v in here.items() if v[2] == "Wiki"]
    parts = [(PARTS[k], _part(k, own)) for k in own if k in PARTS]
    parts += [(g, [k for k, v in here.items() if v[2] == g]) for g in ("Results", "Learn", "Simulate")]
    return "\n".join(
        f'<section{" class=also" if t in ("Results", "Learn", "Simulate") else ""}><h2>{t}</h2><ul>'
        + "".join(
            f'<li><a href="{{{{root}}}}{k}/"><b>{here[k][1]}</b><span>{ABOUT.get(k, "")}</span></a></li>'
            for k in ks
        )
        + "</ul></section>"
        for t, ks in parts
    )


def _siblings(page: str, here: dict) -> str:
    """The row under the head: the other pages of this page's group, one press away. None for Start and a group of one."""
    g = here[page][2] if page in here else "Simulate" if page in ("side-by-side", "ride") else "Start"
    own = [k for k, v in here.items() if v[2] == g]
    if g == "Wiki":
        # of the wiki only its list and the pages of the same part
        own = [] if page == "wiki" else ["wiki", *_part(page, own)]
    if g == "Start" or len(own) < 2:
        return ""
    a = "".join(
        "".join(
            f'<a href="{{{{root}}}}{u}" data-view="{i}">{n}</a>' for i, n, u in VIEWS
        )
        if k == "simulator"
        else f'<a href="{{{{root}}}}{k}/"{" data-view=room" if k == "room" else ""}{" aria-current=page" if k == page else ""}>{SHORT.get(k, here[k][1])}</a>'
        for k in own
    )
    return f'<nav class="siblings" aria-label="{g}">{a}</nav>'


def _headings(address: str, name: str, page: str) -> list:
    """What the search finds in `page`: its name, and each heading with an address of its own (its own `id`, or its
    section's or article's): [words, address, the page's name]."""
    res = [[name, address + "/" if address else "", ""]]
    at = None
    for m in re.finditer(
        r"<(section|article|h2|h3)\b([^>]*)>(?:(.*?)</h[23]>)?", page, re.DOTALL
    ):
        i = re.search(r'\bid="([^"]+)"', m[2])
        if m[1] in ("section", "article"):
            at = i and i[1]
            # the first heading may have been taken with it
            m = re.match(r".*<h[23][^>]*>(.*)", m[3] or "", re.DOTALL)
            t = m and m[1]
        else:
            t, at = m[3], at or (i and i[1])
        t = html.unescape(re.sub(r"<[^>]+>", "", t or "")).strip()
        if t and at:
            res.append([t, (address + "/" if address else "") + "#" + at, name])
            at = None
    return res


def _next(page: str, here: dict) -> str:
    """The way back and on at the end of `page`, in the order of `PAGES`."""
    if page in WHOLE or page not in here:
        return ""
    o = list(here)
    i = o.index(page)
    a = ""
    for t, j in (("Back", i - 1), ("Next", i + 1)):
        if 0 <= j < len(o):
            u = o[j] + "/" if o[j] else ""
            a += f'<a class="{t.lower()}" href="{{{{root}}}}{u}"><span>{t}</span> {here[o[j]][1]}</a>'
    return f'<nav class="onward" aria-label="Next and back">{a}</nav>\n'


def _terms(shared, page: bool) -> list:
    """The words the search explains, of terms.json: [the term, its address (none without the page of words), the text]."""
    f = shared / "terms.json"
    if not f.is_file():
        return []
    return [
        [
            f"{v['term']}, {v['plain']}" if v.get("plain") else v["term"],
            f"words/#{k}" if page else None,
            v["text"],
        ]
        for k, v in json.loads(f.read_text()).items()
    ]


class _Reader(html.parser.HTMLParser):
    """Reads a page as a visitor does: `sections` are its beginning and every `h2` in the open text, each a dict of its
    `name`, its address `id`, the `seconds` it takes and those of its closed `details`; `answer` are the seconds of the
    conclusion. `filled` are the words that a script puts in, {box's id: how many}. A section whose heading has no address gets one, and `named` has for each `h2` the place in the page
    for its attributes, its section's address, and whether that is a new one.
    """

    VOID = {"area", "br", "col", "hr", "img", "input", "link", "meta", "source", "wbr"}
    # what is not read, and what is looked at
    NOT = {"script", "style", "template", "nav", "button", "select", "dialog", "head"}
    LOOKED = {"figure", "svg", "canvas", "video", "pre", "img"}

    def __init__(self, page: str, filled: dict = {}):
        super().__init__()
        self.open, self.named, self.answer, self.filled = [], [], 0, filled
        self.ids = set(re.findall(r'\bid="([^"]+)"', page))
        # the addresses that a section has already, or the beginning
        self.taken = set()
        self.lines = [0, *(m.end() for m in re.finditer("\n", page))]
        self.sections = [{"name": "", "id": "top", "seconds": 0, "details": 0}]
        self.heading, self.coming = None, 0
        self.feed(page)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in self.LOOKED and not self.among(*self.LOOKED) and not self.unread():
            # a small drawing beside a word is not a figure
            if not self.among("drawing"):
                self.spend(_LOOK)
        if tag in self.VOID:
            return
        kinds = {tag, *(a.get("class") or "").split()}
        filled = a.get("id") in self.filled
        # a hidden box that is filled is shown then
        if tag in self.NOT or ("hidden" in a and not filled) or "dated" in kinds:
            kinds.add("unread")
        if tag == "details" and "open" not in a:
            kinds.add("closed")
        self.open.append((tag, kinds, a.get("id")))
        if filled:
            n = self.filled[a["id"]] * 60 / _WORDS_A_MINUTE
            # a whole section's belong to the heading that is still to come
            if tag == "section":
                self.coming = n
            else:
                self.spend(n)
        if tag in ("h1", "h2") and not self.unread() and not self.among("closed"):
            self.heading = {"tag": tag, "text": "", "id": a.get("id"), "at": self.at()}

    def handle_endtag(self, tag):
        if tag not in (x[0] for x in self.open):
            return
        if self.heading and tag == self.heading["tag"]:
            self.begin()
        while self.open.pop()[0] != tag:
            pass

    def handle_data(self, data):
        if self.unread() or not data.strip():
            return
        if self.heading:
            # of "Quadrupole <span>four-pole magnet</span>" the name, of "<span>1</span>Is it?" all
            if self.open[-1][0] not in ("span", "small"):
                self.heading["text"] += data
            elif data.strip().isdigit():
                self.heading["text"] += data.strip() + ". "
        if self.among(*self.LOOKED):
            return
        words = data.split()
        if self.among("table"):
            # nobody reads every number of a table
            words = [x for x in words if re.search("[A-Za-z]{2}", x)]
        self.spend(len(words) * 60 / _WORDS_A_MINUTE)

    def among(self, *kinds) -> bool:
        return any(not x[1].isdisjoint(kinds) for x in self.open)

    def at(self) -> int:
        n, column = self.getpos()
        return self.lines[n - 1] + column

    def begin(self):
        """The heading that has just ended begins a section; the page's `h1` names its beginning."""
        h, self.heading = self.heading, None
        name = " ".join(h["text"].split())
        if not name:
            return
        if h["tag"] == "h1":
            first = self.among("answer")
            self.sections[0]["name"] = "The short answer" if first else name
            self.taken.update(x[2] for x in self.open)
            return
        # the address of the box it opens, if no other heading has that already
        box = next(
            (
                x[2]
                for x in reversed(self.open[:-1])
                if x[2] and x[0] in ("section", "article", "li", "div")
            ),
            None,
        )
        new = False
        i = box if box and box not in self.taken else h["id"]
        if not i:
            i = base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:48]
            n = 1
            while i in self.ids:
                n += 1
                i = f"{base}-{n}"
            self.ids.add(i)
            new = True
        self.named.append((h["at"] + len("<h2"), i, new))
        self.taken.add(i)
        self.sections.append(
            {"name": name, "id": i, "seconds": self.coming, "details": 0}
        )
        self.coming = 0

    def spend(self, seconds: float):
        # a closed one's own line can be read
        closed = self.among("closed") and not self.among("summary")
        self.sections[-1]["details" if closed else "seconds"] += seconds
        if self.among("answer") and not closed:
            self.answer += seconds

    def unread(self) -> bool:
        return self.among("unread")


def _summaries(address: str, counts: dict) -> dict:
    """The conclusions of the sections of a page, written by hand in summaries.json: {address on the page: one short
    sentence, or [a number, a few words beside it]}, with the `counts` put in.

    Raises:
        ValueError: one is longer than `_SUMMARY` words
    """
    d = json.loads((STATIC / "summaries.json").read_text()).get(address, {})
    res = {}
    for k, v in d.items():
        v = [
            re.sub(r"\{\{count-([\w-]+)\}\}", lambda m: str(counts[m[1]]), x)
            for x in (["", v] if isinstance(v, str) else v)
        ]
        n = len(" ".join(v).split())
        if n > _SUMMARY:
            raise ValueError(
                f"summaries.json: {address}/#{k} has {n} words, at most {_SUMMARY}"
            )
        res[k] = v
    return res


def _filled(address: str, page) -> dict:
    """How many words the script of the page in the directory `page` puts into each of its boxes (`_FILLED`)."""

    def words(x):
        if isinstance(x, str):
            return len(re.sub(r"<[^>]+>", "", x).split())
        if isinstance(x, dict):
            # of a setting to try what its closed line says, of a table its lead and its rows
            x = [x.get(k, "") for k in ("name", "goal", "ease", "lead", "rows")]
        return sum(words(y) for y in x) if isinstance(x, list) else 0

    if address not in _FILLED:
        return {}
    d = json.loads((page / "data.json").read_text())
    return {k: words(d[v]) for k, v in _FILLED[address].items() if d.get(v)}


def _reading_aid(
    page: str, root: str, filled: dict, said: dict = {}, address: str = ""
) -> str:
    """`page` with the time it takes to read beside its date and, from three sections on, what shared/reading-aid.js needs
    to show how far one is and to lead to a section. `said` are the sections' conclusions (`_summaries()`): a heading
    with one shows it in the card of the explained words (terms.js). A heading without one, and one whose heading is
    gone, is named in the output."""
    start = page.index("</dialog>")
    end = page.find('<nav class="onward"', start)
    end = page.index("<footer", start) if end < 0 else end
    text = page[start:end]
    r = _Reader(text, filled)
    for i, name, new in reversed(r.named):
        a = f' id="{name}"' if new else ""
        a += f' data-term="#{name}"' if name in said else ""
        text = f"{text[:i]}{a}{text[i:]}"
    text = _beside_date(text, _reading_time(r))
    page = page[:start] + text + page[end:]
    if len(r.sections) < 3:
        return page
    ids = [x["id"] for x in r.sections]
    for i in ids:
        if i not in said:
            print(f"summaries.json: {address}/#{i} has no summary")
    for i in said:
        if i not in ids:
            print(f"summaries.json: {address}/#{i} is no heading any more")
    # a page's own list of links (`.jump`) may have a shorter name for a section
    short = {
        m[1]: html.unescape(m[2])
        for x in re.findall(r'<p class="jump">.*?</p>', text, re.DOTALL)
        for m in re.finditer(r'<a href="#([^"]+)">([^<]+)</a>', x)
    }
    s = [
        [
            x["id"],
            short.get(x["id"], x["name"]),
            round(x["seconds"]),
            *said.get(x["id"], ("", "")),
        ]
        for x in r.sections
    ]
    page = page.replace(
        f'<link rel="stylesheet" href="{root}system.css">',
        f'<link rel="stylesheet" href="{root}reading-aid.css">\n'
        f'<link rel="stylesheet" href="{root}system.css">',
        1,
    )
    data = json.dumps(s, ensure_ascii=False).replace("<", "\\u003c")
    return page.replace(
        "</body>",
        f'<script type="application/json" id="reading-sections">{data}</script>\n'
        f'<script src="{root}reading-aid.js" defer></script>\n</body>',
        1,
    )


def _reading_time(reader) -> str:
    """The sentence about the time: "6 minutes to read, 14 with all details; the short answer takes 20 seconds"."""

    def minutes(seconds):
        return max(1, round(seconds / 60))

    n = sum(x["seconds"] for x in reader.sections)
    a, b = minutes(n), minutes(n + sum(x["details"] for x in reader.sections))
    res = f"{a} minute{'s' if a > 1 else ''} to read"
    if b > a:
        res += f", {b} with all details"
    if reader.answer:
        res += (
            f"; the short answer takes {max(10, round(reader.answer, -1)):.0f} seconds"
        )
    return res


def _beside_date(text: str, time: str) -> str:
    """`text` with the reading `time` before its date, or, without one, under its conclusion or its title."""
    line = f'<span class="reading-time">{time}.</span> '
    if '<p class="dated">' in text:
        return text.replace('<p class="dated">', f'<p class="dated">{line}', 1)
    a = text.find('<section class="answer"')
    end = "</section>" if a >= 0 else "</h1>"
    i = text.index(end, max(a, 0)) + len(end)
    return f'{text[:i]}<p class="dated">{line.strip()}</p>{text[i:]}'


def _words(shared, here: dict) -> str:
    """The lists of the page of words: terms.json by `WORDS`, each word at an address of its own."""
    t = json.loads((shared / "terms.json").read_text())
    res = ""
    for g, name in WORDS.items():
        res += f'<section id="{g}"><h2>{name}</h2>\n<dl>\n'
        for k, v in sorted(
            (x for x in t.items() if x[1].get("group") == g),
            key=lambda x: x[1]["term"].lower(),
        ):
            d = f'<span class="drawing">{v["drawing"]}</span>' if v["drawing"] else ""
            a = (
                f' <a href="{{{{root}}}}learn/#deeper-{v["lesson"]}">Open the lesson about it</a>'
                if v["lesson"] and "learn" in here
                else ""
            )
            e = [html.escape(v[x]) for x in ("term", "plain", "text")]
            res += f'<div id="{k}">{d}<dt>{e[0]}<span>{e[1]}</span></dt><dd>{e[2]}{a}</dd></div>\n'
        res += "</dl></section>\n"
    return res


def _way(page: str, here: dict) -> str:
    """The sidebar's pages by group; the page's own sections are added under it by way.js."""
    res, now = [], None
    for k, (_, name, g) in here.items():
        if g != now:
            res.append(("</ul>" if now else "") + f"<h2>{g}</h2><ul>")
            now = g
        if k in PARTS:
            res.append(f"</ul><h3>{PARTS[k]}</h3><ul>")
        u = k + "/" if k else ""
        c = " aria-current=page" if k == page else ""
        about = f"<small>{ABOUT[k]}</small>" if k in ABOUT else ""
        res.append(f'<li><a href="{{{{root}}}}{u}"{c}>{name}{about}</a></li>')
        for u, t in OUTSIDE.get(k, ()):
            res.append(f'<li><a href="{u}">{t}</a></li>')
    return "\n".join(res) + "</ul>"


def _viewer(out, root: str = ""):
    """The twin viewer in `out`: its style and script as they are, its page with the demo's additions (`_old_page()`)."""
    out.mkdir(parents=True, exist_ok=True)
    for f in (*VIEWER.iterdir(), *(STATIC / "old").iterdir()):
        shutil.copyfile(f, out / f.name)
    p = out / "index.html"
    p.write_text(_old_page(p.read_text(), root))


if __name__ == "__main__":
    main()
