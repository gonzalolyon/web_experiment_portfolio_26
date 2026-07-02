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
      { title: 'Project Title', year: '2024' },
      { title: 'Meridian Studio', year: '2023' },
      { title: 'North & Co.', year: '2024' },
      { title: 'Project 4', year: '2023' },
      { title: 'Project 5', year: '2024' },
      { title: 'Project 6', year: '2022' },
      { title: 'Project 7', year: '2024' },
      { title: 'Project 8', year: '2023' },
      { title: 'Project 9', year: '2021' },
    ],
  },
  'web-digital': {
    title: 'Web & Digital',
    shortLabel: 'Web Design',
    color: '#3AABB0',
    projects: [
      { title: 'Project Title', year: '2024' },
      { title: 'Solstice Platform', year: '2024' },
      { title: 'Studio Archive', year: '2023' },
      { title: 'Project 4', year: '2024' },
      { title: 'Project 5', year: '2023' },
      { title: 'Project 6', year: '2022' },
      { title: 'Project 7', year: '2024' },
      { title: 'Project 8', year: '2023' },
      { title: 'Project 9', year: '2021' },
    ],
  },
  motion: {
    title: 'Motion & Video',
    shortLabel: 'Motion & Video',
    color: '#8B5FAF',
    projects: [
      { title: 'Bloom Campaign', year: '2023' },
      { title: 'Project 2', year: '2024' },
      { title: 'Project 3', year: '2023' },
      { title: 'Project 4', year: '2024' },
      { title: 'Project 5', year: '2022' },
      { title: 'Project 6', year: '2024' },
      { title: 'Project 7', year: '2023' },
      { title: 'Project 8', year: '2021' },
      { title: 'Project 9', year: '2024' },
    ],
  },
  photography: {
    title: 'Photography',
    shortLabel: 'Photography',
    color: '#4A82C4',
    projects: [
      { title: 'Project 1', year: '2024' },
      { title: 'Project 2', year: '2023' },
      { title: 'Project 3', year: '2024' },
      { title: 'Project 4', year: '2022' },
      { title: 'Project 5', year: '2024' },
      { title: 'Project 6', year: '2023' },
      { title: 'Project 7', year: '2021' },
      { title: 'Project 8', year: '2024' },
      { title: 'Project 9', year: '2023' },
    ],
  },
  personal: {
    title: 'Personal',
    shortLabel: 'Personal',
    color: '#C4A832',
    projects: [
      { title: 'Project 1', year: '2024' },
      { title: 'Project 2', year: '2023' },
      { title: 'Project 3', year: '2022' },
      { title: 'Project 4', year: '2024' },
      { title: 'Project 5', year: '2023' },
      { title: 'Project 6', year: '2021' },
      { title: 'Project 7', year: '2024' },
      { title: 'Project 8', year: '2023' },
      { title: 'Project 9', year: '2022' },
    ],
  },
  environmental: {
    title: 'Environmental',
    shortLabel: 'Environmental',
    color: '#4A9E6A',
    projects: [
      { title: 'Project Title', year: '2024' },
      { title: 'The Threshold Gallery', year: '2024' },
      { title: 'Project 3', year: '2023' },
      { title: 'Project 4', year: '2024' },
      { title: 'Project 5', year: '2022' },
      { title: 'Project 6', year: '2023' },
      { title: 'Project 7', year: '2024' },
      { title: 'Project 8', year: '2021' },
      { title: 'Project 9', year: '2023' },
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
