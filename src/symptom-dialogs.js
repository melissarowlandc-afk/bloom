import { symptomOptions } from './checkins.js';
import { EntryValidationError, phoneNumber } from './records.js';
import { buttonRow, entryForm, entryMetadata, formColumns, numberInput, optionalNumber, saveError, selectInput,
  statusLine, textBox, timeInput } from './track-ui.js';
import { button, dateInput, element, feedback, input, labelField, runAction, showFeedback, submitButton } from './ui.js';

export const SYMPTOM_SIDES = [
  ['', 'Not recorded'], ['left', 'Left'], ['right', 'Right'], ['both', 'Both'], ['notApplicable', 'Not applicable'],
];
export const BLEEDING = [
  ['notRecorded', 'Not recorded'], ['none', 'None'], ['spotting', 'Spotting'], ['light', 'Light'], ['heavy', 'Heavy'],
];

export function symptomDialog(modal, record, date, actions) {
  const data = record?.data;
  const day = dateInput(record?.date ?? date);
  const time = timeInput(record?.time);
  const name = input('text', data?.name);
  name.required = true;
  const side = selectInput(SYMPTOM_SIDES, data?.side);
  const strength = numberInput(data?.strength, 0, 10);
  const duration = input('text', data?.duration);
  const trigger = input('text', data?.trigger);
  const bleeding = selectInput(BLEEDING, data?.bleeding ?? 'notRecorded');
  const action = input('text', data?.action);
  const notes = textBox(data?.notes);
  const metadata = entryMetadata(record);

  entryForm(modal, {
    title: record ? 'Edit symptom' : 'Log something specific', previous: record,
    formFields: [labelField('What happened?', name), formColumns(labelField('Date', day), labelField('Time', time)),
      formColumns(labelField('Side', side), labelField('Strength (0 to 10)', strength)), labelField('How long?', duration),
      labelField('What set it off?', trigger), labelField('Bleeding', bleeding), labelField('What I did', action),
      labelField('Notes', notes), metadata.field],
    commit: () => {
      if (!name.value.trim()) throw new EntryValidationError('Enter what happened.');
      return actions.save(record, { type: 'symptom', date: day.value, time: time.value || undefined, ...metadata.read(),
        data: { name: name.value.trim(), side: side.value || undefined, strength: optionalNumber(strength),
          duration: duration.value, trigger: trigger.value, bleeding: bleeding.value, action: action.value, notes: notes.value } });
    },
    label: 'Save symptom', remove: () => actions.remove(record), deleteLabel: 'Delete symptom',
    deleteMessage: 'Delete this symptom entry from this device?',
  });
}

export function symptomPreferencesDialog(modal, preferences, save) {
  const form = element('form', 'form-stack');
  const options = symptomOptions(preferences);
  const custom = [...(preferences?.custom ?? [])];
  const list = element('ul', 'symptom-preferences');
  const name = input('text');
  name.maxLength = 80;
  const checkboxes = new Map();
  const error = feedback();

  function append(option) {
    const row = element('li');
    const label = element('label', 'question');
    const box = input('checkbox');
    box.checked = !option.hidden;
    checkboxes.set(option.id, box);
    label.append(box, element('span', '', option.name));
    row.append(label);
    list.append(row);
  }

  function add() {
    const text = name.value.trim();
    if (!text) return;
    if (options.some(option => option.name.toLowerCase() === text.toLowerCase())) {
      throw new EntryValidationError('This symptom is already in the list.');
    }
    const option = { id: `custom-${crypto.randomUUID()}`, name: text };
    custom.push(option);
    options.push(option);
    append(option);
    name.value = '';
  }

  const addButton = button('Add', 'secondary', () => {
    showFeedback(error, '');
    try { add(); } catch (cause) { showFeedback(error, cause.message); }
    name.focus();
  });
  const newRow = element('div', 'new-question');
  newRow.append(labelField('Add your own symptom', name), addButton);
  name.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      addButton.click();
    }
  });
  options.forEach(append);
  form.append(element('p', 'entry-muted', 'Uncheck a symptom to hide it from daily check-ins.'), list, newRow, error,
    buttonRow(button('Cancel', 'secondary', modal.close), submitButton('Save symptom list')));
  form.addEventListener('submit', event => {
    event.preventDefault();
    try { add(); } catch (cause) { showFeedback(error, cause.message); return; }
    runAction(form, error, () => {
      const hidden = [...(preferences?.hidden ?? []).filter(id => !checkboxes.has(id)),
        ...[...checkboxes].filter(([, box]) => !box.checked).map(([id]) => id)];
      return save({ ...preferences, custom, hidden });
    }, saveError('Bloom couldn’t save your symptom list.'));
  });
  modal.show('Manage symptoms', form);
}

export function contactsDialog(modal, records, edit) {
  const panel = element('div', 'form-stack');
  const contacts = records.filter(record => record.type === 'contact').sort((a, b) => a.data.name.localeCompare(b.data.name));
  if (!contacts.length) panel.append(element('p', 'entry-muted', 'No care contacts saved yet.'));
  for (const contact of contacts) {
    const { name, role, phone, notes } = contact.data;
    const card = element('div', 'contact-card');
    card.append(element('h3', '', name), statusLine(contact));
    if (role) card.append(element('p', '', role));
    if (notes) card.append(element('p', 'entry-notes', notes));
    const call = element('a', 'primary', `Call ${phone}`);
    call.href = `tel:${phoneNumber(phone)}`;
    card.append(buttonRow(call, button('Edit contact', 'secondary', () => edit(contact))));
    panel.append(card);
  }
  panel.append(buttonRow(button('Add contact', 'primary', () => edit()), button('Close', 'secondary', modal.close)));
  modal.show('My contacts', panel);
}

export function contactDialog(modal, record, today, actions) {
  const data = record?.data;
  const name = input('text', data?.name);
  name.required = true;
  const role = input('text', data?.role);
  const phone = input('tel', data?.phone);
  phone.required = true;
  const notes = textBox(data?.notes);
  const metadata = entryMetadata(record);
  entryForm(modal, {
    title: record ? 'Edit contact' : 'Add contact', previous: record, cancel: actions.back,
    formFields: [labelField('Name', name), labelField('Role', role), labelField('Phone', phone), labelField('Notes', notes), metadata.field],
    commit: () => {
      if (!name.value.trim()) throw new EntryValidationError('Enter a contact name.');
      if (!phoneNumber(phone.value)) throw new EntryValidationError('Enter a phone number with digits.');
      return actions.save(record, { type: 'contact', date: record?.date ?? today, ...metadata.read(),
        data: { name: name.value.trim(), role: role.value, phone: phone.value.trim(), notes: notes.value } });
    },
    label: 'Save contact', remove: () => actions.remove(record), deleteLabel: 'Delete contact',
    deleteMessage: 'Delete this contact from this device?',
  });
}
