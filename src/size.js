import { sizeComparison } from './compare.js';
import { formatShortDate, gestationalDays, isCalendarDate } from './dates.js';
import { uncertainStatus } from './status.js';

const MIN_CRL_MM = 2;
const MAX_CRL_MM = 120;

// Hadlock (Radiology, 1992), with CRL in centimeters and age in weeks.
export function weeksFromCrl(lengthMm) {
  if (!Number.isFinite(lengthMm) || lengthMm < MIN_CRL_MM || lengthMm > MAX_CRL_MM) return null;
  const c = lengthMm / 10;
  return Math.exp(1.684969 + 0.315646 * c - 0.049306 * c ** 2 + 0.004057 * c ** 3 - 0.000120456 * c ** 4);
}

const MIN_CRL_DAYS = weeksFromCrl(MIN_CRL_MM) * 7;
const MAX_CRL_DAYS = weeksFromCrl(MAX_CRL_MM) * 7;

export function lengthForDays(days) {
  if (!Number.isFinite(days) || days < MIN_CRL_DAYS || days > MAX_CRL_DAYS) return null;
  let low = MIN_CRL_MM;
  let high = MAX_CRL_MM;
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    if (weeksFromCrl(middle) * 7 < days) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

// Hadlock (Radiology, 1991), with age in exact weeks and weight in grams.
export function weightForDays(days) {
  const weeks = days / 7;
  if (!Number.isFinite(weeks) || weeks < 10 || weeks > 40) return null;
  return Math.exp(0.578 + 0.332 * weeks - 0.00354 * weeks ** 2);
}

// Ouyang Y, Qin J, Lin G, Xiang S, Li X (BMC Pregnancy and Childbirth, 2020), doi: 10.1186/s12884-020-03186-2.
export function sacForDays(days) {
  if (!Number.isFinite(days) || days < 42 || days > 76) return null;
  return -29.180 + 1.070 * days;
}

export function sizeForDays(days) {
  return { lengthMm: lengthForDays(days), weightG: weightForDays(days), sacMm: sacForDays(days) };
}

export function estimateSize(dueDate, today, records = []) {
  const scans = records.filter(record => record.type === 'scan' && isCalendarDate(record.date)
    && record.date <= today && !uncertainStatus(record.status) && weeksFromCrl(record.data?.crlMm) !== null);
  scans.sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '')
    || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const scan = scans[0];
  const difference = scan ? weeksFromCrl(scan.data.crlMm) * 7 - gestationalDays(dueDate, scan.date) : 0;
  const offsetDays = Math.max(-7, Math.min(7, difference));
  return {
    ...sizeForDays(gestationalDays(dueDate, today) + offsetDays),
    offsetDays,
    basis: scan ? { type: 'scan', date: scan.date } : { type: 'dates' },
  };
}

export function dailyGrowth(estimate, dueDate, today) {
  if (!estimate) return null;
  const kind = sizeComparison(estimate)?.kind;
  if (!kind) return null;

  const days = gestationalDays(dueDate, today) + estimate.offsetDays;
  const measurement = kind === 'length' ? 'lengthMm' : 'weightG';
  const current = sizeForDays(days)[measurement];
  const previous = sizeForDays(days - 1)[measurement];
  if (current === null || previous === null) return null;

  const growth = current - previous;
  if (growth <= 0) return null;
  return kind === 'length' ? { kind, mm: growth } : { kind, g: growth };
}

export function estimateCaption(basis) {
  return basis.type === 'scan'
    ? `Estimate from your dates and ${formatShortDate(basis.date)} scan`
    : 'Estimate from your dates';
}

export function formatLength(lengthMm) {
  return lengthMm < 30 ? `${Math.round(lengthMm)} mm` : `${(lengthMm / 10).toFixed(1)} cm`;
}

export function formatWeight(weightG) {
  return weightG < 1000 ? `${Math.round(weightG)} g` : `${(weightG / 1000).toFixed(1)} kg`;
}

export function formatSac(sacMm) {
  return `${Math.round(sacMm)} mm`;
}

export function formatGrowth(growth) {
  if (growth.kind === 'length') {
    return growth.mm < 0.1 ? 'less than 0.1 mm' : `${Math.round(growth.mm * 10) / 10} mm`;
  }
  return growth.g < 1 ? 'less than 1 g' : `${Math.round(growth.g)} g`;
}
