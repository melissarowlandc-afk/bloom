import { CHECKLISTS } from './checklist-data.js';
import { localDate } from './dates.js';
import { checklistRecordId, updateRecord } from './records.js';

function currentGroup(list, groups, week) {
  if (!Number.isFinite(week)) return null;
  if (list === 'safe' && week < groups[0].fromWeek) return groups[0].id;
  if (week > groups.at(-1).toWeek) return groups.at(-1).id;
  return groups.find(group => week >= group.fromWeek && week <= group.toWeek)?.id ?? null;
}

function itemState(item, record) {
  const done = record?.data.done ?? false;
  return {
    ...item, record, recordId: record?.id ?? checklistRecordId(item.id),
    done, hidden: record?.data.hidden ?? false, doneDate: done ? record.date : null,
  };
}

export function checklistView(list, records, week) {
  const definition = CHECKLISTS.find(entry => entry.id === list);
  const builtIn = new Map();
  const own = [];
  for (const record of records) {
    if (record.type !== 'checklist') continue;
    if (Object.hasOwn(record.data, 'item')) builtIn.set(record.data.item, record);
    else if (record.data.list === list) own.push(record);
  }

  const groups = definition.groups.map(group => ({
    ...group, items: group.items.map(item => itemState(item, builtIn.get(item.id))),
  }));
  if (own.length) {
    own.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    groups.push({
      id: 'my-items', title: 'My items',
      items: own.map(record => itemState({ id: record.id, title: record.data.title }, record)),
    });
  }

  const hidden = [];
  const progress = { done: 0, total: 0 };
  for (const { items } of groups) {
    for (const item of items) {
      if (item.hidden) hidden.push(item);
      else {
        progress.total++;
        if (item.done) progress.done++;
      }
    }
  }
  return { groups, hidden, progress, currentGroup: currentGroup(list, definition.groups, week) };
}

function checklistRecord(previous, id, data, now) {
  return updateRecord(previous, id, { type: 'checklist', status: 'confirmed', date: localDate(now), data }, now);
}

function builtInRecord(previous, item, changes, now) {
  const data = { item, done: previous?.data.done ?? false, hidden: previous?.data.hidden ?? false, ...changes };
  return checklistRecord(previous, checklistRecordId(item), data, now);
}

export function toggleRecord(previous, item, now) {
  if (!previous) return builtInRecord(previous, item, { done: true }, now);
  return checklistRecord(previous, previous.id, { done: !previous.data.done }, now);
}

export function hideRecord(previous, item, now) {
  return builtInRecord(previous, item, { hidden: true }, now);
}

export function showRecord(previous, item, now) {
  return builtInRecord(previous, item, { hidden: false }, now);
}

export function ownItemRecord(previous, { id, list, title }, now) {
  const data = { list, title: title.trim(), done: previous?.data.done ?? false };
  return checklistRecord(previous, previous?.id ?? id, data, now);
}
