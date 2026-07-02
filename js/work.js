(function () {
  const lightbox = document.getElementById('lightbox');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxGrid = document.getElementById('lightbox-grid');

  const TILE_LAYOUT = [
    { col: 'col-7', ratio: '16/10' },
    { col: 'col-5', ratio: '4/5' },
    { col: 'col-4', ratio: '4/5' },
  ];

  function buildTile(category, index) {
    const project = getProject(category, index);
    if (!project) return null;
    const cat = PROJECT_CATEGORIES[category];
    const layout = TILE_LAYOUT[(index - 1) % TILE_LAYOUT.length];
    const link = document.createElement('a');
    link.className = `project-card ${layout.col}`;
    link.href = projectUrl(category, index);
    link.innerHTML = `
      <div class="project-thumb" style="aspect-ratio:${layout.ratio}; background:${project.bg};"></div>
      <span class="project-meta">${cat.shortLabel} — ${project.year}</span>
      <span class="project-name">${project.title}</span>`;
    return link;
  }

  document.querySelectorAll('.category-grid[data-category]').forEach(grid => {
    const category = grid.dataset.category;
    const count = getCategoryProjectCount(category);
    const section = grid.closest('.category-section');
    // no projects yet → hide the whole section so the page stays clean
    if (count === 0) { if (section) section.hidden = true; return; }
    // show up to 3 featured tiles (however many exist)
    const featured = Math.min(count, 3);
    for (let i = 1; i <= featured; i++) {
      const tile = buildTile(category, i);
      if (tile) grid.appendChild(tile);
    }
    // hide "View all" when there's nothing more than what's shown
    if (count <= featured) {
      const btn = section && section.querySelector('.view-all-btn');
      if (btn) btn.hidden = true;
    }
  });

  function openLightbox(category) {
    const cat = PROJECT_CATEGORIES[category];
    if (!cat) return;

    lightboxTitle.textContent = cat.title;
    lightboxGrid.innerHTML = '';

    cat.projects.forEach((project, i) => {
      const index = i + 1;
      const full = getProject(category, index);
      const link = document.createElement('a');
      link.className = 'lightbox-cell';
      link.href = projectUrl(category, index);
      link.style.background = full.bg;
      link.innerHTML = `
        <div class="work-overlay">
          <span class="work-label">${cat.shortLabel}</span>
          <span class="work-title">${project.title}</span>
        </div>`;
      lightboxGrid.appendChild(link);
    });

    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
  }

  function closeLightbox() {
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
  }

  document.querySelectorAll('.view-all-btn').forEach(btn => {
    btn.addEventListener('click', () => openLightbox(btn.dataset.category));
  });

  lightbox.querySelectorAll('[data-close]').forEach(el => {
    el.addEventListener('click', closeLightbox);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && lightbox.classList.contains('is-open')) closeLightbox();
  });
})();
