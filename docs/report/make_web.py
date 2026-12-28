"""The report as a web page, from the same data and tables as the PDF: python3 make_web.py, after build.sh.

Writes in awa_twin_apps/web_demo/report/ what is made and not written by hand: index.html (from web.html, with every number
from make_numbers.py and every table from report.tex and tables/), the still figures in light and dark, the figures' data
(figures.json, one CSV for each) and a copy of report.pdf. By hand there: report.css and report.js.

In web.html: [[n:Name]] a number, [[table:label]] a table, [[figure:name]] a figure with its caption, [[cite:key]] a source,
[[page:label]] the PDF's page of a label, [[version]], [[date]], [[sources]] and [[words]].
"""

import csv
import html
import json
import re
import shutil
import subprocess
import sys

import make_numbers as N

HERE = N.H
OUT = HERE.parents[1] / "awa_twin_apps/web_demo/report"
TEX = (HERE / "report.tex").read_text()
PDF = "electron-beamline-draft.pdf"

# The figures: (name of its PDF, its label in report.tex), in the PDF's order; the loop is drawn by the page itself
FIGURES = {
    "machine": "fig:machine",
    "ball": "fig:ball",
    "settling": "fig:settling",
    "comparison": "fig:cmp",
    "spot": "fig:spot",
    "errors": "fig:errors",
    "phase": "fig:phase",
    "knobs": "fig:knobs",
}
# What stands for the PDF's inks in the dark page; the light page keeps them
DARK = {
    (0, 0, 0): "#f6f2ea",
    (10, 10, 10): "#f6f2ea",
    (40, 40, 40): "#a39c90",
    (91, 91, 91): "#38332c",
    (85, 85, 85): "#4a443b",
    (100, 100, 100): "#141210",
    (12, 37, 68): "#6fa2f5",
    (85, 38, 17): "#f0ab77",
}


def _labels() -> dict:
    """{label: (its number, its page)} from LaTeX's own list."""
    aux = (HERE / "report.aux").read_text()
    return {
        m[1]: (m[2], m[3])
        for m in re.finditer(r"\\newlabel\{([^}]+)\}\{\{([^}]*)\}\{(\d+)\}", aux)
    }


LABELS = _labels()
SOURCES = {
    m[1]: (i, m[2])
    for i, m in enumerate(re.finditer(r"\\bibitem\{(\w+)\}(.*)", TEX), 1)
}


def words(t: str) -> str:
    """The LaTeX text `t` as HTML: only what the report uses. Raises ValueError where a command is left over."""
    t = re.sub(r"\\n([A-Z][A-Za-z]*)(\\(?= ))?", lambda m: N.M[m[1]] if m[1] in N.M else m[0], t)
    t = html.escape(t, quote=False).replace("&amp;", "&")
    t = t.replace(r"\version", _macro("version")).replace(r"\rdate", _macro("rdate"))
    t = re.sub(r"\\href\{\\repo(/issues)?\}\{([^}]*)\}", rf'<a href="{_macro("repo")}\1">\2</a>', t)
    t = re.sub(r"\\href\{([^}]*)\}\{([^}]*)\}", r'<a href="\1">\2</a>', t)
    t = re.sub(r"\\cite\{([^}]*)\}", lambda m: "".join(cite(k) for k in m[1].split(",")), t)
    t = re.sub(r"(?:(Tables?|Figs?\.|Section)~)?\\ref\{([^}]*)\}", _reference, t)
    t = re.sub(r"\\(?:textbf|state)\{([^}]*)\}", r"<b>\1</b>", t)
    t = re.sub(r"\\(?:emph|textit)\{([^}]*)\}", r"<em>\1</em>", t)
    t = re.sub(r"\\mbox\{([^}]*)\}", r"\1", t)
    t = re.sub(r"\\ensuremath\{([^}]*)\}", lambda m: m[1].replace("-", "−"), t)
    t = re.sub(r"\$([^$]*)\$", lambda m: _formula(m[1]), t)
    t = t.replace(r"\,\%", "&nbsp;%").replace(r"\%", "%").replace(r"\,", "&nbsp;").replace("~", "&nbsp;")
    t = t.replace(r"\mmmrad", "mm&nbsp;mrad").replace("``", "“").replace("''", "”").replace("\\ ", " ")
    if "\\" in t:
        raise ValueError(f"LaTeX left over: {t}")
    return t.strip()


def _macro(name: str) -> str:
    return re.search(rf"\\newcommand\{{\\{name}\}}\{{([^}}]*)\}}", TEX)[1]


