"""Which control value of AWA's control system is behind each knob of the twin, for the web demo's table for the control
room: writes `shared/control.json` from `pv_map.py`, `hints.yaml`, `va/yaml/` and the newest calibration of the trims.

It only writes names and factors to a file. Nothing here, and nothing on the pages, talks to a control system.

Usage: python -m awa_twin_apps.web_demo.control
"""

import json
import pathlib

import yaml

from awa_twin_apps import pv_map

CALIBRATION = "trim_calibration_28_source.json"
OUT = pathlib.Path(__file__).resolve().parent / "shared" / "control.json"
PACKAGE = pathlib.Path(pv_map.__file__).resolve().parent


def main():
    OUT.write_text(json.dumps(table(), indent=1) + "\n")
    print(f"wrote {OUT}")


def table() -> dict:
    """{calibration, knobs: {knob: {device, set, read, tolerance, per_unit, how}}}: `set` and `read` the PVs of the setpoint
    and the readback, `per_unit` the knob's change for one unit of the setpoint, `tolerance` how near awa_tools takes the
    readback as arrived, `how` which kind of conversion it is (gun_solenoid, linac_solenoid, quadrupole, trim).
    """
    m = {}
    for z in ("Zone1", "Zone2"):
        m.update(yaml.safe_load((PACKAGE / f"va/yaml/{z}.yaml").read_text())["magnets"])
    per_a = json.loads((PACKAGE / "fits" / CALIBRATION).read_text())["per_a"]
    res = {}

    def _add(knob, device, how, per_unit):
        p = m[device]["controls_information"]["PVs"]
        res[knob] = {
            "device": device,
            "set": p["bctrl"],
            "read": p["bact"],
            "tolerance": m[device]["metadata"].get("b_tolerance"),
            "per_unit": per_unit,
            "how": how,
        }

    for d, n in pv_map.RUN_SOLENOIDS.items():
        k = "gun_solenoid" if n in pv_map.GUN_SOLENOIDS else "linac_solenoid"
        _add(f"{n}_current", d, k, pv_map.solenoid_scale(n))
    for d, n in pv_map.RUN_QUADS.items():
        _add(n, d, "quadrupole", pv_map.quad_k1(d, 1.0))
    for d, n in pv_map.RUN_TRIMS.items():
        # a trim that no picture has tested has no kick per ampere
        _add(n, d, "trim", per_a.get(n))
    return {"calibration": CALIBRATION, "knobs": res}


if __name__ == "__main__":
    main()
