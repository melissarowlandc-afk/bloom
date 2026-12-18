import { formatDate, formatTime, localDate, localTime } from './dates.js';
import { injectionSide, lastTaken, REACTIONS, scheduledDose } from './medicines.js';
import { photoFields, photoGallery } from './photos.js';
import { buttonRow, compactRowButton, entryDate, entryForm, entryMetadata, formColumns, saveError, selectInput,
  statusLine, textBox, timeInput, titleCase } from './track-ui.js';
import { button, dateInput, element, feedback, input, labelField, runAction } from './ui.js';

const SIDE_CHOICES = [['', 'Not recorded'], ['left', 'Left'], ['right', 'Right']];

function takenFields(now, actual, slot) {
  const today = localDate(now);
  const previousDay = slot && slot.date < today;
  const day = dateInput(actual?.takenDate ?? (previousDay ? slot.date : today));
  day.max = today;
  const time = timeInput(actual?.takenTime ?? (previousDay ? slot.time : localTime(now)));
  time.required = true;
  return { day, time, field: formColumns(labelField('Taken date', day), labelField('Taken time', time)) };
}

function lastTakenText(dose) {
  return dose ? `Last taken ${formatDate(dose.data.takenDate)} · ${formatTime(dose.data.takenTime)}` : 'No doses recorded yet.';
}

export function asNeededPicker(modal, medicines, doses, open) {
  const panel = element('div', 'form-stack');
  const list = element('ul', 'compact-list');
  for (const medicine of medicines) {
    const item = element('li');
    const recent = lastTaken(doses, medicine.id);
    item.append(compactRowButton(medicine.data.name, lastTakenText(recent), () => open(medicine),
      recent && statusLine(recent, { showSource: false })));
    list.append(item);
  }
  panel.append(list, buttonRow(button('Close', 'secondary', modal.close)));
  modal.show('Log an as-needed dose', panel);
}

export function scheduledDoseDialog(modal, slot, doses, actions) {
  const { medicine, plan } = slot;
  const now = actions.now();
  const actual = takenFields(now, null, slot);
  const localDay = localDate(now);
  const prior = slot.date < localDay ? doses.filter(dose => dose.data.takenDate <= slot.date) : doses;
  const placement = plan.route === 'injection' ? injectionSide(medicine, prior) : null;
  const side = placement?.mode === 'alternate' ? selectInput(SIDE_CHOICES, placement.suggested) : null;
  const site = placement?.mode === 'same' ? input('text', placement.area) : null;
  const metadata = entryMetadata();

  function save(result) {
    const fields = scheduledDose(medicine, slot, result, {
      takenDate: actual.day.value, takenTime: actual.time.value, side: side?.value, site: site?.value,
    });
    return actions.save(null, { ...fields, ...metadata.read() }, { medicine });
  }

  entryForm(modal, {
    title: plan.name,
    formFields: [element('p', 'dose-description entry-notes', plan.dose),
      element('p', 'entry-muted', `Scheduled ${entryDate(slot)}`), statusLine(plan, { hidePlanned: true }),
      ...(side ? [element('p', 'entry-muted', `Last time: ${placement.last ?? 'Not recorded'}`), labelField('Injection side', side)] : []),
      ...(site ? [labelField('Site', site)] : []),
      actual.field, metadata.field],
    commit: () => save('taken'), label: 'Taken', alternate: { label: 'Skipped', commit: () => save('skipped') },
  });
}

export function doseDetailsDialog(modal, record, actions) {
  const { name, dose, route, result, kind, takenDate, takenTime, notes, injection } = record.data;
  const { side, site } = injection ?? {};
  const panel = element('div', 'form-stack');
  const show = () => modal.show(name, panel);
  const error = feedback();
  panel.append(element('p', 'dose-description entry-notes', dose),
    element('p', 'entry-muted', kind === 'scheduled' ? `Scheduled ${entryDate(record)}` : 'As needed'),
    statusLine(record, { hidePlanned: kind === 'scheduled' }),
    element('p', '', result === 'taken' ? `Taken ${formatDate(takenDate)} · ${formatTime(takenTime)}` : 'Skipped'));
  if (route === 'injection') {
    const place = side ? `Side: ${titleCase(side)}` : site ? `Site: ${site}` : 'Injection site not recorded';
    panel.append(element('p', 'entry-notes', place));
  }
  if (notes) panel.append(element('p', 'entry-notes', notes));
  if (injection) {
    const observations = REACTIONS.filter(key => Object.hasOwn(injection.reactions ?? {}, key))
      .map(key => `${titleCase(key)} ${injection.reactions[key]}`);
    if ((site && side) || injection.notes || observations.length || injection.photoId) {
      const details = element('details', 'history-details');
      details.append(element('summary', '', 'Injection details'));
      if (site && side) details.append(element('p', 'entry-notes', site));
      if (observations.length) details.append(element('p', 'entry-muted', observations.join(' · ')));
      if (injection.notes) details.append(element('p', 'entry-notes', injection.notes));
      if (injection.photoId) details.append(photoGallery([injection.photoId], actions.files, show));
      panel.append(details);
    }
  }
  const controls = buttonRow(button('Edit dose', 'primary', actions.edit),
    button('Undo', 'secondary', () => runAction(panel, error, actions.undo, saveError('Bloom couldn’t undo this dose.'))));
  if (kind === 'scheduled' && result === 'taken') controls.append(button('Skipped', 'secondary', () =>
    runAction(panel, error, actions.skip, saveError('Bloom couldn’t change this dose.'))));
  controls.append(button('Close', 'secondary', modal.close));
  panel.append(error, controls);
  show();
}

