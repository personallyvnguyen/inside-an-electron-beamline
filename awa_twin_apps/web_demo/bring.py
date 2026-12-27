"""Brings AWA's own data to the web demo's page `compare/`, on the computer that has them. Nothing is sent anywhere.

`awa-web-demo-bring table DATA [DATASET]` writes a dataset of the project's HDF5 files as the table that the page reads:
each trusted step's twin settings, screen, size and position, measured by `preprocess.Store`. Without DATASET it lists them.

`awa-web-demo-bring live` lets the page read the machine's present values: it reads PVs (`pv_map`, `va/yaml`) and gives
them to the page at http://127.0.0.1:8765, to this computer only and to the website's address only. It only ever reads:
there is no code here that writes a PV. It needs pyepics (`pip install pyepics`).

:copyright: Copyright (c) 2026 RadiaSoft LLC.  All Rights Reserved.
:license: http://www.apache.org/licenses/LICENSE-2.0.html
"""

from __future__ import annotations

import argparse
import base64
import csv
import http.server
import json
import pathlib
import sys
import time
import types
import urllib.parse

import numpy
import yaml

from awa_twin_apps import pv_map

# The website's address, the only one whose pages may read the values
SITE = "https://awa-twin-new.funplannrweb.workers.dev"
PORT = 8765
# The entries of a magnet that `pv_map.settings()` uses
_MAGNET = ("bact", "bctrl", "ctrl")
_YAML = pathlib.Path(__file__).resolve().parents[1] / "va" / "yaml"
# The YAML's name of a PV that is not known
_NO_PV = "XXXX"
_ACROSS_MM = 50.0


def answer(read, screen: str | None = None) -> dict:
    """The machine now, for the page: {time, knobs: {twin knob: value}, missing: [PVs without a value], picture}.

    `read` gives {PV: value or None} for a list of PVs. `picture`, if a `screen` (YAG1 or DYG1) is asked for, is the frame
    grabber's frame, upright: {screen, w, h, v: base64 of little-endian uint16, mm, middle}. The caller says which screen
    is in the beam: the frame grabber has one image for all.
    """
    pvs, screens = _pvs(), _screens()
    v = read(list(pvs.values()))
    b = {
        k: numpy.atleast_1d(_number(v.get(p)))
        for k, p in pvs.items()
        if _number(v.get(p)) is not None
    }
    res = {
        "time": time.time(),
        "knobs": pv_map.settings(
            types.SimpleNamespace(
                readbacks=b, step=types.SimpleNamespace(time=time.time())
            )
        ),
        "missing": sorted(p for k, p in pvs.items() if k not in b),
        "picture": None,
    }
    s = screens.get(screen)
    if s:
        f = read([s["image"]]).get(s["image"])
        if f is not None and numpy.size(f) == s["n_row"] * s["n_col"]:
            res["picture"] = {
                "screen": s["twin"],
                "w": s["n_col"],
                "h": s["n_row"],
                # the buffer's first row is the lowest
                "v": base64.b64encode(
                    numpy.asarray(f)
                    .reshape(s["n_row"], s["n_col"])[::-1]
                    .clip(0, 65535)
                    .astype("<u2")
                    .tobytes()
                ).decode(),
                "mm": s["mm"],
                "middle": s["middle"],
            }
        else:
            res["missing"].append(s["image"])
    return res


def main():
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    s = p.add_subparsers(dest="what", required=True)
    t = s.add_parser("table", help="a dataset as the page's table, on standard output")
    t.add_argument("data", type=pathlib.Path, help="the directory of the data files")
    t.add_argument("dataset", nargs="?", help="its name; without it they are listed")
    t.add_argument(
        "--all", action="store_true", help="the steps that are not trusted too"
    )
    g = s.add_parser("live", help="the machine's present values, read only")
    g.add_argument("--port", type=int, default=PORT)
    g.add_argument("--site", default=SITE, help="the page's address")
    a = p.parse_args()
    if a.what == "table":
        table(a.data, a.dataset, sys.stdout, a.all)
        return
    x = server(_epics(), a.port, a.site)
    print(
        f"Reading only. The page can ask at http://127.0.0.1:{x.server_port}. Ctrl-C ends it.",
        flush=True,
    )
    try:
        x.serve_forever()
    except KeyboardInterrupt:
        x.server_close()


