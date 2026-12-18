import { icon } from './art.js';
import { formatShortDate } from './dates.js';
import { CHECKED_DATE, SAFE_ENTRIES } from './safe-data.js';
import { filterSafe, LABELS } from './safe.js';
import { scene } from './screens.js';
import { button, element, input } from './ui.js';

const categories = ['All', 'Food', 'Medicine', 'Skincare', 'Activity', 'Home'];
const labelIcons = {
  'Generally OK': 'safe-ok',
  Limit: 'safe-limit',
  'Ask first': 'safe-ask',
  'Skip for now': 'safe-skip',
  Avoid: 'safe-avoid',
};
const searchLabel = 'Search food, medicine, skincare';
const checkedText = `Checked ${formatShortDate(CHECKED_DATE)}, ${CHECKED_DATE.slice(0, 4)}`;

function labelIcon(name) {
  const badge = element('span', 'safe-icon');
  badge.append(icon(name));
  return badge;
}

function labelGuide() {
  const guide = element('details', 'card safe-guide');
  const meanings = element('ul', 'safe-meanings');
  meanings.setAttribute('role', 'list');
  for (const [label, meaning] of Object.entries(LABELS)) {
    const name = labelIcons[label];
    const row = element('li', name);
    const text = element('div');
    text.append(element('strong', 'safe-label', label), element('p', '', meaning));
    row.append(labelIcon(name), text);
    meanings.append(row);
  }
  guide.append(element('summary', '', 'What the labels mean'), meanings);
  return guide;
}

function sourceDetails(entry) {
  const panel = element('div', 'safe-sources');
  panel.id = `safe-sources-${entry.id}`;
  panel.hidden = true;
  const links = element('ul');
  links.setAttribute('role', 'list');
  for (const source of entry.sources) {
    const row = element('li');
    const link = element('a', '', source.name);
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    row.append(link);
    links.append(row);
  }
  const checked = element('time', 'safe-checked', checkedText);
  checked.dateTime = CHECKED_DATE;
  panel.append(links, checked);

  const toggle = button('Source and date checked', 'safe-source-toggle', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  });
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', panel.id);
  toggle.append(icon('right'));
  return [toggle, panel];
}

function entryCard(entry) {
  const name = labelIcons[entry.label];
  const card = element('li', `card safe-entry ${name}`);
  const title = element('h2', 'safe-entry-title', `${entry.name}: `);
  title.append(element('strong', 'safe-label', entry.label));
  const text = element('div');
  text.append(title, element('p', 'safe-note', entry.note), ...sourceDetails(entry));
  card.append(labelIcon(name), text);
  return card;
}

export function safeScreen(filters) {
  const stack = element('div', 'screen-stack safe-stack');
  const search = input('search', filters.query);
  search.placeholder = searchLabel;
  const field = element('label', 'card safe-search');
  field.append(icon('search'), element('span', 'visually-hidden', searchLabel), search);

  const chips = element('div', 'safe-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Safety categories');
  for (const category of categories) {
    const chip = button(category, '', () => {
      filters.category = category;
      updateChips();
      renderResults();
    });
    chip.value = category;
    chips.append(chip);
  }

  const count = element('p', 'safe-count');
  count.setAttribute('role', 'status');
  const results = element('ul', 'safe-results');
  results.setAttribute('role', 'list');
  const empty = element('p', 'card empty-list', 'Nothing found. Ask your care team about anything not listed here.');

  function updateChips() {
    for (const chip of chips.children) chip.setAttribute('aria-pressed', String(chip.value === filters.category));
  }

  function renderResults() {
    const matches = filterSafe(SAFE_ENTRIES, filters);
    const resultText = `${matches.length} ${matches.length === 1 ? 'result' : 'results'}`;
    if (count.textContent !== resultText) count.textContent = resultText;
    results.replaceChildren(...matches.map(entryCard));
    results.hidden = matches.length === 0;
    empty.hidden = matches.length > 0;
  }

  search.addEventListener('input', () => {
    filters.query = search.value;
    renderResults();
  });

  updateChips();
  renderResults();
  stack.append(field, chips, labelGuide(), count, results, empty);
  const footer = element('p', 'safe-footer', 'A guide, not medical advice. ');
  footer.append(element('br'), "Your care team's advice comes first.");
  return [scene('Safe?'), stack, footer];
}