function injectionFields(previous, placement, files) {
  const field = element('fieldset', 'form-group');
  const injection = previous?.data.injection;
  const side = placement.mode === 'alternate' ? selectInput(SIDE_CHOICES, injection?.side ?? placement.suggested) : null;
  const site = input('text', injection?.site ?? (placement.mode === 'same' ? placement.area : undefined));
  const notes = textBox(injection?.notes);
  const photo = photoFields(injection?.photoId ? [injection.photoId] : [], { files });
  const reactions = REACTIONS.map(key => {
    const choices = [['', 'Not recorded'], ...[0, 1, 2, 3].map(value => [String(value), String(value)])];
    const control = selectInput(choices, String(injection?.reactions?.[key] ?? ''));
    return { key, control, label: labelField(titleCase(key), control) };
  });
  const siteLabel = labelField('Site', site);
  field.append(element('legend', '', 'Injection details'));
  if (side) field.append(element('p', 'entry-muted', `Last time: ${placement.last ?? 'Not recorded'}`),
    formColumns(labelField('Injection side', side), siteLabel));
  else field.append(siteLabel);
  field.append(
    element('p', 'entry-muted', 'Reaction strength (0 to 3)'), formColumns(...reactions.map(item => item.label)),
    labelField('Reaction notes', notes), photo.field);
  return {
    field, side,
    async read() {
      const values = { ...injection?.reactions };
      for (const { key, control } of reactions) {
        if (control.value === '') delete values[key];
        else values[key] = Number(control.value);
      }
      const { ids, photos } = await photo.read();
      const entry = { ...injection, site: site.value, notes: notes.value, reactions: values };
      if (side) {
        if (side.value) entry.side = side.value;
        else delete entry.side;
      }
      if (ids.length) entry.photoId = ids[0];
      else delete entry.photoId;
      return { injection: entry, photos };
    },
  };
}

export function doseDialog(modal, record, medicine, doses, actions) {
  const data = record?.data ?? medicine.data;
  const prn = !record || data.kind === 'asNeeded';
  const actual = takenFields(actions.now(), record?.data, prn ? null : record);
  const result = selectInput([['taken', 'Taken'], ['skipped', 'Skipped']], record?.data.result ?? 'taken');
  const notes = textBox(record?.data.notes);
  const metadata = entryMetadata(record);
  const placement = data.route === 'injection'
    ? injectionSide(medicine ?? { id: data.medicineId, data: {} }, doses, record?.id) : null;
  const injection = placement && injectionFields(record, placement, actions.files);
  const recent = !record ? lastTaken(doses, medicine.id) : null;
  function updateResult() {
    actual.field.hidden = !prn && result.value === 'skipped';
    actual.day.disabled = actual.field.hidden;
    actual.time.disabled = actual.field.hidden;
  }
  result.addEventListener('change', () => {
    updateResult();
    if (result.value === 'taken' && injection?.side && !injection.side.value) injection.side.value = placement.suggested;
  });
  updateResult();
  const description = element('p', 'dose-description');
  description.append(element('strong', '', data.name), ' · ', element('span', 'entry-notes', data.dose));
  entryForm(modal, {
    title: record ? 'Edit dose' : 'Log an as-needed dose', previous: record,
    formFields: [description, ...(!record ? [element('p', 'entry-muted', lastTakenText(recent)),
      ...(recent ? [statusLine(recent)] : [])] : []),
      ...(prn ? [] : [element('p', 'entry-muted', `Scheduled ${entryDate(record)}`), labelField('Dose result', result)]),
      actual.field, labelField('Notes', notes), ...(injection ? [injection.field] : []), metadata.field],
    async commit() {
      const details = injection ? await injection.read() : { photos: [] };
      const taken = prn || result.value === 'taken';
      return actions.save(record, { type: 'dose', date: prn ? actual.day.value : record.date,
        time: prn ? actual.time.value : record.time, ...metadata.read(),
        data: { medicineId: record?.data.medicineId ?? medicine.id, name: data.name, dose: data.dose,
          route: data.route, kind: prn ? 'asNeeded' : 'scheduled', result: taken ? 'taken' : 'skipped',
          takenDate: taken ? actual.day.value : undefined, takenTime: taken ? actual.time.value : undefined, notes: notes.value,
          ...(injection && { injection: details.injection }) } }, { photos: details.photos, medicine });
    },
    label: 'Save dose', remove: () => actions.remove(record), deleteLabel: 'Delete dose',
    deleteMessage: 'Delete this dose and any photo attached to it?',
  });
}
