import { icon } from './art.js';
import { daysBetween, formatShortDate, formatTime, localDate, shiftDate } from './dates.js';
import { asNeededOn, doseSlot, dosesOn, nextInjection } from './medicines.js';
import { compactRowButton, dateStepper, saveError, statusLine, titleCase, trackCard } from './track-ui.js';
import { button, element, feedback, runAction } from './ui.js';

function medicineRecords(records) {
  return {
    plans: records.filter(record => record.type === 'medicine').sort((a, b) => a.data.name.localeCompare(b.data.name)),
    doses: records.filter(record => record.type === 'dose'),
  };
}

function doseRow(slot, doses, actions, historical = false) {
  const { record, plan, medicine, time } = slot;
  const data = record?.data ?? plan;
  const scheduled = data.kind !== 'asNeeded';
  const placement = !record && data.route === 'injection' ? nextInjection(medicine, doses) : {};
  const side = record ? data.injection?.side : placement.side;
  const site = record ? data.injection?.site : placement.mode === 'same' ? placement.area : undefined;
  const place = side ? titleCase(side) : site;
  const title = place ? `${data.name} · ${place}` : data.name;
  let timing = formatTime(time);
  if (record) timing = data.result === 'taken' ? `Taken ${formatTime(data.takenTime)}` : 'Skipped';
  else if (historical) timing += ' · Not recorded';
  const row = element('li', 'compact-dose');
  const error = feedback();
  const detail = `${data.dose} · ${timing}`;
  const open = () => actions.openDose(slot);
  row.append(compactRowButton(title, detail, open, statusLine(record ?? plan, { hidePlanned: scheduled, showSource: false })));
  if (!record && historical) {
    const add = button('Add to log', 'secondary add-to-log', open);
    add.setAttribute('aria-label', `Add to log: ${data.name}, ${formatTime(time)}`);
    row.append(add);
  } else {
    const markTaken = () => runAction(row, error, () => actions.quickDose(slot, doses), saveError('Bloom couldn’t record this dose.'));
    const check = button('', `dose-check${record ? ` ${data.result}` : ''}`, record ? undefined : markTaken,
      icon(data.result === 'skipped' ? 'minus' : 'check'));
    const label = record ? data.name : `Mark ${data.name} taken`;
    check.setAttribute('aria-label', [label, side ? `${side} side` : site, timing].filter(Boolean).join(', '));
    if (record) check.setAttribute('aria-disabled', 'true');
    if (!historical) check.dataset.doseSlot = doseSlot(medicine.id, slot.date, time);
    row.append(check);
  }
  row.append(error);
  return row;
}

function planWarnings(plans, date, actions, allowMove) {
  const due = plans.filter(plan => plan.data.lastDay && daysBetween(date, plan.data.lastDay) <= 7);
  if (!due.length) return null;
  const list = element('ul', 'compact-list');
  for (const plan of due) {
    const { name, lastDay, lastDayConfirmed } = plan.data;
    const ended = lastDay < date;
    const item = element('li', 'plan-warning-row');
    const summary = element('p');
    summary.append(element('strong', '', name), ` · ${formatShortDate(lastDay)}`);
    if (ended) summary.append(' ', element('span', 'status-tag', 'Plan ended'));
    if (!lastDayConfirmed) summary.append(' ', element('span', 'entry-muted', 'Not confirmed yet.'));
    item.append(summary);
    if (ended && allowMove) {
      const error = feedback();
      item.append(button('Move to past', 'quiet-action', () => runAction(item, error, () => actions.movePast(plan),
        saveError('Bloom couldn’t move this medicine to Past.'))), error);
    }
    list.append(item);
  }
  const card = trackCard('Last days on your plan', list, element('p', 'entry-muted', 'Check with your care team before stopping.'));
  card.classList.add('medicine-warning');
  return card;
}

export function todayMedicines(records, date, actions, allowMove = false) {
  const { plans, doses } = medicineRecords(records);
  const active = plans.filter(plan => plan.data.state === 'active');
  if (!active.length) return [];
  const rows = dosesOn(active, doses, date).filter(entry => entry.plan).map(slot => doseRow(slot, doses, actions));
  const asNeeded = asNeededOn(active, date).length > 0;
  const card = trackCard('Today’s medicines');
  card.classList.add('today-doses');
  if (rows.length) {
    const list = element('ul', 'compact-list');
    list.append(...rows);
    card.append(list);
  }
  if (asNeeded) card.append(button('Log an as-needed dose', 'quiet-action', actions.logAsNeeded));
  if (!rows.length && !asNeeded) card.append(element('p', 'entry-muted', 'No doses due today.'));
  const warnings = planWarnings(active, date, actions, allowMove);
  return warnings ? [card, warnings] : [card];
}

function planList(title, plans, actions) {
  const list = element('ul', 'compact-list');
  for (const record of plans) {
    const { schedule, name, dose } = record.data;
    const detail = schedule.kind === 'asNeeded' ? 'As needed'
      : `${schedule.kind === 'daily' ? 'Every day' : `Every ${schedule.everyDays} days`} at ${schedule.times.map(formatTime).join(', ')}`;
    const item = element('li');
    item.append(compactRowButton(name, `${dose} · ${detail}`, () => actions.medicine(record), statusLine(record, { showSource: false })));
    list.append(item);
  }
  return trackCard(title, list.childElementCount ? list : element('p', 'entry-muted', 'No active medicines.'));
}

export function medicineScreen(state, now, view, actions) {
  const date = localDate(now);
  const { plans, doses } = medicineRecords(state.records);
  const active = plans.filter(plan => plan.data.state === 'active');
  const past = plans.filter(plan => plan.data.state === 'past');
  const day = view.medicineDate && view.medicineDate <= date ? view.medicineDate : shiftDate(date, -1) ?? date;
  const history = dosesOn(plans, doses, day);
  const dosesThroughDay = day < date ? doses.filter(dose => dose.data.takenDate <= day) : doses;
  const historyList = element('ul', 'compact-list');
  historyList.append(...history.map(slot => doseRow(slot, dosesThroughDay, actions, true)));
  const historyBody = history.length ? historyList : element('p', 'entry-muted', 'No doses on this day.');
  return [button('Add a medicine', 'primary', () => actions.medicine()), ...todayMedicines(state.records, date, actions, true),
    planList('Active medicines', active, actions), ...(past.length ? [planList('Past medicines', past, actions)] : []),
    trackCard('Dose history', dateStepper(day, date, actions.medicineDay, 'History date'), historyBody)];
}
