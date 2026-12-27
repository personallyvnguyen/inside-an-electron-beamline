"use strict";

// The marks at the top show only their entries; the choice is kept in the address (?show=use).
const buttons = [...document.querySelectorAll("[data-mark]")], entries = [...document.querySelectorAll("article")];

function show(mark, keep) {
  for (const b of buttons) b.setAttribute("aria-pressed", b.dataset.mark === mark);
  for (const e of entries) e.hidden = Boolean(mark) && !e.dataset.marks.split(" ").includes(mark);
  for (const s of document.querySelectorAll("main section")) {
    const own = [...s.querySelectorAll("article")], left = own.filter((e) => !e.hidden).length, li = document.querySelector(`.parts a[href="#${s.id}"]`).parentElement;
    s.hidden = li.hidden = own.length > 0 && !left;
    if (own.length) li.querySelector("span").textContent = left;
  }
  document.getElementById("none").hidden = entries.some((e) => !e.hidden);
  if (keep) {
    const u = new URL(location.href);
    if (mark) u.searchParams.set("show", mark); else u.searchParams.delete("show");
    u.hash = "";
    history.replaceState(null, "", u);
  }
}

for (const b of buttons) b.addEventListener("click", () => show(b.dataset.mark, true));

document.querySelector("main").addEventListener("click", async (e) => {
  const a = e.target.closest(".link");
  if (!a) return;
  try {
    await navigator.clipboard.writeText(a.href);
    a.textContent = "Copied";
    setTimeout(() => { a.textContent = "Link"; }, 1500);
  } catch { /* the address bar has it */ }
});

const asked = new URLSearchParams(location.search).get("show");
if (buttons.some((b) => b.dataset.mark === asked)) show(asked, false);
