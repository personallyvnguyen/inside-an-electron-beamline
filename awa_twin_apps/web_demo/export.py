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

import argparse
import html
import json
import pathlib
import re
import shutil

from awa_twin_apps import twin_viewer

# Cloudflare's and Netlify's file of response headers: no search engine, the runs kept by the browser for an hour
HEADERS = (
    "/*\n  X-Robots-Tag: noindex\n/data/*\n  Cache-Control: public, max-age=3600\n"
)
# Where the new site is, for the old one's way to it
SITE = "https://awa-twin-new.funplannrweb.workers.dev/"
LICENSE = pathlib.Path(__file__).resolve().parents[2] / "LICENSE"
SITES = ("old", "new")
# The new site's pages in reading order {address: (its directory here, its name, its group)}. One whose directory is not
# there is left out everywhere: the sidebar, the head, next and back, the search
PAGES = {
    "": ("home", "Front page", "Start"),
    "story": ("story", "The film", "Start"),
    "simulator": ("new", "Simulator", "Play"),
    "explore": ("explore", "In 3D", "Play"),
    "learn": ("learn", "Learn by playing", "Play"),
    "original": ("original", "Original viewer", "Play"),
    "accelerators": ("world", "What an accelerator is", "Understand"),
    "parts": ("parts", "Piece by piece", "Understand"),
    "how-it-computes": ("computes", "How it computes", "Understand"),
    "argonne": ("argonne", "Argonne", "Understand"),
    "words": ("words", "Words", "Understand"),
    "results": ("results", "What is it for, and the best beam", "Results"),
    "best-settings": ("best", "Best settings", "Results"),
    "findings": ("findings", "Findings", "Results"),
    "research": ("research", "Other research", "Results"),
    "notes": ("notes", "Notes", "For the team"),
    "changes": ("changes", "What changed", "For the team"),
    "how-it-was-made": ("made", "How it was made", "For the team"),
}
# The pages with the sidebar beside the text; on the others, which need their whole width, it is a sheet
READING = (
    "accelerators",
    "parts",
    "how-it-computes",
    "argonne",
    "words",
    "results",
    "best-settings",
    "findings",
    "research",
    "notes",
    "changes",
    "how-it-was-made",
)
# The pages that fill the window: without next and back, which would make them longer
WHOLE = ("story", "simulator", "explore", "original")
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
        (d / "_headers").write_text(HEADERS)
        res.append(d)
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
            shutil.copytree(f, out / f.name, dirs_exist_ok=True)
        elif f.suffix != ".html":
            shutil.copyfile(f, out / f.name)
    here = {k: v for k, v in PAGES.items() if (STATIC / v[0]).is_dir()}
    if "" not in here:
        (out / "index.html").write_text(_FORWARD)
    found, counts = [], _counts(here, index)
    for k, (n, name, _) in here.items():
        shutil.copytree(STATIC / n, out / k, dirs_exist_ok=True)
        root = "../" if k else "./"
        p = (out / k / "index.html").read_text()
        found += _headings(k, name, p)
        for x, t in (
            ("header", (s / "header.html").read_text()),
            ("footer", _next(k, here) + (s / "footer.html").read_text()),
            ("groups", _groups(k, here)),
            ("way", _way(k, here)),
            ("beside", " data-beside open" if k in READING else ""),
            ("root", root),
            *(("count-" + a, b) for a, b in counts.items()),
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
    if "original" in here:
        _viewer(out / "original" / "viewer", "../../")
    (out / "search.json").write_text(
        json.dumps(found + _terms(s, "words" in here), separators=(",", ":"))
    )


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
    }


def _groups(page: str, here: dict) -> str:
    """The head's links: each group's first page, the group of `page` marked. Start is the site's name."""
    first = {}
    for k, (_, _, g) in here.items():
        first.setdefault(g, k)
    return "\n".join(
        f'    <a href="{{{{root}}}}{k}/"{" aria-current=true" if g == here[page][2] else ""}>{g}</a>'
        for g, k in first.items()
        if g != "Start"
    )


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
    if page in WHOLE:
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


def _way(page: str, here: dict) -> str:
    """The sidebar's pages by group; the page's own sections are added under it by way.js."""
    res, now = [], None
    for k, (_, name, g) in here.items():
        if g != now:
            res.append(("</ul>" if now else "") + f"<h2>{g}</h2><ul>")
            now = g
        u = k + "/" if k else ""
        c = " aria-current=page" if k == page else ""
        res.append(f'<li><a href="{{{{root}}}}{u}"{c}>{name}</a></li>')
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
