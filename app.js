const STORAGE_KEYS = {
  entries: 'lifetracker.entries',
  settings: 'lifetracker.settings',
};

const DEFAULT_CATEGORIES = ['Personal', 'Work', 'Health', 'Family', 'Study', 'Travel', 'Random'];

const sampleEntries = [
  {
    id: createId(),
    title: 'First LifeTracker memory',
    date: new Date().toISOString().slice(0, 10),
    body: 'This is a starter entry. Replace it with your real daily life blog: what you did, who you met, and the small things future-you may want to remember.',
    mood: '😊 Happy',
    category: 'Personal',
    tags: 'first-day, memory',
    wins: 'Started tracking life',
    habits: 'journaling',
    photos: [],
    createdAt: Date.now(),
  },
];

let entries = loadEntries();
let settings = loadSettings();
let selectedPhotos = [];

const entryForm = document.querySelector('#entryForm');
const settingsForm = document.querySelector('#settingsForm');
const timelineEntries = document.querySelector('#timelineEntries');
const entryTemplate = document.querySelector('#entryTemplate');
const emptyState = document.querySelector('#emptyState');
const entryDate = document.querySelector('#entryDate');
const entryCategory = document.querySelector('#entryCategory');
const filterCategory = document.querySelector('#filterCategory');
const searchInput = document.querySelector('#searchInput');
const photoInput = document.querySelector('#entryPhotos');
const photoPreview = document.querySelector('#photoPreview');

