# How it fits together

The website is plain files: no server, no framework, no bundler. Everything a page shows comes from one of two places, runs of RF-Track stored
ahead of time, or Pocketbeam, our small tracker, which runs in the visitor's browser.

```mermaid
flowchart TD
  L["lattices/ (RadiaSoft)<br>the machine and its field maps"] --> T["twin.py (RadiaSoft)<br>RF-Track: the reference"]
  T -->|"runs.py, once, ahead of time"| R["stored runs<br>not in git, tools/site fetches them"]
  L -->|make_maps.py| P["Pocketbeam<br>shared/live/rust"]
  P -->|build.sh| B["fast_twin.wasm<br>in git"]
  H["pages and shared/<br>HTML, CSS, JavaScript"] --> E["export.py"]
  B --> E
  R --> E
  E --> S["build/site/new<br>the website, plain files"]
  S --> V["a page in the browser:<br>stored run where there is one,<br>Pocketbeam for every other setting"]
  T -.->|"checks"| P
```

## The parts

| Part | Where | In short |
|---|---|---|
| The twin | [`awa_twin_apps/twin.py`](../awa_twin_apps/twin.py) | RadiaSoft's; one setting takes a minute or more |
| Stored runs | [`runs.py`](../awa_twin_apps/web_demo/runs.py) | a grid of settings; `index.json` says which, and each run is a small binary file. Its docstring has the format |
| Pocketbeam | [`shared/live/`](../awa_twin_apps/web_demo/shared/live/README.md) | about a second a setting, in a page, from Python or from the command line |
| Export | [`export.py`](../awa_twin_apps/web_demo/export.py) | puts head, foot, menu and words into each page, and names each file by its content so that browsers can keep it |
| Pages | [`web_demo/`](../awa_twin_apps/web_demo/README.md) | a folder each, with an `index.html`, its scripts and its style |

There are two sets of stored runs: `data/` (4 knobs, 875 settings, places only) and `data2/` (5 knobs, 2,625 settings, all six values of each
macroparticle). The front page, the table, the lessons and the original viewer read the first with `shared/runs.js`; the simulator, the laboratory
and the 3D page read the second with `lab/data.js`. **The `runs.py` in this branch writes only the first.**

## Addresses and folders

`PAGES` in `export.py` is the list of all pages, in the menu's order. A page's folder has the name of its address, except:

| Address | Folder |
|---|---|
| `/` | `home/` |
| `/data/` | `table/` |
| `/accelerators/` | `world/` |
| `/how-it-computes/` | `computes/` |
| `/how-it-was-made/` | `made/` |

Without an address: `shared/` (for all pages), `old/` (what lets the original viewer run without a server) and `new/` (left over, to be deleted).
A page that is in `PAGES` and has no folder yet is left out of the menu.

## How a page is put together

- In `index.html`, `export.py` fills in `{{header}}`, `{{footer}}`, `{{root}}` (the way to the site's first address), `{{photo:NAME}}` and a few more.
  So a page does not work when it is opened from its folder: build it with `tools/site`.
- There are two kinds of script. The older ones are loaded with `<script src>`, share one space of names and need an order ("Load after" at
  their top). The newer ones use `import`. Write new ones with `import`.
- A setting travels between pages in the address: `?SolM_current=412.5&charge_pC=1000`.

## What is planned

In this order, each in commits of its own that change nothing a page shows: format every file once; give each folder the name of its address
and delete `new/`; take what is written twice into `shared/`; split files over 600 lines; clearer names, and comments that say why.
