# General rules: what the runs teach beyond single settings

The page [/what-we-learned/](../../awa_twin_apps/web_demo/rules/index.html) is made from here. Simulated, not measured.
Each rule was proposed from one part of the runs and judged on another part, on RF-Track's stored runs, and for one rule on the older gun.

| File | What it does |
|---|---|
| `make_in.py` | writes the settings of the new runs to `box/`, one line a run, for the tracker's program `fast_twin` (`box/NAME.args` are its arguments), and what was scanned to `data/NAME.json` |
| `load.py` | reads the program's answers from `data/NAME.out` |
| `a2.py`, `judge.py` | the rules on current, size, steering and density; `data/rules.json` |
| `fine.py`, `fine2.py` | finer runs round each least emittance: to fit, and to judge |
| `judge2.py`, `a11.py` | emittance, bunch length, two pictures; run after `judge.py` |
| `a7.py`, `a8.py`, `a13.py` | charge against size in RF-Track's grid; the first rule on RF-Track's scans; straight flight behind YAG4 |
| `page.py` | the page, from `data/rules.json` |

`data/rules.json` holds every fitted number. The answers of the new runs are not in the repository; `make_in.py` gives their settings.
