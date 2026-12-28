"use strict";

// The menu under a group's name in the head: all its pages with one line each, taken from the list of all pages (#way).
// Pointing at a name opens it, the down arrow opens it for the keys; Esc, a press elsewhere or leaving closes it. A press
// on the name goes straight to the group's first page, where the row under the head has the others.
(() => {
  const nav = document.querySelector(".head nav"), list = document.querySelectorAll("#way nav > h2");
  if (!nav || !list.length) return;
  const box = document.createElement("div");
  let now = null, kept = false, wait = 0;
  box.id = "menu"; box.hidden = true;
  nav.parentElement.append(box);
  const parts = new Map([...list].map((h) => { const own = []; for (let e = h.nextElementSibling; e && e.tagName !== "H2"; e = e.nextElementSibling) own.push(e); return [h.textContent.trim(), own]; }));
  // Wiki is a list itself, so its name opens none
  const links = [...nav.querySelectorAll("a:not(.code)")].filter((a) => a.textContent.trim() !== "Wiki" && ((parts.get(a.textContent.trim()) || []).some((e) => e.querySelectorAll?.("li > a").length > 1) || (parts.get(a.textContent.trim()) || []).length > 1));

  function open(a) {
    clearTimeout(wait);
    if (now === a) return;
    now?.setAttribute("aria-expanded", "false");
    now = a; a.setAttribute("aria-expanded", "true");
    const many = document.createElement("div");
    let col = null;
    for (const e of parts.get(a.textContent.trim())) {
      if (e.tagName === "UL" && !e.children.length) continue;
      if (e.tagName === "H3" || !col) { col = document.createElement("div"); many.append(col); }
      const c = e.cloneNode(true); c.querySelectorAll(".own").forEach((x) => x.remove()); if (c.tagName !== "UL" || c.children.length) col.append(c);
    }
    box.replaceChildren(many);
    box.hidden = false;
    box.style.left = `${Math.max(8, Math.min(a.getBoundingClientRect().left - 18, innerWidth - box.offsetWidth - 8))}px`;
  }
  function close() { clearTimeout(wait); now?.setAttribute("aria-expanded", "false"); now = null; kept = false; box.hidden = true; }
  const later = () => { clearTimeout(wait); if (!kept) wait = setTimeout(close, 260); };

  // after a press on a name the pointer still rests there on the new page: the list waits until it has left the name
  let rests = false;
  try { rests = sessionStorage.getItem("menu-pressed") === "1"; sessionStorage.removeItem("menu-pressed"); } catch { /* a browser that keeps nothing */ }
  for (const a of nav.querySelectorAll("a:not(.code)")) a.addEventListener("click", () => { try { sessionStorage.setItem("menu-pressed", "1"); } catch { /* the same */ } close(); });
  document.addEventListener("pointermove", (e) => { if (!e.target.closest?.(".head nav a")) rests = false; }, { passive: true });
  for (const a of links) {
    a.setAttribute("aria-haspopup", "true"); a.setAttribute("aria-expanded", "false");
    a.addEventListener("pointerenter", (e) => { if (rests && a.hasAttribute("aria-current")) return; rests = false; if (e.pointerType === "mouse") { clearTimeout(wait); wait = setTimeout(() => open(a), now ? 40 : 110); } });
    a.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") later(); });
    a.addEventListener("keydown", (e) => { if (e.key === "ArrowDown") { e.preventDefault(); open(a); kept = true; box.querySelector("a")?.focus(); } });
  }
  box.addEventListener("pointerenter", () => clearTimeout(wait));
  box.addEventListener("pointerleave", later);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && now) { const a = now; close(); a.focus(); } });
  addEventListener("pointerdown", (e) => { if (now && !box.contains(e.target) && !nav.contains(e.target)) close(); }, true);
  box.addEventListener("click", (e) => { if (e.target.closest("a")) setTimeout(close, 60); });
})();

// "Share": the address of this page as it stands now (the simulator keeps its setting in it). A phone opens its own sheet,
// a computer copies the link and says so.
(() => {
  const b = document.getElementById("share"), said = document.getElementById("share-said");
  if (!b) return;
  let quiet = 0;
  const say = (t) => { said.textContent = t; said.hidden = false; clearTimeout(quiet); quiet = setTimeout(() => { said.hidden = true; }, 3200); };
  // on a phone GitHub stands in the head, and Share in the list of all pages
  document.getElementById("share-phone")?.addEventListener("click", () => { document.getElementById("way-close")?.click(); b.click(); });
  b.addEventListener("click", async () => {
    const url = Direction.shared(location.href), title = document.title;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title, url }); } catch { /* closed again */ } return; }
    try { await navigator.clipboard.writeText(url); say("Link copied. It opens exactly this."); } catch { say(url); }
  });
})();
