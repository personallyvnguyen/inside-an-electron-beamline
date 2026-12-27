"""awa_twin_apps.web_demo: the stored runs' files, the shipped states' knobs and the two sites"""


def test_export():
    from pykern import pkunit

    from awa_twin_apps.web_demo import export

    d = pkunit.empty_work_dir()
    r = d.join("runs").ensure(dir=True)
    with pkunit.pkexcept("no index.json"):
        export.export(r, d.join("sites"))
    # two settings of zone 1, each with three of zone 2
    r.join("index.json").write(
        '{"elements": [], "positions": {}, "stats2": [[0, 0, 0], [0, 0, 0]]}'
    )
    r.join("z1_0.bin").write("x")
    o, n = export.export(r, d.join("sites"))
    # the twin viewer's script and style as they are, its page with nothing taken out
    for f in ("app.js", "style.css"):
        pkunit.pkeq((export.VIEWER / f).read_text(), (o / f).read_text())
    p = (o / "index.html").read_text()
    for at, a in export._ADDED:
        p = p.replace(a + at, at)
    pkunit.pkeq((export.VIEWER / "index.html").read_text(), p)
    for s in (o, n):
        pkunit.pkok((s / "data" / "z1_0.bin").is_file(), "no runs in {}", s)
        pkunit.pkok((s / "LICENSE.txt").is_file(), "no license in {}", s)
        pkunit.pkre("noindex", (s / "index.html").read_text())
    # the old address leads into the website, whose page has the same viewer on the site's one set of runs
    pkunit.pkre(export.SITE + "original/", p := (o / "index.html").read_text())
    pkunit.pkre('src="runs.js"', p)
    v = n / "original" / "viewer"
    pkunit.pkeq((export.VIEWER / "app.js").read_text(), (v / "app.js").read_text())
    pkunit.pkre(r'src="\.\./\.\./runs\.v-\w+\.js"', (v / "index.html").read_text())
    pkunit.pkok(not (v / "data").exists(), "the runs are there twice")
    pkunit.pkre('href="../original/"', (n / "notes" / "index.html").read_text())
    # the page on how it was made counts the settings
    pkunit.pkre("6 settings", (n / "how-it-was-made" / "index.html").read_text())
    with pkunit.pkexcept("has not one"):
        export._old_page("<main>")


def test_way():
    from pykern import pkunit

    from awa_twin_apps.web_demo import export

    h = {k: export.PAGES[k] for k in ("", "simulator", "notes")}
    pkunit.pkre('notes/" aria-current=page>Notes<', export._way("notes", h))
    # a group without a page is not in the head, and Start is the site's name
    pkunit.pkeq(2, export._groups("", h).count("<a "))
    pkunit.pkok("Results" not in export._way("", h), "an empty group is shown")
    n = export._next("notes", h)
    pkunit.pkre('simulator/"><span>Back', n)
    pkunit.pkok('class="next"' not in n, "a page after the last: {}", n)
    pkunit.pkeq("", export._next("simulator", h))
    pkunit.pkeq(
        [
            ["Notes", "notes/", ""],
            ["A & B", "notes/#x", "Notes"],
            ["C", "notes/#y", "Notes"],
        ],
        export._headings(
            "notes",
            "Notes",
            '<section id="x"><h2 id="x-h">A &amp; <b>B</b></h2><article id="y"><details><h3>C</h3>',
        ),
    )


def test_reading_aid():
    from pykern import pkunit

    from awa_twin_apps.web_demo import export

    w = "word " * 220
    p = (
        '<head><link rel="stylesheet" href="../system.css"></head><body><dialog></dialog><main>'
        f'<section class="answer" id="answer"><h1>Is it?</h1><p>{"yes " * 55}</p></section>'
        f'<section id="a"><h2>A <span>b</span></h2><p>{w}</p><details><summary>More</summary>{w}</details></section>'
        "<h2>C &amp; D</h2><table><tr><td>1.5</td></tr></table><h2></h2>"
        "</main><footer></footer></body>"
    )
    r = export._reading_aid(p, "../", {}, {"a": ["3 mm", "wide"]})
    pkunit.pkre(
        "1 minute to read, 2 with all details; the short answer takes 20 seconds", r
    )
    pkunit.pkok('<h2 id="c-d">C &amp; D' in r, "no address: {}", r)
    pkunit.pkok('<h2 data-term="#a">A' in r, "no card: {}", r)
    pkunit.pkre(r'\["a", "A", 6\d, "3 mm", "wide"\], \["c-d", "C & D", 0, "", ""\]\]', r)
    # two sections are not worth a list
    r = export._reading_aid(p.replace("<h2>C &amp; D</h2>", ""), "../", {})
    pkunit.pkok("reading-aid.js" not in r and "minute to read" in r, "{}", r)