function createId() {
  return globalThis.crypto?.randomUUID?.() || `entry-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadEntries() {
  const stored = localStorage.getItem(STORAGE_KEYS.entries);
  return stored ? JSON.parse(stored) : sampleEntries;
}

function loadSettings() {
  const stored = localStorage.getItem(STORAGE_KEYS.settings);
  return stored
    ? JSON.parse(stored)
    : { trackerName: 'LifeTracker', themeColor: '#7c3aed', categories: DEFAULT_CATEGORIES };
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(entries));
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

function init() {
  entryDate.value = new Date().toISOString().slice(0, 10);
  document.querySelector('#todayDate').textContent = new Intl.DateTimeFormat('en', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  }).format(new Date());
  hydrateSettingsForm();
  applySettings();
  bindEvents();
  renderAll();
}

function bindEvents() {
  entryForm.addEventListener('submit', handleEntrySubmit);
  entryForm.addEventListener('reset', () => setTimeout(clearPhotos, 0));
  settingsForm.addEventListener('submit', handleSettingsSubmit);
  searchInput.addEventListener('input', renderTimeline);
  filterCategory.addEventListener('change', renderTimeline);
  photoInput.addEventListener('change', handlePhotoSelection);
  document.querySelector('#exportBtn').addEventListener('click', exportData);
  document.querySelector('#importFile').addEventListener('change', importData);
}

function hydrateSettingsForm() {
  document.querySelector('#trackerName').value = settings.trackerName;
  document.querySelector('#themeColor').value = settings.themeColor;
  document.querySelector('#categoryList').value = settings.categories.join(', ');
}

function applySettings() {
  document.documentElement.style.setProperty('--accent', settings.themeColor);
  document.title = `${settings.trackerName} — Daily Life Journal`;
  document.querySelector('.brand span:last-child').textContent = settings.trackerName;
  renderCategoryOptions();
}

function renderCategoryOptions() {
  const options = settings.categories.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
  entryCategory.innerHTML = options;
  filterCategory.innerHTML = '<option value="all">All categories</option>' + options;
}

async function handleEntrySubmit(event) {
  event.preventDefault();
  const form = new FormData(entryForm);
  entries.unshift({
    id: createId(),
    title: form.get('title').trim(),
    date: form.get('date'),
    body: form.get('body').trim(),
    mood: form.get('mood'),
    category: form.get('category'),
    tags: form.get('tags').trim(),
    wins: form.get('wins').trim(),
    habits: form.get('habits').trim(),
    photos: selectedPhotos,
    createdAt: Date.now(),
  });
  saveEntries();
  entryForm.reset();
  entryDate.value = new Date().toISOString().slice(0, 10);
  clearPhotos();
  renderAll();
  document.querySelector('#timeline').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function handleSettingsSubmit(event) {
  event.preventDefault();
  const categories = document.querySelector('#categoryList').value
    .split(',')
    .map(category => category.trim())
    .filter(Boolean);

  settings = {
    trackerName: document.querySelector('#trackerName').value.trim() || 'LifeTracker',
    themeColor: document.querySelector('#themeColor').value,
    categories: categories.length ? [...new Set(categories)] : DEFAULT_CATEGORIES,
  };
  saveSettings();
  applySettings();
  renderAll();
}

function handlePhotoSelection(event) {
  const files = [...event.target.files].slice(0, 6);
  Promise.all(files.map(fileToDataUrl)).then(images => {
    selectedPhotos = images;
    renderPhotoPreview();
  });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, src: reader.result });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function renderPhotoPreview() {
  photoPreview.innerHTML = selectedPhotos.map(photo => `<img src="${photo.src}" alt="${escapeHtml(photo.name)} preview" />`).join('');
}

function clearPhotos() {
  selectedPhotos = [];
  photoInput.value = '';
  photoPreview.innerHTML = '';
}

function renderAll() {
  renderStats();
  renderInsights();
  renderTimeline();
}

function renderStats() {
  document.querySelector('#totalEntries').textContent = entries.length;
  document.querySelector('#photoCount').textContent = entries.reduce((total, entry) => total + (entry.photos?.length || 0), 0);
  document.querySelector('#currentStreak').textContent = calculateStreak();
}

function calculateStreak() {
  const days = new Set(entries.map(entry => entry.date));
  let streak = 0;
  const cursor = new Date();
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function renderInsights() {
  const words = entries.reduce((total, entry) => total + entry.body.split(/\s+/).filter(Boolean).length, 0);
  const topCategory = getTopValue(entries.map(entry => entry.category)) || 'No category yet';
  const topMood = getTopValue(entries.map(entry => entry.mood)) || 'No mood yet';
  document.querySelector('#insightList').innerHTML = [
    { value: words, label: 'words saved for future you' },
    { value: topCategory, label: 'most tracked category' },
    { value: topMood, label: 'most common mood' },
  ].map(item => `<div class="insight-card"><strong>${escapeHtml(String(item.value))}</strong><span>${escapeHtml(item.label)}</span></div>`).join('');
}

function getTopValue(values) {
  const counts = values.reduce((acc, value) => {
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
}

function renderTimeline() {
  const query = searchInput.value.toLowerCase();
  const category = filterCategory.value;
  const filtered = entries
    .filter(entry => category === 'all' || entry.category === category)
    .filter(entry => [entry.title, entry.body, entry.tags, entry.wins, entry.habits, entry.mood, entry.category]
      .join(' ')
      .toLowerCase()
      .includes(query))
    .sort((a, b) => new Date(b.date) - new Date(a.date) || b.createdAt - a.createdAt);

  timelineEntries.innerHTML = '';
  filtered.forEach(entry => timelineEntries.appendChild(createEntryCard(entry)));
  emptyState.hidden = filtered.length > 0;
}

function createEntryCard(entry) {
  const node = entryTemplate.content.cloneNode(true);
  const card = node.querySelector('.entry-card');
  const date = new Date(`${entry.date}T00:00:00`);
  node.querySelector('.entry-date-block strong').textContent = date.getDate();
  node.querySelector('.entry-date-block span').textContent = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric' }).format(date);
  node.querySelector('.mood').textContent = entry.mood;
  node.querySelector('.category').textContent = entry.category;
  node.querySelector('h3').textContent = entry.title;
  node.querySelector('.entry-body').textContent = entry.body;
  node.querySelector('.wins').textContent = entry.wins || '—';
  node.querySelector('.habits').textContent = entry.habits || '—';
  node.querySelector('.tags').textContent = entry.tags || '—';
  node.querySelector('.entry-photos').innerHTML = (entry.photos || []).map(photo => `<img src="${photo.src}" alt="${escapeHtml(photo.name)}" />`).join('');
  node.querySelector('.delete-button').addEventListener('click', () => deleteEntry(entry.id));
  card.dataset.entryId = entry.id;
  return node;
}

function deleteEntry(id) {
  entries = entries.filter(entry => entry.id !== id);
  saveEntries();
  renderAll();
}

function exportData() {
  const payload = JSON.stringify({ entries, settings, exportedAt: new Date().toISOString() }, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `lifetracker-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function importData(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      entries = Array.isArray(data.entries) ? data.entries : entries;
      settings = data.settings || settings;
      saveEntries();
      saveSettings();
      hydrateSettingsForm();
      applySettings();
      renderAll();
    } catch (error) {
      alert('Could not import this file. Please choose a valid LifeTracker JSON export.');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function escapeHtml(value) {
  return value.replace(/[&<>'"]/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
  }[char]));
}

init();
