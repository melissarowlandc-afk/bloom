import { BUMP_NOTE_LIMIT } from './bump.js';
import { photoFields } from './photos.js';
import { EntryValidationError } from './records.js';
import { entryForm, textBox } from './track-ui.js';
import { dateInput, labelField } from './ui.js';

export function bumpDialog(modal, record, today, actions) {
  const day = dateInput(record?.date ?? today);
  day.max = today;
  const note = textBox(record?.data.note);
  note.maxLength = BUMP_NOTE_LIMIT;
  const photo = photoFields(record ? [record.data.photoId] : [], { files: { now: actions.now } });
  entryForm(modal, {
    title: record ? 'Edit bump photo' : 'Add bump photo', previous: record,
    formFields: [photo.field, labelField('Date', day), labelField('Note (optional)', note)],
    async commit() {
      const { ids, photos } = await photo.read();
      if (!ids.length) throw new EntryValidationError('Choose or take a photo.');
      await actions.save(record, {
        type: 'bump', date: day.value, status: 'confirmed', data: { photoId: ids[0], note: note.value.trim() || undefined },
      }, photos);
    },
    label: 'Save photo', remove: () => actions.remove(record), deleteLabel: 'Delete bump photo',
    deleteMessage: 'Delete this bump photo and its note?',
  });
}
