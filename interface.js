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
  const toggle = document.querySelector("#theme");
  if (toggle) {
    toggle.setAttribute("aria-pressed", String(theme === "dark"));
    toggle.title = theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему";
  }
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
    const start = Math.max(0.27, 128 / width);
    const columns = Math.ceil(width * (1 - start) / 5.3);
    for (let row = 0; row < 25; row++) {
      const depth = row / 24;
      const weight = Math.sin(depth * Math.PI);
      for (let col = 0; col <= columns; col++) {
        const u = col / columns;
        const x = width * (start + (1 - start) * u) + depth * 14;
        const crest = Math.sin(u * 7.6 - depth * 3.2 + phase - 0.3);
        const y = height * (0.32 + depth * 0.37 + crest * 0.29 + weight * 0.09 * Math.sin(u * 9 + phase));
        const opacity = Math.min(1, u * 2.2) * (0.15 + depth * 0.8);
        context.fillStyle = `rgba(${130 + depth * 76}, 250, ${200 - depth * 84}, ${opacity})`;
        context.beginPath();
        context.arc(x, y, 0.7 + depth * 0.6, 0, 2 * Math.PI);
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
  const filters = document.querySelector(".filters");
  if (filters) initFilters(filters);
  initViewer();
});


function initFilters(container) {
  const projects = [...container.nextElementSibling.children];
  const groups = ["Все", ...new Set(projects.map(project => project.dataset.group))];
  function select(group) {
    for (const button of container.children) {
      button.setAttribute("aria-pressed", String(button.dataset.group === group));
    }
    for (const project of projects) {
      project.hidden = group !== "Все" && project.dataset.group !== group;
    }
  }
  for (const group of groups) {
    const button = document.createElement("button");
    button.dataset.group = group;
    button.textContent = group === "Все" ? "Все · " + projects.length : group;
    button.addEventListener("click", () => select(group));
    container.append(button);
  }
  select("Все");
  container.hidden = false;
  window.addEventListener("hashchange", () => {
    const project = projects.find(item => item.id && location.hash === "#" + item.id);
    if (project?.hidden) {
      select("Все");
      project.scrollIntoView();
    }
  });
  document.querySelector('.stack-list a[href="#archive-title"]').addEventListener("click", () => select("Все"));
}

// Each thumbnail is a direct file link until enhanced. Keep the same links in the viewer.
function initViewer() {
  const dialog = document.createElement("dialog");
  if (!dialog.showModal) return;
  dialog.setAttribute("aria-labelledby", "viewer-title");
  dialog.innerHTML = `
    <div class="viewer-bar">
      <strong id="viewer-title"></strong>
      <a target="_blank" rel="noopener">Оригинал</a>
      <button autofocus aria-label="Закрыть"><i class="icon x" aria-hidden="true"></i></button>
    </div>
    <div class="viewport">
      <button class="magnify" aria-label="Увеличить снимок" aria-pressed="false"><img alt=""></button>
    </div>
    <p aria-live="polite"></p>
    <div class="choices"></div>`;
  document.body.append(dialog);
  const choices = dialog.querySelector(".choices");
  const original = dialog.querySelector(".viewer-bar a");
  const image = dialog.querySelector("img");
  const zoom = dialog.querySelector(".magnify");
  const viewport = dialog.querySelector(".viewport");
  let current = 0;

  function setZoom(enabled) {
    zoom.setAttribute("aria-pressed", String(enabled));
    zoom.title = enabled ? "Уместить в окне" : "Увеличить";
    viewport.scrollTo(0, 0);
  }
  zoom.addEventListener("click", event => {
    const rect = image.getBoundingClientRect();
    const enabled = zoom.getAttribute("aria-pressed") !== "true";
    const x = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
    setZoom(enabled);
    if (enabled) {
      viewport.scrollTo(x * image.width - viewport.clientWidth / 2, y * image.height - viewport.clientHeight / 2);
    }
  });

  function select(links, index) {
    for (const link of links) link.removeAttribute("aria-current");
    links[index].setAttribute("aria-current", "true");
  }
  function show(index) {
    const links = choices.children;
    current = (index + links.length) % links.length;
    const link = links[current];
    select(links, current);
    setZoom(false);
    image.src = original.href = link.href;
    image.alt = link.dataset.description;
    dialog.querySelector("p").textContent = image.alt;
  }
  function openViewer(title, links, index) {
    choices.replaceChildren(...links.map(link => link.cloneNode(true)));
    dialog.querySelector("strong").textContent = title;
    show(index);
    dialog.showModal();
  }
  function onClick(link, action) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      action();
    });
  }
  choices.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    show([...choices.children].indexOf(link));
  });
  dialog.addEventListener("keydown", event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      show(current + (event.key === "ArrowRight" ? 1 : -1));
      if (choices.contains(document.activeElement)) choices.children[current].focus();
    }
  });
  dialog.querySelector(".viewer-bar button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });

  for (const figure of document.querySelectorAll(".showcase")) {
    const nav = [...figure.querySelectorAll(".choices a")];
    const preview = figure.querySelector(".preview");
    const title = figure.closest("article").querySelector("h3").textContent;
    const img = preview.querySelector("img");
    let active = 0;
    preview.setAttribute("aria-haspopup", "dialog");
    preview.setAttribute("aria-label", "Увеличить — " + img.alt);
    nav.forEach((link, index) => onClick(link, () => {
      select(nav, index);
      active = index;
      img.src = preview.href = link.href;
      img.alt = link.dataset.description;
      preview.setAttribute("aria-label", "Увеличить — " + img.alt);
    }));
    onClick(preview, () => openViewer(title, nav, active));
  }
  const screens = [...document.querySelectorAll(".game-screen a")];
  const nav = screens.map(screen => {
    const link = document.createElement("a");
    link.textContent = screen.closest("section").querySelector("h2").textContent;
    link.href = screen.href;
    link.dataset.description = screen.querySelector("img").alt;
    return link;
  });
  screens.forEach((screen, index) => {
    screen.setAttribute("aria-haspopup", "dialog");
    screen.insertAdjacentHTML("beforeend", '<i class="icon zoom-in" aria-hidden="true"></i>');
    onClick(screen, () => openViewer(document.querySelector("h1").textContent, nav, index));
  });
}
