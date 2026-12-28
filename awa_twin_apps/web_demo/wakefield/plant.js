// The two tubes: the first beam's wave made in a wide tube, led to a narrow one. Argonne's tests of 2016 and 2017 can be repeated.
import * as W from "./wake.js";

// [name, nC, tubes that push, what was measured]
const TESTS = [["Repeat 2016: two steps in a row", 25, 2, "Measured at Argonne in 2016: about 80 MW, 70 MeV per metre in each tube, and 8.5 MeV became 13.4 MeV after both."], ["Repeat 2017: the strongest step", 45, 1, "Measured at Argonne in 2017: about 300 MW and 150 MeV per metre. More charge did not get through: sideways waves threw it against the wall."]];
const START = 8.5;      // MeV of the second beam as it came in 2016

export function plant({ $, el, show, calm }) {
  let steps = 2, r, t = 0, last = 0, asked = false, seen = false; const cells = {};
  for (const [k, name] of [["power", "Power of the wave"], ["push", "Push on the second beam"], ["gain", ""], ["end", ""]]) { const dt = el("dt", { textContent: name }), dd = el("dd"); cells[k] = [dt, dd]; $("plant-numbers").append(el("div", {}, dt, dd)); }
  const put = (k, x, unit, name) => { cells[k][1].replaceChildren(x, el("small", { textContent: ` ${unit}` })); if (name) cells[k][0].textContent = name; };
  for (const [name, q, n] of TESTS) $("repeat").append(el("button", { type: "button", textContent: name, onclick: () => { $("each").value = q; steps = n; tell(); } }));
  function tell() {
    const q = Number($("each").value); r = W.two(q * 1e-9); const push = r.push / 1e6, one = r.won / 1e6, i = TESTS.findIndex((x) => x[1] === q && x[2] === steps);
    $("each-now").textContent = `${q} nC`; put("power", show(r.power / 1e6), "MW"); put("push", show(push), "MeV per metre"); put("gain", show(one), "MeV", "Won in one narrow tube"); put("end", show(START + steps * one), "MeV", `${START} MeV become, after ${steps === 1 ? "one step" : "two steps"}`);
    $("repeat").querySelectorAll("button").forEach((b, j) => b.setAttribute("aria-pressed", j === i));
    $("plant-says").textContent = i >= 0 ? `${TESTS[i][3]} The power above is computed. The push is taken from the 2016 test and grows with the charge.` : "The power grows with the square of the charge, the push with the charge itself. The power is computed; the push is taken from the 2016 test, because the losses on the way were not published."; ask();
  }
  const ask = () => { if (seen && !asked) { asked = true; requestAnimationFrame((n) => { asked = false; draw(n); }); } };
  function draw(now) {
    const c = $("plant"), g = c.getContext("2d"), k = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), small = w < 700, size = Math.max(16, Math.min(24, w / 70));
    if (!calm.matches) { t = (t + Math.min(0.05, (now - last) / 1000) * 5) % 40; ask(); } else t = 19; last = now;          // [ns], 5 of them in a second
    if (c.width !== Math.round(w * k)) c.width = Math.round(w * k); if (c.height !== Math.round(h * k)) c.height = Math.round(h * k);
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); Direction.canvas(g, w, "rtl"); g.font = `600 ${size}px Barlow, sans-serif`; g.textAlign = "center";
    const { apart, bunches } = W.TWO, ink = css("--ink"), copper = css("--copper"), field = css("--push"), unit = w / steps, y1 = h * 0.27, y2 = h * 0.76, A1 = h * 0.085, A2 = h * 0.035, wall = h * 0.035, W1 = unit * (small ? 0.62 : 0.46), W2 = W1 / 3, ns = 1e9;
    // a value of the pulse at a time [ns]: it builds up over 4.6 bunches, and is stretched on its way
    const pulse = (x, rise, flat) => Math.max(0, Math.min(1, x / rise, (2 * rise + flat - x) / rise)), tube = (x, y, len, a, n, lit) => { g.fillStyle = "#040605"; g.fillRect(x, y - a - wall, len, 2 * (a + wall)); g.globalAlpha = 0.85 * lit; g.fillStyle = "#b48cff"; g.fillRect(x, y - a, len, 2 * a); g.globalAlpha = 1; g.fillStyle = copper; g.fillRect(x, y - a - wall - 6, len, 6); g.fillRect(x, y + a + wall, len, 6); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) g.fillRect(x + (len - 4) * i / n, s < 0 ? y - a - wall : y + a, 4, wall); };
    for (let s = 0; s < steps; s++) {
      // the second stage has its own train, eight bunches later, so that it meets the second beam at the right time
      const x0 = unit * s, mid = x0 + unit / 2, X1 = mid - W1 / 2, X2 = mid - W2 / 2, out = pulse(t - 3, 3, 3), into = pulse(t - 9, 5.5, 3);
      tube(X1, y1, W1, A1, 14, out); tube(X2, y2, W2, A2, 5, into);
      const px = X1 + W1 * 0.12; g.lineWidth = Math.max(8, h * 0.03); g.lineJoin = "round"; g.strokeStyle = copper; const way = () => { g.beginPath(); g.moveTo(px, y1 + A1 + wall + 6); g.lineTo(px, y2); g.lineTo(X2 - 4, y2); g.stroke(); }; way(); g.lineWidth -= 5; g.strokeStyle = "#040605"; way(); g.globalAlpha = 0.9 * Math.max(out * 0.9, into); g.strokeStyle = "#b48cff"; way(); g.globalAlpha = 1;
      // the train flies as the machine's beam, here written to the left (../direction.js), the second beam the other way; the bunches are further apart than the picture can show
      g.fillStyle = css("--glow"); for (let i = 0; i < bunches; i++) { const x = X1 + W1 * 1.25 - (t - i * apart * ns * 1.3) / 3 * W1; if (x > x0 + 4 && x < x0 + unit - 4) { g.beginPath(); g.ellipse(x, y1, Math.max(4, w / 260), A1 * 0.5, 0, 0, 7); g.fill(); } }
    }
    const bx = ((t - 14) / 9) * w; if (bx > 0 && bx < w) { g.fillStyle = css("--glow"); g.beginPath(); g.ellipse(bx, y2, 6, 4, 0, 0, 7); g.fill(); }
    g.fillStyle = ink; g.fillText(small ? "first beam, eight bunches" : `first beam: eight dense bunches, flying to the ${Direction.say("left", "right")}`, w / 2, size); g.fillText(small ? `second beam, to the ${Direction.say("right", "left")}` : `second beam: one small bunch, flying to the ${Direction.say("right", "left")}`, w / 2, h - 6);
    if (!small) { g.font = `400 ${size * 0.9}px Barlow, sans-serif`; g.fillStyle = css("--ink-2"); g.textAlign = "left"; g.fillText("a pipe leads the wave down", unit / 2 - W1 / 2 + W1 * 0.12 + 22, (y1 + y2) / 2 + 10); g.textAlign = "right"; g.fillText(`${t.toFixed(0)} billionths of a second, not to scale`, w - 6, (y1 + y2) / 2 + 10); }
  }
  $("each").addEventListener("input", tell); document.addEventListener("mode", ask); new ResizeObserver(ask).observe($("plant")); new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; ask(); }).observe($("plant")); $("each").value = 25; tell();
}
