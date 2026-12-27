"use strict";

// An address with an entry's name opens it. "Link" puts the entry's address in the clipboard too.
const all = document.getElementById("all"), entries = [...document.querySelectorAll("main details")];

function openNamed() {
  const e = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (!e) return;
  const d = e.querySelector(":scope > details");
  if (d) d.open = true;
  e.scrollIntoView();
}

function label() { all.textContent = entries.every((d) => d.open) ? "Close all details" : "Open all details"; }

all.hidden = false;
all.addEventListener("click", () => {
  const open = !entries.every((d) => d.open);
  for (const d of entries) d.open = open;
});
for (const d of entries) d.addEventListener("toggle", label);

document.querySelector("main").addEventListener("click", async (e) => {
  const a = e.target.closest(".link"), b = e.target.closest("[data-show]");
  if (a) {
    try {
      await navigator.clipboard.writeText(a.href);
      a.textContent = "Copied";
      setTimeout(() => { a.textContent = "Link"; }, 1500);
    } catch { /* the address bar has it */ }
  }
  if (b) {
    const f = b.closest(".figure");
    for (const x of f.querySelectorAll("[data-show]")) x.setAttribute("aria-pressed", x === b);
    for (const x of f.querySelectorAll("[data-part]")) x.hidden = x.dataset.part !== b.dataset.show;
  }
});

addEventListener("hashchange", openNamed);
openNamed();
label();
