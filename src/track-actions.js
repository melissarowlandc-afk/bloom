import { localDate } from './dates.js';
import { asNeededPicker, doseDetailsDialog, doseDialog, scheduledDoseDialog } from './dose-dialogs.js';
import { medicineDialog } from './medicine-dialogs.js';
import { asNeededOn, doseSlot, dosesOn, quickDose } from './medicines.js';
import { labDetailsDialog, labDialog, resultPicker, scanDialog } from './result-dialogs.js';
import { contactDialog, contactsDialog, symptomDialog, symptomPreferencesDialog } from './symptom-dialogs.js';
import { saveError } from './track-ui.js';
import { confirmAction } from './ui.js';

export function trackActions({ modal, now, state, store, finish, finishQuickDose, refresh, notify }) {
  const view = { segment: 'symptoms', resultFilter: 'all', labSeriesKey: null,
    symptomId: 'tired', checkinDate: null, medicineDate: null };
  const today = () => localDate(now());
  const files = { now, modal, getFile: id => store().getFile(id) };
  let pending;

  async function waitForCheckin() {
    while (pending) await pending;
  }

  async function changeView(changes, selector) {
    await waitForCheckin();
    Object.assign(view, changes);
    await refresh(selector);
  }

  async function withLatest(previous, show) {
    await waitForCheckin();
    try {
      const latest = await store().snapshot();
      const record = previous && latest.records.find(entry => entry.id === previous.id && entry.type === previous.type);
      if (previous && !record) {
        await refresh();
        notify('This entry was removed in another window.');
        return;
      }
      await show(record, latest);
    } catch {
      notify('Bloom couldn’t read the latest entries. Please try again.');
    }
  }

  const editor = {
    now, files,
    async save(previous, fields, options) {
      await store().saveRecord(previous, fields, now(), options);
      await finish('Saved.');
    },
    async remove(record) {
      await store().deleteRecord(record, now());
      await finish('Entry deleted.');
    },
  };

  function openContacts() {
    return withLatest(null, (_, latest) => contactsDialog(modal, latest.records, openContact));
  }

  function openContact(previous) {
    return withLatest(previous, record => contactDialog(modal, record, today(), {
      back: openContacts,
      async save(existing, fields) {
        await store().saveRecord(existing, fields, now());
        await refresh(undefined, false);
        await openContacts();
      },
      async remove(existing) {
        await store().deleteRecord(existing, now());
        await refresh(undefined, false);
        await openContacts();
      },
    }));
  }

  function openScan(previous) {
    return withLatest(previous, record => scanDialog(modal, record, today(), editor));
  }

  function openLab(previous) {
    return withLatest(previous, record => labDialog(modal, record, today(), editor));
  }

  const savedDoses = latest => latest.records.filter(entry => entry.type === 'dose');

  function openDoseDetails(record) {
    doseDetailsDialog(modal, record, {
      files,
      edit: () => withLatest(record, (latestRecord, latest) => {
        const medicine = latest.records.find(entry => entry.id === latestRecord.data.medicineId && entry.type === 'medicine');
        doseDialog(modal, latestRecord, medicine, savedDoses(latest), editor);
      }),
      undo: () => editor.remove(record),
      skip: () => editor.save(record, { data: { result: 'skipped', takenDate: undefined, takenTime: undefined } }),
    });
  }

  function openDose(slot) {
    if (slot.record) return withLatest(slot.record, openDoseDetails);
    return withLatest(slot.medicine, async (medicine, latest) => {
      const doses = savedDoses(latest);
      const key = doseSlot(medicine.id, slot.date, slot.time);
      const current = slot.date <= today() && dosesOn([medicine], doses, slot.date)
        .find(entry => entry.plan && doseSlot(medicine.id, entry.date, entry.time) === key);
      if (!current) {
        await refresh();
        notify('This dose is no longer on the displayed plan.');
      } else if (current.record) openDoseDetails(current.record);
      else scheduledDoseDialog(modal, current, doses, editor);
    });
  }

  function logAsNeeded() {
    return withLatest(null, async (_, latest) => {
      const medicines = asNeededOn(latest.records.filter(record => record.type === 'medicine'), today());
      const doses = savedDoses(latest);
      const open = medicine => doseDialog(modal, null, medicine, doses, editor);
      if (medicines.length === 1) open(medicines[0]);
      else if (medicines.length) asNeededPicker(modal, medicines, doses, open);
      else {
        await refresh();
        notify('No as-needed medicines on today’s plan.');
      }
    });
  }

  const actions = {
    files, view, waitForCheckin,
    records: () => state().records,
    refresh: () => refresh(),
    segment: segment => changeView({ segment }, `.track-segments [data-choice="${segment}"]`),
    resultFilter: resultFilter => changeView({ resultFilter }, `[aria-label="Result filter"] [data-choice="${resultFilter}"]`),
    checkinDay: (checkinDate, key) => changeView({ checkinDate }, `[data-step="${key}"]:not(:disabled)`),
    medicineDay: (medicineDate, key) => changeView({ medicineDate }, `[data-step="${key}"]:not(:disabled)`),
    pendingCheckin(promise) {
      pending = promise;
      promise.finally(() => { if (pending === promise) pending = null; });
    },
    async saveCheckin(previous, date, data, metadata) {
      const record = await store().saveRecord(previous, { type: 'checkin', date, data, ...metadata }, now());
      const current = state();
      current.records = [...current.records.filter(entry => entry.id !== record.id), record];
      return record;
    },
    deleteCheckin: record => confirmAction(modal, {
      title: 'Delete check-in?', message: 'Delete this day’s mood, symptom strengths and notes?', label: 'Delete check-in',
      action: () => editor.remove(record), failure: saveError('Bloom couldn’t delete this check-in. Please try again.'),
    }),
    symptomPreferences: () => withLatest(null, (_, latest) => {
      const previous = latest.settings.symptoms;
      symptomPreferencesDialog(modal, previous, async symptoms => {
        await store().saveSymptomPreferences(previous, symptoms, now());
        await finish('Symptom list saved.');
      });
    }),
    contacts: openContacts,
    symptom: (previous, date) => withLatest(previous, record => symptomDialog(modal, record, date ?? today(), editor)),
    medicine: previous => withLatest(previous, (record, latest) => medicineDialog(modal, record, today(), savedDoses(latest), editor)),
    movePast: record => editor.save(record, { type: 'medicine', date: record.date, data: { state: 'past' } }),
    async quickDose(slot, doses) {
      const { medicine } = slot;
      const time = now();
      const saved = await store().saveRecord(null, quickDose(medicine, slot, 'taken', time, doses), time, { medicine });
      await finishQuickDose(saved);
    },
    openDose,
    logAsNeeded,
    addResult: () => resultPicker(modal, () => openScan(), () => openLab()),
    scan: openScan,
    labDetails: previous => withLatest(previous, record => labDetailsDialog(modal, record, { files, lab: openLab })),
  };
  return actions;
}
