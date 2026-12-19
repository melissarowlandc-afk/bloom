import { comparisonArt, contractionCardArt, daisy, flowers, icon, kickCardArt, photoReminderArt, progressRing, sprout } from './art.js';
import { backupReminderDue } from './backup.js';
import { bumpReminderDue } from './bump.js';
import { CHECKLISTS } from './checklist-data.js';
import { checklistView } from './checklists.js';
import { comparisonText, sizeComparison } from './compare.js';
import { contractionCard, formatContractions } from './contractions.js';
import { countdown, daysBetween, formatDate, formatFullDate, formatGestation, formatTime, gestationalDays,
  greeting, localDate, shiftDate, trimester } from './dates.js';
import { formatKickDate, formatKickDuration, formatMovements, kickCard, kickSummary } from './kicks.js';
import { KICK_TARGET } from './records.js';
import { dailyGrowth, estimateCaption, estimateSize, formatGrowth, formatLength, formatSac, formatWeight } from './size.js';
import { todayMedicines } from './medicine-screen.js';
import { statusLine } from './track-ui.js';
import { button, dateInput, element, feedback, input, labelField, runAction, submitButton } from './ui.js';

export const APP_VERSION = '0.8.0';

function title(text) {
  const heading = element('h1', '', text);
  heading.tabIndex = -1;
  return heading;
}

export function scene(name, back, backLabel = 'Today') {
  const header = element('header', 'scene-head');
  const heading = element('div', 'scene-title');
  if (back) heading.append(button(backLabel, 'back', back, icon('left')));
  heading.append(title(name));
  header.append(heading, flowers());
  return header;
}

export function welcome(actions) {
  const card = element('section', 'card welcome-card');
  const form = element('form', 'form-stack');
  const dueDate = dateInput();
  const error = feedback();
  form.append(labelField('Due date', dueDate), error, submitButton('Open Bloom'));
  form.addEventListener('input', () => { form.dataset.dirty = String(Boolean(dueDate.value)); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    actions.persist();
    runAction(form, error, () => actions.setDueDate(dueDate.value), 'Bloom couldn’t save your due date. Please try again.');
  });
  card.append(sprout(), title('Welcome to Bloom'), element('p', '', 'Set a due date to see how Sprout is growing.'), form,
    button('Restore from a backup', 'secondary', actions.restore));
  const content = element('div', 'welcome');
  content.append(card);
  return content;
}

function countRing(days) {
  const count = countdown(days);
  const ring = element('div', 'countdown');
  const label = element('p', 'countdown-label');
  if (count.number !== null) label.append(element('strong', '', String(count.number)), document.createTextNode(' '));
  label.append(element('span', '', count.suffix));
  ring.append(progressRing(count.progress), label, daisy());
  return ring;
}

function todayHeader(now, settings, openSettings) {
  const header = element('header', 'masthead');
  const bar = element('div', 'masthead-top');
  const brand = element('p', 'wordmark');
  brand.append(icon('flower'), document.createTextNode('Bloom'));
  const gear = button('', 'gear', openSettings, icon('settings'));
  gear.setAttribute('aria-label', 'Settings');
  bar.append(brand, gear);
  const info = element('div', 'masthead-info');
  const date = localDate(now);
  const intro = element('div', 'greeting');
  intro.append(element('p', 'today-date', formatFullDate(date)), title(greeting(now)));
  info.append(intro);
  if (settings.dueDate && !settings.quietHome) {
    const age = gestationalDays(settings.dueDate, date);
    const details = element('div', 'gestation');
    details.append(element('p', 'weeks', formatGestation(age)), element('p', '', trimester(age)),
      element('p', 'due-date', `Due ${formatDate(settings.dueDate)}`));
    intro.append(details);
    info.append(countRing(daysBetween(date, settings.dueDate)));
  }
  header.append(bar, info);
  return header;
}

function measure(name, prefix, value, suffix = '') {
  const row = element('li');
  const text = element('span');
  text.append(prefix, element('strong', '', value), suffix);
  row.append(icon(name), text);
  return row;
}

function sizeHero(settings, records, date, openSprout) {
  const estimate = estimateSize(settings.dueDate, date, records);
  const { lengthMm, weightG, sacMm, basis } = estimate;
  const size = sizeComparison(estimate);
  const hero = element('section', 'card size-card');
  const artwork = element('div', 'size-art');
  artwork.append(sprout());
  if (size) artwork.append(comparisonArt(size.comparison.art));
  hero.append(artwork);
  if (size) {
    const list = element('ul', 'measurements');
    if (size.kind === 'length') list.append(measure('tape', 'About ', formatLength(lengthMm), ', head to bottom'));
    if (weightG !== null) list.append(measure('weight', 'About ', formatWeight(weightG)));
    if (sacMm !== null) list.append(measure('sac', 'Whole sac about ', formatSac(sacMm), ' across'));
    const growth = dailyGrowth(estimate, settings.dueDate, date);
    if (growth) {
      const amount = formatGrowth(growth);
      const verb = growth.kind === 'length' ? 'Grew' : 'Gained';
      const about = amount.startsWith('less than ') ? '' : 'about ';
      list.append(measure('grow', `${verb} ${about}`, amount, ' since yesterday'));
    }
    hero.append(element('h2', '', comparisonText(size)), list, element('p', 'estimate-caption', estimateCaption(basis)));
  } else {
    hero.append(element('h2', '', 'There’s no size estimate for today.'));
  }
  hero.append(button('Sprout this week', 'secondary size-sprout-link', openSprout));
  return hero;
}

