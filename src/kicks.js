import { formatShortDate, formatWeekday, gestationalDays, localDate, localTime } from './dates.js';
import { isKickInProgress, KICK_TARGET, updateRecord } from './records.js';

export function startCount(now) {
  const startedAt = now.toISOString();
  return updateRecord(null, `kick-${startedAt}`, {
    type: 'kicks', date: localDate(now), time: localTime(now), status: 'confirmed', data: { startedAt, taps: [] },
  }, now);
}

function eventTime({ data }, now) {
  const previous = Date.parse(data.taps.at(-1) ?? data.startedAt);
  // Keep the event order if the device clock moves back during a count.
  return new Date(Math.max(previous, now.getTime())).toISOString();
}

export function addTap(record, now) {
  if (!isKickInProgress(record)) return record;
  const tap = eventTime(record, now);
  const taps = [...record.data.taps, tap];
  const data = taps.length === KICK_TARGET ? { taps, endedAt: tap } : { taps };
  return updateRecord(record, record.id, { data }, now);
}

export function undoTap(record) {
  if (!isKickInProgress(record) || !record.data.taps.length) return record;
  return { ...record, data: { ...record.data, taps: record.data.taps.slice(0, -1) } };
}

export function finishCount(record, now) {
  if (!isKickInProgress(record)) return record;
  return updateRecord(record, record.id, { data: { endedAt: eventTime(record, now) } }, now);
}

export function kickSummary({ data }, now) {
  const count = data.taps.length;
  const finished = Object.hasOwn(data, 'endedAt');
  const end = finished ? Date.parse(data.endedAt) : now.getTime();
  const elapsedMs = Math.max(0, end - Date.parse(data.startedAt));
  return { count, elapsedMs, finished, early: finished && count < KICK_TARGET };
}

export function formatTimer(ms) {
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const pad = value => String(value).padStart(2, '0');
  const tail = pad(seconds % 60);
  return hours ? `${hours}:${pad(minutes)}:${tail}` : `${minutes}:${tail}`;
}

export function formatKickDuration(ms, { long = false } = {}) {
  const minutes = Math.floor(ms / 60_000);
  const unit = (amount, full, short) => `${amount} ${long ? `${full}${amount === 1 ? '' : 's'}` : short}`;
  if (!minutes) return `under ${unit(1, 'minute', 'min')}`;
  const remainder = unit(minutes % 60, 'minute', 'min');
  return minutes < 60 ? remainder : `${unit(Math.floor(minutes / 60), 'hour', 'h')} ${remainder}`;
}

export const formatKickDate = date => `${formatWeekday(date)}, ${formatShortDate(date)}`;
export const formatMovements = count => `${count} ${count === 1 ? 'movement' : 'movements'}`;

export function finishedCounts(records) {
  return records.filter(record => record.type === 'kicks' && !isKickInProgress(record))
    .sort((a, b) => Date.parse(b.data.startedAt) - Date.parse(a.data.startedAt)
      || Date.parse(b.data.endedAt) - Date.parse(a.data.endedAt));
}

export function kickCard(records, settings, now) {
  const running = records.find(isKickInProgress);
  if (running) return { kind: 'inProgress', record: running };
  if (!settings.dueDate || gestationalDays(settings.dueDate, localDate(now)) < 196) return { kind: 'hidden' };
  const [last] = finishedCounts(records);
  return last ? { kind: 'last', record: last } : { kind: 'start' };
}
