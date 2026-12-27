"use strict";
// The search: every typed word must be in an entry, a short one at the start of a word ("nC" is not in "bunch")
(() => {
  const box = document.getElementById("word"), count = document.getElementById("count"), all = [...document.querySelectorAll("dl > div")].map((e) => [e, e.textContent.toLowerCase()]);
  const has = (t, w) => { for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) if (w.length > 3 || !i || !/[a-z0-9]/.test(t[i - 1])) return true; return false; };
  const find = () => {
    const words = box.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
    for (const [e, t] of all) { e.hidden = !words.every((w) => has(t, w)); n += !e.hidden; }
    for (const s of document.querySelectorAll("main section")) s.hidden = !s.querySelector("dl > div:not([hidden])");
    count.textContent = !words.length ? "" : n ? `${n} of ${all.length} words` : "No word fits. Try fewer letters.";
  };
  box.addEventListener("input", find);
  box.form.addEventListener("submit", (e) => e.preventDefault());
  // a link to one word shows it even while a search hides it
  addEventListener("hashchange", () => { box.value = ""; find(); document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView(); });
  if (box.value) find();
})();
