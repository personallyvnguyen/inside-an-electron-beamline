# old/: the original viewer without a server

What `../export.py` adds to RadiaSoft's [twin viewer](../../twin_viewer/README.md), whose own files stay as they are. The result is `build/site/old`,
and the frame of the page [`/original/`](../original).

| File | What it does |
|---|---|
| `adapter.js` | answers the viewer's `/api/` requests in the browser, from the stored runs |
| `adapter.css` | the look of the added note |
| `framed.js` | the viewer as a part of `/original/`: light or dark as that page is, without a second head |
