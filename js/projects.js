const THUMB_COLORS = [
  '#e5e1db', '#d8e1dc', '#ddd8e3', '#e3ddd8', '#d8dde3', '#dbe3d8',
  '#e5e1db', '#d8e1dc', '#ddd8e3',
];

const PROJECT_CATEGORIES = {
  'brand-identity': {
    title: 'Brand Identity',
    shortLabel: 'Brand Identity',
    color: '#E8854A',
    projects: [
      { title: "Ecosuelo Roots", year: "", bg: "url('img/projects/ecosuelo-roots.jpg') center/cover" },
      { title: "Kook Boards", year: "", bg: "#e9e5df url('img/projects/kook-boards.svg') center/contain no-repeat" },
    ],
  },
  'web-digital': {
    title: 'Web & Digital',
    shortLabel: 'Web Design',
    color: '#3AABB0',
    projects: [
    ],
  },
  'motion': {
    title: 'Motion & Video',
    shortLabel: 'Motion & Video',
    color: '#8B5FAF',
    projects: [
    ],
  },
  'photography': {
    title: 'Photography',
    shortLabel: 'Photography',
    color: '#4A82C4',
    projects: [
    ],
  },
  'personal': {
    title: 'Personal',
    shortLabel: 'Personal',
    color: '#C4A832',
    projects: [
    ],
  },
  'environmental': {
    title: 'Environmental',
    shortLabel: 'Environmental',
    color: '#4A9E6A',
    projects: [
    ],
  },
};

function getProjectThumbColor(index) {
  return THUMB_COLORS[(index - 1) % THUMB_COLORS.length];
}

function projectUrl(category, index) {
  return `project.html?category=${encodeURIComponent(category)}&project=${index}`;
}

function getProject(category, index) {
  const cat = PROJECT_CATEGORIES[category];
  if (!cat) return null;
  const project = cat.projects[index - 1];
  if (!project) return null;
  return { ...project, bg: project.bg || getProjectThumbColor(index), category, index, categoryTitle: cat.title, categoryLabel: cat.shortLabel, color: cat.color };
}

function getCategoryProjectCount(category) {
  return PROJECT_CATEGORIES[category]?.projects.length || 0;
}
