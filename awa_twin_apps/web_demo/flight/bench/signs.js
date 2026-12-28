// Small pictures of what a setting does to the beam, or what a number says of it: green is the beam, the arrows are what is done.
const beam = (x = 32, y = 32, r = 9) => `<circle class="beam" cx="${x}" cy="${y}" r="${r}"/>`;
const arrow = (turn, path) => `<path transform="rotate(${turn} 32 32)" d="${path}"/>`;
const IN = "M4 32h13m-5-5 5 5-5 5", OUT = "M47 32h13m-5-5 5 5-5 5", ghost = (x, y, r) => `<circle class="faint" cx="${x}" cy="${y}" r="${r}"/>`;
const around = (path) => [0, 90, 180, 270].map((a) => arrow(a, path)).join("");
const turned = (a, inside) => `<g transform="rotate(${a} 32 32)">${inside}</g>`;
const both = '<path d="M12 54h40M17 49l-5 5 5 5M47 49l5 5-5 5"/>';
const quad = `<ellipse class="beam" cx="32" cy="32" rx="6" ry="13"/>${arrow(0, IN)}${arrow(180, IN)}${arrow(90, "M51 32h10m-4-4 4 4-4 4")}${arrow(270, "M51 32h10m-4-4 4 4-4 4")}`;
const push = `${ghost(24, 32, 9)}${beam(38)}<path d="M50 32h11m-5-5 5 5-5 5"/>`, oval = '<ellipse class="beam" cx="32" cy="32" rx="17" ry="9"/><path d="M52 32h9m-4-4 4 4-4 4M12 32H3m4-4-4 4 4 4"/>';
const flash = (d) => `<path class="light" d="${d}"/>`;

const DRAWN = {
  squeeze: beam() + around(IN), apart: beam() + around(OUT), quad, sideways: push, upward: turned(-90, push), oval, tall: turned(90, oval),
  forward: `${beam(14, 32, 8)}<path d="M28 32h30m-8-8 8 8-8 8M28 20h12M28 44h12"/>`,
  spot: `${beam()}${ghost(32, 32, 19)}<path d="M41 23l5-5m0 6v-6h-6"/>`, side: `<path class="faint" d="M32 8v48M8 32h48"/>${beam(41)}`, over: `<path class="faint" d="M32 8v48M8 32h48"/>${beam(32, 23)}`,
  thin: `${ghost(32, 32, 18)}<path class="beam" d="M32 14a18 18 0 0 0 0 36 9 18 0 0 0 0-36Z"/>`,
  long: `${flash("M8 40h6l3-24h30l3 24h6")}${both}`, rise: `${flash("M8 46h10l12-30h26")}<path d="M14 38 24 14m-7 3 7-3 3 7"/>`,
  wave: '<path d="M4 32c7-24 14-24 21 0s14 24 21 0 9-20 14-16"/><circle class="beam" cx="16" cy="14" r="7"/>',
  metal: `<path class="plate" d="M10 8h10v48H10z"/>${beam(30, 20, 4)}${beam(36, 32, 4)}${beam(30, 44, 4)}<path d="M45 32h14m-6-6 6 6-6 6"/>`,
  tilt: '<path class="faint" d="M4 40h56"/><path d="M8 40 54 22m-9-2 9 2-4 8"/><circle class="beam" cx="28" cy="32" r="7"/>',
  wide: `<ellipse class="beam" cx="32" cy="28" rx="18" ry="13"/>${both}`, high: turned(-90, `<ellipse class="beam" cx="32" cy="28" rx="18" ry="13"/>${both}`),
  mess: `<ellipse class="beam" cx="26" cy="32" rx="12" ry="15"/><path d="M40 22l16-10m-7 0h7v7M42 32h17m-5-5 5 5-5 5M40 42l13 11m0-7v7h-7"/>`,
  unlike: `${beam(12, 14, 5)}${beam(12, 32, 5)}${beam(12, 50, 5)}<path d="M23 14h34m-5-5 5 5-5 5M23 32h22m-5-5 5 5-5 5M23 50h12m-5-5 5 5-5 5"/>`,
  bunch: `<ellipse class="beam" cx="32" cy="28" rx="21" ry="8"/>${both}`, narrows: `<path class="beam" d="M4 14 60 27v10L4 50Z"/><path d="M14 6l18 4m-5-5 5 5-6 3M14 58l18-4m-6-3 6 3-5 5"/>`,
  spray: `<ellipse class="beam" cx="12" cy="32" rx="7" ry="10"/><path d="M24 26 56 10m-8-1 8 1-4 7M24 32h34m-6-5 6 5-6 5M24 38l32 16m-4-7 4 7-8 1"/>`, arrive: `<path d="M4 14h40M4 50h40"/><path class="faint" d="M54 8v48"/>${beam(16, 32, 5)}${beam(32, 26, 5)}${beam(47, 34, 5)}`,
  steps: '<path class="step" d="M6 28h11v10H6zM21 28h11v10H21zM36 28h11v10H36z"/><path class="faint" d="M51 28h9v10h-9z"/>', frame: `<path d="M8 20V8h12M44 8h12v12M56 44v12H44M20 56H8V44"/>${beam(32, 32, 12)}`,
};
// these show the way of the flight: turned with it (../../direction.js)
const ALONG = ["forward", "metal", "unlike", "spray", "narrows", "arrive", "steps", "tilt"];
export const sign = (name) => `<svg${ALONG.includes(name) || !DRAWN[name] ? " data-along" : ""} viewBox="0 0 64 64" aria-hidden="true">${DRAWN[name] || DRAWN.steps}</svg>`;
