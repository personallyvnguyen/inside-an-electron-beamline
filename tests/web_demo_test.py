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
    pkunit.pkre('src="../../runs.js"', (v / "index.html").read_text())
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
