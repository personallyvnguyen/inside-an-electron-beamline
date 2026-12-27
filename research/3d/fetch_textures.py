"""Fetches the 16 surface scans (CC0) that the photorealistic machine is painted with: python3 fetch_textures.py FOLDER

Reads textures.csv beside this file, downloads each scan from its maker and checks it against the checksum of the file we used.
FOLDER becomes `tex/` beside the scripts of awa_twin_apps/web_demo/shared/real/make/. About 90 MB are downloaded, 33 MB kept.
"""

import csv
import hashlib
import io
import pathlib
import sys
import urllib.request
import zipfile

HERE = pathlib.Path(__file__).resolve().parent


def download(url: str) -> bytes:
    r = urllib.request.Request(url, headers={"User-Agent": "fetch-textures/1.0"})
    with urllib.request.urlopen(r, timeout=300) as f:
        return f.read()


def main(folder: str) -> int:
    out = pathlib.Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    got, wrong = {}, 0
    for row in csv.DictReader(open(HERE / "textures.csv")):
        url = row["download"]
        if url not in got:
            got[url] = download(url)
        data = got[url]
        if row["file_in_archive"]:
            data = zipfile.ZipFile(io.BytesIO(data)).read(row["file_in_archive"])
        same = hashlib.sha256(data).hexdigest() == row["sha256"]
        wrong += not same
        (out / row["file"]).write_bytes(data)
        print(row["file"], "the file we used" if same else "CHANGED by its maker since we used it")
    return wrong


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]) if len(sys.argv) == 2 else __doc__)
