const projectsContent = document.querySelector("#projects-content");
const controls = document.querySelector("#project-controls");
const filters = document.querySelector("#filter-list");
const searchInput = document.querySelector("#project-search");
const scrollProgress = document.querySelector(".scroll-progress");
const state = { projects: [], category: "Wszystkie", query: "" };
const pointerSurfaces = new WeakSet();
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revealObserver = !prefersReducedMotion && "IntersectionObserver" in window
  ? new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" })
  : null;

document.documentElement.classList.add("motion-ready");

document.querySelector("#current-year").textContent = new Date().getFullYear();

let scrollFrame = 0;
function updateScrollProgress() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? window.scrollY / scrollable : 0;
    scrollProgress.style.transform = `scaleX(${progress})`;
    scrollFrame = 0;
  });
}

window.addEventListener("scroll", updateScrollProgress, { passive: true });
window.addEventListener("resize", updateScrollProgress);
updateScrollProgress();

function enablePointerEffects(root = document) {
  if (prefersReducedMotion || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  root.querySelectorAll(".hero-visual, .project-card").forEach((surface) => {
    if (pointerSurfaces.has(surface)) return;
    pointerSurfaces.add(surface);
    surface.addEventListener("pointermove", (event) => {
      const bounds = surface.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      surface.style.setProperty("--pointer-x", `${x * 100}%`);
      surface.style.setProperty("--pointer-y", `${y * 100}%`);
      if (surface.matches(".hero-visual")) {
        surface.style.setProperty("--tilt-x", `${((0.5 - y) * 5).toFixed(2)}deg`);
        surface.style.setProperty("--tilt-y", `${((x - 0.5) * 6).toFixed(2)}deg`);
      }
    }, { passive: true });
    surface.addEventListener("pointerleave", () => {
      surface.style.setProperty("--pointer-x", "50%");
      surface.style.setProperty("--pointer-y", "50%");
      if (surface.matches(".hero-visual")) {
        surface.style.setProperty("--tilt-x", "0deg");
        surface.style.setProperty("--tilt-y", "0deg");
      }
    });
  });
}

function observeRevealTargets(root = document) {
  const targets = root.querySelectorAll(".section-heading, .about-grid > *, .contact-section > .eyebrow, .contact-row, .project-card, .empty-state");
  targets.forEach((element, index) => {
    element.classList.add("reveal");
    element.style.setProperty("--reveal-delay", `${Math.min(index, 4) * 90}ms`);
    if (revealObserver) revealObserver.observe(element);
    else element.classList.add("is-visible");
  });
  enablePointerEffects(root);
}

function animateCount(element, value) {
  if (prefersReducedMotion || value === 0) {
    element.textContent = String(value).padStart(2, "0");
    return;
  }
  const duration = 850;
  let startTime;
  function frame(timestamp) {
    if (startTime === undefined) startTime = timestamp;
    const progress = Math.min((timestamp - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = String(Math.round(value * eased)).padStart(2, "0");
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

observeRevealTargets();

function safeUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function updateMetrics(categories) {
  const tools = new Set(state.projects.flatMap((project) => project.tools || []));
  animateCount(document.querySelector("#project-count"), state.projects.length);
  animateCount(document.querySelector("#category-count"), categories.length);
  animateCount(document.querySelector("#tool-count"), tools.size);
}

function renderFilters(categories) {
  const names = ["Wszystkie", ...categories.map((category) => category.name)];
  filters.innerHTML = names.map((name) =>
    `<button class="filter-button" type="button" aria-pressed="${name === state.category}" data-category="${escapeHtml(name)}">${escapeHtml(name)}</button>`
  ).join("");
  filters.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", () => {
      state.category = button.dataset.category;
      renderFilters(categories);
      renderProjects();
    });
  });
}

function projectCard(project) {
  const image = safeUrl(project.image);
  const links = Array.isArray(project.links) ? project.links.filter((link) => safeUrl(link.url)) : [];
  const tools = Array.isArray(project.tools) ? project.tools : [];
  return `
    <article class="project-card">
      <div class="project-image">
        <span class="project-category">${escapeHtml(project.category)}</span>
        <span class="project-year">${escapeHtml(project.year || "")}</span>
        ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(project.imageAlt || project.title)}" loading="lazy">` : ""}
        <span class="image-placeholder">DATA / INSIGHT</span>
      </div>
      <div class="project-body">
        <div class="project-topline"><span>${escapeHtml(project.type || "CASE STUDY")}</span>${project.featured ? '<span class="featured">✳ WYRÓŻNIONY</span>' : ""}</div>
        <h3>${escapeHtml(project.title)}</h3>
        <p>${escapeHtml(project.description)}</p>
        <div class="project-tools">${tools.map((tool) => `<span>${escapeHtml(tool)}</span>`).join("")}</div>
        ${links.length ? `<div class="project-footer">
          <div class="project-links">${links.map((link) =>
            `<a href="${escapeHtml(safeUrl(link.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label || "Zobacz")} <span>↗</span></a>`
          ).join("")}</div>
          <span class="project-arrow" aria-hidden="true">↗</span>
        </div>` : ""}
      </div>
    </article>`;
}

