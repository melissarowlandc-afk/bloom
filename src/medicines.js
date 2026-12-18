import { clockMilliseconds, daysBetween, localDate, localTime } from './dates.js';
import { uncertainStatus } from './status.js';

export const ROUTES = {
  oral: 'By mouth', injection: 'Injection', patch: 'Patch', vaginal: 'Vaginal', skin: 'On skin', other: 'Other',
};
export const REACTIONS = ['pain', 'itch', 'bruise', 'lump'];
export const INJECTION_AREA_LIMIT = 80;

export function scheduledTimes(plan, date) {
  if (!plan || plan.state !== 'active' || date < plan.startDate || (plan.lastDay && date > plan.lastDay)) return [];
  const { kind, everyDays, times } = plan.schedule;
  if (kind === 'asNeeded' || (kind === 'interval' && daysBetween(plan.startDate, date) % everyDays !== 0)) return [];
  return times.toSorted((a, b) => clockMilliseconds(a) - clockMilliseconds(b));
}

function planSnapshot(medicine) {
  const { name, dose, route, schedule, lastDay, state } = medicine.data;
  return { startDate: medicine.date, name, dose, route, schedule, lastDay, state,
    status: medicine.status, source: medicine.source };
}

export function planOn(medicine, date) {
  const { planSince, history } = medicine.data;
  return planSince && date < planSince ? history.findLast(version => version.from <= date) : planSnapshot(medicine);
}

export function asNeededOn(medicines, date) {
  return medicines.filter(medicine => {
    const plan = planOn(medicine, date);
    return plan?.state === 'active' && plan.schedule.kind === 'asNeeded' && date >= plan.startDate
      && (!plan.lastDay || date <= plan.lastDay);
  });
}

function planKey({ schedule, ...plan }) {
  const { kind, everyDays, times } = schedule ?? {};
  const clocks = Array.isArray(times) ? times.map(clockMilliseconds).sort((a, b) => a - b) : [];
  return JSON.stringify({ ...plan, schedule: { kind, everyDays, times: clocks } });
}

export function medicineHistory(previous, next, today) {
  if (!previous) return {};
  const before = planSnapshot(previous);
  if (planKey(before) === planKey(planSnapshot(next))) return {};
  const { planSince, history = [] } = previous.data;
  if (planSince && today <= planSince) return {};
  const snapshot = Object.fromEntries(Object.entries(before).filter(([, value]) => value !== undefined));
  return { planSince: today, history: [...history, { ...snapshot, from: planSince ?? '0001-01-01' }] };
}

export function doseSlot(medicineId, date, time) {
  return JSON.stringify([medicineId, date, clockMilliseconds(time)]);
}

function compareScheduled(a, b) {
  return clockMilliseconds(a.time) - clockMilliseconds(b.time) || a.date.localeCompare(b.date);
}

export function dosesOn(medicines, doses, date) {
  const saved = doses.filter(dose => dose.date === date);
  const slots = new Map(saved.filter(dose => dose.data.kind === 'scheduled')
    .map(dose => [doseSlot(dose.data.medicineId, date, dose.time), dose]));
  const expected = medicines.flatMap(medicine => {
    const plan = planOn(medicine, date);
    return scheduledTimes(plan, date).map(time => {
      const record = slots.get(doseSlot(medicine.id, date, time));
      return { date, time, plan, medicine, record };
    });
  });
  const displayed = new Set(expected.map(slot => slot.record?.id));
  const additional = saved.filter(dose => !displayed.has(dose.id))
    .map(record => ({ date, time: record.time, record }));
  return [...expected, ...additional].sort(compareScheduled);
}

export function lastTaken(doses, medicineId, predicate = () => true) {
  return doses.filter(record => record.data.medicineId === medicineId && record.data.result === 'taken' && predicate(record))
    .sort((a, b) => b.data.takenDate.localeCompare(a.data.takenDate)
      || clockMilliseconds(b.data.takenTime) - clockMilliseconds(a.data.takenTime)
      || Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
}

function injectionPlacement(medicine, doses, excludeId) {
  const { mode = 'alternate', area: configuredArea, startSide = 'left', sideSetAt } = medicine?.data.injectionSite ?? {};
  const area = configuredArea?.trim() || undefined;
  if (mode === 'same') return { mode, area, side: undefined, last: undefined };

  const recent = lastTaken(doses, medicine?.id, record => record.id !== excludeId && record.data.route === 'injection'
    && record.data.injection?.side && !uncertainStatus(record.status));
  const last = recent?.data.injection.side;
  let side = startSide;
  if (recent && (!sideSetAt || Date.parse(recent.createdAt) > Date.parse(sideSetAt))) {
    side = last === 'left' ? 'right' : 'left';
  }
  return { mode, area, side, last };
}

export function nextInjection(medicine, doses) {
  const { mode, area, side } = injectionPlacement(medicine, doses);
  return { mode, area, side };
}

export function injectionSide(medicine, doses, excludeId) {
  const { mode, area, side, last } = injectionPlacement(medicine, doses, excludeId);
  return { mode, area, last, suggested: side };
}

export function scheduledDose(medicine, slot, result, { takenDate, takenTime, side, site } = {}) {
  const { name, dose, route } = planOn(medicine, slot.date);
  const injection = { ...(side && { side }), ...(site && { site }) };
  return {
    type: 'dose', date: slot.date, time: slot.time, status: 'reported',
    data: {
      medicineId: medicine.id, kind: 'scheduled', name, dose, route, result, notes: '',
      ...(result === 'taken' && { takenDate, takenTime }),
      ...(route === 'injection' && result === 'taken' && (side || site) && { injection }),
    },
  };
}

export function quickDose(medicine, slot, result, now, doses = []) {
  const placement = planOn(medicine, slot.date).route === 'injection' && result === 'taken'
    ? nextInjection(medicine, doses) : {};
  return scheduledDose(medicine, slot, result, {
    takenDate: localDate(now), takenTime: localTime(now), side: placement.side,
    site: placement.mode === 'same' ? placement.area : undefined,
  });
}
