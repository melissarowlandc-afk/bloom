import { formatDate, formatTime } from './dates.js';
import { photoFields, photoGallery } from './photos.js';
import { EntryValidationError } from './records.js';
import { labReading, scanLengthMm, typedComparator } from './results.js';
import { weeksFromCrl } from './size.js';
import { buttonRow, entryForm, entryMetadata, formColumns, numberInput, optionalNumber, recordFields,
  selectInput, statusLine, textBox, timeInput } from './track-ui.js';
import { button, dateInput, element, input, labelField, showFeedback } from './ui.js';

function resultDate(record, date) {
  const day = dateInput(record?.date ?? date);
  const time = timeInput(record?.time);
  return { field: formColumns(labelField('Date', day), labelField('Time', time)),
    read: () => ({ date: day.value, time: time.value || undefined }) };
}

export function resultPicker(modal, scan, lab) {
  modal.show('Add a result', buttonRow(button('Ultrasound scan', 'primary', scan),
    button('Lab result', 'secondary', lab), button('Cancel', 'secondary', modal.close)));
}

function scanLengthField(label, key, millimeters, checkRange = false) {
  const value = numberInput(millimeters, 0, undefined, 'any');
  value.inputMode = 'decimal';
  const unit = selectInput([['mm', 'mm'], ['cm', 'cm']], 'mm');
  unit.setAttribute('aria-label', `${label} unit`);
  const field = element('div', 'scan-length-field');
  const controls = element('div', 'scan-length-controls');
  controls.append(labelField(label, value), labelField('Unit', unit));
  const preview = element('p', 'entry-muted');
  preview.id = `scan-${key}-preview`;
  preview.setAttribute('role', 'status');
  const warning = element('p', 'scan-unit-warning');
  warning.id = `scan-${key}-warning`;
  value.setAttribute('aria-describedby', checkRange ? `${preview.id} ${warning.id}` : preview.id);
  const read = () => scanLengthMm(value.value, unit.value);
  function update() {
    const mm = read();
    const finite = Number.isFinite(mm);
    showFeedback(preview, finite ? `= ${mm} mm` : '');
    showFeedback(warning, checkRange && finite && weeksFromCrl(mm) === null
      ? "This is outside the range Bloom can use for Sprout's size. Check the unit." : '');
  }
  value.addEventListener('input', update);
  unit.addEventListener('change', update);
  field.append(controls, preview, warning);
  update();
  return { field, read };
}

export function scanDialog(modal, record, today, actions) {
  const data = record?.data;
  const when = resultDate(record, today);
  const place = input('text', data?.place);
  const length = scanLengthField('Length (CRL)', 'crl', data?.crlMm, true);
  const sac = scanLengthField('Sac size', 'sac', data?.sacSizeMm);
  const heartRate = numberInput(data?.heartRateBpm, 0, undefined, 'any');
  const weight = numberInput(data?.weightG, 0, undefined, 'any');
  const weeks = numberInput(data?.gestationalWeeks, 0, Number.MAX_SAFE_INTEGER);
  const days = numberInput(data?.gestationalDays, 0, 6);
  const findings = textBox(data?.findings);
  const notes = textBox(data?.notes);
  const photos = photoFields(data?.photoIds ?? [], { multiple: true, files: actions.files });
  const metadata = entryMetadata(record);
  entryForm(modal, {
    title: record ? 'Edit ultrasound' : 'Add an ultrasound', previous: record,
    formFields: [when.field, labelField('Place', place), length.field, sac.field,
      formColumns(labelField('Heart rate (bpm)', heartRate), labelField('Weight (g)', weight)),
      formColumns(labelField('Reported weeks', weeks), labelField('Reported days (0 to 6)', days)), labelField('Findings', findings),
      labelField('Notes', notes), photos.field, metadata.field],
    async commit() {
      const values = { crlMm: length.read(), sacSizeMm: sac.read(), heartRateBpm: optionalNumber(heartRate), weightG: optionalNumber(weight) };
      if (Object.values(values).some(value => value !== undefined && (!Number.isFinite(value) || value <= 0))) {
        throw new EntryValidationError('Enter positive measurements or leave those fields blank.');
      }
      const prepared = await photos.read();
      return actions.save(record, { type: 'scan', ...when.read(), ...metadata.read(), data: {
        place: place.value, ...values, gestationalWeeks: optionalNumber(weeks), gestationalDays: optionalNumber(days),
        findings: findings.value, notes: notes.value, photoIds: prepared.ids,
      } }, { photos: prepared.photos });
    },
    label: 'Save scan', remove: () => actions.remove(record), deleteLabel: 'Delete scan',
    deleteMessage: 'Delete this scan and its attached photos?',
  });
}

export function labDetailsDialog(modal, record, actions) {
  const { name, unit, comparator, referenceRange, notes, photoId } = record.data;
  const panel = element('div', 'form-stack');
  const show = () => modal.show(name, panel);
  const reading = element('p', 'lab-reading');
  reading.append(element('strong', 'entry-notes', labReading(record.data)));
  if (unit) reading.append(element('span', 'entry-notes', unit));
  if (comparator !== '=') reading.append(element('span', 'status-tag', 'Limit'));
  panel.append(element('p', 'entry-muted', formatDate(record.date)), statusLine(record), reading, recordFields([
    ['Time', record.time && formatTime(record.time)], ...(unit ? [] : [['Unit', undefined]]),
    ['Reference range', referenceRange], ['Notes', notes],
  ]));
  if (photoId) panel.append(photoGallery([photoId], actions.files, show));
  panel.append(buttonRow(button('Close', 'secondary', modal.close), button('Edit lab result', 'primary', () => actions.lab(record))));
  show();
}

export function labDialog(modal, record, today, actions) {
  const data = record?.data;
  const when = resultDate(record, today);
  const name = input('text', data?.name);
  name.required = true;
  const value = input('text', data?.value);
  value.required = true;
  const comparator = selectInput([['=', '='], ['<', '<'], ['>', '>']], data?.comparator ?? '=');
  value.addEventListener('input', () => {
    const typed = typedComparator(value.value);
    if (typed) comparator.value = typed;
  });
  const unit = input('text', data?.unit);
  const range = input('text', data?.referenceRange);
  const notes = textBox(data?.notes);
  const photo = photoFields(data?.photoId ? [data.photoId] : [], { files: actions.files });
  const metadata = entryMetadata(record);
  entryForm(modal, {
    title: record ? 'Edit lab result' : 'Add a lab result', previous: record,
    formFields: [when.field, labelField('Test name', name),
      formColumns(labelField('Comparator', comparator), labelField('Value as written', value)),
      labelField('Unit', unit), labelField('Reference range as written', range), labelField('Notes', notes), photo.field, metadata.field],
    async commit() {
      const typed = typedComparator(value.value);
      if (!name.value.trim() || !value.value.trim() || typed && !value.value.trim().slice(1).trim()) {
        throw new EntryValidationError('Enter a test name and result value.');
      }
      if (typed && typed !== comparator.value) throw new EntryValidationError('The comparator must match the one typed in the result.');
      const prepared = await photo.read();
      return actions.save(record, { type: 'lab', ...when.read(), ...metadata.read(), data: {
        name: name.value.trim(), value: value.value, comparator: comparator.value, unit: unit.value,
        referenceRange: range.value, notes: notes.value, photoId: prepared.ids[0],
      } }, { photos: prepared.photos });
    },
    label: 'Save lab result', remove: () => actions.remove(record), deleteLabel: 'Delete lab result',
    deleteMessage: 'Delete this result and any photo attached to it?',
  });
}
