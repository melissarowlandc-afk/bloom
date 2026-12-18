import { moodFlower } from './art.js';
import { MOODS, symptomOptions, symptomTrend } from './checkins.js';
import { formatDate, formatWeekday } from './dates.js';
import { EntryChangedError } from './store.js';
import { uncertainStatus } from './status.js';
import { BLEEDING, SYMPTOM_SIDES } from './symptom-dialogs.js';
import { buttonRow, dateStepper, entryDate, entryMetadata, saveError, selectInput, statusLine, textBox, trackCard } from './track-ui.js';
import { button, element, feedback, labelField, showFeedback } from './ui.js';

function ratingGroup(className, label, values, style, choose, selected) {
  const group = element('div', className);
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  const buttons = values.map((value, index) => {
    const control = button(String(value), style, () => choose(value), style === 'mood-choice' ? moodFlower(index) : undefined);
    if (value === 0) control.setAttribute('aria-label', '0, none');
    group.append(control);
    return control;
  });
  return { group, refresh: () => buttons.forEach((control, index) => {
    control.setAttribute('aria-pressed', String(selected() === values[index]));
  }) };
}

function checkinCards(record, date, today, options, actions, saved) {
  let previous = record;
  let draft = { ...record?.data, strengths: { ...record?.data.strengths } };
  let draftMetadata;
  let summaryStatus = statusLine(record ?? {});
  let revision = 0;
  let savedRevision = 0;
  let saving;
  let conflict = false;
  const wrapper = element('div', 'checkin-cards');
  const note = textBox(draft.notes);
  const metadata = entryMetadata(record);
  const remove = button('Delete check-in', 'secondary danger-text', async () => {
    await actions.waitForCheckin();
    if (previous) actions.deleteCheckin(previous);
  });
  remove.hidden = !record;
  const status = feedback('status');
  const error = feedback();
  const saveState = element('div', 'checkin-save');
  const retry = button('Retry save', 'secondary', start);
  const refresh = button('Refresh entries', 'secondary', actions.refresh);
  retry.hidden = true;
  refresh.hidden = true;
  saveState.append(status, error, retry, refresh);

  function start() {
    if (saving || conflict) return;
    wrapper.setAttribute('aria-busy', 'true');
    retry.hidden = true;
    showFeedback(error, '');
    showFeedback(status, 'Saving…');
    saving = (async () => {
      try {
        while (savedRevision !== revision) {
          const writingRevision = revision;
          previous = await actions.saveCheckin(previous, date, draft, draftMetadata);
          savedRevision = writingRevision;
          const nextStatus = statusLine(previous);
          summaryStatus.replaceWith(nextStatus);
          summaryStatus = nextStatus;
          remove.hidden = false;
          saved();
        }
        wrapper.dataset.dirty = 'false';
        showFeedback(status, 'Saved');
      } catch (cause) {
        conflict = cause instanceof EntryChangedError;
        retry.hidden = conflict;
        refresh.hidden = !conflict;
        showFeedback(status, '');
        showFeedback(error, saveError('Bloom couldn’t save this check-in. Your changes are still on this screen.')(cause));
      } finally {
        saving = null;
        wrapper.removeAttribute('aria-busy');
      }
    })();
    actions.pendingCheckin(saving);
  }

  function change(fields) {
    draft = { ...draft, ...fields };
    revision += 1;
    wrapper.dataset.dirty = 'true';
    start();
  }

  const mood = ratingGroup('mood-choices', 'Mood', MOODS, 'mood-choice', value => {
    change({ mood: value === draft.mood ? undefined : value });
    mood.refresh();
  }, () => draft.mood);
  mood.refresh();
  const summary = trackCard(date === today ? 'How are you today?' : 'How were you feeling?', mood.group, summaryStatus);
  const list = element('ul', 'rating-list');
  for (const { id, name, hidden } of options) {
    if (hidden) continue;
    const row = element('li', 'rating-row');
    const strengths = ratingGroup('strength-choices', name, [0, 1, 2, 3], 'strength-choice', value => {
      const next = { ...draft.strengths };
      if (Object.hasOwn(next, id) && next[id] === value) delete next[id];
      else next[id] = value;
      change({ strengths: next });
      strengths.refresh();
    }, () => Object.hasOwn(draft.strengths, id) ? draft.strengths[id] : undefined);
    strengths.refresh();
    row.append(element('strong', '', name), strengths.group);
    list.append(row);
  }
  const ratingText = list.childElementCount ? '0 means none. Tap a selected number to clear it.' : 'All symptoms are hidden.';
  const ratings = trackCard('Symptom strength', element('p', 'entry-muted', ratingText), list,
    buttonRow(button('Manage symptoms', 'secondary', actions.symptomPreferences)));
  note.addEventListener('input', () => change({ notes: note.value }));
  metadata.field.addEventListener('change', () => { draftMetadata = metadata.read(); change({}); });
  metadata.field.append(buttonRow(remove));
  const notes = trackCard('', labelField('Notes', note), metadata.field);
  wrapper.append(saveState, summary, ratings, notes);
  return wrapper;
}

