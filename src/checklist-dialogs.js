import { CHECKLIST_CHECKED_DATE, CHECKLISTS } from './checklist-data.js';
import { formatShortDate } from './dates.js';
import { CHECKLIST_TITLE_LIMIT, EntryValidationError } from './records.js';
import { buttonRow, entryForm, saveError, selectInput } from './track-ui.js';
import { button, element, feedback, input, labelField, runAction } from './ui.js';

function sourceList(sources) {
  const section = element('section', 'checklist-sources');
  const links = element('ul');
  links.setAttribute('role', 'list');
  for (const { name, url } of sources) {
    const row = element('li');
    const link = element('a', '', name);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    row.append(link);
    links.append(row);
  }
  section.append(element('h3', '', 'Sources'), links);
  return section;
}

export function checklistDetailsDialog(modal, item, hide) {
  const panel = element('div', 'form-stack');
  const error = feedback();
  const checked = element('time', 'checklist-muted',
    `Checked ${formatShortDate(CHECKLIST_CHECKED_DATE)}, ${CHECKLIST_CHECKED_DATE.slice(0, 4)}`);
  checked.dateTime = CHECKLIST_CHECKED_DATE;
  panel.append(element('p', '', item.note));
  if (item.sources.length) panel.append(sourceList(item.sources));
  panel.append(checked, error, buttonRow(
    button('Close', 'secondary', modal.close),
    button('Hide this item', 'secondary', () => runAction(panel, error, hide,
      saveError('Bloom couldn’t hide this item. Please try again.'))),
  ));
  modal.show(item.title, panel);
}

export function ownItemDialog(modal, previous, list, actions) {
  const title = input('text', previous?.data.title);
  title.required = true;
  title.maxLength = CHECKLIST_TITLE_LIMIT;
  const chooseList = selectInput(CHECKLISTS.map(entry => [entry.id, entry.title]), list);
  const formFields = [labelField('What to do', title)];
  if (!previous) formFields.push(labelField('Checklist', chooseList));
  entryForm(modal, {
    title: previous ? 'Edit my item' : 'Add my own', previous, formFields,
    commit() {
      if (!title.value.trim()) throw new EntryValidationError('Enter what to do.');
      return actions.saveOwn(previous, previous?.data.list ?? chooseList.value, title.value);
    },
    remove: () => actions.removeOwn(previous), deleteLabel: 'Delete', deleteMessage: 'Delete this checklist item?',
  });
}
