const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
const storageKey = "portfolio-theme";
let preferredTheme;
try {
  preferredTheme = localStorage.getItem(storageKey);
} catch {
  // Private browsing can disable storage.
}

function applyTheme() {
  const theme = ["dark", "light"].includes(preferredTheme)
    ? preferredTheme
    : systemTheme.matches ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  document.querySelector("#theme")?.setAttribute("aria-pressed", String(theme === "dark"));
}

applyTheme();
systemTheme.addEventListener("change", applyTheme);

// A sampled wave changes shape under the pointer. At rest it is a static drawing.
function drawParticleField(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const panel = canvas.closest(".stack");
  let phase = 0;
  let target = 0;
  let frame = 0;

  function draw() {
    frame = 0;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, width, height);
    phase += (target - phase) * 0.12;
    const columns = Math.ceil(width / 8);
    for (let row = 0; row < 17; row++) {
      for (let col = 0; col < columns; col++) {
        const u = col / (columns - 1);
        const depth = row / 16;
        const x = width * (0.24 + 0.86 * u) + depth * 12;
        const crest = Math.sin(u * 7 - depth * 1.8 + phase);
        const y = height * (0.18 + depth * 0.56 + crest * 0.23 + 0.08 * Math.sin(u * 13 + phase));
        context.fillStyle = `rgba(183, 241, 158, ${u * (0.22 + depth * 0.66)})`;
        context.beginPath();
        context.arc(x, y, 0.75 + depth * 0.7, 0, 2 * Math.PI);
        context.fill();
      }
    }
    if (Math.abs(target - phase) > 0.002) schedule();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  panel.addEventListener("pointermove", (event) => {
    if (reducedMotion.matches || event.pointerType === "touch") return;
    const box = panel.getBoundingClientRect();
    target = ((event.clientX - box.left) / box.width - 0.5) * 2.4;
    schedule();
  });
  panel.addEventListener("pointerleave", () => {
    target = 0;
    schedule();
  });
  reducedMotion.addEventListener("change", () => {
    phase = target = 0;
    schedule();
  });
  new ResizeObserver(schedule).observe(canvas);
}

document.addEventListener("DOMContentLoaded", () => {
  const button = document.querySelector("#theme");
  button.hidden = false;
  applyTheme();
  button.addEventListener("click", () => {
    preferredTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(storageKey, preferredTheme);
    } catch {
      // The choice still applies to the current page.
    }
    applyTheme();
  });
  const signal = document.querySelector("#signal");
  if (signal) drawParticleField(signal);
});
