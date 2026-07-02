(function () {
  const params = new URLSearchParams(window.location.search);
  const category = params.get('category');
  const index = parseInt(params.get('project'), 10);
  const container = document.getElementById('project-content');
  const project = getProject(category, index);

  if (!project) {
    document.title = 'Project not found — Gonzalo Lyon Design';
    container.innerHTML = `
      <h1 class="not-found">Project not found</h1>
      <p class="meta-value">This project may have moved or the link is incorrect.</p>`;
    return;
  }

  document.title = `${project.title} — Gonzalo Lyon Design`;
  document.documentElement.style.setProperty('--accent', project.color);

  const total = getCategoryProjectCount(category);
  const prev = index > 1 ? projectUrl(category, index - 1) : null;
  const next = index < total ? projectUrl(category, index + 1) : null;

  container.innerHTML = `
    <span class="project-eyebrow">${project.categoryTitle}</span>
    <h1 class="project-title">${project.title}</h1>
    <p class="project-year">${project.year}</p>
    <div class="project-hero" style="background:${project.bg};"></div>
    <div class="project-meta-grid">
      <div>
        <span class="meta-label">Category</span>
        <span class="meta-value">${project.categoryTitle}</span>
      </div>
      <div>
        <span class="meta-label">Year</span>
        <span class="meta-value">${project.year}</span>
      </div>
      <div>
        <span class="meta-label">Role</span>
        <span class="meta-value">Art direction, design</span>
      </div>
    </div>
    <div class="project-body">
      <p>Project overview and case study content goes here. Replace this placeholder with the story, process, and outcomes for ${project.title}.</p>
      <p>Every project begins with a single point — a conversation, an idea, a constraint — and expands outward into a cohesive visual system.</p>
    </div>
    <nav class="project-nav" aria-label="Project navigation">
      ${prev ? `<a href="${prev}">&larr; Previous</a>` : '<span></span>'}
      ${next ? `<a class="next" href="${next}">Next &rarr;</a>` : ''}
    </nav>`;
})();