function appointmentButton(record, edit, upcoming) {
  const entry = button('', 'appointment-button', () => edit(record));
  const badge = element('span', 'appointment-icon');
  badge.append(icon('plan'));
  const details = element('span', 'appointment-details');
  const date = formatFullDate(record.date);
  const schedule = element('span');
  const day = element('time', '', date);
  day.dateTime = record.date;
  schedule.append(day);
  if (record.time) {
    const time = element('time', 'appointment-time', `· ${formatTime(record.time)}`);
    time.dateTime = `${record.date}T${record.time}`;
    schedule.append(' ', time);
  }
  details.append(element('strong', 'appointment-name', record.data.title), schedule);
  if (record.data.place) details.append(element('span', 'appointment-place', record.data.place));
  details.append(statusLine(record, { hidePlanned: upcoming }));
  entry.append(badge, details, icon('right'));
  return entry;
}

function nextAppointment(record, edit) {
  const section = element('section', 'card next-card');
  section.append(element('h2', '', 'Next appointment'));
  if (record) {
    section.append(appointmentButton(record, edit, true));
  } else {
    const empty = element('div', 'next-empty');
    const message = element('div');
    message.append(element('p', '', 'Nothing on the calendar yet.'), button('Add appointment', 'secondary', () => edit()));
    empty.append(message, daisy());
    section.append(empty);
  }
  return section;
}

function bumpReminder(week, actions) {
  const card = element('section', 'card bump-reminder');
  const copy = element('div', 'bump-reminder-copy');
  copy.append(element('h2', '', "Add this week's bump photo"), element('p', '', `Week ${week} · it takes a few seconds`));
  const controls = element('div', 'bump-reminder-actions');
  const error = feedback();
  controls.append(button('Add photo', 'primary', () => actions.open(undefined, week)),
    button('Skip this week', 'quiet-action bump-text-button', () => runAction(card, error,
      () => actions.skip(week), 'Bloom couldn’t save this setting. Please try again.')));
  card.append(photoReminderArt(), copy, controls, error);
  return card;
}

function todayKicks({ kind, record }, now, actions) {
  const card = element('section', 'card kick-card');
  const header = element('div', 'kick-card-header');
  const copy = element('div');
  const error = feedback();
  let message = 'Time how long 10 movements take.';
  if (kind === 'last') {
    const { count, elapsedMs } = kickSummary(record, now);
    const today = localDate(now);
    const day = record.date === today ? 'Today' : record.date === shiftDate(today, -1) ? 'Yesterday' : formatKickDate(record.date);
    message = `Last count: ${formatMovements(count)} in ${formatKickDuration(elapsedMs)} · ${day}, ${formatTime(record.time)}`;
  } else if (kind === 'inProgress') {
    message = `Counting now · ${record.data.taps.length} of ${KICK_TARGET} · started ${formatTime(record.time)}`;
  }
  const continuing = kind === 'inProgress';
  copy.append(element('h2', '', 'Count kicks'), element('p', 'kick-caption', message));
  header.append(kickCardArt(), copy);
  card.append(header, button(continuing ? 'Continue' : 'Start a count', 'primary', () => runAction(card, error,
    continuing ? actions.resume : actions.start, 'Bloom couldn’t open the kick count. Please try again.')), error);
  return card;
}

function todayContractions({ kind, record }, now, actions) {
  const card = element('section', 'card kick-card contraction-entry-card');
  const header = element('div', 'kick-card-header');
  const copy = element('div');
  let message = 'Tap when one starts and again when it ends.';
  if (kind === 'last') {
    const today = localDate(now);
    const day = record.date === today ? 'Today' : record.date === shiftDate(today, -1) ? 'Yesterday' : formatKickDate(record.date);
    message = `Last timed: ${formatContractions(record.data.items.length)} · ${day}, ${formatTime(record.time)}`;
  } else if (kind === 'inProgress') {
    message = `Timing now · ${formatContractions(record.data.items.length)} · started ${formatTime(record.time)}`;
  }
  copy.append(element('h2', '', 'Time contractions'), element('p', 'kick-caption', message));
  header.append(contractionCardArt(), copy);
  card.append(header, button(kind === 'inProgress' ? 'Continue' : 'Start timing', 'primary', actions.open));
  return card;
}