def _formula(t: str) -> str:
    for a, b in (("\\sigma", "σ"), ("\\varepsilon", "ε"), ("\\gamma", "γ"), ("\\times", "×"), ("\\pm", " ± "), ("\\circ", "°"), ("-", "−")):
        t = t.replace(a, b)
    t = re.sub(r"\^\{?°\}?", "°", t)
    t = re.sub(r"\^\{([^}]*)\}|\^(\w)", lambda m: f"<sup>{m[1] or m[2]}</sup>", t)
    t = re.sub(r"_\{([^}]*)\}|_(\w)", lambda m: f"<sub>{m[1] or m[2]}</sub>", t)
    return re.sub(r"(?<![\w<&/])([a-zA-Z])(?![\w>])", r"<i>\1</i>", t)


def _reference(m) -> str:
    """"Table 6" and the like: the PDF's number, linked to the place on this page, or to the PDF's page."""
    n, page = LABELS[m[2]]
    at = f"#{m[2].replace(':', '-')}"
    if f'id="{at[1:]}"' not in PLACES:
        at = f"{PDF}#page={page}"
    return f'<a href="{at}">{m[1] + " " if m[1] else ""}{n}</a>'


def cite(key: str) -> str:
    n = SOURCES[key][0]
    return f'<a class="src" href="#s-{key}" aria-label="Source {n}">{n}</a>'


def rows(tex: str) -> list:
    """The rows of a tabular's inside: each a list of cells, or None for a rule between groups."""
    res = []
    for r in re.split(r"\\\\(?:\[[^\]]*\])?", tex):
        while r.strip().startswith(r"\midrule"):
            res.append(None)
            r = r.strip()[len(r"\midrule") :]
        if r.strip():
            res.append([c.strip() for c in re.split(r"(?<!\\)&", r)])
    return res


def table(label: str) -> str:
    """The table `label` of report.tex: its caption, heads and rows, with the rows' own words on a phone."""
    t = re.search(rf"\\begin\{{table\*?\}}(?:(?!\\end\{{table).)*?\\label\{{{label}\}}.*?\\end\{{table\*?\}}", TEX, re.DOTALL)[0]
    f = re.search(r"\\input\{tables/(\w+)\}", t)
    body = (HERE / f"tables/{f[1]}.tex").read_text() if f else t
    head, inside = re.search(r"\\toprule(.*?)\\midrule(.*?)\\bottomrule", body, re.DOTALL).groups()
    h = [rows(head)[0]] if len(rows(head)) == 1 else [[f"{a} {b}" for a, b in zip(*rows(head))]]
    h = [words(x) for x in h[0]]
    out = []
    for r in rows(inside):
        if r is None:
            continue
        m = re.match(r"\\multicolumn\{\d\}\{[^}]*\}\{(.*)\}$", r[0])
        # the comment on the column's alignment ends with a brace of its own
        m = m or re.match(r"\\multicolumn\{\d\}\{@\{\}l\}\{(.*)\}$", r[0])
        if m:
            out.append(f'<tr class="group"><th colspan="{len(h)}" scope="rowgroup">{words(m[1])}</th></tr>')
            continue
        cells = [words(c) for c in r]
        out.append(
            f'<tr><th scope="row">{cells[0]}</th>'
            + "".join(f'<td data-head="{html.escape(html.unescape(re.sub("<[^>]*>", "", a)))}">{c}</td>' for a, c in zip(h[1:], cells[1:]))
            + "</tr>"
        )
    n = LABELS[label][0]
    c = words(_braces(t, r"\caption"))
    return (
        f'<div class="wide" id="{label.replace(":", "-")}"><table class="t-{label[4:]}"><caption><b>Table {n}.</b> {c}</caption>'
        f'<thead><tr>{"".join(f"<th scope=col>{x}</th>" for x in h)}</tr></thead>\n<tbody>' + "\n".join(out) + "</tbody></table></div>"
    )


def _braces(t: str, command: str) -> str:
    """What stands in the braces after `command` in `t`."""
    i = t.index(command + "{") + len(command) + 1
    n, j = 1, i
    while n:
        n += {"{": 1, "}": -1}.get(t[j], 0) if t[j - 1] != "\\" else 0
        j += 1
    return t[i : j - 1]


