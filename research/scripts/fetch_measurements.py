"""Fetches two public sets of real measurements of this beamline and reads the first: python3 fetch_measurements.py FOLDER

They belong to their authors (MIT licence, kept beside the files) and are not copied into this repository:
- 2021, the beam behind two solenoids, 500 shots on a grid and 335 chosen by a learning program:
  https://github.com/roussel-ryan/turn_key_bayesian_exploration, paper https://arxiv.org/abs/2106.09202
- 2024, 108 pictures of the beam at the end of the line, for its reconstruction in six dimensions:
  https://github.com/roussel-ryan/gpsr_6d_paper, paper https://arxiv.org/abs/2404.10853
Both were measured with the beamline's older gun. The solenoids of 2021 are in units of the control program, not in amperes.

The first set comes as Python pickles, which can run anything when opened. This script lets only pandas' and numpy's own tables through,
writes them as CSV into FOLDER and counts the shots with an emittance. Needs numpy and pandas.
"""

import io
import pathlib
import pickle
import sys
import tarfile
import urllib.request

SETS = (
    ("beam-2021", "turn_key_bayesian_exploration", "1ff94c2515f09275fda170f5bdde3a4ffa81d636", (".pkl",)),
    ("beam-2024", "gpsr_6d_paper", "a8695b56a4e44ccdbb72917061313be5225e1891", (".pt",)),
)
ALLOWED = ("numpy", "pandas.core.", "pandas._libs.internals", "collections", "_codecs")
NAMES = """_reconstruct scalar ndarray dtype OrderedDict encode slice DataFrame BlockManager Series _unpickle_block Index _new_Index
RangeIndex Int64Index Float64Index new_block""".split()


class Tables(pickle.Unpickler):
    def find_class(self, module, name):
        if name not in NAMES or not (module == "builtins" or module.startswith(ALLOWED)):
            raise pickle.UnpicklingError(f"refused: {module}.{name}")
        if name in ("Int64Index", "Float64Index"):
            module, name = "pandas.core.indexes.base", "Index"
        return super().find_class(module, name)


def main(folder):
    for name, repository, commit, ends in SETS:
        out = pathlib.Path(folder) / name
        out.mkdir(parents=True, exist_ok=True)
        url = f"https://codeload.github.com/roussel-ryan/{repository}/tar.gz/{commit}"
        with urllib.request.urlopen(url, timeout=300) as r:
            data = io.BytesIO(r.read())
        with tarfile.open(fileobj=data) as t:
            for m in t:
                p = pathlib.PurePosixPath(m.name)
                if m.isfile() and (p.name == "LICENSE" and len(p.parts) == 2 or p.suffix in ends):
                    (out / p.name).write_bytes(t.extractfile(m).read())
        print(name, sorted(f.name for f in out.iterdir()))
    for f in ("2d_scan", "bayes_exp"):
        d = Tables(open(pathlib.Path(folder) / "beam-2021" / f"{f}.pkl", "rb")).load()
        d.to_csv(pathlib.Path(folder) / "beam-2021" / f"{f}.csv")
        print(f"{f}: {len(d)} shots, {100 * d.EMIT.notna().mean():.1f} percent with an emittance")


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]) if len(sys.argv) == 2 else __doc__)
