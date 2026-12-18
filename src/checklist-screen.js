import { checklistDaisy, icon } from './art.js';
import { CHECKLISTS } from './checklist-data.js';
import { formatShortDate } from './dates.js';
import { scene } from './screens.js';
import { saveError, segments } from './track-ui.js';
import { button, element, feedback, runAction } from './ui.js';

function progressCard({ done, total }) {
  const card = element('section', 'card checklist-progress');
  const copy = element('div', 'checklist-progress-copy');
  const text = `${done} of ${total} done`;
  const meter = element('progress', 'checklist-meter');
  meter.max = total || 1;
  meter.value = done;
  meter.setAttribute('role', 'progressbar');
  meter.setAttribute('aria-label', 'Checklist progress');
  meter.setAttribute('aria-valuemin', '0');
  meter.setAttribute('aria-valuemax', String(meter.max));
  meter.setAttribute('aria-valuenow', String(done));
  meter.setAttribute('aria-valuetext', text);
  copy.append(element('h2', '', text), meter);
  if (total && done === total) copy.append(element('p', 'checklist-complete', 'All done 🌼'));
  card.append(copy, checklistDaisy());
  return card;
}

function checklistRow(item, actions) {
  const row = element('li', 'checklist-row');
  const error = feedback();
  const box = element('span', 'checklist-box');
  if (item.done) box.append(icon('check'));
  const check = button('', 'checklist-check', () => runAction(row, error, () => actions.toggle(item),
    saveError('Bloom couldn’t update this item. Please try again.')), box);
  check.dataset.checklistCheck = item.recordId;
  check.setAttribute('aria-pressed', String(item.done));
  check.setAttribute('aria-label', `Mark ${item.title} ${item.done ? 'not done' : 'done'}`);

  const details = button('', 'checklist-row-copy', () => actions.details(item));
  details.dataset.checklistDetails = item.recordId;
  details.append(element('strong', '', item.title));
  if (item.note) details.append(element('span', 'checklist-muted', item.note));
  if (item.doneDate) {
    const date = element('time', 'checklist-muted', `Done ${formatShortDate(item.doneDate)}`);
    date.dateTime = item.doneDate;
    details.append(date);
  }
  row.append(check, details, error);
  return row;
}

function checklistGroup(group, current, actions) {
  const section = element('section', 'checklist-group');
  const title = element('h3', 'checklist-group-title', group.title);
  if (current) title.append(element('span', 'checklist-now', 'Now'));
  section.append(title);
  const items = element('ul');
  items.setAttribute('role', 'list');
  for (const item of group.items) if (!item.hidden) items.append(checklistRow(item, actions));
  if (items.childElementCount) section.append(items);
  return section;
}

function hiddenItems(items, open, actions) {
  const section = element('section', 'checklist-hidden');
  const panel = element('div', 'card checklist-hidden-panel');
  panel.id = 'checklist-hidden-items';
  panel.hidden = !open;
  const toggle = button(`Hidden items (${items.length})`, 'checklist-hidden-toggle', () => {
    const expanded = panel.hidden;
    panel.hidden = !expanded;
    toggle.setAttribute('aria-expanded', String(expanded));
    actions.setHiddenOpen(expanded);
  }, icon('right'));
  toggle.setAttribute('aria-controls', panel.id);
  toggle.setAttribute('aria-expanded', String(open));

  if (items.length) {
    const rows = element('ul');
    rows.setAttribute('role', 'list');
    for (const item of items) {
      const row = element('li', 'checklist-hidden-row');
      const error = feedback();
      const show = button('Show again', 'secondary', () => runAction(row, error, () => actions.show(item),
        saveError('Bloom couldn’t show this item. Please try again.')));
      row.append(element('span', '', item.title), show, error);
      rows.append(row);
    }
    panel.append(rows);
  } else {
    panel.append(element('p', 'checklist-muted', 'No hidden items.'));
  }
  section.append(toggle, panel);
  return section;
}

export function checklistScreen(view, selection, actions) {
  const stack = element('div', 'screen-stack checklist-stack');
  const choices = segments(CHECKLISTS.map(list => [list.id, list.title]), selection.list, actions.select, 'Checklist');
  const groups = element('div', 'card checklist-groups');
  for (const group of view.groups) groups.append(checklistGroup(group, group.id === view.currentGroup, actions));
  stack.append(choices, progressCard(view.progress), groups,
    button('Add my own', 'primary checklist-add', actions.add, icon('plus')),
    hiddenItems(view.hidden, selection.hiddenOpen, actions),
    element('p', 'checklist-footer', "A guide, not medical advice. Your care team's advice comes first."));
  return [scene('Checklists', actions.back, 'Plan'), stack];
}
