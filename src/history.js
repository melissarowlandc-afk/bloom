import { validNote } from './records.js';

export const HISTORY_SECTION = 'history';

export function isHistoryNote(record) {
  return record.type === 'note' && record.data.section === HISTORY_SECTION && validNote(record.data);
}

export function searchHistoryNotes(records, query) {
  const term = query.trim().toLowerCase();
  return records.filter(record => isHistoryNote(record)
    && (record.data.title.toLowerCase().includes(term) || record.data.body.toLowerCase().includes(term)))
    .sort((a, b) => a.data.title.localeCompare(b.data.title, undefined, { sensitivity: 'base' }));
}

export function historyQueryAfterSave(query, savedNote, editing) {
  return editing && searchHistoryNotes([savedNote], query).length ? query : '';
}

export function historyEmptyMessage(query) {
  return query.trim() ? 'Nothing found' : 'No notes yet.';
}
