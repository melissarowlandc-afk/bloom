import { clockMilliseconds, daysBetween, formatTime, gestationalDays, shiftDate } from './dates.js';
import { estimateSize, lengthForDays, weeksFromCrl } from './size.js';
import { uncertainStatus } from './status.js';

export function scanLengthMm(value, unit) {
  if (value === '') return undefined;
  if (unit === 'mm') return Number(value);
  // Shift the decimal exponent before parsing so conversion introduces no extra digits.
  const [digits, exponent = '0'] = value.toLowerCase().split('e');
  return Number(`${digits}e${Number(exponent) + 1}`);
}

function compareResultDates(a, b) {
  const time = record => record.time ? clockMilliseconds(record.time) : -1;
  return a.date.localeCompare(b.date) || time(a) - time(b);
}

export function groupResultsByDate(records, filter) {
  const results = records.filter(record => (record.type === 'scan' || record.type === 'lab')
    && (filter === 'all' || record.type === filter));
  results.sort((a, b) => compareResultDates(b, a));
  const groups = [];
  for (const record of results) {
    if (groups.at(-1)?.date !== record.date) groups.push({ date: record.date, records: [] });
    groups.at(-1).records.push(record);
  }
  return groups;
}

export function resultSections(records, filter) {
  const groups = groupResultsByDate(records, filter);
  const scans = groups.flatMap(group => group.records.filter(record => record.type === 'scan'));
  const newestScan = filter === 'all' ? scans[0] : undefined;
  if (newestScan) {
    const index = groups.findIndex(group => group.date === newestScan.date);
    const group = groups[index];
    group.records = group.records.filter(record => record !== newestScan);
    if (!group.records.length) groups.splice(index, 1);
  }
  return { groups, scans, newestScan };
}

export function typedComparator(value) {
  return /^\s*([<>=])/.exec(value)?.[1];
}

export function labReading({ value, comparator }) {
  return comparator === '=' || typedComparator(value) ? value : `${comparator}${value}`;
}

export function labRowDetail({ data, time }) {
  const reading = `${labReading(data)}${data.unit ? ` ${data.unit}` : ''}`;
  return time ? `${formatTime(time)} · ${reading}` : reading;
}

function numericValue({ value }) {
  const number = value.trim().replace(/^[<>=]\s*/, '');
  if (!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(number)) return null;
  const parsed = Number(number.replaceAll(',', ''));
  return Number.isFinite(parsed) ? parsed : null;
}

export function labSeries(labs) {
  const groups = new Map();
  for (const record of labs) {
    const { name, unit } = record.data;
    const key = JSON.stringify([name.trim().toLowerCase(), (unit ?? '').trim()]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return [...groups].filter(([, records]) => records.length >= 2).map(([key, records]) => {
    records.sort(compareResultDates);
    const points = records.map(record => ({
      record, x: daysBetween(records[0].date, record.date), y: numericValue(record.data),
      reading: labReading(record.data), limit: record.data.comparator !== '=',
      uncertain: uncertainStatus(record.status),
    }));
    const { name, unit } = records[0].data;
    return { key, name: name.trim(), unit: (unit ?? '').trim(), points };
  }).sort((a, b) => compareResultDates(b.points.at(-1).record, a.points.at(-1).record));
}

export function exactLabRuns(points) {
  const runs = [];
  let current;
  for (const point of points) {
    if (point.y === null || point.limit || point.uncertain) current = undefined;
    else {
      if (!current) runs.push(current = []);
      current.push(point);
    }
  }
  return runs;
}

export function lengthSeries(dueDate, scans, today) {
  const { offsetDays, basis } = estimateSize(dueDate, today, scans);
  const lengthAt = day => lengthForDays(day + offsetDays);
  const measured = scans.filter(scan => !uncertainStatus(scan.status) && weeksFromCrl(scan.data.crlMm) !== null)
    .map(scan => ({ x: gestationalDays(dueDate, scan.date), y: scan.data.crlMm, record: scan }))
    .filter(point => lengthAt(point.x) !== null).sort((a, b) => a.x - b.x);
  if (!measured.length) return { measured, estimated: [], basis };
  const estimated = [];
  const last = measured.at(-1).x + 28;
  for (let day = measured[0].x - 14; day <= last; day += 1) {
    const length = lengthAt(day);
    if (length !== null) estimated.push({ x: day, y: length });
  }
  return { measured, estimated, basis };
}

export function dateTicks(firstDate, span) {
  const offsets = span > 3 ? [0, Math.floor(span / 2), span] : span ? [0, span] : [0];
  return offsets.map(value => ({ value, date: shiftDate(firstDate, value) }));
}
