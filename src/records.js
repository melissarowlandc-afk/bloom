import { BUMP_NOTE_LIMIT } from './bump.js';
import { DEFAULT_SYMPTOMS, MOODS } from './checkins.js';
import { CHECKLISTS } from './checklist-data.js';
import { clockMilliseconds, isCalendarDate, isTimestamp, localDate } from './dates.js';
import { doseSlot, INJECTION_AREA_LIMIT, REACTIONS, ROUTES } from './medicines.js';
import { typedComparator } from './results.js';
import { STATUSES } from './status.js';

export const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export const hasText = value => typeof value === 'string' && value.trim().length > 0;
export const NOTE_TITLE_LIMIT = 120;
export const NOTE_BODY_LIMIT = 10_000;
export const CHECKLIST_TITLE_LIMIT = 80;
export const KICK_TARGET = 10;
export const MAX_CONTRACTIONS = 300;
export const CONTRACTION_RULE_RANGES = { apartMin: [1, 30], lengthSec: [10, 300], forMin: [10, 240] };
const string = value => typeof value === 'string';
const boolean = value => typeof value === 'boolean';
const time = value => Number.isFinite(clockMilliseconds(value));
const positive = value => Number.isFinite(value) && value > 0;
const integer = (min, max) => value => Number.isSafeInteger(value) && value >= min && value <= max;
const member = (...values) => value => values.includes(value);
const optional = (object, key, test) => !Object.hasOwn(object, key) || test(object[key]);
const optionalText = (object, ...keys) => keys.every(key => optional(object, key, string));
const status = member(...STATUSES);
const route = member(...Object.keys(ROUTES));
const source = value => string(value) && value.length <= 120;
const distinct = values => new Set(values).size === values.length;
const photoIds = ids => Array.isArray(ids) && ids.every(hasText) && distinct(ids);

function appointment(data) {
  return hasText(data.title) && string(data.place) && string(data.notes)
    && Array.isArray(data.questions) && data.questions.every(item => isObject(item) && hasText(item.text) && boolean(item.done));
}

function checkin(data) {
  return optional(data, 'mood', member(...MOODS)) && optionalText(data, 'notes')
    && isObject(data.strengths) && Object.values(data.strengths).every(integer(0, 3));
}

function symptom(data) {
  return hasText(data.name) && optional(data, 'side', member('left', 'right', 'both', 'notApplicable'))
    && optional(data, 'strength', integer(0, 10))
    && optional(data, 'bleeding', member('none', 'spotting', 'light', 'heavy', 'notRecorded'))
    && optionalText(data, 'duration', 'trigger', 'action', 'notes');
}

export function phoneNumber(value) {
  const match = /^\s*(\+?[\d(). -]+?)(?:\s*(?:ext\.?|x|;ext=)\s*(\d+))?\s*$/i.exec(value);
  if (!match) return '';
  const number = match[1].replace(/[^+\d]/g, '');
  return /\d/.test(number) ? `${number}${match[2] ? `;ext=${match[2]}` : ''}` : '';
}

function contact(data) {
  return hasText(data.name) && string(data.phone) && Boolean(phoneNumber(data.phone)) && optionalText(data, 'role', 'notes');
}

function schedule(value) {
  if (!isObject(value)) return false;
  const { kind, times, everyDays } = value;
  if (kind === 'asNeeded') return optional(value, 'times', list => Array.isArray(list) && !list.length)
    && !Object.hasOwn(value, 'everyDays');
  return (kind === 'daily' || kind === 'interval') && Array.isArray(times) && times.length > 0
    && times.every(time) && distinct(times.map(clockMilliseconds))
    && (kind === 'interval' ? integer(1, Number.MAX_SAFE_INTEGER)(everyDays) : !Object.hasOwn(value, 'everyDays'));
}

function plan(data, startDate) {
  return isCalendarDate(startDate) && hasText(data.name) && hasText(data.dose) && route(data.route)
    && member('active', 'past')(data.state) && schedule(data.schedule)
    && optional(data, 'lastDay', value => isCalendarDate(value) && value >= startDate);
}

function injectionSite(value) {
  return isObject(value) && member('alternate', 'same')(value.mode)
    && optional(value, 'area', area => string(area) && area.length <= INJECTION_AREA_LIMIT)
    && optional(value, 'startSide', side => value.mode === 'alternate' && member('left', 'right')(side))
    && optional(value, 'sideSetAt', timestamp => value.mode === 'alternate' && isTimestamp(timestamp));
}

