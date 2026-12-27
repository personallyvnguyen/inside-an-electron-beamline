// Where the 3D pictures of several settings stand: in the grid that makes them largest, or one large beside the others.

// The lines of words over and under a picture that is not wide enough to have them in its corners [px]
const WORDS = 60;
// From this shape on (width through height) the corners beside a round bunch are free for words
const WIDE = 1.45;

// The grid for `n` pictures in `w` by `h` pixels: {columns, rows, size: the smaller side of a picture, corner}
export function best(n, w, h, gap = 8) {
  let found = null;
  for (let columns = 1; columns <= n; columns++) {
    const rows = Math.ceil(n / columns);
    const wide = (w - gap * (columns - 1)) / columns, high = (h - gap * (rows - 1)) / rows, corner = wide > WIDE * high;
    const size = Math.min(wide, corner ? high : high - WORDS);
    if (!found || size > found.size) found = { columns, rows, size, corner };
  }
  return found;
}

// Lays the pictures of `box` out; `big`: the index of the one that is large, or null
export function lay(box, big) {
  const tiles = [...box.children], n = tiles.length, w = box.clientWidth, h = box.clientHeight;
  if (!n || !w || !h) return;
  tiles.forEach((tile, i) => tile.classList.toggle("big", i === big));
  if (big === null || n < 2) {
    const { columns, rows, corner } = best(n, w, h);
    box.style.gridTemplate = `repeat(${rows}, minmax(0, 1fr)) / repeat(${columns}, minmax(0, 1fr))`;
    for (const tile of tiles) { tile.style.gridArea = ""; tile.classList.toggle("corner", corner); }
    return;
  }
  // the others stand at the right, or under it where the window is taller than wide
  const beside = w > h, { columns, rows } = beside ? best(n - 1, w * 0.3, h) : best(n - 1, w, h * 0.35);
  const parts = (k) => `repeat(${k}, minmax(0, 1fr))`;
  box.style.gridTemplate = beside
    ? `${parts(rows)} / minmax(0, ${2.3 * columns}fr) ${parts(columns)}`
    : `minmax(0, ${1.9 * rows}fr) ${parts(rows)} / ${parts(columns)}`;
  for (const [i, tile] of tiles.entries()) {
    tile.style.gridArea = i !== big ? "" : beside ? `1 / 1 / ${rows + 1} / 2` : `1 / 1 / 2 / ${columns + 1}`;
    tile.classList.toggle("corner", i === big && beside);
  }
}