function trendPanel(date, options, view, actions) {
  const content = element('div', 'trend-content');
  const chosen = options.some(option => option.id === view.symptomId) ? view.symptomId : 'tired';
  const choose = selectInput(options.map(({ id, name }) => [id, name]), chosen);
  choose.addEventListener('change', () => { view.symptomId = choose.value; render(); });
  const card = trackCard('7-day trend', labelField('Symptom', choose), content);

  function render() {
    const chart = element('ul', 'trend');
    const flags = element('ul', 'trend-flags');
    for (const { date: day, strength, record } of symptomTrend(actions.records(), choose.value, date)) {
      const item = element('li', 'trend-day');
      item.setAttribute('aria-label', `${formatDate(day)} · ${strength === null ? 'Not recorded' : strength}`);
      const bar = element('span', 'trend-bar');
      if (strength !== null) {
        const marker = element('span', strength === 0 ? 'trend-zero' : `trend-leaf strength-${strength}`);
        if (day === date) marker.classList.add('trend-current');
        bar.append(marker);
        if (uncertainStatus(record.status)) {
          const flag = element('li', 'entry-status');
          flag.append(element('span', '', formatDate(day)), statusLine(record));
          flags.append(flag);
        }
      }
      item.append(bar, element('span', 'trend-weekday', formatWeekday(day)),
        element('span', 'trend-value', strength === null ? '–' : String(strength)));
      chart.append(item);
    }
    content.replaceChildren(chart, element('p', 'entry-muted', '– means not recorded.'), flags);
  }
  render();
  return { card, render };
}

function symptomDetails(record) {
  const data = record.data;
  const detail = element('details', 'history-details');
  detail.append(element('summary', '', 'Details'));
  const fields = element('dl', 'record-fields');
  const show = [
    ['Side', SYMPTOM_SIDES.find(([value]) => value === data.side)?.[1]], ['Strength', data.strength], ['How long', data.duration],
    ['What set it off', data.trigger], ['Bleeding', BLEEDING.find(([value]) => value === data.bleeding)?.[1]],
    ['What I did', data.action], ['Notes', data.notes],
  ];
  for (const [label, value] of show) fields.append(element('dt', '', label), element('dd', 'entry-notes', String(value ?? '') || 'Not recorded'));
  detail.append(fields);
  return detail;
}

function historyPanel(today, options, actions) {
  const content = element('div', 'entry-list');
  const card = trackCard('History', content);
  const names = new Map(options.map(({ id, name }) => [id, name]));

  function render() {
    const records = actions.records().filter(record => record.type === 'symptom' || record.type === 'checkin' && record.date <= today)
      .sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''));
    if (!records.length) {
      content.replaceChildren(element('p', 'entry-muted', 'No symptom entries yet.'));
      return;
    }
    content.replaceChildren(...records.map(record => {
      const checkin = record.type === 'checkin';
      const { mood, notes, name, strengths } = record.data;
      const item = element('article', 'entry-row');
      item.append(element('h3', '', checkin ? 'Daily check-in' : name), element('p', 'entry-muted', entryDate(record)), statusLine(record));
      if (checkin) {
        const scores = Object.entries(strengths).map(([id, score]) => `${names.get(id) ?? id} ${score}`);
        if (mood || scores.length) item.append(element('p', '', [mood, ...scores].filter(Boolean).join(' · ')));
        if (notes) item.append(element('p', 'entry-notes', notes));
        item.append(buttonRow(button('Open check-in', 'secondary', () => actions.checkinDay(record.date, 'date'))));
      } else {
        item.append(symptomDetails(record), buttonRow(button('Edit symptom', 'secondary', () => actions.symptom(record))));
      }
      return item;
    }));
  }
  render();
  return { card, render };
}

export function symptomScreen(state, date, today, view, actions) {
  const record = state.records.find(entry => entry.type === 'checkin' && entry.date === date);
  const options = symptomOptions(state.settings.symptoms);
  const trend = trendPanel(date, options, view, actions);
  const history = historyPanel(today, options, actions);
  const cards = checkinCards(record, date, today, options, actions, () => { trend.render(); history.render(); });
  const help = trackCard('', buttonRow(element('p', '', 'Something new or worrying? Call your care team.'),
    button('My contacts', 'secondary', actions.contacts)),
  element('p', 'help-urgent', 'Heavy bleeding, severe pain, fainting or trouble breathing: call 911.'));
  help.classList.add('help-card');
  return [dateStepper(date, today, actions.checkinDay, 'Check-in date'), cards,
    button('Log something specific', 'primary', () => actions.symptom(undefined, date)), trend.card, help, history.card];
}
