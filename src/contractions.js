import { gestationalDays, localDate, localTime } from './dates.js';
import { isContractionInProgress, MAX_CONTRACTIONS, updateRecord } from './records.js';

const MINUTE_MS = 60_000;

export function startSession(now) {
  const startedAt = now.toISOString();
  return updateRecord(null, `contractions-${startedAt}`, {
    type: 'contractions', date: localDate(now), time: localTime(now), status: 'confirmed',
    data: { startedAt, items: [{ start: startedAt }] },
  }, now);
}

function tapTime(last, now) {
  // Keep taps in order if the device clock moves back during a session.
  return new Date(Math.max(Date.parse(last.end ?? last.start), now.getTime())).toISOString();
}

export function startContraction(record, now) {
  if (!isContractionInProgress(record)) return record;
  const { items } = record.data;
  const last = items.at(-1);
  if (!last.end || items.length === MAX_CONTRACTIONS) return record;
  return updateRecord(record, record.id, { data: { items: [...items, { start: tapTime(last, now) }] } }, now);
}

export function endContraction(record, now) {
  if (!isContractionInProgress(record)) return record;
  const { items } = record.data;
  const last = items.at(-1);
  if (last.end) return record;
  const finished = { ...last, end: tapTime(last, now) };
  return updateRecord(record, record.id, { data: { items: [...items.slice(0, -1), finished] } }, now);
}

export function undoLastTap(record) {
  if (!isContractionInProgress(record)) return record;
  const { items } = record.data;
  const { start, end } = items.at(-1);
  const remaining = items.slice(0, -1);
  if (end) remaining.push({ start });
  return remaining.length ? { ...record, data: { ...record.data, items: remaining } } : null;
}

export function endSession(record, now) {
  if (!isContractionInProgress(record)) return record;
  const { items } = record.data;
  const last = items.at(-1);
  const endedAt = tapTime(last, now);
  const finished = last.end ? items : [...items.slice(0, -1), { ...last, end: endedAt }];
  return updateRecord(record, record.id, { data: { items: finished, endedAt } }, now);
}

function timingStats(items, from, to) {
  let count = 0;
  let gaps = 0;
  let totalApart = 0;
  let finished = 0;
  let totalLength = 0;
  let previous;
  for (const { start, end } of items) {
    const startMs = Date.parse(start);
    if (startMs > to) break;
    if (startMs >= from) {
      count++;
      if (previous !== undefined) {
        gaps++;
        totalApart += startMs - previous;
      }
      if (end) {
        finished++;
        totalLength += Date.parse(end) - startMs;
      }
    }
    previous = startMs;
  }
  return { count, avgApartMs: gaps ? totalApart / gaps : null, avgLengthMs: finished ? totalLength / finished : null };
}

export function lastHour(record, now) {
  const to = now.getTime();
  return timingStats(record?.data.items ?? [], to - 60 * MINUTE_MS, to);
}

export function sessionStats(record) {
  return timingStats(record.data.items, -Infinity, Infinity);
}

export function ruleMatch(record, rule, now) {
  if (!record) return 'not-enough';
  const { items } = record.data;
  const to = now.getTime();
  const from = to - rule.forMin * MINUTE_MS;
  if (Date.parse(items[0].start) > from) return 'not-enough';
  const { count, avgApartMs, avgLengthMs } = timingStats(items, from, to);
  if (count < 2) return 'not-enough';

  const latest = items.findLast(item => Date.parse(item.start) <= to);
  const apartMs = rule.apartMin * MINUTE_MS;
  if (avgApartMs <= apartMs && avgLengthMs !== null && avgLengthMs >= rule.lengthSec * 1000
    && (to - Date.parse(latest.start) <= apartMs || !items.at(-1).end)) return 'match';
  return 'no-match';
}

export function formatSpan(ms, { long = false } = {}) {
  const seconds = Math.round(ms / 1000);
  const units = [
    [Math.floor(seconds / 3600), 'h', 'hour'],
    [Math.floor(seconds / 60) % 60, 'min', 'minute'],
    [seconds % 60, 's', 'second'],
  ];
  return units.filter(([value, short]) => value > 0 || seconds === 0 && short === 's')
    .map(([value, short, word]) => `${value} ${long ? word + (value === 1 ? '' : 's') : short}`).join(' ');
}

export function formatRule(rule) {
  const period = rule.forMin === 60 ? '1 hour' : formatSpan(rule.forMin * MINUTE_MS);
  return `${rule.apartMin} min apart or less · ${formatSpan(rule.lengthSec * 1000)} long or more · for ${period}`;
}

export const formatContractions = count => `${count} ${count === 1 ? 'contraction' : 'contractions'}`;

export function finishedSessions(records) {
  return records.filter(record => record.type === 'contractions' && !isContractionInProgress(record))
    .sort((a, b) => Date.parse(b.data.startedAt) - Date.parse(a.data.startedAt)
      || Date.parse(b.data.endedAt) - Date.parse(a.data.endedAt));
}

export function contractionCard(records, settings, now) {
  const running = records.find(isContractionInProgress);
  if (running) return { kind: 'inProgress', record: running };
  if (!settings.dueDate || gestationalDays(settings.dueDate, localDate(now)) < 252) return { kind: 'hidden' };
  const [last] = finishedSessions(records);
  return last ? { kind: 'last', record: last } : { kind: 'start' };
}