function renderProjects() {
  const query = state.query.trim().toLocaleLowerCase("pl");
  const visible = state.projects.filter((project) => {
    const matchesCategory = state.category === "Wszystkie" || project.category === state.category;
    const searchable = [project.title, project.description, project.category, ...(project.tools || [])]
      .join(" ").toLocaleLowerCase("pl");
    return matchesCategory && searchable.includes(query);
  });

  if (visible.length === 0) {
    projectsContent.innerHTML = `<div class="empty-state"><div class="empty-icon">✳</div><h3>${state.projects.length ? "Nie znaleziono projektów" : "Projekty wkrótce"}</h3><p>${state.projects.length ? "Zmień kategorię lub spróbuj innej frazy." : 'Pracuję nad aktualizacją portfolio. W międzyczasie zajrzyj ponownie lub napisz do mnie.'}</p></div>`;
    observeRevealTargets(projectsContent);
    return;
  }
  projectsContent.innerHTML = `<div class="project-grid">${visible.map(projectCard).join("")}</div>`;
  observeRevealTargets(projectsContent);
}

async function loadProjects() {
  try {
    const response = await fetch("./projects.json");
    if (!response.ok) throw new Error(`Nie udało się pobrać projects.json (HTTP ${response.status}).`);
    const data = await response.json();
    if (!data || !Array.isArray(data.categories)) throw new Error("Nieprawidłowy format projects.json: wymagane jest pole categories.");

    const categories = data.categories;
    for (const category of categories) {
      if (!category || typeof category.name !== "string" || !category.name.trim() || !Array.isArray(category.projects)) {
        throw new Error("Każda kategoria w projects.json musi mieć nazwę i tablicę projects.");
      }
      for (const project of category.projects) {
        if (!project || typeof project.title !== "string" || typeof project.description !== "string") {
          throw new Error(`Każdy projekt w kategorii „${category.name}” musi mieć title i description.`);
        }
        if (project.image && !safeUrl(project.image)) {
          throw new Error(`Adres obrazka projektu „${project.title}” musi być pełnym adresem HTTP lub HTTPS.`);
        }
        if (project.links !== undefined && (!Array.isArray(project.links) || project.links.some((link) =>
          !link || typeof link.label !== "string" || !safeUrl(link.url)
        ))) {
          throw new Error(`Linki projektu „${project.title}” muszą mieć etykietę i pełny adres HTTP lub HTTPS.`);
        }
      }
    }
    state.projects = categories.flatMap((category) =>
      category.projects.map((project) => ({ ...project, category: category.name })));

    updateMetrics(categories);
    if (state.projects.length) {
      controls.hidden = false;
      renderFilters(categories);
      searchInput.addEventListener("input", () => {
        state.query = searchInput.value;
        renderProjects();
      });
      document.addEventListener("keydown", (event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
          event.preventDefault();
          searchInput.focus();
        }
      });
    }
    renderProjects();
  } catch (error) {
    console.error(error);
    projectsContent.innerHTML = `<div class="empty-state error-state"><div class="empty-icon">!</div><h3>Nie udało się wczytać projektów</h3><p>${escapeHtml(error.message || "Sprawdź, czy plik projects.json istnieje i zawiera prawidłowy JSON.")}</p></div>`;
    observeRevealTargets(projectsContent);
  }
}

loadProjects();
