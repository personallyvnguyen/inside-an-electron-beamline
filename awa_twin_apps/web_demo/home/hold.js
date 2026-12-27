"use strict";

// The first picture in the visitor's hands, from the first moment: what is done before the scene is there (hero.js) is kept
// and done as soon as it is. One finger or the left button turns; the right or middle button, Shift, or two fingers move;
// a pinch, or the wheel with Ctrl, zooms. After a press on the picture the wheel alone zooms too, until the pointer leaves,
// Esc, or a scroll on when all of the machine is in view already: then the page scrolls again.

const Hold = { it: null, on: false, turned: false, card: null, early: { az: 0, el: 0, x: 0, y: 0, f: 1 } };

(() => {
  const F = $("film"), C = $("hall"), held = new Map(), near = 0.09; // of the camera's own distance
  let far = 3.6; // so far that the whole machine is in view, further in a narrow window
  let moved = 0, gap = 0, mid = null, sliding = false, full = 0, lastWheel = 0, quiet = 0, pinch = 1, button = null;
  const lim = (x, a, b) => Math.min(b, Math.max(a, x)), scene = () => Hold.it?.scene, coarse = matchMedia("(pointer: coarse)");

  function say() {
    F.classList.toggle("held", Hold.on);
    const it = Hold.it; $("drag").textContent = !it && (Hold.on || Hold.turned) ? "The 3D machine is loading" : coarse.matches ? "Drag to turn, pinch to zoom" : document.fullscreenElement ? "The wheel zooms, Shift and drag moves" : Hold.on ? "The wheel zooms. Esc: it scrolls the page again" : "Drag to turn it, click to zoom with the wheel";
    button?.show();
  }
  function take() { if (!Hold.on) { Hold.on = true; busy(); say(); } }
  function release() { if (document.fullscreenElement) return; Hold.on = false; rest(); say(); }
  // the title and its buttons make room while the scene is handled, and come back
  function busy() { F.classList.add("busy"); clearTimeout(quiet); quiet = setTimeout(() => { if (!held.size && !Hold.card) rest(); }, 2500); }
  function rest() { clearTimeout(quiet); if (!Hold.card && !Hold.on) F.classList.remove("busy"); }

  function turn(az, el) { const s = scene(), e = Hold.early; if (s) { s.turn(az, el); s.emit("turn"); } else { e.az += az; e.el += el; } did(); }
  function slide(x, y) { const s = scene(), e = Hold.early; if (s) { s.slide(x, y); s.emit("turn"); } else { e.x += x; e.y += y; } did(); }
  // `f` below 1 comes nearer; the place at [x, y] on the picture stays where it is
  function zoom(f, x, y) {
    const s = scene(); if (!s) { Hold.early.f = lim(Hold.early.f * f, near, far); did(); return; }
    const t = s.turned; f = lim(t.d * f, near, far) / t.d;
    if (f < 1 && x !== undefined) s.slide((x - s.cssw / 2) * (f - 1), (y - s.cssh * (0.5 - s.shift)) * (f - 1));
    if (f > 1 && t.d * f > 1) for (const n of ["x", "y", "z"]) t[n] = (t[n] || 0) / f; // far away the middle is the machine's
    s.nearer(f); s.emit("turn"); did();
  }
  function did() { Hold.turned = true; F.classList.add("turned"); busy(); say(); }
  function back() { Hold.it?.back(); Hold.early = { az: 0, el: 0, x: 0, y: 0, f: 1 }; Hold.turned = false; F.classList.remove("turned"); close(); called?.close(); rest(); say(); }

  new ResizeObserver(() => { far = Math.min(7.9, 3.6 * Math.max(1, 1.4 * F.clientHeight / F.clientWidth) ** 0.7); }).observe(F);
  C.addEventListener("contextmenu", (e) => e.preventDefault());
  C.addEventListener("pointerdown", (e) => {
    if (e.button === 1) e.preventDefault(); held.set(e.pointerId, [e.clientX, e.clientY]); C.setPointerCapture(e.pointerId);
    if (held.size === 1) moved = 0; gap = 0; sliding = e.button > 0 || e.shiftKey; take(); Hold.want?.();
  });
  C.addEventListener("pointermove", (e) => {
    const p = held.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; if (held.size === 1 && moved < 4 && (moved = Math.hypot(dx, dy)) < 4) return;
    held.set(e.pointerId, [e.clientX, e.clientY]);
    if (held.size === 1) return sliding ? slide(dx, dy) : turn(-dx * 0.32, dy * 0.26);
    moved = 9; const [a, b] = [...held.values()], r = C.getBoundingClientRect(), g = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (gap) { slide(m[0] - mid[0], m[1] - mid[1]); zoom(gap / g, m[0] - r.left, m[1] - r.top); } gap = g; mid = m;
  });
  const up = (e) => { if (!held.delete(e.pointerId)) return; gap = 0; if (e.type === "pointerup" && moved < 4 && !held.size && e.button === 0) press(e); else if (!held.size && moved >= 4) busy(); };
  C.addEventListener("pointerup", up); C.addEventListener("pointercancel", up);
  // two fingers are the scene's, one that moves up or down scrolls the page
  C.addEventListener("touchstart", (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  C.addEventListener("touchmove", (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });

  F.addEventListener("wheel", (e) => {
    const always = e.ctrlKey || e.metaKey, now = performance.now(), fresh = now - lastWheel > 180; lastWheel = now; if (!always && !Hold.on) return;
    const px = e.deltaY * (e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 400 : 1), d = scene() ? scene().turned.d : Hold.early.f;
    // all is in view: this movement of the wheel ends here, the next one scrolls the page
    if (!always && px > 0 && d >= far * 0.999) { if (fresh && now - full > 180 && !document.fullscreenElement) { release(); return; } e.preventDefault(); return; }
    e.preventDefault(); Hold.want?.(); const r = C.getBoundingClientRect(); zoom(Math.exp(lim(px, -80, 80) * (always ? 0.009 : 0.0028)), e.clientX - r.left, e.clientY - r.top); if ((scene() ? scene().turned.d : Hold.early.f) >= far * 0.999) full = now;
  }, { passive: false });
  // Safari's own pinch
  F.addEventListener("gesturestart", (e) => { e.preventDefault(); pinch = 1; }); F.addEventListener("gesturechange", (e) => { e.preventDefault(); if (held.size) return; const r = C.getBoundingClientRect(); Hold.want?.(); zoom(pinch / e.scale, e.clientX - r.left, e.clientY - r.top); pinch = e.scale; });
  F.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && !held.size) { close(); release(); } });
  addEventListener("pointerdown", (e) => { if (!F.contains(e.target) && Hold.on) { close(); release(); } });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && (Hold.on || Hold.card)) { close(); release(); } });
  C.addEventListener("keydown", (e) => {
    const a = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]; if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (a) e.shiftKey ? slide(-a[0] * 8, a[1] * 9) : turn(...a); else if ("+=".includes(e.key)) zoom(0.8); else if (e.key === "-") zoom(1.25); else return; e.preventDefault(); Hold.want?.();
  });
  for (const [id, f] of [["nearer", 0.72], ["farther", 1.39]]) $(id).addEventListener("click", () => { Hold.want?.(); zoom(f); });
  // from closed to cut open; what is asked for before the scene is there is done when it comes
  const cut = $("cut"); let open = 1; cut.addEventListener("input", () => { open = Number(cut.value); Hold.want?.(); if (Hold.it) Hold.it.cut(open); busy(); });
  const whole = $("whole"); whole.hidden = !document.fullscreenEnabled;
  whole.addEventListener("click", () => { document.fullscreenElement ? document.exitFullscreen() : F.requestFullscreen().catch(() => {}); });
  document.addEventListener("fullscreenchange", () => { const on = document.fullscreenElement === F; whole.textContent = on ? "Leave full screen" : "Full screen"; if (on) { Hold.want?.(); take(); } else release(); say(); });

  // --- a part that was pressed: its name, one sentence, and the way to its controls
  const PARTS = {
    Gun: ["The gun", "A laser flash knocks the electrons out of a plate here, and an electric field pulls them away."],
    SolBF: ["The gun's two coils", "One keeps the magnetic field away from the plate, the other squeezes the young bunch together."],
    cavity: ["An accelerating cavity", "Seven copper cells full of radio waves: the wave pushes the bunch on as it comes by."],
    solenoid: ["A focusing magnet", "Current runs round in its coils, and the electrons circle and come closer together."],
    corrector: ["A steering magnet", "It pushes the whole bunch aside and leaves its shape alone."],
    quadrupole: ["A four-pole magnet", "It presses the bunch narrow one way and stretches it the other way."],
    screen: ["A glowing screen", "A crystal plate that is pushed into the beam and glows where the electrons hit it."],
  };
  function press(e) {
    const s = scene(); if (!s) return; const r = C.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, p = s.pick(x, y), was = Hold.card; close(); called?.close(); if (!p) { if (was) rest(); return; }
    const box = $("part"), [name, text] = PARTS[p.name] || PARTS[p.kind], mine = Object.keys(Runs.index.base).filter((k) => k.startsWith(`${p.name}_`)), q = new URLSearchParams();
    if (mine.length) { q.set("cards", mine.slice(0, 4).join()); q.set("hold", mine[0]); } if (p.kind === "screen") q.set("screen", p.name); else q.set("z", p.z_m.toFixed(2));
    box.querySelector("b").textContent = `${name}, ${p.name}`; box.querySelector("p").textContent = text; box.querySelector("a").href = `simulator/?${q}`; box.hidden = false; Hold.card = p; F.classList.add("busy"); place(); say();
  }
  // beside its part, also while the picture moves
  function place() {
    const s = scene(), p = Hold.card, box = $("part"); if (!s || !p) return; const at = s.project(p.z_m, 0, 0), w = box.offsetWidth, h = box.offsetHeight; if (!at) return;
    const under = at[1] + 60 + h < s.cssh - 80; box.style.transform = `translate(${Math.round(lim(at[0] - w / 2, 12, s.cssw - w - 12))}px, ${Math.round(lim(under ? at[1] + 60 : at[1] - h - 60, 70, Math.max(70, s.cssh - h - 80)))}px)`;
  }
  function close() { if (!Hold.card) return; Hold.card = null; $("part").hidden = true; busy(); }
  $("part").querySelector("button").addEventListener("click", close);

  // --- the names of all things (shared/real/names.js), in the real machine only
  let called = null, naming = false;
  const N = $("names");
  async function name(yes) {
    naming = yes; N.setAttribute("aria-pressed", String(yes)); if (yes) { Hold.want?.(); busy(); } const it = Hold.it; if (!it) return;
    if (yes && !called) {
      const { names } = await import("./real/names.js"), n = await names(it.scene, F, { root: "./", cut: (k) => { open = k; cut.value = k; it.cut(k); }, fly: (to) => { close(); it.visit(to); did(); }, free: () => [...$("hands").children, document.querySelector(".head"), ...(F.classList.contains("busy") ? [] : [F.querySelector(".say"), $("gains")])] });
      if (it !== Hold.it || called) return n.end(); called = n;
    }
    called?.show(naming); if (!naming) called?.close();
  }
  N.addEventListener("click", () => name(!naming));

  // The scene is there: what was done before is done now, in half a second
  Hold.begin = async (it) => {
    Hold.it = it; const { recenter } = await import("./recenter.js"); if (!button) { button = recenter($("hands"), { moved: () => Hold.turned, back }); $("whole").before($("hands").querySelector(".recenter")); }
    const s = it.scene, e = Hold.early, n = 30; Hold.early = { az: 0, el: 0, x: 0, y: 0, f: 1 }; s.on("frame", place); it.cut(open); say(); if (naming) name(true); if (!Hold.turned) return;
    let i = 0; const step = () => { if (Hold.it !== it) return; const a = i / n, b = ++i / n, k = b * b * (3 - 2 * b) - a * a * (3 - 2 * a); s.turn(e.az * k, e.el * k); s.slide(e.x * k, e.y * k); s.nearer(e.f ** k); s.emit("turn"); if (i < n) requestAnimationFrame(step); }; step();
  };
  Hold.end = () => { called?.end(); called = null; Hold.it = null; close(); say(); };
  say();
})();
