"""the bunch's time (awa_twin_apps/web_demo/shared/clock.js), run with node; skipped where there is none"""

import json
import pathlib
import shutil
import subprocess

import pytest

CLOCK = (
    pathlib.Path(__file__).resolve().parents[1]
    / "awa_twin_apps/web_demo/shared/clock.js"
)
MC2 = 0.51099895
C_M_NS = 0.299792458


def _clock(z, energy, script):
    if not shutil.which("node"):
        pytest.skip("no node")
    s = (
        f"const {{ Clock }} = await import('data:text/javascript,' + encodeURIComponent({json.dumps(CLOCK.read_text())}));"
        f"const c = new Clock({json.dumps({'z': z, 'energy_mev': energy})}); console.log(JSON.stringify({script}));"
    )
    return json.loads(
        subprocess.run(
            ["node", "--input-type=module"],
            input=s,
            capture_output=True,
            text=True,
            check=True,
        ).stdout
    )


def test_from_standstill():
    from pykern import pkunit

    # evenly accelerated from standstill: t = p / (dg/dz) / c, exactly, however few points there are
    g = 1 + 6 / MC2
    e = (g * g - 1) ** 0.5 / ((g - 1) / 0.2) / C_M_NS
    r = _clock(
        [0, 0.2, 10], [0, 6, 6], "[c.at(0.2), c.at(10), c.place(c.at(7.3)), c.speed(5)]"
    )
    b = (1 - 1 / g**2) ** 0.5
    pkunit.pkeq(True, abs(r[0] - e) < 1e-9)
    pkunit.pkeq(True, abs(r[1] - e - 9.8 / b / C_M_NS) < 1e-9)
    pkunit.pkeq(True, abs(r[2] - 7.3) < 1e-9 and abs(r[3] - b) < 1e-12)
