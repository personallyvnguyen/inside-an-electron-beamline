"""test web_demo.bring"""


def test_live():
    import base64
    import http.client
    import json
    import threading

    import numpy
    from pykern import pkunit

    from awa_twin_apps.web_demo import bring

    f = numpy.zeros((480, 640), dtype=int)
    # the buffer's first row is the lowest: this is near the bottom, on the right
    f[10, 600] = 900
    v = {
        "XCORR:ZONE1:110:BCTRL": 1.0,
        "XCORR:ZONE1:110:BACT": 1.0,
        "AWAVXI11ICT:Ch1": 2e-9,
        "AWANIFG:ImgData": f.ravel(),
        "LLRF:K4:AmpRBV": 14.0,
    }
    s = bring.server(lambda pvs: {p: v.get(p) for p in pvs}, 0, "https://a.test")
    t = threading.Thread(target=s.serve_forever, daemon=True)
    t.start()

    def _ask(origin, method="GET", path="/now?screen=YAG1", host=None):
        c = http.client.HTTPConnection("127.0.0.1", s.server_port, timeout=10)
        h = {"Origin": origin} if origin else {}
        if host:
            h["Host"] = host
        c.request(method, path, headers=h)
        r = c.getresponse()
        return r.status, r.getheader("Access-Control-Allow-Origin"), r.read()

    try:
        n, o, b = _ask("https://a.test")
        pkunit.pkeq((200, "https://a.test"), (n, o))
        b = json.loads(b)
        # the trim moves the plane that the hints say; K4's linacs are off
        pkunit.pkeq(0.27, b["knobs"]["DT1_strength_y"])
        pkunit.pkeq(0.0, b["knobs"]["L4_P_actual"])
        pkunit.pkok(b["knobs"]["charge_pC"] > 0, "no charge")
        p = b["picture"]
        i = numpy.frombuffer(base64.b64decode(p["v"]), "<u2").reshape(p["h"], p["w"])
        pkunit.pkeq((469, 600), tuple(int(x) for x in numpy.argwhere(i == 900)[0]))
        # nobody else, and nothing but reading
        pkunit.pkeq((403, None), _ask("https://b.test")[:2])
        pkunit.pkeq(403, _ask(None)[0])
        pkunit.pkeq(403, _ask("https://a.test", host="b.test")[0])
        pkunit.pkeq(501, _ask("https://a.test", "POST")[0])
        pkunit.pkeq(204, _ask("https://a.test", "OPTIONS")[0])
    finally:
        s.shutdown()
        s.server_close()


def test_reads_only():
    import pathlib

    from pykern import pkunit

    from awa_twin_apps.web_demo import bring

    t = pathlib.Path(bring.__file__).read_text()
    for x in ("caput", ".put(", "PV(", "do_POST", "do_PUT"):
        pkunit.pkok(x not in t, "{} in bring.py", x)


def test_table():
    import io

    from pykern import pkunit
    from server_test import _write_run

    from awa_twin_apps.web_demo import bring

    d = _write_run(pkunit.empty_work_dir())
    o = io.StringIO()
    bring.table(d, "run", o, True)
    r = [x.split(",") for x in o.getvalue().splitlines()]
    pkunit.pkeq(4, len(r))
    pkunit.pkeq(["screen", "size_x_mm", "size_y_mm", "size_kind"], r[0][:4])
    pkunit.pkok("DT1_strength_y" in r[0], "no trim in {}", r[0])
    pkunit.pkeq({"YAG2"}, {x[0] for x in r[1:]})
    # drawn with a sigma of 5 pixels of 0.1 mm
    pkunit.pkok(all(abs(float(x[1]) - 0.5) < 0.05 for x in r[1:]), "{}", r)
