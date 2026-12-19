import { daysBetween, isCalendarDate, isTimestamp, localDate } from './dates.js';
import { hasText, isContractionInProgress, isKickInProgress, isObject, recordKey, validateRecord, validateRecordPhotos,
  validContractionRule, validSymptomPreferences } from './records.js';

const FORMAT_VERSION = 1;
const MIME = /^(?:[a-z0-9!#$%&'*+.^_`|~-]+\/[a-z0-9!#$%&'*+.^_`|~-]+(?:;[ -~]+)?)?$/i;
function requireValid(condition, message) {
  if (!condition) throw new Error(message);
}

function validateIds(items, name) {
  const ids = new Set(items.map(item => item.id));
  requireValid(ids.size === items.length, `This backup contains duplicate ${name} IDs.`);
}

function validateActiveSessions(records) {
  requireValid(records.filter(isKickInProgress).length <= 1, 'There can only be one kick count in progress.');
  requireValid(records.filter(isContractionInProgress).length <= 1, 'There can only be one contraction session in progress.');
}

function validateEntries(settings, records, files, today) {
  requireValid(!Object.hasOwn(settings, 'dueDate') || isCalendarDate(settings.dueDate), 'The due date in this backup is invalid.');
  requireValid(!Object.hasOwn(settings, 'quietHome') || typeof settings.quietHome === 'boolean',
    'The quiet home screen setting in this backup is invalid.');
  const skippedWeek = settings.bumpReminderSkippedWeek;
  requireValid(!Object.hasOwn(settings, 'bumpReminderSkippedWeek')
    || (Number.isInteger(skippedWeek) && skippedWeek >= 0 && skippedWeek <= 45),
    'The bump photo reminder setting in this backup is invalid.');
  requireValid(!Object.hasOwn(settings, 'symptoms') || validSymptomPreferences(settings.symptoms),
    'The symptom list in this backup is invalid.');
  requireValid(!Object.hasOwn(settings, 'contractionRule') || validContractionRule(settings.contractionRule),
    'The contraction rule in this backup is invalid.');
  records.forEach(record => validateRecord(record, today));
  validateIds(records, 'entry');
  validateActiveSessions(records);
  const keys = records.map(recordKey).filter(Boolean);
  requireValid(new Set(keys).size === keys.length, 'This backup contains duplicate check-ins, scheduled doses or checklist items.');
  const byId = new Map(files.map(file => [file.id, file]));
  records.forEach(record => validateRecordPhotos(record, byId));
}

function fromBase64(encoded) {
  try {
    const decoded = atob(encoded);
    requireValid(btoa(decoded) === encoded);
    return Uint8Array.from(decoded, character => character.charCodeAt(0));
  } catch {
    throw new Error('A file in this backup has invalid base64 data.');
  }
}

async function toBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunks = [];
  const chunkSize = 24_576; // Divisible by three so only the last chunk may need padding.
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))));
  }
  return chunks.join('');
}

export async function serializeBackup(snapshot, now) {
  validateEntries(snapshot.settings, snapshot.records, snapshot.files, localDate(now));
  const files = await Promise.all(snapshot.files.map(async file => ({ ...file, blob: await toBase64(file.blob) })));
  return JSON.stringify({
    app: 'bloom',
    formatVersion: FORMAT_VERSION,
    exportedAt: now.toISOString(),
    settings: snapshot.settings,
    records: snapshot.records,
    files,
  });
}

export function parseBackup(json) {
  let backup;
  try {
    backup = JSON.parse(json, (_key, value) => {
      if (typeof value === 'number' && !Number.isFinite(value)) throw new Error();
      return value;
    });
  } catch {
    throw new Error('Bloom couldn’t read this file as a valid JSON backup.');
  }
  requireValid(isObject(backup), 'This file has an invalid backup structure.');
  requireValid(backup.app === 'bloom', 'This backup belongs to a different app.');
  requireValid(Number.isInteger(backup.formatVersion), 'This backup has an invalid format version.');
  requireValid(backup.formatVersion <= FORMAT_VERSION, 'This backup was made by a newer version of Bloom.');
  requireValid(backup.formatVersion === FORMAT_VERSION, 'This backup format version is unsupported.');

  const { exportedAt, settings, records, files } = backup;
  requireValid(isTimestamp(exportedAt) && isObject(settings) && Array.isArray(records) && Array.isArray(files),
    'This backup is missing valid settings, entries, files or an export date.');
  const decoded = files.map(file => {
    requireValid(isObject(file) && hasText(file.id) && hasText(file.name) && typeof file.mime === 'string'
      && MIME.test(file.mime) && typeof file.blob === 'string', 'A file in this backup is invalid.');
    return { ...file, blob: new Blob([fromBase64(file.blob)], { type: file.mime }) };
  });
  validateIds(decoded, 'file');
  // Exports store a UTC instant, so allow the latest local date possible at that instant.
  const exportDay = new Date(Date.parse(exportedAt) + 14 * 3_600_000).toISOString();
  validateEntries(settings, records, decoded, exportDay.startsWith('+') ? '9999-12-31' : exportDay.slice(0, 10));
  return { settings, records, files: decoded };
}

export function newerItem(incoming, current) {
  if (!current) return true;
  return isTimestamp(incoming.updatedAt) && isTimestamp(current.updatedAt)
    && Date.parse(incoming.updatedAt) > Date.parse(current.updatedAt);
}

export function mergeAdditions(current, incoming) {
  const existing = new Map(current.map(item => [item.id, item]));
  return incoming.filter(item => newerItem(item, existing.get(item.id)));
}

export function mergeRecords(current, incoming) {
  const byId = new Map(current.map(record => [record.id, record]));
  const keyed = new Map(current.map(record => [recordKey(record), record]).filter(([key]) => key));
  for (const record of incoming) {
    const key = recordKey(record);
    const matchingId = byId.get(record.id);
    const matchingKey = keyed.get(key);
    if (!newerItem(record, matchingId) || !newerItem(record, matchingKey)) continue;
    if (matchingId) keyed.delete(recordKey(matchingId));
    if (matchingKey) byId.delete(matchingKey.id);
    byId.set(record.id, record);
    if (key) keyed.set(key, record);
  }
  validateActiveSessions([...byId.values()]);
  return byId;
}

export function mergeSettings(current, incoming) {
  return { ...incoming, ...current };
}

export function backupName(now) {
  return `bloom-backup-${localDate(now)}.json`;
}

export function backupReminderDue(backup, now) {
  if (!backup.dirtySince) return false;
  const since = localDate(new Date(backup.lastBackupAt ?? backup.dirtySince));
  return daysBetween(since, localDate(now)) >= 14;
}

export function backupSummary({ records, files }) {
  const photos = files.filter(file => file.mime.toLowerCase().startsWith('image/')).length;
  const others = files.length - photos;
  const parts = [`${records.length} ${records.length === 1 ? 'entry' : 'entries'}`];
  if (photos || !others) parts.push(`${photos} ${photos === 1 ? 'photo' : 'photos'}`);
  if (others) parts.push(`${others} ${others === 1 ? 'file' : 'files'}`);
  return parts.join(', ');
}

