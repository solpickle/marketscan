const lockScreen = document.querySelector('#lock-screen');
const dashboard = document.querySelector('#dashboard');
const form = document.querySelector('#unlock-form');
const input = document.querySelector('#passphrase');
const error = document.querySelector('#unlock-error');
const registryUrl = new URL('../../data/reports.json', import.meta.url);
const SESSION_KEY = 'marketscanUnlocked';
const SITE_PASSWORD = 'marketscan-demo'; // Casual deterrent only; all repository reports remain public.
let reports = [];
let openRequest = 0;
let currentFilters = { query: '', category: '', tag: '', month: '' };

function el(tag, value = '', className = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value == null ? '' : String(value);
  return node;
}

function dateLabel(value) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function sortedReports() {
  return [...reports].sort((a, b) => b.researchDate.localeCompare(a.researchDate) || a.title.localeCompare(b.title));
}

function findReport(id) { return reports.find((report) => report.id === id); }

function reportUrl(reference) {
  if (typeof reference !== 'string' || !reference.startsWith('reports/') || reference.includes('..') || !reference.endsWith('.html')) {
    throw new Error('Invalid report path.');
  }
  return new URL(`../../${reference}`, import.meta.url);
}

function lock() {
  openRequest += 1;
  document.body.classList.remove('reading-mode');
  dashboard.replaceChildren(); dashboard.hidden = true;
  lockScreen.hidden = false; input.value = ''; error.hidden = true;
  sessionStorage.removeItem(SESSION_KEY);
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  input.focus();
}

function makeFilter(label, options, selected, change) {
  const wrapper = document.createElement('label'); wrapper.className = 'filter-control';
  wrapper.append(el('span', label));
  const select = document.createElement('select'); select.setAttribute('aria-label', label);
  for (const item of options) {
    const option = el('option', item.label); option.value = item.value; option.selected = item.value === selected; select.append(option);
  }
  select.addEventListener('change', () => change(select.value)); wrapper.append(select); return wrapper;
}

function visibleReports() {
  return sortedReports().filter((report) => {
    const words = [report.title, report.description, ...(report.companies || []), ...(report.tags || [])].join(' ').toLocaleLowerCase();
    if (currentFilters.query && !words.includes(currentFilters.query.trim().toLocaleLowerCase())) return false;
    if (currentFilters.category && report.category !== currentFilters.category) return false;
    if (currentFilters.tag && !(report.tags || []).includes(currentFilters.tag)) return false;
    if (currentFilters.month && !report.researchDate.startsWith(currentFilters.month)) return false;
    return true;
  });
}

function renderList() {
  const list = dashboard.querySelector('#article-list'); const count = dashboard.querySelector('#result-count');
  list.replaceChildren(); const visible = visibleReports();
  count.textContent = `${visible.length} ${visible.length === 1 ? 'report' : 'reports'}`;
  let year = '';
  for (const report of visible) {
    const reportYear = report.researchDate.slice(0, 4);
    if (reportYear !== year) { list.append(el('h2', reportYear, 'archive-year')); year = reportYear; }
    const card = document.createElement('article'); card.className = 'card report-card';
    const copy = document.createElement('div'); const badges = document.createElement('div'); badges.className = 'report-badges';
    if (report.category) badges.append(el('span', report.category, 'report-tag'));
    for (const tag of (report.tags || []).slice(0, 3)) badges.append(el('span', tag, 'tag-chip'));
    copy.append(badges, el('h2', report.title, 'report-title'));
    if (report.description) copy.append(el('p', report.description, 'report-description'));
    const meta = document.createElement('div'); meta.className = 'report-meta';
    meta.append(el('span', `Research · ${dateLabel(report.researchDate)}`));
    if (report.publicationDate) meta.append(el('span', `Published · ${dateLabel(report.publicationDate)}`));
    if ((report.companies || []).length) meta.append(el('span', report.companies.join(' · ')));
    copy.append(meta);
    const button = el('button', 'Read report →', 'button button-quiet'); button.type = 'button'; button.addEventListener('click', () => openReport(report.id));
    card.append(copy, button); list.append(card);
  }
  if (!visible.length) list.append(el('p', 'No research matches these filters.', 'empty-state'));
}

function renderLibrary() {
  dashboard.innerHTML = `<header class="topbar"><a class="brand" href="#library" aria-label="MarketScan library"><span class="brand-mark">M</span><span>Market<span class="brand-light">Scan</span></span></a><div class="topbar-meta">RESEARCH LIBRARY</div><button class="button button-quiet" id="lock-button" type="button">Lock</button></header>
    <main class="library-main"><section class="library-intro"><div class="section-kicker">RESEARCH ARCHIVE / ${reports.length} REPORTS</div><h1>Research, kept<br><em>in context.</em></h1><p>Follow ideas across time. Search the archive by company, topic or the question that started the research.</p></section>
    <section class="library-tools" aria-label="Research archive filters"><label class="search-control"><span aria-hidden="true">⌕</span><input id="search-input" type="search" aria-label="Search research" placeholder="Search titles, companies, descriptions, tags" autocomplete="off"></label><div class="filter-row" id="filters"></div></section>
    <div class="archive-heading"><h2>Research archive</h2><span id="result-count" class="section-kicker"></span></div><section id="article-list" class="article-list" aria-live="polite"></section><p class="archive-note">Historical reports are preserved as dated snapshots.</p><section id="report-detail" class="report-detail" hidden></section></main>`;
  dashboard.querySelector('#lock-button').addEventListener('click', lock);
  const search = dashboard.querySelector('#search-input'); search.value = currentFilters.query;
  search.addEventListener('input', () => { currentFilters.query = search.value; renderList(); });
  const categories = [...new Set(reports.map((item) => item.category).filter(Boolean))].sort();
  const tags = [...new Set(reports.flatMap((item) => item.tags || []))].sort();
  const months = [...new Set(reports.map((item) => item.researchDate.slice(0, 7)))].sort().reverse();
  const monthOptions = [{ value: '', label: 'All dates' }, ...months.map((value) => ({ value, label: new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date(`${value}-01T00:00:00`)) }))];
  const filters = dashboard.querySelector('#filters');
  filters.append(
    makeFilter('Category', [{ value: '', label: 'All categories' }, ...categories.map((value) => ({ value, label: value }))], currentFilters.category, (value) => { currentFilters.category = value; renderList(); }),
    makeFilter('Tag', [{ value: '', label: 'All tags' }, ...tags.map((value) => ({ value, label: value }))], currentFilters.tag, (value) => { currentFilters.tag = value; renderList(); }),
    makeFilter('Jump to month', monthOptions, currentFilters.month, (value) => { currentFilters.month = value; renderList(); }),
  );
  renderList();
}

