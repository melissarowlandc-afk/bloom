import { updateAppointment } from './appointments.js';
import { mergeAdditions, mergeRecords, mergeSettings } from './backup.js';
import { bumpReminderDue } from './bump.js';
import { clockMilliseconds, gestationalDays, localDate } from './dates.js';
import { medicineHistory, planOn, scheduledTimes } from './medicines.js';
import { entryPhotoIds, EntryValidationError, isContractionInProgress, isKickInProgress, recordKey, recordPhotoIds,
  updateRecord, validateRecord, validateRecordPhotos, validContractionRule } from './records.js';

const DATABASE = 'bloom';
const STORES = ['settings', 'records', 'files'];
const VALUES = 'values';
const BACKUP = 'backup';

export class EntryChangedError extends Error {}
export class AppointmentChangedError extends EntryChangedError {}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      const database = request.result;
      database.createObjectStore('settings');
      database.createObjectStore('records', { keyPath: 'id' });
      database.createObjectStore('files', { keyPath: 'id' });
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error('Bloom storage is open in another version of the app.'));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      if (blocked) database.close();
      else resolve(database);
    };
  });
}

// Schedule writes in the request's success event so the transaction stays active.
function transact(database, names, mode, schedule) {
  return new Promise((resolve, reject) => {
    const tx = database.transaction(names, mode);
    let error;
    const abort = cause => {
      error = cause;
      tx.abort();
    };
    const read = (request, use) => {
      request.onsuccess = () => {
        try {
          use(request.result);
        } catch (cause) {
          abort(cause);
        }
      };
    };
    tx.onabort = () => reject(error ?? tx.error ?? new Error('The storage transaction was interrupted.'));
    try {
      const result = schedule(tx, read);
      tx.oncomplete = () => resolve(result);
    } catch (cause) {
      abort(cause);
    }
  });
}

function markChanged(settings, read, now) {
  read(settings.get(BACKUP), previous => {
    const state = previous ?? { generation: crypto.randomUUID(), revision: 0 };
    settings.put({
      ...state,
      revision: state.revision + 1,
      dirtySince: state.dirtySince ?? now.toISOString(),
    }, BACKUP);
  });
}

function requireCurrent(record, previous) {
  if (record?.type === previous.type && record.updatedAt === previous.updatedAt
    && JSON.stringify(record) === JSON.stringify(previous)) return;
  if (previous.type === 'appointment') {
    throw new AppointmentChangedError('This appointment changed in another window. Close this form and open the latest entry.');
  }
  throw new EntryChangedError('This entry changed in another window. Reopen it to see the latest version.');
}

export function validateNewDose(record, medicine, today) {
  const plan = planOn(medicine, record.date);
  const { kind, result, takenDate, name, dose, route } = record.data;
  if (record.date > today || (result === 'taken' && takenDate > today)) {
    throw new EntryValidationError('Choose today or an earlier day.');
  }
  const fitsPlan = plan?.state === 'active' && record.date >= plan.startDate && (!plan.lastDay || record.date <= plan.lastDay);
  const fitsSlot = kind === 'asNeeded' ? plan?.schedule.kind === 'asNeeded'
    : scheduledTimes(plan, record.date).some(time => clockMilliseconds(time) === clockMilliseconds(record.time))
      && name === plan.name && dose === plan.dose && route === plan.route;
  if (!fitsPlan || !fitsSlot) throw new EntryChangedError('This dose is no longer on the displayed plan. Reopen Medicines to refresh it.');
}

export function requireVacantSlot(existing, record) {
  if (isKickInProgress(record) && existing.some(entry => entry.id !== record.id && isKickInProgress(entry))) {
    throw new EntryChangedError('A kick count is already in progress.');
  }
  if (isContractionInProgress(record) && existing.some(entry => entry.id !== record.id && isContractionInProgress(entry))) {
    throw new EntryChangedError('A contraction session is already in progress.');
  }
  const key = recordKey(record);
  if (key && existing.some(entry => entry.id !== record.id && recordKey(entry) === key)) {
    const label = record.type === 'dose' ? 'dose' : 'check-in';
    throw new EntryChangedError(`This ${label} is already recorded. Refresh to see the latest entry.`);
  }
}

function removeUnusedPhotos(files, candidates, remaining) {
  if (!candidates.length) return;
  const referenced = new Set(remaining.flatMap(recordPhotoIds));
  for (const id of candidates) if (!referenced.has(id)) files.delete(id);
}

