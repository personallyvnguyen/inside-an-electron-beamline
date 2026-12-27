# learn/: the page [/learn/](https://pocketbeam.pages.dev/learn/)

Missions at the controls of the machine, and lessons on its parts.

| File | What it does |
|---|---|
| `missions.js` | the missions: what to turn, and when a goal is reached |
| `learn.js` | plays them |
| `lessons.js` | the lessons' drawings |
| `riddles.js` | the riddles' graphs |
| `learn.css` | the look |

One view at a time: `../shared/sheets.js` shows the step or the riddle that the address names (`#aim`), and adds Back and
Next. A lesson's address (`#deeper-solenoid`) opens the step it belongs to with the lesson beside it.

A beam as light on a screen is drawn by `../simulator/light.js`, which only this page uses now.

`node tests/web_demo_missions.mjs build/runs/index.json` solves every mission on the stored runs, and says if one cannot be solved.