def server(read, port: int = PORT, site: str = SITE) -> http.server.HTTPServer:
    """The web server on 127.0.0.1 that gives `answer()` to pages of `site`; port 0 takes a free one."""

    class _Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            u = urllib.parse.urlparse(self.path)
            if not self._mine():
                self._send(403, {"error": "only the web demo's page may ask"})
            elif u.path != "/now":
                self._send(404, {"error": "there is only /now"})
            else:
                q = urllib.parse.parse_qs(u.query).get("screen", [None])[0]
                try:
                    self._send(200, answer(read, q))
                except Exception as e:
                    self._send(500, {"error": f"{type(e).__name__}: {e}"})

        def do_OPTIONS(self):
            self._send(204 if self._mine() else 403, None)

        def log_message(self, *args):
            pass

        def _mine(self):
            # the second: a name of another site that leads here (DNS rebinding)
            return self.headers.get("Origin") == site and self.headers.get("Host") in (
                f"127.0.0.1:{self.server.server_port}",
                f"localhost:{self.server.server_port}",
            )

        def _send(self, code, body):
            b = b"" if body is None else json.dumps(body).encode()
            self.send_response(code)
            if self._mine():
                self.send_header("Access-Control-Allow-Origin", site)
                self.send_header("Access-Control-Allow-Methods", "GET")
                # Chrome asks this before a public page may reach this computer
                self.send_header("Access-Control-Allow-Private-Network", "true")
            self.send_header("Vary", "Origin")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)

    return http.server.HTTPServer(("127.0.0.1", port), _Handler)


def table(data, dataset: str | None, out, every: bool = False):
    """Writes the steps of `dataset` in the directory `data` as the page's table to the file `out`: the ones trusted for
    calibration, or `every` one with a fit. Without a `dataset`, their names.

    Raises:
        KeyError: there is no such dataset
    """
    from awa_twin_apps import preprocess

    s = preprocess.Store(data)
    from awa_twin_apps import scans

    d = scans.datasets(s.data)
    if not dataset:
        out.write("".join(f"{k}: {len(v)} steps\n" for k, v in d.items()))
        return
    r = s.dataset(dataset, d[dataset])
    m = [
        x
        for x, t in zip(r["steps"], r["trust"] or [None] * len(r["steps"]))
        if x["twin_screen"] and x["sizes"] and (every or t is None or t["trusted"])
    ]
    k = sorted({n for x in m for n in x["currents"]})
    w = csv.writer(out, lineterminator="\n")
    w.writerow(["screen", "size_x_mm", "size_y_mm", "size_kind", "x_mm", "y_mm", *k])
    for x in m:
        f, p = x["sizes"]["fit"], x["position_mm"] or {"x": "", "y": ""}
        w.writerow(
            [
                x["twin_screen"],
                *(f"{f[n]:.4f}" for n in ("sigma_x", "sigma_y")),
                "fit",
                *(q if q == "" else f"{q:.4f}" for q in (p["x"], p["y"])),
                *(x["currents"].get(n, "") for n in k),
            ]
        )


def _epics():
    """`answer()`'s `read` over Channel Access."""
    try:
        import epics
    except ImportError:
        raise SystemExit("this needs pyepics: pip install pyepics")

    def _read(pvs):
        return dict(zip(pvs, epics.caget_many(pvs, timeout=2.0)))

    return _read


def _number(value):
    """`value` as a float, None if it is none; a magnet's READY record by its place."""
    if isinstance(value, str):
        return {"Not Ready": 0.0, "Ready": 1.0}.get(value)
    if value is None or numpy.size(value) != 1:
        return None
    f = float(numpy.ravel(value)[0])
    return f if numpy.isfinite(f) else None


def _pvs() -> dict:
    """{`pv_map.settings()`'s name of a reading: its PV} of the devices that the twin maps."""
    res = {
        f"cavities/{k}/amplitude": pv_map.KLYSTRONS[k]["amplitude_pv"]
        for k in pv_map.RUN_KLYSTRONS
    }
    res[pv_map.RUN_CHARGE] = pv_map.CHARGE_PV
    for d in _yaml("magnets"):
        for n, x in d.items():
            if n in {**pv_map.RUN_SOLENOIDS, **pv_map.RUN_TRIMS, **pv_map.RUN_QUADS}:
                p = x["controls_information"]["PVs"]
                res.update(
                    {
                        f"magnets/{n}/{k}": p[k]
                        for k in _MAGNET
                        if p.get(k) and _NO_PV not in p[k]
                    }
                )
    return res


def _screens() -> dict:
    """The screens the twin has, by AWA's name and the twin's."""
    from awa_twin_apps import beam_image

    res = {}
    for d in _yaml("screens"):
        for n, x in d.items():
            t, m = pv_map.RUN_SCREENS.get(n), x["metadata"]
            i = x["controls_information"]["PVs"].get("image")
            if not t or not i:
                continue
            res[n] = res[t] = {
                "twin": t,
                "image": i,
                "n_col": m["n_col"],
                "n_row": m["n_row"],
                "mm": m["resolution"]
                * beam_image.SCREEN_ACROSS_MM.get(n, _ACROSS_MM)
                / _ACROSS_MM,
                "middle": [m["center"][0], m["n_row"] - 1 - m["center"][1]],
            }
    return res


def _yaml(kind: str) -> list:
    return [
        yaml.safe_load(f.read_text()).get(kind) or {}
        for f in sorted(_YAML.glob("Zone*.yaml"))
    ]


if __name__ == "__main__":
    main()