def figure(name: str) -> str:
    """The figure `name`: the still in light and dark, its caption, and the ways to its data and the paper."""
    label = FIGURES[name]
    n, page = LABELS[label]
    t = re.search(rf"\\begin\{{figure\*?\}}(?:(?!\\end\{{figure).)*?\\label\{{{label}\}}", TEX, re.DOTALL)[0]
    c = words(_braces(t, r"\caption"))
    w, h = _still(name)
    plain = html.escape(html.unescape(re.sub("<[^>]*>", "", c)))
    # the machine stands there twice: with the gun on the right (turn.py), and as it is printed (shared/direction.js)
    ways = (("-rtl", " for-rtl"), ("", " for-ltr")) if name == "machine" else (("", ""),)
    img = "".join(
        f'<img class="on-{m}{c}" src="{name}-{m}{x}.svg" width="{w}" height="{h}" loading="lazy" decoding="async" alt="{plain}">'
        for m in ("light", "dark")
        for x, c in ways
    )
    data = f'<a href="{name}.csv" download>The numbers as a CSV file</a>' if (OUT / f"{name}.csv").exists() else ""
    return (
        f'<figure id="{label.replace(":", "-")}" data-figure="{name}"><div class="stage">{img}</div>'
        f'<figcaption><b>Fig. {n}.</b> {c}</figcaption>'
        f'<p class="ways">{data}<a href="{PDF}#page={page}">Read this part in the paper, page {page}</a></p></figure>'
    )


# What the pictures of the machine show, for people who cannot see them
SAYS = {
    "machine": "The beamline in 3D, cut open, showing the gun, solenoids, cavities L1 to L6, screens and quadrupoles from the gun side.",
    "gun": "Close-up 3D view of the electron gun, cut open, with its field lines drawn inside.",
    "screen": "Close-up 3D view of the first screen, YAG1, inserted in the beamline.",
    "magnets": "Close-up 3D view of the quadrupole magnet DQ5 with its field lines drawn inside.",
    "kick": "Close-up 3D view of the steering magnet DT1 with its field lines drawn inside.",
}


def there(view: str) -> str:
    """The still of a view of the 3D scene, taken once by a browser (there-VIEW-light.webp and -dark.webp)."""
    if not (OUT / f"there-{view}-dark.webp").exists():
        return ""
    return "".join(f'<img data-flies="ltr" class="on-{m}" src="there-{view}-{m}.webp" loading="lazy" decoding="async" alt="{SAYS.get(view, "")}">' for m in ("light", "dark"))


def _still(name: str) -> tuple:
    """`name`-light.svg and -dark.svg from the PDF's figure; their size."""
    subprocess.run(["pdftocairo", "-svg", HERE / f"figures/{name}.pdf", OUT / f"{name}-light.svg"], check=True)
    t = (OUT / f"{name}-light.svg").read_text()

    def inks(of):
        return re.sub(r"rgb\([^)]*\)", lambda m: of.get(tuple(round(float(x)) for x in re.findall(r"[\d.]+", m[0])), m[0]), t)

    (OUT / f"{name}-dark.svg").write_text(inks(DARK))
    # the light page's paper is grey
    (OUT / f"{name}-light.svg").write_text(inks({(100, 100, 100): "#e3e7ea", (91, 91, 91): "#ccd2d7"}))
    m = re.search(r'width="([\d.]+)(?:pt)?" height="([\d.]+)', t)
    return round(float(m[1]) * 2), round(float(m[2]) * 2)