export function today(state, now, upcoming, actions) {
  const content = element('div', 'today-stack');
  const date = localDate(now);
  if (state.settings.dueDate && !state.settings.quietHome) {
    content.append(sizeHero(state.settings, state.records, date, actions.sprout));
  }
  if (bumpReminderDue(state.records, state.settings, date)) {
    content.append(bumpReminder(Math.floor(gestationalDays(state.settings.dueDate, date) / 7), actions.bump));
  }
  const kicks = kickCard(state.records, state.settings, now);
  if (kicks.kind !== 'hidden') content.append(todayKicks(kicks, now, actions.kicks));
  const contractions = contractionCard(state.records, state.settings, now);
  if (contractions.kind !== 'hidden') content.append(todayContractions(contractions, now, actions.contractions));
  const [medicines, lastDays] = todayMedicines(state.records, date, actions.track);
  if (medicines) content.append(medicines);
  content.append(nextAppointment(upcoming[0], actions.appointment));
  if (lastDays) content.append(lastDays);
  return [todayHeader(now, state.settings, actions.settings), content];
}

function appointmentList(name, records, edit, empty, upcoming = false) {
  const section = element('section', 'appointment-group');
  section.append(element('h3', '', name));
  if (!records.length) {
    section.append(element('p', 'card empty-list', empty));
    return section;
  }
  const list = element('ul', 'card appointment-list');
  for (const record of records) {
    const item = element('li');
    item.append(appointmentButton(record, edit, upcoming));
    list.append(item);
  }
  section.append(list);
  return section;
}

export function plan({ upcoming, past }, records, actions) {
  const stack = element('div', 'screen-stack');
  const checklists = button('', 'card history-link', actions.checklists.open);
  const copy = element('span', 'checklist-link-copy');
  const title = element('span', '', 'Checklists');
  title.id = 'plan-checklists-title';
  const counts = element('span', 'checklist-link-counts');
  counts.id = 'plan-checklists-progress';
  for (const { id, title } of CHECKLISTS) {
    const { done, total } = checklistView(id, records).progress;
    counts.append(element('span', '', `${title}: ${done} of ${total}`));
  }
  copy.append(title, counts);
  checklists.setAttribute('aria-labelledby', title.id);
  checklists.setAttribute('aria-describedby', counts.id);
  checklists.append(copy, icon('right'));

  const edit = actions.appointment;
  const top = element('div', 'section-top');
  top.append(element('h2', '', 'Appointments'), button('Add appointment', 'primary', () => edit(), icon('plus')));
  const history = button('My history', 'card history-link', actions.history);
  history.append(icon('right'));
  stack.append(checklists, top,
    appointmentList('Upcoming', upcoming, edit, 'No upcoming appointments.', true),
    history, appointmentList('Past', past, edit, 'No past appointments.'));
  return [scene('Plan'), stack];
}

export function placeholder(name) {
  const stack = element('div', 'screen-stack');
  stack.append(element('p', 'card placeholder', 'This part is still growing.'));
  return [scene(name), stack];
}

export function settings(state, now, actions) {
  const stack = element('div', 'screen-stack settings-stack');
  const due = element('section', 'card settings-card');
  due.append(element('h2', '', 'Due date'), element('p', '', formatDate(state.settings.dueDate)),
    button('Change due date', 'secondary', () => actions.editDueDate(state.settings.dueDate)));

  const backup = element('section', 'card settings-card');
  const lastBackup = state.backup.lastBackupAt
    ? `Last backup ${formatDate(localDate(new Date(state.backup.lastBackupAt)))}` : 'No backup saved yet.';
  const controls = element('div', 'button-row');
  controls.append(button('Back up', 'primary', actions.backup), button('Restore from a backup', 'secondary', actions.restore));
  backup.append(element('h2', '', 'Backup'), element('p', '', lastBackup));
  if (backupReminderDue(state.backup, now)) backup.append(element('p', 'backup-reminder', 'It’s been a while. Save a backup to keep your recent changes.'));
  backup.append(controls);

  const quiet = element('section', 'card settings-card quiet-card');
  const preference = element('label', 'quiet-label');
  const toggle = input('checkbox');
  toggle.checked = Boolean(state.settings.quietHome);
  toggle.setAttribute('aria-describedby', 'quiet-description');
  const explanation = element('p', '', 'Hides the countdown, size and weekly updates');
  explanation.id = 'quiet-description';
  const error = feedback();
  preference.append(toggle, element('span', '', 'Quiet home screen'));
  quiet.append(preference, explanation, error);
  toggle.addEventListener('change', () => {
    const checked = toggle.checked;
    runAction(quiet, error, async () => {
      try {
        await actions.setQuiet(checked);
      } catch (cause) {
        toggle.checked = !checked;
        throw cause;
      }
    }, 'Bloom couldn’t save this setting. Please try again.');
  });

  const erase = element('section', 'card settings-card');
  erase.append(button('Erase everything', 'secondary danger-text', actions.erase));
  stack.append(due, backup, quiet, erase, element('p', 'version', `Bloom ${APP_VERSION}`));
  return [scene('Settings', actions.today), stack];
}

export function storageProblem(retry) {
  const stack = element('div', 'screen-stack');
  const card = element('section', 'card settings-card');
  card.append(element('p', '', 'Bloom couldn’t read the storage on this device.'), button('Try again', 'primary', retry));
  stack.append(card);
  return [scene('Bloom'), stack];
}
