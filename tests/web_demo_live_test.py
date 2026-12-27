"""the web demo's own tracker (awa_twin_apps/web_demo/shared/live), which is not RF-Track; skipped where it is not built"""

import pathlib
import sys

import pytest

LIVE = pathlib.Path(__file__).resolve().parents[1] / "awa_twin_apps/web_demo/shared/live"


@pytest.fixture(name="fast_twin")
def _fast_twin():
    sys.path.insert(0, str(LIVE / "python"))
    try:
        import fast_twin

        fast_twin.knobs()
    except FileNotFoundError as e:
        pytest.skip(str(e))
    finally:
        sys.path.pop(0)
    return fast_twin


def test_against_rftrack(fast_twin):
    from pykern import pkunit

    # YAG1's rms x [mm] and energy [MeV] of RF-Track 2.7.3 with 2000 macroparticles
    a = fast_twin.run_many([{}, {"charge_pC": 100, "L1_P_actual": 0}])[:, 0]
    pkunit.pkeq(True, abs(a[0, 4] / 4.1231 - 1) < 0.03)
    pkunit.pkeq(True, abs(a[0, 9] / 17.6603 - 1) < 0.002)
    pkunit.pkeq(True, abs(a[1, 4] / 3.5342 - 1) < 0.03)
    pkunit.pkeq(True, abs(a[1, 9] / 8.6905 - 1) < 0.002)


def test_run(fast_twin):
    from pykern import pkunit

    r = fast_twin.run({"DT1_strength_x": 0.1}, 300, rough=True)
    pkunit.pkeq(True, r["stats"]["YAG1"]["x_mm"] < -2)
    pkunit.pkeq((160,), r["z1"]["rms_x_mm"].shape)
    # the same setting gives the same numbers, alone or among others
    a = fast_twin.run_many([{}, {"DT1_strength_x": 0.1}], 300, rough=True)
    pkunit.pkeq(r["stats"]["YAG7"]["rms_x_mm"], a[1, 5, 4])
    with pytest.raises(KeyError):
        fast_twin.run({"nonsense": 1})
    with pytest.raises(ValueError):
        fast_twin.run({"charge_pC": float("nan")})
