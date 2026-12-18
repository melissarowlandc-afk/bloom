import { formatDate, formatTime, shiftDate } from './dates.js';
import { icon } from './art.js';
import { PhotoError } from './photos.js';
import { EntryValidationError } from './records.js';
import { STATUSES, uncertainStatus } from './status.js';
import { EntryChangedError } from './store.js';
import { button, confirmAction, dateInput, element, feedback, input, labelField, runAction, submitButton } from './ui.js';

export const titleCase = text => text[0].toUpperCase() + text.slice(1);
export const entryDate = record => `${formatDate(record.date)}${record.time ? ` · ${formatTime(record.time)}` : ''}`;

export function recordFields(fields) {
  const list = element('dl', 'record-fields');
  for (const [name, value] of fields) {
    list.append(element('dt', '', name), element('dd', 'entry-notes', String(value ?? '') || 'Not recorded'));
  }
  return list;
}

export function trackCard(title, ...children) {
  const section = element('section', 'card track-card');
  if (title) section.append(element('h2', '', title));
  section.append(...children);
  return section;
}

export function buttonRow(...children) {
  const row = element('div', 'button-row');
  row.append(...children);
  return row;
}

export function compactRowButton(name, detail, open, status) {
  const control = button('', 'compact-row-button', open);
  const heading = element('span', 'compact-row-heading');
  const line = element('span', 'compact-row-detail');
  heading.append(element('strong', 'compact-row-name', name));
  if (status) heading.append(status);
  line.append(detail);
  control.append(heading, line);
  return control;
}

export function segments(options, current, change, label) {
  const group = element('div', 'segments');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  for (const [value, text] of options) {
    const tab = button(text, 'segment', () => change(value));
    tab.dataset.choice = value;
    tab.setAttribute('aria-pressed', String(value === current));
    group.append(tab);
  }
  return group;
}

export function dateStepper(date, today, select, label) {
  const row = element('div', 'date-stepper');
  const day = dateInput(date);
  day.max = today;
  day.addEventListener('change', () => {
    if (day.checkValidity()) select(day.value, 'date');
    else day.reportValidity();
  });
  function step(offset, name, key, symbol) {
    const next = shiftDate(date, offset);
    const control = button('', 'secondary date-step', () => select(next, key), icon(symbol));
    control.dataset.step = key;
    control.disabled = !next || next > today;
    control.setAttribute('aria-label', name);
    return control;
  }
  day.dataset.step = 'date';
  row.append(labelField(label, day), step(-1, 'Previous day', 'previous', 'left'), step(1, 'Next day', 'next', 'right'));
  return row;
}

export function selectInput(options, value = '') {
  const select = element('select');
  for (const [id, text] of options) {
    const option = element('option', '', text);
    option.value = id;
    select.append(option);
  }
  select.value = value;
  return select;
}

export function textBox(value = '') {
  const area = element('textarea');
  area.rows = 3;
  area.value = value;
  return area;
}

export function numberInput(value, min, max, step = '1') {
  const field = input('number', value ?? '');
  field.min = String(min);
  if (max !== undefined) field.max = String(max);
  field.step = step;
  return field;
}

export const optionalNumber = control => control.value === '' ? undefined : control.valueAsNumber;

export function timeInput(value) {
  const control = input('time', value);
  control.step = 'any';
  return control;
}

export function formColumns(...fields) {
  const row = element('div', 'appointment-dates');
  row.append(...fields);
  return row;
}

export function entryMetadata(record, defaultStatus = 'reported') {
  const status = selectInput(STATUSES.map(value => [value, titleCase(value)]), record?.status ?? defaultStatus);
  const source = input('text', record?.source);
  source.maxLength = 120;
  const field = element('details', 'entry-metadata');
  field.append(element('summary', '', 'More details'),
    formColumns(labelField('Entry status', status), labelField('Source (optional)', source)));
  return {
    field,
    read: () => ({ status: status.value, source: source.value.trim() || undefined }),
  };
}

export function statusLine(record, { measured = false, hidePlanned = false, showSource = true } = {}) {
  const line = element('span', 'entry-status');
  if (uncertainStatus(record.status) && !(hidePlanned && record.status === 'planned')) {
    line.append(element('span', 'status-tag', titleCase(record.status)));
  } else if (measured) line.append(element('span', 'status-tag', 'Measured'));
  if (showSource && record.source) line.append(element('span', 'entry-source', record.source));
  line.hidden = !line.childElementCount;
  return line;
}

export function saveError(fallback) {
  return cause => {
    if (cause instanceof EntryChangedError || cause instanceof EntryValidationError || cause instanceof PhotoError) return cause.message;
    if (cause?.name === 'QuotaExceededError') return 'Storage is full. Bloom couldn’t save these changes.';
    return fallback;
  };
}

export function entryForm(modal, { title, previous, formFields, commit, remove, deleteLabel, deleteMessage, cancel, alternate, label = 'Save' }) {
  const form = element('form', 'form-stack');
  const error = feedback();
  const show = () => modal.show(title, form);
  const controls = buttonRow(button('Cancel', 'secondary', cancel ?? modal.close), submitButton(label));
  const other = alternate && submitButton(alternate.label, 'secondary');
  if (other) {
    other.formNoValidate = true;
    controls.append(other);
  }
  form.append(...formFields, error, controls);
  form.addEventListener('input', () => { form.dataset.dirty = 'true'; });
  form.addEventListener('submit', event => {
    event.preventDefault();
    runAction(form, error, other && event.submitter === other ? alternate.commit : commit,
      saveError('Bloom couldn’t save this entry. Please try again.'));
  });
  if (previous && remove) {
    form.append(button(deleteLabel, 'secondary danger-text delete-appointment', () => confirmAction(modal, {
      title: `${deleteLabel}?`, message: deleteMessage, label: deleteLabel, action: remove,
      failure: saveError('Bloom couldn’t delete this entry. Please try again.'), cancel: show,
    })));
  }
  show();
}