export async function openBloomStore() {
  const database = await openDatabase();
  const transaction = (names, mode, schedule) => transact(database, names, mode, schedule);
  return {
    close() { database.close(); },

    snapshot(includeFiles = false) {
      return transaction(includeFiles ? STORES : ['settings', 'records'], 'readonly', (tx, read) => {
        const result = {};
        const settings = tx.objectStore('settings');
        read(settings.get(VALUES), values => { result.settings = values ?? {}; });
        read(settings.get(BACKUP), state => { result.backup = state ?? {}; });
        read(tx.objectStore('records').getAll(), records => { result.records = records; });
        if (includeFiles) read(tx.objectStore('files').getAll(), files => { result.files = files; });
        return result;
      });
    },

    saveSettings(changes, now) {
      return transaction(['settings'], 'readwrite', (tx, read) => {
        if (Object.hasOwn(changes, 'contractionRule') && !validContractionRule(changes.contractionRule)) {
          throw new EntryValidationError('The contraction rule is invalid.');
        }
        const settings = tx.objectStore('settings');
        read(settings.get(VALUES), values => {
          if (Object.entries(changes).every(([key, value]) => values?.[key] === value)) return;
          settings.put({ ...values, ...changes }, VALUES);
          markChanged(settings, read, now);
        });
      });
    },

    saveSymptomPreferences(previous, symptoms, now) {
      return transaction(['settings'], 'readwrite', (tx, read) => {
        const settings = tx.objectStore('settings');
        read(settings.get(VALUES), values => {
          if (JSON.stringify(values?.symptoms) !== JSON.stringify(previous)) {
            throw new EntryChangedError('The symptom list changed in another window. Reopen it to see the latest version.');
          }
          settings.put({ ...values, symptoms }, VALUES);
          markChanged(settings, read, now);
        });
      });
    },

    getFile(id) {
      return transaction(['files'], 'readonly', (tx, read) => {
        const result = {};
        read(tx.objectStore('files').get(id), file => { result.file = file; });
        return result;
      }).then(result => result.file);
    },

    saveRecord(previous, fields, now, { photos = [], medicine, reminderWeek } = {}) {
      return transaction(STORES, 'readwrite', (tx, read) => {
        const result = {};
        const records = tx.objectStore('records');
        const files = tx.objectStore('files');
        const settings = tx.objectStore('settings');
        read(records.getAll(), existing => {
          const current = previous && existing.find(record => record.id === previous.id);
          if (previous) requireCurrent(current, previous);
          const record = updateRecord(current, current?.id ?? crypto.randomUUID(), fields, now);
          const today = localDate(now);
          if (record.type === 'medicine') Object.assign(record.data, medicineHistory(current, record, today));
          if ((record.type === 'checkin' || record.type === 'bump') && record.date > today) {
            throw new EntryValidationError('Choose today or an earlier day.');
          }
          validateRecord(record, today);
          if (!previous && record.type === 'dose') {
            if (!medicine || medicine.id !== record.data.medicineId) throw new EntryValidationError('The medicine for this dose is missing.');
            requireCurrent(existing.find(entry => entry.id === medicine.id), medicine);
            validateNewDose(record, medicine, today);
          }
          requireVacantSlot(existing, record);
          for (const photo of photos) files.add(photo);
          const known = new Map();
          const ids = entryPhotoIds(record);
          let pending = ids.length;
          for (const id of ids) read(files.get(id), file => {
            known.set(id, file);
            if (--pending === 0) validateRecordPhotos(record, known);
          });
          const remaining = [...existing.filter(entry => entry.id !== record.id), record];
          if (current) removeUnusedPhotos(files, entryPhotoIds(current), remaining);
          if (record.type === 'bump' && reminderWeek !== undefined) read(settings.get(VALUES), values => {
            // A backdated photo added from Today also dismisses the reminder that opened the form.
            if (bumpReminderDue(remaining, values ?? {}, today)
              && Math.floor(gestationalDays(values.dueDate, today) / 7) === reminderWeek) {
              settings.put({ ...values, bumpReminderSkippedWeek: reminderWeek }, VALUES);
            }
          });
          records.put(record);
          markChanged(settings, read, now);
          result.record = record;
        });
        return result;
      }).then(result => result.record);
    },

    saveChecklist(previous, record, now) {
      return transaction(['settings', 'records'], 'readwrite', (tx, read) => {
        validateRecord(record);
        const records = tx.objectStore('records');
        read(records.get(record.id), current => {
          if (previous) requireCurrent(current, previous);
          else if (current) throw new EntryChangedError('This checklist item changed in another window. Reopen Checklists to see the latest version.');
          records.put(record);
          markChanged(tx.objectStore('settings'), read, now);
        });
        return record;
      });
    },

    deleteRecord(previous, now) {
      return transaction(STORES, 'readwrite', (tx, read) => {
        const records = tx.objectStore('records');
        read(records.getAll(), existing => {
          const current = existing.find(record => record.id === previous.id);
          requireCurrent(current, previous);
          if (current.type === 'checklist' && Object.hasOwn(current.data, 'item')) {
            throw new EntryValidationError('Hide this built-in checklist item from its details.');
          }
          records.delete(current.id);
          removeUnusedPhotos(tx.objectStore('files'), entryPhotoIds(current), existing.filter(record => record.id !== current.id));
          markChanged(tx.objectStore('settings'), read, now);
        });
      });
    },

    saveAppointment(previous, fields, now) {
      return transaction(['settings', 'records'], 'readwrite', (tx, read) => {
        const records = tx.objectStore('records');
        if (previous) {
          read(records.get(previous.id), current => {
            requireCurrent(current, previous);
            records.put(updateAppointment(current, current.id, fields, now));
          });
        } else {
          records.add(updateAppointment(null, crypto.randomUUID(), fields, now));
        }
        markChanged(tx.objectStore('settings'), read, now);
      });
    },

    deleteAppointment(previous, now) {
      return transaction(['settings', 'records'], 'readwrite', (tx, read) => {
        const records = tx.objectStore('records');
        read(records.get(previous.id), current => {
          requireCurrent(current, previous);
          records.delete(previous.id);
        });
        markChanged(tx.objectStore('settings'), read, now);
      });
    },

    noteBackup(marker, now) {
      return transaction(['settings'], 'readwrite', (tx, read) => {
        const settings = tx.objectStore('settings');
        read(settings.get(BACKUP), state => {
          if (!state || state.generation !== marker.generation) return;
          const timestamp = now.toISOString();
          const lastBackupAt = Date.parse(state.lastBackupAt) > now.getTime() ? state.lastBackupAt : timestamp;
          const next = { ...state, lastBackupAt };
          if (state.revision === marker.revision) delete next.dirtySince;
          settings.put(next, BACKUP);
        });
      });
    },

    restore(backup, mode, now) {
      return transaction(STORES, 'readwrite', (tx, read) => {
        const settings = tx.objectStore('settings');
        const replace = mode === 'replace';
        let changed = false;
        const noteAddition = () => {
          if (changed) return;
          changed = true;
          markChanged(settings, read, now);
        };
        if (replace) {
          settings.put(backup.settings, VALUES);
          settings.put({ generation: crypto.randomUUID(), revision: 1, dirtySince: now.toISOString() }, BACKUP);
        } else {
          read(settings.get(VALUES), values => {
            if (Object.keys(backup.settings).every(key => Object.hasOwn(values ?? {}, key))) return;
            settings.put(mergeSettings(values, backup.settings), VALUES);
            noteAddition();
          });
        }
        const records = tx.objectStore('records');
        const files = tx.objectStore('files');
        if (replace) {
          records.clear();
          files.clear();
          backup.records.forEach(record => records.put(record));
          backup.files.forEach(file => files.put(file));
          return;
        }
        read(records.getAll(), existing => {
          const next = mergeRecords(existing, backup.records);
          const before = new Map(existing.map(record => [record.id, record]));
          const changedRecords = existing.filter(record => next.get(record.id) !== record);
          for (const record of changedRecords) if (!next.has(record.id)) records.delete(record.id);
          for (const record of next.values()) {
            if (before.get(record.id) === record) continue;
            records.put(record);
            noteAddition();
          }
          read(files.getAll(), localFiles => {
            const additions = mergeAdditions(localFiles, backup.files);
            const byId = new Map([...localFiles, ...additions].map(file => [file.id, file]));
            for (const record of next.values()) validateRecordPhotos(record, byId);
            for (const file of additions) files.put(file);
            if (additions.length) noteAddition();
            removeUnusedPhotos(files, changedRecords.flatMap(entryPhotoIds), [...next.values()]);
          });
        });
      });
    },

    erase() {
      return transaction(STORES, 'readwrite', tx => {
        for (const name of STORES) tx.objectStore(name).clear();
      });
    },
  };
}

export async function requestPersistentStorage() {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // The browser may decline persistence while still allowing IndexedDB writes.
  }
}