function medicine(data, record) {
  const { history, planSince } = data;
  return plan(data, record.date) && member('prescribed', 'otc')(data.supply) && optionalText(data, 'notes')
    && optional(data, 'injectionSite', value => data.route === 'injection' && injectionSite(value))
    && optional(data, 'lastDayConfirmed', value => boolean(value) && (!value || Boolean(data.lastDay)))
    && (history === undefined && planSince === undefined || isCalendarDate(planSince) && Array.isArray(history)
      && history.length > 0 && history.every((item, index) => isObject(item) && isCalendarDate(item.from)
        && item.from < planSince && (index === 0 || history[index - 1].from < item.from) && plan(item, item.startDate)
        && optional(item, 'status', status) && optional(item, 'source', source)));
}

function injection(data) {
  return isObject(data) && optional(data, 'side', member('left', 'right'))
    && optionalText(data, 'site', 'notes') && optional(data, 'photoId', hasText)
    && optional(data, 'reactions', value => isObject(value) && REACTIONS.every(key => optional(value, key, integer(0, 3))));
}

function dose(data, record) {
  return hasText(data.medicineId) && hasText(data.name) && hasText(data.dose) && time(record.time)
    && route(data.route) && member('scheduled', 'asNeeded')(data.kind) && optionalText(data, 'notes')
    && (data.result === 'taken' && isCalendarDate(data.takenDate) && time(data.takenTime)
      || data.result === 'skipped' && data.kind === 'scheduled' && !Object.hasOwn(data, 'takenDate') && !Object.hasOwn(data, 'takenTime'))
    && (data.kind !== 'asNeeded' || record.date === data.takenDate && clockMilliseconds(record.time) === clockMilliseconds(data.takenTime))
    && optional(data, 'injection', value => data.route === 'injection' && injection(value));
}

function scan(data) {
  return ['crlMm', 'heartRateBpm', 'sacSizeMm', 'weightG'].every(key => optional(data, key, positive))
    && optional(data, 'gestationalWeeks', integer(0, Number.MAX_SAFE_INTEGER))
    && optional(data, 'gestationalDays', integer(0, 6))
    && optionalText(data, 'place', 'findings', 'notes') && optional(data, 'photoIds', photoIds);
}

function lab(data) {
  const { value, comparator } = data;
  return hasText(data.name) && hasText(value) && member('=', '<', '>')(comparator)
    && (!typedComparator(value) || typedComparator(value) === comparator && hasText(value.trim().slice(1)))
    && optionalText(data, 'unit', 'referenceRange', 'notes') && optional(data, 'photoId', hasText);
}

function bump(data, record, today = localDate(new Date())) {
  return record.status === 'confirmed' && record.date <= today && hasText(data.photoId)
    && optional(data, 'note', note => hasText(note) && note === note.trim() && note.length <= BUMP_NOTE_LIMIT)
    && Object.keys(data).every(member('photoId', 'note'));
}

export function validNote(data) {
  return hasText(data.section) && hasText(data.title) && data.title.length <= NOTE_TITLE_LIMIT
    && string(data.body) && data.body.length <= NOTE_BODY_LIMIT;
}

export const checklistRecordId = item => `checklist-${item}`;

function checklist(data, record) {
  if (record.status !== 'confirmed' || !boolean(data.done)) return false;
  if (Object.hasOwn(data, 'item')) {
    return hasText(data.item) && record.id === checklistRecordId(data.item) && boolean(data.hidden)
      && Object.keys(data).every(member('item', 'done', 'hidden'));
  }
  return CHECKLISTS.some(list => list.id === data.list) && hasText(data.title)
    && data.title === data.title.trim() && data.title.length <= CHECKLIST_TITLE_LIMIT
    && Object.keys(data).every(member('list', 'title', 'done'));
}

export function isKickInProgress(record) {
  return record.type === 'kicks' && !Object.hasOwn(record.data, 'endedAt');
}

function kicks(data, record) {
  const { startedAt, taps, endedAt } = data;
  if (record.status !== 'confirmed' || !time(record.time) || !isTimestamp(startedAt)
    || !Array.isArray(taps) || taps.length > KICK_TARGET
    || !Object.keys(data).every(member('startedAt', 'taps', 'endedAt'))) return false;

  let previous = Date.parse(startedAt);
  for (const tap of taps) {
    if (!isTimestamp(tap) || Date.parse(tap) < previous) return false;
    previous = Date.parse(tap);
  }
  if (isKickInProgress(record)) return taps.length < KICK_TARGET;
  return isTimestamp(endedAt) && Date.parse(endedAt) >= previous;
}

