import { formatDate, formatShortDate, gestationalDays, shiftDate } from './dates.js';

export const BUMP_NOTE_LIMIT = 280;

export function bumpTimeline(records, dueDate) {
  const entries = records.filter(record => record.type === 'bump')
    .sort((a, b) => a.date.localeCompare(b.date) || Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const counts = new Map();
  const weeks = entries.map(record => {
    if (!dueDate) return null;
    const week = Math.floor(gestationalDays(dueDate, record.date) / 7);
    counts.set(week, (counts.get(week) ?? 0) + 1);
    return week;
  });
  const positions = new Map();
  return entries.map((record, index) => {
    const week = weeks[index];
    if (week === null) return { ...record, week, label: formatDate(record.date), chip: formatShortDate(record.date) };
    if (counts.get(week) === 1) return { ...record, week, label: `Week ${week}`, chip: String(week) };
    const position = (positions.get(week) ?? 0) + 1;
    positions.set(week, position);
    return { ...record, week, label: `Week ${week} · ${position}`, chip: `${week}·${position}` };
  });
}

export function bumpReminderDue(records, settings, today) {
  if (!settings.dueDate || settings.quietHome) return false;
  const days = gestationalDays(settings.dueDate, today);
  const week = Math.floor(days / 7);
  if (!(week >= 4 && week <= 42) || settings.bumpReminderSkippedWeek === week) return false;
  const start = shiftDate(today, -(days % 7));
  return !records.some(record => record.type === 'bump' && record.date >= start && record.date <= today);
}
