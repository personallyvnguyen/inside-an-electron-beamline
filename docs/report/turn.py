"""The figure of the machine as it stands on the website with the gun on the right: python3 turn.py. It reads
machine-light.svg and machine-dark.svg (make_web.py) and writes machine-light-rtl.svg and machine-dark-rtl.svg beside them:
the drawing is mirrored, each word stays readable and stands at its mirrored place."""

import pathlib
import re

WEB = pathlib.Path(__file__).parents[2] / "awa_twin_apps/web_demo/report"
GAP = 4  # glyphs of one line that are nearer than this belong to one text [pt]


def turned(text: str) -> str:
    wide = float(re.search(r'viewBox="0 0 ([\d.]+)', text)[1])
    head, body = re.match(r"(.*?</defs>)(.*)</svg>", text, re.S).groups()
    # how far each glyph reaches to the right of its origin
    reach = {
        n: max(
            [float(x) for x in re.findall(r"(-?[\d.]+) -?[\d.]+(?= |$)", d)] or [0]
        )
        for n, d in re.findall(r'<g id="(glyph[\w-]+)">\s*<path d="([^"]*)"', head)
    }
    found = [
        (float(y), float(x), n, m)
        for m in re.finditer(
            r'<use xlink:href="#(glyph[\w-]+)" x="([\d.]+)" y="([\d.]+)"/>', body
        )
        for n, x, y in [m.groups()]
    ]
    move, line = {}, []

    def close():
        if line:
            a, b = line[0][1], max(x + reach[n] for _, x, n, _ in line)
            for _, x, _, m in line:
                move[m.start()] = x + wide - b - a
            line.clear()

    for g in sorted(found, key=lambda g: g[:2]):
        if line and (
            g[0] != line[-1][0] or g[1] - line[-1][1] - reach[line[-1][2]] > GAP
        ):
            close()
        line.append(g)
    close()
    words, last, parts = [], 0, []
    # the groups that hold only glyphs are the words, all others are drawn mirrored
    for m in re.finditer(r"<g ([^>]*)>\s*((?:<use [^>]*/>\s*)+)</g>", body):
        parts.append(body[last : m.start()])
        last = m.end()
        at = m.start(2)
        words.append(
            f"<g {m[1]}>"
            + "".join(
                f'<use xlink:href="#{u[1]}" x="{move[at + u.start()]:.3f}" y="{u[3]}"/>'
                for u in re.finditer(
                    r'<use xlink:href="#(glyph[\w-]+)" x="([\d.]+)" y="([\d.]+)"/>',
                    m[2],
                )
            )
            + "</g>"
        )
    parts.append(body[last:])
    return (
        head
        + f'\n<g transform="matrix(-1 0 0 1 {wide} 0)">'
        + "".join(parts)
        + "</g>\n"
        + "\n".join(words)
        + "\n</svg>\n"
    )


for mode in ("light", "dark"):
    t = (WEB / f"machine-{mode}.svg").read_text()
    (WEB / f"machine-{mode}-rtl.svg").write_text(turned(t))
    print(f"machine-{mode}-rtl.svg")
