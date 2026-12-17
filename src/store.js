import { updateAppointment } from './appointments.js';
import { mergeAdditions, mergeSettings } from './backup.js';

const DATABASE = 'bloom';
const STORES = ['settings', 'records', 'files'];
const VALUES = 'values';
const BACKUP = 'backup';

export class AppointmentChangedError extends Error {}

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
  if (record?.type !== 'appointment' || record.updatedAt !== previous.updatedAt) {
    throw new AppointmentChangedError('This appointment changed in another window. Close this form and open the latest entry.');
  }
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
        const settings = tx.objectStore('settings');
        read(settings.get(VALUES), values => {
          if (Object.entries(changes).every(([key, value]) => values?.[key] === value)) return;
          settings.put({ ...values, ...changes }, VALUES);
          markChanged(settings, read, now);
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
        for (const name of ['records', 'files']) {
          const target = tx.objectStore(name);
          const put = items => items.forEach(item => target.put(item));
          if (replace) {
            target.clear();
            put(backup[name]);
          } else {
            read(target.getAll(), values => {
              const additions = mergeAdditions(values, backup[name]);
              if (!additions.length) return;
              put(additions);
              noteAddition();
            });
          }
        }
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
