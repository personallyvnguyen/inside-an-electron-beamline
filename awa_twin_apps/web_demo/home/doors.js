// The picture doors of the front page: each is a link with a short film of what is behind it (door-*.webm, .mp4; made from the
// site's own pages). Until a door is in view only its still is there; its film is fetched then, plays while it is seen, and
// stands when the visitor wants no motion or pressed Pause. Then pointing at a door plays it, but not against the system's wish.
// The first door, the simulator, is no film but works by itself: doors-demo.js.
const doors = [...document.querySelectorAll(".door:not(.demo)")], calm = matchMedia("(prefers-reduced-motion: reduce)");
const FILMS = "", seen = new Set(), hall = document.getElementById("film"), stands = () => hall.classList.contains("stands");

function load(door) {
  const film = door.querySelector("video"), name = `door-${door.dataset.film}-${document.documentElement.dataset.mode}`;
  if (film.dataset.name === name) return film;
  film.dataset.name = name; film.classList.remove("on");
  film.replaceChildren(...[["webm", 'video/webm; codecs="av01.0.05M.08"'], ["mp4", "video/mp4"]].map(([end, type]) => Object.assign(document.createElement("source"), { src: `${FILMS}${name}.${end}`, type })));
  film.load(); return film;
}
function play(door, pointed) {
  const film = door.querySelector("video");
  if (calm.matches || (!pointed && (!seen.has(door) || stands() || navigator.connection?.saveData))) film.pause();
  else load(door).play().catch(() => {});
}
const all = () => doors.forEach((door) => play(door));

const near = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { e.target.classList.add("near"); near.unobserve(e.target); } }, { rootMargin: "600px" });
const view = new IntersectionObserver((list) => { for (const e of list) { e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); play(e.target); } }, { threshold: 0.35 });
for (const door of doors) {
  near.observe(door); view.observe(door);
  door.querySelector("video").addEventListener("playing", (e) => e.target.classList.add("on"));
  door.addEventListener("pointerenter", () => play(door, true)); door.addEventListener("pointerleave", () => play(door));
}
document.addEventListener("mode", all); calm.addEventListener("change", all);
new MutationObserver(all).observe(hall, { attributeFilter: ["class"] });
