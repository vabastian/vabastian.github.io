const projectsContent = document.querySelector("#projects-content");
const controls = document.querySelector("#project-controls");
const filters = document.querySelector("#filter-list");
const searchInput = document.querySelector("#project-search");
const state = { projects: [], category: "Wszystkie", query: "" };

document.querySelector("#current-year").textContent = new Date().getFullYear();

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
  document.querySelector("#project-count").textContent = String(state.projects.length).padStart(2, "0");
  document.querySelector("#category-count").textContent = String(categories.length).padStart(2, "0");
  document.querySelector("#tool-count").textContent = String(tools.size).padStart(2, "0");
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
        <div class="project-footer">
          <div class="project-links">${links.map((link) =>
            `<a href="${escapeHtml(safeUrl(link.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label || "Zobacz")} <span>↗</span></a>`
          ).join("")}</div>
          <span class="project-arrow" aria-hidden="true">↗</span>
        </div>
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
    return;
  }
  projectsContent.innerHTML = `<div class="project-grid">${visible.map(projectCard).join("")}</div>`;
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
  }
}

loadProjects();
