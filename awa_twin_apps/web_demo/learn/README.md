# learn/: the page [/learn/](https://awa-twin-new.funplannrweb.workers.dev/learn/)

Missions at the controls of the machine, and lessons on its parts.

| File | What it does |
|---|---|
| `missions.js` | the missions: what to turn, and when a goal is reached |
| `learn.js` | plays them |
| `lessons.js` | the lessons' drawings |
| `learn.css` | the look |

A beam as light on a screen is drawn by `../simulator/light.js`, which only this page uses now.

`node tests/web_demo_missions.mjs build/runs/index.json` solves every mission on the stored runs, and says if one cannot be solved.
