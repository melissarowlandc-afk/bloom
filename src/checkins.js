import { shiftDate } from './dates.js';

export const MOODS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
export const DEFAULT_SYMPTOMS = [
  { id: 'nausea', name: 'Nausea' }, { id: 'tired', name: 'Tired' },
  { id: 'heartburn', name: 'Heartburn' }, { id: 'sore-breasts', name: 'Sore breasts' },
  { id: 'headache', name: 'Headache' }, { id: 'cramps', name: 'Cramps' },
  { id: 'bloating', name: 'Bloating' }, { id: 'trouble-sleeping', name: 'Trouble sleeping' },
];

export function symptomOptions(preferences) {
  return [...DEFAULT_SYMPTOMS, ...(preferences?.custom ?? [])].map(option => ({
    ...option, hidden: preferences?.hidden.includes(option.id) ?? false,
  }));
}

export function symptomTrend(records, id, endDate) {
  const checkins = new Map(records.filter(record => record.type === 'checkin').map(record => [record.date, record]));
  return Array.from({ length: 7 }, (_, index) => shiftDate(endDate, index - 6)).filter(Boolean).map(date => {
    const record = checkins.get(date);
    const strength = record && Object.hasOwn(record.data.strengths, id) ? record.data.strengths[id] : null;
    return { date, strength, record };
  });
}
