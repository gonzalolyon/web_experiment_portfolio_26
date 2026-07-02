(function () {
  // accordion open/close
  document.querySelectorAll('.work-accordion-trigger').forEach(trigger => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.work-accordion-item');
      const isOpen = item.classList.toggle('is-open');
      trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  });

  // populate each discipline's preview tiles from projects.js (any number of projects)
  if (typeof PROJECT_CATEGORIES === 'undefined') return;

  const TITLE_TO_CAT = {
    'brand identity': 'brand-identity',
    'web & digital': 'web-digital',
    'motion & video': 'motion',
    'photography': 'photography',
    'personal': 'personal',
    'environmental': 'environmental',
  };

  document.querySelectorAll('.work-accordion-item').forEach(item => {
    const titleEl = item.querySelector('.section-title');
    const key = (titleEl ? titleEl.textContent : '').trim().toLowerCase();
    const category = TITLE_TO_CAT[key];
    const grid = item.querySelector('.work-grid');
    if (!grid) return;

    grid.innerHTML = ''; // clear the static "Project Title" placeholders

    const cat = category && PROJECT_CATEGORIES[category];
    const projects = (cat && cat.projects) || [];
    if (projects.length === 0) return; // no projects yet → leave the panel empty

    projects.slice(0, 3).forEach((p, i) => {
      const full = getProject(category, i + 1);
      const a = document.createElement('a');
      a.className = 'work-item';
      a.href = projectUrl(category, i + 1);
      a.style.background = full.bg;
      a.innerHTML =
        `<div class="work-overlay"><span class="work-label">${cat.shortLabel}</span>` +
        `<span class="work-title">${p.title}</span></div>`;
      grid.appendChild(a);
    });
  });
})();
