# accuracy/: the page [/accuracy/](https://pocketbeam.pages.dev/accuracy/)

How far Pocketbeam is from exact formulas, from RF-Track 2.7.3 and from Impact-T, and whether each program settles when it computes more finely.

| File | What it is |
|---|---|
| `index.html` | the page; figures and numbers between `<!--fill:NAME-->` and `<!--/fill:NAME-->` are written in from the runs |
| `NAME.pdf`, `.svg`, `.png`, `.webp` | the figures, drawn by [`research/scripts/accuracy.py`](../../../research/scripts/accuracy.py); `-narrow.webp` is for phones |
| `NAME.csv` | the runs behind each figure, columns in [`research/data/README.md`](../../../research/data/README.md) |
| `accuracy.css` | the look |

How it was computed: [`research/notes/accuracy.md`](../../../research/notes/accuracy.md).
