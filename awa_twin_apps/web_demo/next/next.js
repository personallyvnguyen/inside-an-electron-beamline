"use strict";

// The questions for one kind of reader; the line of the machine shows the same ones
for (const b of document.querySelectorAll(".pick button")) b.addEventListener("click", () => {
  for (const x of document.querySelectorAll(".pick button")) x.setAttribute("aria-pressed", x === b);
  for (const q of document.querySelectorAll(".asks > li")) { q.hidden = !!b.dataset.who && !q.dataset.who.split(" ").includes(b.dataset.who); document.querySelector(`.along a[href="#${q.id}"]`).classList.toggle("away", q.hidden); }
});
// A question that is hidden shows again when its number is pressed
document.querySelector(".along").addEventListener("click", (ev) => { const a = ev.target.closest("a.away"); if (a) document.querySelector('.pick button[data-who=""]').click(); });
