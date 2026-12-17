import { clockMilliseconds, daysBetween, isCalendarDate, isTimestamp, localDate } from './dates.js';

const FORMAT_VERSION = 1;
const STATUSES = new Set(['confirmed', 'reported', 'planned', 'estimated', 'unknown']);
const MIME = /^(?:[a-z0-9!#$%&'*+.^_`|~-]+\/[a-z0-9!#$%&'*+.^_`|~-]+(?:;[ -~]+)?)?$/i;
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasText = value => typeof value === 'string' && value.trim().length > 0;

function requireValid(condition, message) {
  if (!condition) throw new Error(message);
}

function isAppointment(data) {
  return hasText(data.title) && typeof data.place === 'string' && typeof data.notes === 'string'
    && Array.isArray(data.questions) && data.questions.every(question => isObject(question)
      && hasText(question.text) && typeof question.done === 'boolean');
}

function isScan(data) {
  return ['crlMm', 'heartRateBpm'].every(key => !Object.hasOwn(data, key)
    || (Number.isFinite(data[key]) && data[key] > 0));
}

function validateRecord(record) {
  requireValid(isObject(record) && hasText(record.id) && hasText(record.type) && isCalendarDate(record.date)
    && (!Object.hasOwn(record, 'time') || Number.isFinite(clockMilliseconds(record.time)))
    && STATUSES.has(record.status) && isObject(record.data) && isTimestamp(record.createdAt)
    && isTimestamp(record.updatedAt), 'An entry in this backup is invalid.');
  if (record.type === 'appointment') requireValid(isAppointment(record.data), 'An appointment in this backup is invalid.');
  if (record.type === 'scan') requireValid(isScan(record.data), 'A scan in this backup is invalid.');
}

function validateIds(items, name) {
  const ids = new Set(items.map(item => item.id));
  requireValid(ids.size === items.length, `This backup contains duplicate ${name} IDs.`);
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

  const { settings, records, files } = backup;
  requireValid(isTimestamp(backup.exportedAt) && isObject(settings) && Array.isArray(records) && Array.isArray(files),
    'This backup is missing valid settings, entries, files or an export date.');
  requireValid(!Object.hasOwn(settings, 'dueDate') || isCalendarDate(settings.dueDate), 'The due date in this backup is invalid.');
  requireValid(!Object.hasOwn(settings, 'quietHome') || typeof settings.quietHome === 'boolean',
    'The quiet home screen setting in this backup is invalid.');
  records.forEach(validateRecord);
  validateIds(records, 'entry');

  const decoded = files.map(file => {
    requireValid(isObject(file) && hasText(file.id) && hasText(file.name) && typeof file.mime === 'string'
      && MIME.test(file.mime) && typeof file.blob === 'string', 'A file in this backup is invalid.');
    return { ...file, blob: new Blob([fromBase64(file.blob)], { type: file.mime }) };
  });
  validateIds(decoded, 'file');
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

