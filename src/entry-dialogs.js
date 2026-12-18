import { AppointmentChangedError } from './store.js';
import { entryMetadata } from './track-ui.js';
import { button, confirmAction, dateInput, element, feedback, input, labelField, runAction, submitButton } from './ui.js';

function questionsField(initial) {
  const field = element('fieldset', 'questions');
  const list = element('ul', 'question-list');
  const pending = input('text');
  const questions = [];

  function append(question) {
    const item = element('li');
    const label = element('label', 'question');
    const box = input('checkbox');
    box.checked = question.done;
    label.append(box, element('span', '', question.text));
    item.append(label);
    list.append(item);
    questions.push({ question, box });
  }

  function add() {
    const text = pending.value.trim();
    if (text) append({ text, done: false });
    pending.value = '';
    pending.focus();
  }

  const row = element('div', 'new-question');
  row.append(labelField('New question', pending), button('Add question', 'secondary', add));
  pending.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      add();
    }
  });
  initial.forEach(append);
  field.append(element('legend', '', 'Questions to ask'), list, row);
  return {
    field,
    values() {
      const result = questions.map(({ question, box }) => ({ ...question, done: box.checked }));
      const text = pending.value.trim();
      if (text) result.push({ text, done: false });
      return result;
    },
  };
}

function appointmentError(fallback) {
  return cause => cause instanceof AppointmentChangedError ? cause.message : fallback;
}

export function appointmentDialog(modal, record, today, actions) {
  const form = element('form', 'form-stack');
  const heading = record ? 'Edit appointment' : 'Add appointment';
  const data = record?.data;
  const title = input('text', data?.title);
  title.required = true;
  title.addEventListener('input', () => title.setCustomValidity(''));
  const date = dateInput(record?.date ?? today);
  const time = input('time', record?.time);
  time.step = 'any';
  const place = input('text', data?.place);
  const notes = element('textarea');
  notes.rows = 3;
  notes.value = data?.notes ?? '';
  const questions = questionsField(data?.questions ?? []);
  const metadata = entryMetadata(record, 'planned');
  const dates = element('div', 'appointment-dates');
  dates.append(labelField('Date', date), labelField('Time', time));
  const controls = element('div', 'button-row');
  const error = feedback();
  controls.append(button('Cancel', 'secondary', modal.close), submitButton('Save appointment'));
  form.append(labelField('Title', title), dates, labelField('Place', place), labelField('Notes', notes), questions.field,
    metadata.field, error, controls);

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!title.value.trim()) {
      title.setCustomValidity('Enter a title.');
      title.reportValidity();
      return;
    }
    const fields = { title: title.value.trim(), date: date.value, time: time.value, place: place.value.trim(),
      notes: notes.value, questions: questions.values(), ...metadata.read() };
    runAction(form, error, () => actions.save(record, fields), appointmentError('Bloom couldn’t save the appointment. Please try again.'));
  });

  if (record) {
    const remove = button('Delete appointment', 'secondary danger-text delete-appointment', () => {
      confirmAction(modal, {
        title: 'Delete appointment?',
        message: `Delete ${record.data.title} from this device?`,
        label: 'Delete appointment',
        action: () => actions.remove(record),
        failure: appointmentError('Bloom couldn’t delete the appointment. Please try again.'),
        cancel: () => modal.show(heading, form),
      });
    });
    form.append(remove);
  }
  modal.show(heading, form);
}

export function dueDateDialog(modal, value, save) {
  const form = element('form', 'form-stack');
  const control = dateInput(value);
  const error = feedback();
  const controls = element('div', 'button-row');
  controls.append(button('Cancel', 'secondary', modal.close), submitButton('Save due date'));
  form.append(labelField('Due date', control), error, controls);
  form.addEventListener('submit', event => {
    event.preventDefault();
    runAction(form, error, () => save(control.value), 'Bloom couldn’t save the due date. Please try again.');
  });
  modal.show('Change due date', form);
}

export function eraseDialog(modal, erase) {
  const form = element('form', 'form-stack');
  const control = input('text');
  control.autocomplete = 'off';
  control.autocapitalize = 'characters';
  control.spellcheck = false;
  const submit = submitButton('Erase everything', 'primary danger');
  submit.disabled = true;
  control.addEventListener('input', () => { submit.disabled = control.value !== 'ERASE'; });
  const controls = element('div', 'button-row');
  const error = feedback();
  controls.append(button('Cancel', 'secondary', modal.close), submit);
  form.append(element('p', '', 'This deletes your settings, entries and photos from this device.'),
    labelField('Type ERASE to confirm', control), error, controls);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (control.value === 'ERASE') runAction(form, error, erase, 'Bloom couldn’t erase the data. Please try again.');
  });
  modal.show('Erase everything?', form);
}
