// The counter: this browser draws settings at random and says how many it tried, how many keep their electrons and the smallest
// spot so far. `tries(box, knobs)`: box holds [data-tries=tried|kept|best] and one button; runs only after a press and while seen
export function tries(box, knobs, root = "") {
  const at = k => box.querySelector(`[data-tries="${k}"]`), button = box.querySelector("button"), says = { go: button.textContent, stop: button.dataset.stop ?? "Stop" };
  let worker, on = false, seen = true;
  const send = () => worker?.postMessage({ on: on && seen });
  button.addEventListener("click", () => {
    on = !on; button.textContent = on ? says.stop : says.go;
    if (!worker) {
      worker = new Worker(new URL("tries.worker.js", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }) => { at("tried").textContent = data.tried.toLocaleString("en"); at("kept").textContent = data.kept.toLocaleString("en"); at("best").textContent = Number.isFinite(data.best) ? `${data.best.toPrecision(2)} mm` : "none yet"; };
      worker.onerror = () => { button.disabled = true; button.textContent = "This browser cannot compute it"; };
      worker.postMessage({ knobs, on: true });
    } else send();
  });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; send(); }).observe(box);
}
