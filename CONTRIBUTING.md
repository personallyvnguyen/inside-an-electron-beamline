# Working on this

For the website and Pocketbeam, our small tracker. RadiaSoft's own programs (everything outside `awa_twin_apps/web_demo/`) have
[their README](README.md) and stay as they are here.

## See it in five minutes

You need Linux or macOS, git and Python 3.10 or newer, nothing else.

```bash
git clone --single-branch -b website https://github.com/personallyvnguyen/inside-an-electron-beamline.git
cd inside-an-electron-beamline
tools/site            # then open http://127.0.0.1:8071
```

`tools/site` fetches the stored simulation runs once (about 40 MB, from the public website), builds the site into `build/` and serves
it. Change a file, press Enter in the terminal, load the page again. Ctrl+C stops it.

## Three first changes

| Change | Where |
|---|---|
| a sentence | the page's `index.html`: `/simulator/` is `awa_twin_apps/web_demo/simulator/index.html`. Four folders have another name than their address: [the list](docs/ARCHITECTURE.md#addresses-and-folders) |
| a colour | `awa_twin_apps/web_demo/shared/site.css`, at the top: `:root` is dark, `[data-mode="light"]` light |
| the words for a setting | `awa_twin_apps/web_demo/shared/settings.json`; for a term or a unit `shared/terms.json` |

## Check it

```bash
tools/check           # syntax, links, unit tests, format, the tracker's tests
tools/check --fix     # formats the files you changed
```

It leaves out what your computer lacks, and says so. For everything: [Node](https://nodejs.org) 22, [Rust](https://rustup.rs), and

```bash
python3 -m venv .venv && .venv/bin/pip install pykern numpy pyyaml black==24.10.0
.venv/bin/python tools/check
```

GitHub runs the same on every push. It reports and blocks nothing.

Formatting: the files were written before there was a formatter and will be formatted all at once. Until then leave the format of a file you change
as it is, or your change is lost among moved lines; `--fix` is for new files.

## Where what belongs

| What | Where |
|---|---|
| one page | its folder in `awa_twin_apps/web_demo/`, which has a README |
| what two pages use | [`shared/`](awa_twin_apps/web_demo/shared/README.md) |
| a new page | a folder with an `index.html`, and its line in `PAGES` in `export.py`; copy the head and foot marks (`{{header}}`, `{{footer}}`, `{{root}}`) from a small page such as `photographs/` |
| the physics of the quick tracker | [`shared/live/rust/`](awa_twin_apps/web_demo/shared/live/README.md) |
| a document | `docs/`, with a line in [its index](docs/README.md) |

How the parts fit together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## A commit

One commit is one thing. The title says what changes for the user, in under 70 characters and with the page first:

```
Simulator: the choice of picture no longer covers Zoom

Why, what was measured before and after, how to check it.
```

- A number on a page says where it comes from: a stored run of RF-Track, Pocketbeam, or a source with a link. Nothing here is measured.
- A photograph needs its author and licence in `shared/photos/credits.json`.
- No keys, no personal data, no absolute paths.
- A change to RadiaSoft's files goes in a commit of its own, never together with the website.

Send a pull request to the branch `website`, or [open an issue](https://github.com/personallyvnguyen/inside-an-electron-beamline/issues): a correction from
somebody who knows the machine is the most useful thing of all.
