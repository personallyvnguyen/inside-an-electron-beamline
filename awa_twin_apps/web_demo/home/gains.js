// The four results of the first screen count once from before to after. The page holds the final numbers already: without this
// script, or for somebody who wants less motion, they simply stand there.
const LASTS = 1100, numbers = [...document.querySelectorAll("#gains [data-from]")];

function show(k) {
  for (const n of numbers) {
    const { from, to, digits } = n.dataset, a = Number(from), b = Number(to);
    n.textContent = (k < 1 ? a + (b - a) * (1 - (1 - k) ** 3) : b).toFixed(digits);
  }
}

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    seen.disconnect(); const begun = performance.now();
    const step = (now) => { const k = Math.min(1, Math.max(0, (now - begun) / LASTS)); show(k); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  seen.observe(document.getElementById("gains"));
}
