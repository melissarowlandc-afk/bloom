import { clockMilliseconds, localClockMilliseconds, localDate } from './dates.js';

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
  const existing = { ...previous };
  delete existing.time;
  const { date, time, ...data } = fields;
  const timestamp = now.toISOString();
  const updatedAt = previous && Date.parse(previous.updatedAt) >= now.getTime()
    ? new Date(Date.parse(previous.updatedAt) + 1).toISOString()
    : timestamp;
  return {
    ...existing,
    id,
    type: 'appointment',
    date,
    ...(time ? { time } : {}),
    status: previous?.status ?? 'planned',
    data: { ...previous?.data, ...data },
    createdAt: previous?.createdAt ?? timestamp,
    updatedAt,
  };
}
