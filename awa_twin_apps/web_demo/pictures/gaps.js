// Step 5: what the project's report says is still off (reports/calibration/report.html, 18 December 2026).
import { $, C, spot, stage, word } from "./draw.js";

const MISS = [["First screen", 0.97], ["Second", 0.43], ["Third", 0.64], ["Fourth", 0.54], ["Fifth", 0.9]];

// Seconds for one try, from and to; the scale goes from 0.5 ms to 100 s in powers of ten
const SPEED = [["RF-Track", 20, 70, "20 to 70 seconds"], ["The project's shortcut", 10, 10, "10 seconds"], ["Pocketbeam", 0.2, 0.2, "0.2 seconds"], ["A learned copy", 0.0007, 0.0007, "less than a thousandth of a second"]];
const along = (s) => 100 * Math.log10(s / 0.0005) / Math.log10(100 / 0.0005);

export function gaps() {
  $("speed").innerHTML = SPEED.map(([n, a, b, says]) => `<li><span>${n}</span><i><u style="width:${along(b)}%"></u>${b > a ? `<u class="least" style="width:${along(a)}%"></u>` : ""}</i><b>${says}</b></li>`).join("");
  stage($("waist"), (c, w, h) => {
    const k = Math.min(h / 9, w / 14), y = 0.45 * h; spot(c, 0.28 * w, y, 1.2 * k, 1); spot(c, 0.72 * w, y, 0.4 * k, 1);
    word(c, "photographed", 0.28 * w, h - 12, C.ink, "center", w); word(c, "simulated", 0.72 * w, h - 12, C.ink, "center", w);
    c.fillStyle = C.ink; c.fillRect(w / 2 - k, h - 32, 2 * k, 2); word(c, "2 mm", w / 2, h - 38, C.ink, "center", w);
  }, false);
  $("miss").innerHTML = MISS.map(([n, v]) => `<li><span>${n}</span><i style="--v:${v}"></i><b>${v.toFixed(2)} mm</b></li>`).join("");
}
