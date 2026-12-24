import { draw } from "./src/canvas.js";
import { SproutError } from "./src/errors.js";
import { run } from "./src/interpreter.js";
import { toSvg } from "./src/svg.js";

const EXAMPLES = ["fern", "blossom", "meadow", "tomato"];
const GROW_MS = 1800;
const $ = (id) => document.getElementById(id);
const [source, seed, canvas, message, tabs] = ["source", "seed", "plant", "message", "examples"].map($);
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let shapes = [];
let frame = 0;

function animate() {
  cancelAnimationFrame(frame);
  if (calm.matches) return draw(canvas, shapes);
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min(1, Math.max(0, (now - start) / GROW_MS));
    draw(canvas, shapes, progress);
    if (progress < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

function say(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
}

function update({ grow = false } = {}) {
  try {
    shapes = run(source.value, { seed: Number(seed.value) || 1 });
  } catch (error) {
    if (!(error instanceof SproutError)) throw error;
    say(error.format(source.value), true); // The last good plant stays on screen.
    return;
  }
  say(`${shapes.length.toLocaleString()} parts`);
  if (grow) return animate();
  cancelAnimationFrame(frame);
  draw(canvas, shapes);
}

async function load(name) {
  const response = await fetch(`examples/${name}.sprout`);
  if (!response.ok) return say(`Could not load the ${name} example.`, true);
  source.value = await response.text();
  mark(name);
  update({ grow: true });
}

function mark(name) {
  for (const button of tabs.children) button.setAttribute("aria-pressed", String(button.dataset.name === name));
}

/** The program lives in the link itself, so sharing needs no server. */
function fromLink() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has("code")) return false;
  source.value = params.get("code");
  seed.value = params.get("seed") ?? 1;
  update({ grow: true });
  return true;
}

for (const name of EXAMPLES) {
  const button = document.createElement("button");
  button.dataset.name = name;
  button.textContent = name[0].toUpperCase() + name.slice(1);
  button.addEventListener("click", () => load(name));
  tabs.append(button);
}

let typing;
source.addEventListener("input", () => {
  mark(null);
  clearTimeout(typing);
  typing = setTimeout(() => update(), 150);
});
seed.addEventListener("input", () => update());
$("replay").addEventListener("click", animate);
$("reseed").addEventListener("click", () => {
  seed.value = 1 + Math.floor(Math.random() * 99999);
  update({ grow: true });
});
$("share").addEventListener("click", async () => {
  const link = new URL(location.href);
  link.hash = new URLSearchParams({ seed: seed.value, code: source.value });
  try {
    await navigator.clipboard.writeText(link.href);
    say("Link copied. It contains your whole program.");
  } catch {
    history.replaceState(null, "", link);
    say("Copying is blocked here, so the link is in your address bar.");
  }
});
$("download").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([toSvg(shapes)], { type: "image/svg+xml" }));
  Object.assign(document.createElement("a"), { href: url, download: "plant.svg" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
new ResizeObserver(() => draw(canvas, shapes)).observe(canvas);

if (!fromLink()) load("tomato");
