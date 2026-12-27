"""Writes the web demo's two sites from the stored runs (`runs.py`), as plain files any web server can serve:

- `OUT/old`: the twin viewer's own page, style and script (`twin_viewer/static/`), with the server's answers made in
  the browser from the stored runs (`old/adapter.js`) and a note, a line where the measured image would be and the
  credit added to its page (`_old_page()`);
- `OUT/new`: the web demo's own pages (`PAGES`), each in its directory, with one head and foot (`shared/`), and the runs
  once for all of them.

Each is complete on its own: the runs (`data/`), the license and headers that keep it out of search engines.

Usage: awa-web-demo-export RUNS OUT

:copyright: Copyright (c) 2026 RadiaSoft LLC.  All Rights Reserved.
:license: http://www.apache.org/licenses/LICENSE-2.0.html
"""

from __future__ import annotations

import argparse
import pathlib
import re
import shutil

from awa_twin_apps import twin_viewer

# Cloudflare's and Netlify's file of response headers: no search engine, the runs kept by the browser for an hour
HEADERS = (
    "/*\n  X-Robots-Tag: noindex\n/data/*\n  Cache-Control: public, max-age=3600\n"
)
LICENSE = pathlib.Path(__file__).resolve().parents[2] / "LICENSE"
SITES = ("old", "new")
# The new site's pages {address: (its directory here, its name in the head)}. One whose directory is not there is left out
PAGES = {
    "": ("home", None),
    "story": ("story", "Watch the story"),
    "simulator": ("new", "Simulator"),
    "story": ("story", "The film"),
    "explore": ("explore", "In 3D"),
    "learn": ("learn", "Learn"),
    "how-it-works": ("how", "How it works"),
    "results": ("results", "Best settings"),
    "notes": ("notes", "Notes for the team"),
    # linked from the foot only
    "changes": ("changes", None),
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
    ("</head>", '<link rel="stylesheet" href="adapter.css">\n'),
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
    res = []
    for n in SITES:
        d = pathlib.Path(out) / n
        (d / "data").mkdir(parents=True, exist_ok=True)
        if n == "old":
            for f in (*VIEWER.iterdir(), *(STATIC / n).iterdir()):
                shutil.copyfile(f, d / f.name)
            shutil.copyfile(STATIC / "shared" / "runs.js", d / "runs.js")
        else:
            _pages(d)
        shutil.copyfile(LICENSE, d / "LICENSE.txt")
        for f in (runs / "index.json", *sorted(runs.glob("*.bin"))):
            shutil.copyfile(f, d / "data" / f.name)
        (d / "_headers").write_text(HEADERS)
        res.append(d)
    p = res[0] / "index.html"
    p.write_text(_old_page(p.read_text()))
    return res


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("runs", type=pathlib.Path, help="awa-web-demo-runs' directory")
    p.add_argument("out", type=pathlib.Path, help="the directory the two sites go in")
    a = p.parse_args()
    for d in export(a.runs, a.out):
        print(f"wrote {d}")


def _old_page(page: str) -> str:
    """The twin viewer's `page` with the demo's additions (`_ADDED`), nothing taken out.

    Raises:
        ValueError: a place the demo adds to is not there once
    """
    for at, added in _ADDED:
        if page.count(at) != 1:
            raise ValueError(f"the twin viewer's page has not one {at!r}")
        page = page.replace(at, added + at)
    return page


def _pages(out):
    """The new site's `PAGES` and what they share, in `out`."""
    s = STATIC / "shared"
    for f in s.iterdir():
        if f.is_dir():
            shutil.copytree(f, out / f.name, dirs_exist_ok=True)
        elif f.suffix != ".html":
            shutil.copyfile(f, out / f.name)
    here = {k: v for k, v in PAGES.items() if (STATIC / v[0]).is_dir()}
    if "" not in here:
        (out / "index.html").write_text(_FORWARD)
    for k, (n, _) in here.items():
        shutil.copytree(STATIC / n, out / k, dirs_exist_ok=True)
        root = "../" if k else "./"
        a = [
            f'    <a href="{root}{x}/"{" aria-current=page" if x == k else ""}>{t}</a>'
            for x, (_, t) in here.items()
            if t
        ]
        p = (out / k / "index.html").read_text()
        for x, t in (
            ("header", (s / "header.html").read_text()),
            ("footer", (s / "footer.html").read_text()),
            ("pages", "\n".join(a)),
            ("root", root),
        ):
            p = p.replace("{{" + x + "}}", t)
        # a link to a page that is not there is left out: <a data-needs="its address" ...>
        p = re.sub(
            r'<a data-needs="([\w-]+)"(.*?</a>)',
            lambda m: f"<a{m[2]}" if m[1] in here else "",
            p,
            flags=re.DOTALL,
        )
        (out / k / "index.html").write_text(p)


if __name__ == "__main__":
    main()
