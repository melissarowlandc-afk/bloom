import { clockMilliseconds } from './dates.js';
import { ROUTES } from './medicines.js';
import { EntryValidationError } from './records.js';
import { buttonRow, entryForm, entryMetadata, formColumns, numberInput, selectInput, textBox, timeInput } from './track-ui.js';
import { button, dateInput, element, input, labelField } from './ui.js';

function scheduleFields(existing) {
  const field = element('fieldset', 'form-group');
  const kind = selectInput([['daily', 'Every day'], ['interval', 'Every N days'], ['asNeeded', 'As needed']], existing?.kind ?? 'daily');
  const interval = numberInput(existing?.everyDays ?? 2, 1, Number.MAX_SAFE_INTEGER);
  const intervalLabel = labelField('Number of days', interval);
  const times = element('div', 'form-stack');
  const rows = [];

  function appendTime(value) {
    const row = element('div', 'time-row');
    const control = timeInput(value);
    const remove = button('Remove', 'secondary', () => {
      rows.splice(rows.indexOf(item), 1);
      row.remove();
      update();
      (times.querySelector('input') ?? addTime).focus();
    });
    const item = { row, control, remove };
    rows.push(item);
    row.append(labelField('Scheduled time', control), remove);
    times.append(row);
    return control;
  }

  function update() {
    const asNeeded = kind.value === 'asNeeded';
    intervalLabel.hidden = kind.value !== 'interval';
    interval.disabled = intervalLabel.hidden;
    interval.required = !interval.disabled;
    times.hidden = asNeeded;
    addTime.hidden = asNeeded;
    for (const { control, remove } of rows) {
      control.disabled = asNeeded;
      control.required = !asNeeded;
      remove.disabled = rows.length === 1 || asNeeded;
    }
  }

  const addTime = button('Add another time', 'secondary', () => {
    const control = appendTime('');
    update();
    control.focus();
  });
  (existing?.times?.length ? existing.times : ['']).forEach(appendTime);
  kind.addEventListener('change', update);
  update();
  field.append(element('legend', '', 'Schedule'), labelField('Repeat', kind), intervalLabel, times, buttonRow(addTime));
  return {
    field,
    read() {
      const value = { ...existing, kind: kind.value };
      delete value.everyDays;
      delete value.times;
      if (kind.value !== 'asNeeded') {
        value.times = rows.map(({ control }) => control.value).sort((a, b) => clockMilliseconds(a) - clockMilliseconds(b));
        if (new Set(value.times.map(clockMilliseconds)).size !== value.times.length) {
          throw new EntryValidationError('Enter a different time for each dose.');
        }
      }
      if (kind.value === 'interval') value.everyDays = interval.valueAsNumber;
      return value;
    },
  };
}

export function medicineDialog(modal, record, today, actions) {
  const data = record?.data;
  const name = input('text', data?.name);
  name.required = true;
  const dose = input('text', data?.dose);
  dose.required = true;
  const route = selectInput(Object.entries(ROUTES), data?.route ?? 'oral');
  const schedule = scheduleFields(data?.schedule);
  const start = dateInput(record?.date ?? today);
  const last = dateInput(data?.lastDay);
  last.required = false;
  const confirmed = input('checkbox');
  confirmed.checked = Boolean(data?.lastDayConfirmed);
  const checkLabel = element('label', 'question');
  checkLabel.append(confirmed, element('span', '', 'Confirmed by my care team'));
  function update() {
    last.min = start.value || '0001-01-01';
    confirmed.disabled = !last.value;
    if (!last.value) confirmed.checked = false;
  }
  start.addEventListener('change', update);
  last.addEventListener('change', update);
  update();
  const supply = selectInput([['prescribed', 'Prescribed'], ['otc', 'Over the counter']], data?.supply ?? 'prescribed');
  const state = selectInput([['active', 'Active'], ['past', 'Past']], data?.state ?? 'active');
  const notes = textBox(data?.notes);
  const metadata = entryMetadata(record);
  entryForm(modal, {
    title: record ? 'Edit medicine' : 'Add a medicine', previous: record,
    formFields: [labelField('Name', name), labelField('Dose as written', dose), labelField('How taken', route), schedule.field,
      formColumns(labelField('Start date', start), labelField('Last day (optional)', last)), checkLabel,
      formColumns(labelField('Prescribed or over the counter', supply), labelField('Medicine list', state)),
      labelField('Notes', notes), metadata.field],
    commit: () => {
      if (!name.value.trim() || !dose.value.trim()) throw new EntryValidationError('Enter the medicine name and dose.');
      return actions.save(record, { type: 'medicine', date: start.value, ...metadata.read(),
        data: { name: name.value.trim(), dose: dose.value, route: route.value, schedule: schedule.read(),
          lastDay: last.value || undefined, lastDayConfirmed: Boolean(last.value && confirmed.checked),
          state: state.value, supply: supply.value, notes: notes.value } });
    },
    label: 'Save medicine', remove: () => actions.remove(record), deleteLabel: 'Delete medicine',
    deleteMessage: 'Delete this medicine plan? Saved doses stay in history.',
  });
}