function openReport(id, { restoreHistory = false } = {}) {
  const report = findReport(id); if (!report) return;
  const alreadyReading = document.body.classList.contains('reading-mode');
  const request = ++openRequest;
  document.body.classList.add('reading-mode');
  if (!restoreHistory) {
    const state = { marketScanReader: true, reportId: id };
    if (alreadyReading) history.replaceState(state, '', '#reader'); else history.pushState(state, '', '#reader');
  }
  const detail = dashboard.querySelector('#report-detail'); detail.hidden = false; detail.replaceChildren();
  const toolbar = document.createElement('header'); toolbar.className = 'reader-toolbar';
  const back = el('button', '← Back to Library', 'button button-quiet'); back.type = 'button'; back.addEventListener('click', () => history.back());
  const title = el('span', report.title, 'reader-title'); title.id = 'reader-title';
  const lockButton = el('button', 'Lock', 'button button-primary'); lockButton.type = 'button';
  lockButton.setAttribute('aria-label', 'Lock MarketScan'); lockButton.addEventListener('click', lock);
  toolbar.append(back, title);
  const relatedReports = (report.relatedReportIds || []).map(findReport).filter(Boolean);
  if (relatedReports.length) {
    const related = document.createElement('details'); related.className = 'reader-related'; related.append(el('summary', 'Related reports'));
    const relatedList = document.createElement('div'); relatedList.className = 'reader-related-list';
    for (const item of relatedReports) { const button = el('button', item.title, 'related-link'); button.type = 'button'; button.addEventListener('click', () => openReport(item.id)); relatedList.append(button); }
    related.append(relatedList); toolbar.append(related);
  }
  toolbar.append(lockButton); toolbar.setAttribute('aria-labelledby', title.id); detail.append(toolbar);
  const slot = document.createElement('div'); slot.className = 'frame-slot';
  const frame = document.createElement('iframe'); frame.className = 'report-frame'; frame.title = report.title;
  frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-forms'); frame.referrerPolicy = 'no-referrer';
  frame.src = reportUrl(report.contentRef).href; slot.append(frame); detail.append(slot);
  frame.addEventListener('error', () => { if (request === openRequest) slot.replaceChildren(el('p', 'Unable to open this report.', 'error-message')); });
}

function returnToLibrary() {
  if (!document.body.classList.contains('reading-mode')) return;
  openRequest += 1; document.body.classList.remove('reading-mode');
  const detail = dashboard.querySelector('#report-detail'); if (detail) { detail.hidden = true; detail.replaceChildren(); }
}

async function unlock() {
  const response = await fetch(registryUrl);
  if (!response.ok) throw new Error('Research registry could not be loaded.');
  const registry = await response.json();
  if (registry?.version !== 1 || !Array.isArray(registry.reports)) throw new Error('Invalid research registry.');
  for (const report of registry.reports) {
    if (!report.id || !report.title || !report.researchDate || !report.contentRef) throw new Error('Incomplete report metadata.');
    reportUrl(report.contentRef);
  }
  reports = registry.reports; currentFilters = { query: '', category: '', tag: '', month: '' };
  sessionStorage.setItem(SESSION_KEY, 'yes'); lockScreen.hidden = true; dashboard.hidden = false; renderLibrary();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault(); error.hidden = true;
  if (input.value !== SITE_PASSWORD) { input.value = ''; error.hidden = false; input.focus(); return; }
  try { await unlock(); input.value = ''; }
  catch { sessionStorage.removeItem(SESSION_KEY); error.hidden = false; input.value = ''; }
});

window.addEventListener('popstate', (event) => {
  if (event.state?.marketScanReader && sessionStorage.getItem(SESSION_KEY) === 'yes') { openReport(event.state.reportId, { restoreHistory: true }); return; }
  returnToLibrary();
});

window.addEventListener('pagehide', () => {
  openRequest += 1; document.body.classList.remove('reading-mode'); dashboard.replaceChildren();
});

if (location.hash === '#reader') history.replaceState(null, '', `${location.pathname}${location.search}`);
if (sessionStorage.getItem(SESSION_KEY) === 'yes') {
  unlock().catch(() => { sessionStorage.removeItem(SESSION_KEY); lockScreen.hidden = false; dashboard.hidden = true; });
}