def test_fixed():
    import pathlib

    from pykern import pkunit

    from awa_twin_apps.web_demo import export

    def _names(d):
        return {
            f.basename.split(".v-")[0]: f.basename
            for f in d.visit("*.v-*")
            if f.check(file=1)
        }

    d = pkunit.empty_work_dir()
    d.join("data").ensure(dir=True).join("index.json").write("{}")
    d.join("theme.js").write("dark")
    d.join("site.css").write("a { src: url(x.woff2) } /* (b.js) */")
    d.join("x.woff2").write("font")
    d.join("b.js").write("export const b = 1;")
    s = d.join("sub").ensure(dir=True)
    s.join("a.js").write('import { b } from "../b.js"; fetch(`${root}data/index.json`)')
    h = (
        '<head><script src="../theme.js"></script><link rel="stylesheet" href="../site.css">'
        '</head><script type="module" src="a.js"></script>"none.js"'
    )
    s.join("index.html").write(h)
    export._fixed(pathlib.Path(d))
    n = _names(d)
    p = s.join("index.html").read()
    # named by content, the plain ones still there, and what is not a file left alone
    pkunit.pkok(f'src="{n["a"]}"' in p, "{}", p)
    pkunit.pkok(s.join("a.js").check(), "no plain file")
    pkunit.pkok('"none.js"' in p, "{}", p)
    pkunit.pkre("b\\.v-", s.join(n["a"]).read())
    pkunit.pkok("(b.js)" in p, "a comment is changed: {}", p)
    # the style and the first script are in the page, the font's place as seen from it
    pkunit.pkok(f"url(../{n['x']})" in p and "<script>\ndark" in p, "{}", p)
    pkunit.pkok(f'modulepreload" href="../{n["b"]}' in p, "{}", p)
    pkunit.pkok(f'href="../data/{n["index"]}" as="fetch"' in p, "{}", p)
    # a change of a module renames what names it, and the names before are gone
    d.join("b.js").write("export const b = 2;")
    s.join("index.html").write(h)
    export._fixed(pathlib.Path(d))
    m = _names(d)
    pkunit.pkok(m["a"] != n["a"] and m["b"] != n["b"], "the same names: {}", m)
    pkunit.pkeq(n["x"], m["x"])
    pkunit.pkeq(len(m), len([f for f in d.visit("*.v-*")]))


def test_packed():
    import gzip
    import json
    import pathlib

    from pykern import pkunit

    from awa_twin_apps.web_demo import export

    d = pkunit.empty_work_dir()
    f = d.join("data").ensure(dir=True)
    f.join("index.json").write(
        json.dumps({"points": {"z1": 2, "z2": 1}, "envelope": ["a"]})
    )
    f.join("z1_0.bin").write(b"abcdABCD" b"1234", mode="wb")
    f.join("z2_0_0.bin").write(b"abcd" b"1234", mode="wb")
    export._packed(pathlib.Path(d))
    p = d.join(json.loads(f.join("index.json").read())["packed"])
    pkunit.pkeq(b"aAbBcCdD1324", gzip.decompress(p.join("z1_0.pack").read(mode="rb")))
    pkunit.pkeq(b"abcd1324", gzip.decompress(p.join("z2_0_0.pack").read(mode="rb")))


def test_pack():
    import numpy
    from pykern import pkunit

    from awa_twin_apps import twin
    from awa_twin_apps.web_demo import runs

    e = {"z_m": numpy.array([0.0, 1.0, 4.0])}
    e.update({k: numpy.array([0.0, 1.0, 4.0]) * i for i, k in enumerate(runs.ENVELOPE)})
    b = twin.Beam(numpy.array([1.0, -2.0]), numpy.array([0.5, 200.0]), 100.0)
    v = runs.pack(e, [b], 5, 3)
    n = 5 * len(runs.ENVELOPE)
    f = numpy.frombuffer(v, "<f4", n).reshape(-1, 5)
    # on evenly spaced points
    pkunit.pkeq([0.0, 1.0, 2.0, 3.0, 4.0], f[1].tolist())
    q = numpy.frombuffer(v, "<i2", offset=4 * n).reshape(2, 3)
    # the third macroparticle did not arrive, and one past the unit's reach stays at its end
    pkunit.pkeq([500, -1000, runs.LOST], q[0].tolist())
    pkunit.pkeq([250, 32767, runs.LOST], q[1].tolist())


def test_settings():
    from pykern import pkunit

    from awa_twin_apps import twin
    from awa_twin_apps.codes import rftrack, state
    from awa_twin_apps.web_demo import runs

    pkunit.pkeq(
        [{"a": 1, "b": 3}, {"a": 1, "b": 4}, {"a": 2, "b": 3}, {"a": 2, "b": 4}],
        runs.settings({"a": [1, 2], "b": [3, 4]}),
    )
    # the pages start at the state: it is on the grid
    b = rftrack.values(state.load())
    for k, v in {**runs.ZONE1, **runs.ZONE2}.items():
        pkunit.pkok(k in twin.KNOBS, "not a knob: {}", k)
        pkunit.pkok(
            any(abs(x - b.get(k, 0.0)) < 1e-6 for x in v), "{} not at {}", k, b.get(k)
        )


