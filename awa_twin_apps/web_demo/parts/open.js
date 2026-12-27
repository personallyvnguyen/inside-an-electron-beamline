"use strict";

// One piece at a time (../shared/sheets.js). On a phone the row of all pieces is a list behind one button.
{
  const button = document.getElementById("all-pieces"), list = document.getElementById("pieces");
  const unfold = (open) => {
    list.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
  };
  button.addEventListener("click", () => unfold(!list.classList.contains("open")));
  addEventListener("keydown", (e) => { if (e.key === "Escape") unfold(false); });
  // the piece one is at, chosen again, also closes the list
  list.addEventListener("click", (e) => { if (e.target.closest("a")) unfold(false); });
  Views.open({
    show(view) {
      unfold(false);
      button.textContent = `${Views.all.indexOf(view) + 1} of ${Views.all.length}: ${view.dataset.sheet}`;
      document.title = `${view.dataset.sheet}: the machine, piece by piece`;
    },
  });
}
