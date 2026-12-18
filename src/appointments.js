import { clockMilliseconds, localClockMilliseconds, localDate } from './dates.js';
import { updateRecord } from './records.js';

function timeOfDay(time) {
  return time ? clockMilliseconds(time) : Infinity;
}

function compareAppointments(a, b) {
  return a.date.localeCompare(b.date) || (timeOfDay(a.time) - timeOfDay(b.time)) || 0;
}

export function groupAppointments(records, now) {
  const today = localDate(now);
  const elapsed = localClockMilliseconds(now);
  const upcoming = [];
  const past = [];
  for (const record of records) {
    if (record.type !== 'appointment') continue;
    const hasPassed = record.date < today || (record.date === today && timeOfDay(record.time) < elapsed);
    (hasPassed ? past : upcoming).push(record);
  }
  upcoming.sort(compareAppointments);
  past.sort((a, b) => compareAppointments(b, a));
  return { upcoming, past };
}

export function updateAppointment(previous, id, fields, now) {
  const { date, time, status, source, ...data } = fields;
  return updateRecord(previous, id, { type: 'appointment', date, time: time || undefined,
    status: status ?? previous?.status ?? 'planned', ...(Object.hasOwn(fields, 'source') && { source }), data }, now);
}