def test_state_knobs():
    from pykern import pkunit

    from awa_twin_apps import fit, pv_map
    from awa_twin_apps.web_demo import runs

    k, m = runs.state_knobs(runs.STATES / "zone2_straight_to_dyg5.yaml")
    f = fit.load(fit.CALIBRATIONS / "trim_calibration_28_source.json")
    pkunit.pkeq(f["misalignments"], m)
    pkunit.pkok(abs(k["charge_pC"] - 2400) < 1e-6, "{}", k)
    pkunit.pkeq(pv_map.quad_k1("QDZ2004", -2.0), k["DQ4_K1"])
    pkunit.pkeq(pv_map.solenoid_current("SolM", 430.23819986979174), k["SolM_current"])
    # a trim's setpoint at its own kick per ampere, on the steady steering
    t = pv_map.RUN_TRIMS["XCZ1003"]
    pkunit.pkeq(f["scales"][t] * -0.8000000000000002 + f["steering"][t], k[t])
    # every klystron is on
    pkunit.pkok(not [x for x in k if x.endswith("_P_actual")], "{}", k)


def test_middles():
    from awa_twin_apps import layout, twin
    from awa_twin_apps.web_demo import export
    from pykern import pkunit

    e = layout.elements(twin.TWIN_DIR)
    r = export.middles({"elements": e, "positions": {x["name"]: x["z_m"] for x in e}})
    # the lattice's entrance and half the length; a screen, a cavity and a solenoid stay
    pkunit.pkeq(13.592302, r["positions"]["DQ4"])
    pkunit.pkeq(12.0142, r["positions"]["DT8"])
    for n in ("YAG7", "L1", "SolM"):
        pkunit.pkeq({x["name"]: x["z_m"] for x in e}[n], r["positions"][n])
    # not twice
    pkunit.pkeq(r, export.middles(r))


def test_tried():
    """A bunch written by the page What others use is read back the same, and by h5py as openPMD"""
    import pathlib
    import shutil
    import subprocess

    import h5py
    from pykern import pkunit

    if not shutil.which("node"):
        return
    d = pathlib.Path(__file__).parent.parent / "awa_twin_apps/web_demo/tried/openpmd.js"
    with pkunit.save_chdir_work() as w:
        subprocess.run(
            [
                "node",
                "--input-type=module",
                "-e",
                f"""
import {{ bunchFile, readBunch }} from "file://{d}";
import {{ writeFileSync }} from "node:fs";
const a = (s) => Float64Array.from({{ length: 50 }}, (_, i) => s * Math.sin(1 + 7 * i * s));
const b = {{ x: a(1), y: a(2), xp: a(0.1), yp: a(0.2), t_ps: a(3), k_kev: a(9).map((v) => 44000 + v) }};
const u = bunchFile(b, {{ charge_pC: 1000, z_m: 11.37285, name: "YAG4" }}), r = readBunch(u.buffer);
if (r.x.some((v, i) => Math.abs(1000 * v - b.x[i]) > 1e-12) || Math.abs(r.charge - 1e-9) > 1e-20) throw new Error("not the same");
writeFileSync("b.h5", u);
""",
            ],
            check=True,
            cwd=str(w),
        )
        with h5py.File(str(w.join("b.h5"))) as f:
            pkunit.pkeq(b"2.0.0", f.attrs["openPMD"])
            g = f["data/1/electron"]
            pkunit.pkeq(50, int(g.attrs["numParticles"]))
            pkunit.pkeq((50,), g["momentum/z"].shape)
            pkunit.pkeq(11.37285, float(g["position/z"].attrs["value"]))


def test_control():
    """The table for the control room turns `pv_map`'s conversions round, and its file is up to date"""
    import json

    from pykern import pkunit

    from awa_twin_apps import pv_map
    from awa_twin_apps.web_demo import control

    t = control.table()
    pkunit.pkeq(json.loads(control.OUT.read_text()), json.loads(json.dumps(t)))
    k = t["knobs"]
    pkunit.pkeq(
        pv_map.solenoid_current("SolM", 392.0), 392.0 * k["SolM_current"]["per_unit"]
    )
    pkunit.pkeq(pv_map.quad_k1("QDZ2002", 0.5), 0.5 * k["DQ2_K1"]["per_unit"])
    # a trim by the plane it moves the beam in, not by its name
    pkunit.pkeq("YCZ1001", k["DT1_strength_x"]["device"])
