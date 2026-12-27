// Where the 3D pictures of several settings stand: in the rows that make them largest. A row with fewer pictures has
// wider ones, so that nothing of the window stays empty.

// The words and the curve over and under a picture that is not wide enough to have the words in its corners [px]
const WORDS = 86;
// The curve alone
const CURVE = 26;
// From this shape on (width through height) the corners beside a round bunch are free for words
const WIDE = 1.45;
// A bunch, drawn longer than it is, is about this much wider than high
const BUNCH = 1.2;

// The rows for `n` pictures in `w` by `h` pixels, how many in each: [3, 2]. `bare`: only the curve is under a picture
export function rows(n, w, h, bare) {
  let found = null, most = 0;
  for (let count = 1; count <= n; count++) {
    const fullest = Math.ceil(n / count), size = Math.min(w / fullest / BUNCH, h / count - (bare ? CURVE : WORDS));
    if (found && size <= most) continue;
    most = size;
    found = Array.from({ length: count }, (_, i) => Math.floor(n / count) + (i < n % count ? 1 : 0));
  }
  return found;
}

// Lays the pictures of `box` out; `big`: the index of the only one that is shown, or null
export function lay(box, big, bare) {
  const tiles = [...box.children], w = box.clientWidth, h = box.clientHeight;
  if (!tiles.length || !w || !h) return;
  tiles.forEach((tile, i) => tile.classList.toggle("away", big !== null && i !== big));
  const list = rows(big === null ? tiles.length : 1, w, h, bare), shown = big === null ? tiles : [tiles[big]];
  // so many columns that every row can share them evenly
  const columns = [...new Set(list)].reduce((a, b) => a * b, 1);
  box.style.gridTemplate = `repeat(${list.length}, minmax(0, 1fr)) / repeat(${columns}, minmax(0, 1fr))`;
  let i = 0;
  for (const count of list) {
    for (let k = 0; k < count; k++, i++) {
      shown[i].style.gridColumn = `span ${columns / count}`;
      shown[i].classList.toggle("corner", !bare && w / count > WIDE * (h / list.length - CURVE));
    }
  }
}
