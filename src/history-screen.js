import { icon } from './art.js';
import { HISTORY_SECTION, historyEmptyMessage, searchHistoryNotes } from './history.js';
import { EntryValidationError, NOTE_BODY_LIMIT, NOTE_TITLE_LIMIT } from './records.js';
import { scene } from './screens.js';
import { entryForm, statusLine, textBox } from './track-ui.js';
import { button, element, input, labelField, showFeedback } from './ui.js';

function noteRow(record, edit) {
  const row = element('li');
  const details = element('details', 'history-details');
  details.dataset.noteId = record.id;
  const content = element('div', 'history-note');
  content.append(element('p', 'entry-notes', record.data.body), statusLine(record, { showSource: false }),
    button('Edit', 'secondary', () => edit(record)));
  details.append(element('summary', '', record.data.title), content);
  row.append(details);
  return row;
}

export function historyScreen(records, query, actions) {
  const stack = element('div', 'screen-stack history-stack');
  const search = input('search', query);
  const list = element('ul', 'card compact-list history-list');
  list.setAttribute('role', 'list');
  const empty = element('p', 'card empty-list');
  empty.setAttribute('role', 'status');

  function renderNotes() {
    const matches = searchHistoryNotes(records, search.value);
    list.replaceChildren(...matches.map(record => noteRow(record, actions.note)));
    list.hidden = !matches.length;
    showFeedback(empty, matches.length ? '' : historyEmptyMessage(search.value));
  }

  search.addEventListener('input', () => {
    actions.setHistoryQuery(search.value);
    renderNotes();
  });
  stack.append(button('Add note', 'primary', () => actions.note(), icon('plus')),
    labelField('Search notes', search), list, empty);
  renderNotes();
  return [scene('My history', actions.plan, 'Back to Plan'), stack];
}

export function noteDialog(modal, record, today, actions) {
  const title = input('text', record?.data.title);
  title.required = true;
  title.maxLength = NOTE_TITLE_LIMIT;
  const body = textBox(record?.data.body);
  body.rows = 5;
  body.maxLength = NOTE_BODY_LIMIT;
  entryForm(modal, {
    title: record ? 'Edit note' : 'Add note', previous: record,
    formFields: [labelField('Title', title), labelField('Note', body)],
    commit() {
      if (!title.value.trim()) throw new EntryValidationError('Enter a title for this note.');
      return actions.save(record, { type: 'note', date: record?.date ?? today, data: {
        section: HISTORY_SECTION, title: title.value, body: body.value,
      } });
    },
    label: 'Save note', remove: () => actions.remove(record), deleteLabel: 'Delete note', deleteMessage: 'Delete this note?',
  });
}
