const DAY_MS = 86_400_000;
export const TERM_DAYS = 280;

export function localDate(date) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function utcMidnight(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (!year || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return NaN;
  }
  return date.getTime();
}

export function isCalendarDate(value) {
  return Number.isFinite(utcMidnight(value));
}

export function daysBetween(from, to) {
  return (utcMidnight(to) - utcMidnight(from)) / DAY_MS;
}

export function shiftDate(date, days) {
  const shifted = new Date(utcMidnight(date) + days * DAY_MS);
  const year = shifted.getUTCFullYear();
  return year >= 1 && year <= 9999 ? shifted.toISOString().slice(0, 10) : null;
}

export function localTime(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function gestationalDays(dueDate, today) {
  return TERM_DAYS - daysBetween(today, dueDate);
}

export function formatGestation(days) {
  if (days < 0) return 'Before the start date';
  const weeks = Math.floor(days / 7);
  const remainder = days % 7;
  return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}, ${remainder} ${remainder === 1 ? 'day' : 'days'}`;
}

export function trimester(days) {
  if (days < 14 * 7) return 'First trimester';
  if (days < 28 * 7) return 'Second trimester';
  return 'Third trimester';
}

export function countdown(daysUntilDue) {
  const days = Math.abs(daysUntilDue);
  const unit = days === 1 ? 'day' : 'days';
  const progress = Math.max(0, Math.min(1, (TERM_DAYS - daysUntilDue) / TERM_DAYS));
  if (daysUntilDue === 0) return { number: null, suffix: 'Due today', progress };
  return { number: days, suffix: daysUntilDue > 0 ? `${unit} to go` : `${unit} past due date`, progress };
}

const longDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });

export const formatDate = value => longDate.format(utcMidnight(value));
export const formatFullDate = value => fullDate.format(utcMidnight(value));
export const formatShortDate = value => shortDate.format(utcMidnight(value));
export const formatWeekday = value => weekday.format(utcMidnight(value));

export function clockMilliseconds(value) {
  if (typeof value !== 'string') return NaN;
  const parts = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,3}))?)?$/.exec(value);
  if (!parts) return NaN;
  const [, hours, minutes, seconds = '0', fraction = ''] = parts;
  return ((Number(hours) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000
    + Number(fraction.padEnd(3, '0'));
}

export function localClockMilliseconds(now) {
  return ((now.getHours() * 60 + now.getMinutes()) * 60 + now.getSeconds()) * 1000 + now.getMilliseconds();
}

const minuteTime = new Intl.DateTimeFormat('en-US', { timeStyle: 'short', timeZone: 'UTC' });
const secondTime = new Intl.DateTimeFormat('en-US', { timeStyle: 'medium', timeZone: 'UTC' });

export function formatTime(value) {
  const format = value.length > 5 ? secondTime : minuteTime;
  return format.format(clockMilliseconds(value));
}

export function isTimestamp(value) {
  if (typeof value !== 'string') return false;
  const parts = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?)(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  return Boolean(parts && isCalendarDate(parts[1]) && Number.isFinite(clockMilliseconds(parts[2]))
    && Number.isFinite(Date.parse(value)));
}

export function greeting(now) {
  if (now.getHours() < 12) return 'Good morning';
  if (now.getHours() < 18) return 'Good afternoon';
  return 'Good evening';
}