export function isContractionInProgress(record) {
  return record.type === 'contractions' && !Object.hasOwn(record.data, 'endedAt');
}

function contractions(data, record) {
  const { startedAt, items, endedAt } = data;
  if (record.status !== 'confirmed' || !time(record.time) || !isTimestamp(startedAt)
    || !Array.isArray(items) || items.length === 0 || items.length > MAX_CONTRACTIONS
    || !Object.keys(data).every(member('startedAt', 'items', 'endedAt'))) return false;

  const inProgress = isContractionInProgress(record);
  let previous = Date.parse(startedAt);
  for (const [index, item] of items.entries()) {
    if (!isObject(item) || !Object.keys(item).every(member('start', 'end'))
      || !isTimestamp(item.start) || Date.parse(item.start) < previous) return false;
    if (!Object.hasOwn(item, 'end')) return inProgress && index === items.length - 1;
    if (!isTimestamp(item.end) || Date.parse(item.end) < Date.parse(item.start)) return false;
    previous = Date.parse(item.end);
  }
  return inProgress || isTimestamp(endedAt) && Date.parse(endedAt) >= previous;
}

export function validContractionRule(rule) {
  return rule === null || isObject(rule) && Object.keys(rule).length === 3
    && Object.entries(CONTRACTION_RULE_RANGES).every(([key, [min, max]]) =>
      Object.hasOwn(rule, key) && integer(min, max)(rule[key]));
}

const validators = {
  appointment, checkin, symptom, contact, medicine, dose, scan, lab, bump, note: validNote, checklist, kicks, contractions,
};

export class EntryValidationError extends Error {}

export function validateRecord(record, today) {
  if (!(isObject(record) && hasText(record.id) && hasText(record.type) && isCalendarDate(record.date)
    && optional(record, 'time', time) && status(record.status) && optional(record, 'source', source)
    && isObject(record.data) && isTimestamp(record.createdAt) && isTimestamp(record.updatedAt))) {
    throw new EntryValidationError('An entry is invalid.');
  }
  if (Object.hasOwn(validators, record.type) && !validators[record.type](record.data, record, today)) {
    throw new EntryValidationError(`The ${record.type === 'checkin' ? 'check-in' : record.type} details are invalid.`);
  }
}

export function validSymptomPreferences(value) {
  if (!isObject(value) || !Array.isArray(value.custom) || !Array.isArray(value.hidden)) return false;
  const defaults = DEFAULT_SYMPTOMS.map(option => option.id);
  const { custom, hidden } = value;
  return custom.every(option => isObject(option) && hasText(option.id) && hasText(option.name))
    && distinct([...defaults, ...custom.map(option => option.id)])
    && hidden.every(hasText) && distinct(hidden);
}

export function recordKey(record) {
  if (record.type === 'checkin') return `checkin:${record.date}`;
  if (record.type === 'dose' && record.data.kind === 'scheduled') return `dose:${doseSlot(record.data.medicineId, record.date, record.time)}`;
  if (record.type === 'checklist' && Object.hasOwn(record.data, 'item')) return `checklist:${record.data.item}`;
  return null;
}

export function recordPhotoIds({ data }) {
  return [...new Set([
    ...(Array.isArray(data.photoIds) ? data.photoIds.filter(hasText) : []), data.photoId, data.injection?.photoId,
  ].filter(hasText))];
}

export function entryPhotoIds({ type, data }) {
  if (type === 'scan') return data.photoIds ?? [];
  const id = type === 'lab' || type === 'bump' ? data.photoId : type === 'dose' ? data.injection?.photoId : undefined;
  return id ? [id] : [];
}

export function validateRecordPhotos(record, files) {
  if (entryPhotoIds(record).some(id => !files.get(id)?.mime.toLowerCase().startsWith('image/'))) {
    throw new EntryValidationError('A photo referenced by an entry is missing or invalid.');
  }
}

function applyFields(previous, changes) {
  return Object.fromEntries(Object.entries({ ...previous, ...changes }).filter(([, value]) => value !== undefined));
}

export function updateRecord(previous, id, fields, now) {
  const { data, ...entry } = fields;
  const timestamp = now.toISOString();
  const updatedAt = previous && Date.parse(previous.updatedAt) >= now.getTime()
    ? new Date(Date.parse(previous.updatedAt) + 1).toISOString() : timestamp;
  return {
    ...applyFields(previous, entry), id, status: fields.status ?? previous?.status ?? 'reported',
    data: applyFields(previous?.data, data), createdAt: previous?.createdAt ?? timestamp, updatedAt,
  };
}
