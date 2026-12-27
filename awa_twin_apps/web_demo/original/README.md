# original/: the page [/original/](https://awa-twin-new.funplannrweb.workers.dev/original/)

RadiaSoft's twin viewer inside the website, unchanged, on the stored runs, with every setting explained beside it.

| File | What it does |
|---|---|
| `original.js` | the frame, and the setting carried over from the simulator and back |
| `panel.js` | the explanations (`../shared/settings.json`) |
| `original.css` | the look |

The viewer itself is copied from [`../../twin_viewer/static/`](../../twin_viewer/static) by `../export.py`; what makes it run without a server is in [`../old/`](../old).