def _csv(name: str, head: list, body):
    with open(OUT / f"{name}.csv", "w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(head)
        w.writerows(body)


def data():
    """figures.json, what the figures one can use are drawn from, and the CSV of each."""
    runs = [
        dict(id=i, case=i.split(".")[0], n=r["n"], grid=r["grid"], volume=r["volume"], push=r["space_charge"], at={y: [N.Z(i, y), N.E(i, y)] for y in ("YAG1", "YAG4")})
        for i, r in N.R.items()
    ]
    _csv("settling", ["run", "macroparticles", "grid", "settings that differ from the usual", "rms size YAG1 mm", "emittance YAG1 mm mrad", "rms size YAG4 mm", "emittance YAG4 mm mrad"],
         [[r["id"], r["n"], "x".join(map(str, r["grid"])), json.dumps(r["volume"]), *r["at"]["YAG1"], *r["at"]["YAG4"]] for r in runs])
    ball = [[n, abs(N.fo[f"uniform ball's field, grid {n}x{n}x{2 * n} [1/mm2]"][2])] for n in (8, 16, 32, 64)]
    _csv("ball", ["grid nodes across the bunch", "error of the field, percent"], ball)
    start = {k: v.get("start") for k, v in json.loads((OUT.parent / "shared/settings.json").read_text())["settings"].items()}
    changed = lambda knobs: {k: v for k, v in knobs.items() if start.get(k) is None or abs(v - start[k]) > 1e-3 * max(1, abs(start[k]))}
    both = []
    for r in N.co:
        o = {}
        for y, v in r["at"].items():
            a, b = v["rf"], v["pb"]
            o[y] = [[(p[c + "x"] * p[c + "y"]) ** 0.5 for p in (a, b)] for c in ("s", "e")]
        both.append(dict(id=r["id"], kind=r["kind"], knobs=changed(r["knobs"]), at=o))
    _csv("comparison", ["setting", "kind", "knobs that differ from the start settings", "screen", "rms size RF-Track mm", "rms size Pocketbeam mm", "emittance RF-Track mm mrad", "emittance Pocketbeam mm mrad"],
         [[r["id"], r["kind"], json.dumps(r["knobs"]), y, *o[0], *o[1]] for r in both for y, o in r["at"].items()])
    spots = N.D("four_magnets_electrons")["at"]
    _csv("spot", ["setting", "x at YAG7 mm", "y at YAG7 mm"], [[k, *p] for k, v in spots.items() for p in v])
    _csv("errors", ["error of each magnet, rms", "run", "spot at YAG7 mm"], [[k, i, v] for k, x in N.rnd.items() for i, v in enumerate(x)])
    phase = [[q, f, *map(float, r)] for (q, f), v in N.kick.items() for r in v]
    _csv("phase", ["charge pC", "gun field relative to nominal", "gun phase from the energy crest deg", "shift at YAG1 by 0.1 T mm, mm", "rms size at YAG1 mm"], phase)
    knobs = N.D("knobs_alone")["rows"]
    # the laser spot reaches settings this version leaves out
    knobs = [r for r in knobs if r["knob"] not in ("laser_sigma_mm", "EEX_D1_P_MeV")]
    own = ["charge_pC", "knob", "low", "high", *(k for k in knobs[0] if k.startswith("alone_"))]
    _csv("knobs", own, [[r[k] for k in own] for r in knobs])
    _short = lambda x: float(f"{x:.5g}") if isinstance(x, float) else [_short(y) for y in x] if isinstance(x, (list, tuple)) else {k: _short(v) for k, v in x.items()} if isinstance(x, dict) else x
    (OUT / "figures.json").write_text(json.dumps(_short(dict(
        settling=runs, tolerance=[[l, N.E(i, "YAG1")] for l, i in N.ns], pocketbeam=N.e(6, "YAG1"), ball=ball, comparison=both,
        errors=N.rnd, exact=N.sp(N.U["spot4" + N.G]), phase=phase, candidates=[-21.2, 1.5], knobs=[{k: r[k] for k in own} for r in knobs], magnets=N.K, strict={k: N.sp(N.S[k + N.G]) for k in N.K},
    )), separators=(",", ":")))


def main():
    page = (HERE / "web.html").read_text()
    data()
    lists = {
        "sources": "\n".join(f'<li id="s-{k}">{words(t)}</li>' for k, (_, t) in SOURCES.items()),
        "words": "\n".join(f"<div><dt>{a}</dt><dd>{words(b)}</dd></div>" for a, b in re.findall(r"\\item\[([^\]\\]*)\] (.*)", TEX.split(r"\section{Words used here}")[1].split(r"\end{description}")[0])),
        "prompt": words(re.search(r"\\itshape (.*?)\\end\{quote\}", TEX)[1]),
        "version": _macro("version"), "date": _macro("rdate"), "repo": _macro("repo"), "pdf": PDF,
        "settings": str(len(N.co)), **{a: str(sum(r["kind"] == b for r in N.co)) for a, b in (("one-knob", "knob"), ("many-knobs", "off"))},
        "pdf-size": f"{(HERE / 'report.pdf').stat().st_size / 1e6:.1f} MB",
    }
    does = {"n": lambda k: words(N.M[k]), "table": table, "figure": figure, "cite": cite, "there": there, "page": lambda k: LABELS[k][1]}
    page = re.sub(r"\[\[(\w+):([\w:]+)\]\]", lambda m: does[m[1]](m[2]), page)
    page = re.sub(r"\[\[([\w-]+)\]\]", lambda m: lists[m[1]], page)
    (OUT / "index.html").write_text(page)
    subprocess.run([sys.executable, HERE / "turn.py"], check=True)
    shutil.copyfile(HERE / "report.pdf", OUT / PDF)
    print(f"wrote {OUT}: {len(page):,} characters")


_T = (HERE / "web.html").read_text()
# The places a "Table 6" can lead to on the page
PLACES = "".join(f'id="{x.replace(":", "-")}"' for x in [*re.findall(r"\[\[table:([\w:]+)\]\]", _T), *(FIGURES[x] for x in re.findall(r"\[\[figure:(\w+)\]\]", _T))]) + _T
if __name__ == "__main__":
    main()
