import { groupAppointments } from './appointments.js';
import { icon } from './art.js';
import { backupDialog, restoreDialog } from './backup-dialogs.js';
import { clockMilliseconds, greeting, localClockMilliseconds, localDate } from './dates.js';
import { appointmentDialog, dueDateDialog, eraseDialog } from './entry-dialogs.js';
import { historyScreen, noteDialog } from './history-screen.js';
import { historyQueryAfterSave, isHistoryNote } from './history.js';
import { doseSlot } from './medicines.js';
import { enableOffline } from './offline.js';
import { safeScreen } from './safe-screen.js';
import { plan, settings, storageProblem, today, welcome } from './screens.js';
import { sproutScreen } from './sprout-screen.js';
import { openBloomStore, requestPersistentStorage } from './store.js';
import { trackActions } from './track-actions.js';
import { track } from './track.js';
import { dialogController, element, showFeedback } from './ui.js';

const main = document.querySelector('#screen');
const tabs = document.querySelector('#tabs');
const notice = document.querySelector('#notice');
const dialog = document.querySelector('#modal');
const modal = dialogController(dialog, focusHeading);
const doseAnnouncement = element('p', 'visually-hidden');
doseAnnouncement.setAttribute('role', 'status');
document.body.append(doseAnnouncement);

const override = location.hostname === 'localhost' ? new URLSearchParams(location.search).get('now') : null;
const fixedTime = override ? Date.parse(override) : NaN;
const now = () => Number.isFinite(fixedTime) ? new Date(fixedTime) : new Date();

let store;
let state;
let screen = 'loading';
let historyQuery = '';
const safeFilters = { query: '', category: 'All' };
let lastClock;
let nextTime = Infinity;
let noticeTimer;
let syncRevision = 0;

function notify(message) {
  clearTimeout(noticeTimer);
  showFeedback(notice, message);
  noticeTimer = setTimeout(() => showFeedback(notice, ''), 5500);
}

function focusHeading() {
  (main.querySelector('h1') ?? main).focus({ preventScroll: true });
}

async function navigate(destination) {
  await actions.track.waitForCheckin();
  if (await sync(destination, { resetScroll: true })) focusHeading();
}

async function sync(preferred = screen, { resetScroll = false, preserveScroll = false } = {}) {
  const revision = ++syncRevision;
  try {
    const latest = await store.snapshot();
    if (revision !== syncRevision) return false;
    state = latest;
    const ready = !['loading', 'welcome', 'error'].includes(preferred);
    screen = state.settings.dueDate ? (ready ? preferred : 'today') : 'welcome';
  } catch {
    if (revision !== syncRevision) return false;
    screen = 'error';
  }
  const scrollTop = preserveScroll ? main.scrollTop : undefined;
  render(resetScroll);
  if (scrollTop !== undefined) main.scrollTop = scrollTop;
  return true;
}

async function finish(message, destination = screen, afterRender) {
  await sync(destination, { resetScroll: destination !== screen });
  const returnFocus = afterRender?.();
  if (dialog.open) modal.close({ returnFocus });
  else if (returnFocus) returnFocus.focus();
  else focusHeading();
  if (message) notify(message);
}

async function finishQuickDose({ data, date, time }) {
  if (await sync(screen, { preserveScroll: true }) && !dialog.open) {
    const key = doseSlot(data.medicineId, date, time);
    const check = Array.from(main.querySelectorAll('[data-dose-slot]')).find(control => control.dataset.doseSlot === key);
    check?.focus({ preventScroll: true });
  }
  doseAnnouncement.textContent = `${data.name} recorded`;
}

async function setDueDate(dueDate) {
  await store.saveSettings({ dueDate }, now());
  await finish('Due date saved.', screen === 'welcome' ? 'today' : screen);
}

const actions = {
  track: trackActions({ modal, now, state: () => state, store: () => store, finish, finishQuickDose, notify,
    async refresh(selector, focus = true) {
      if (!await sync() || !focus) return;
      const control = selector && (main.querySelector(selector) ?? main.querySelector('[data-step="date"]'));
      if (control) control.focus({ preventScroll: true });
      else focusHeading();
    },
  }),
  persist: requestPersistentStorage,
  setDueDate,
  today: () => navigate('today'),
  sprout: () => navigate('sprout'),
  plan: () => navigate('plan'),
  settings: () => navigate('settings'),
  history() {
    historyQuery = '';
    return navigate('history');
  },
  setHistoryQuery(query) { historyQuery = query; },
  editDueDate: value => dueDateDialog(modal, value, setDueDate),
  async setQuiet(quietHome) {
    await store.saveSettings({ quietHome }, now());
    await sync();
    main.querySelector('.quiet-label input')?.focus({ preventScroll: true });
  },
  appointment: record => appointmentDialog(modal, record, localDate(now()), {
    async save(previous, fields) {
      await store.saveAppointment(previous, fields, now());
      await finish('Appointment saved.');
    },
    async remove(previous) {
      await store.deleteAppointment(previous, now());
      await finish('Appointment deleted.');
    },
  }),
  async note(previous) {
    let record;
    if (previous) {
      try {
        const latest = await store.snapshot();
        if (screen !== 'history') return;
        record = latest.records.find(entry => entry.id === previous.id && isHistoryNote(entry));
      } catch {
        notify('Bloom couldn’t read the latest entries. Please try again.');
        return;
      }
      if (!record) {
        if (await sync()) focusHeading();
        notify('This note was removed in another window.');
        return;
      }
    }
    noteDialog(modal, record, localDate(now()), {
      async save(existing, fields) {
        const saved = await store.saveRecord(existing, fields, now());
        historyQuery = historyQueryAfterSave(historyQuery, saved, Boolean(existing));
        await finish('Note saved.', 'history', () => {
          const row = Array.from(main.querySelectorAll('[data-note-id]')).find(details => details.dataset.noteId === saved.id);
          if (!row) return;
          row.open = true;
          return row.querySelector('summary');
        });
      },
      async remove(existing) {
        await store.deleteRecord(existing, now());
        await finish('Note deleted.');
      },
    });
  },
  backup: () => backupDialog(modal, {
    snapshot: () => store.snapshot(true),
    now,
    async saved(marker, destination) {
      const message = destination === 'shared' ? 'Backup shared.' : 'Backup download started.';
      try {
        await store.noteBackup(marker, now());
      } catch {
        modal.close();
        notify(`${message} Bloom couldn’t record the backup date.`);
        return;
      }
      await finish(message);
    },
  }),
  restore: () => restoreDialog(modal, {
    persist: requestPersistentStorage,
    async apply(backup, mode) {
      await store.restore(backup, mode, now());
      await finish('Backup restored.', screen === 'welcome' ? 'today' : screen);
    },
  }),
  erase: () => eraseDialog(modal, async () => {
    await store.erase();
    await finish('Bloom’s data was erased.', 'welcome');
  }),
};

for (const tab of tabs.querySelectorAll('button')) {
  const name = tab.dataset.screen;
  const symbol = element('span', 'tab-icon');
  symbol.append(icon(name));
  const label = element('span', 'tab-label', tab.textContent);
  tab.replaceChildren(symbol, label);
  tab.addEventListener('click', () => navigate(name));
}

function clockKey(time) {
  const salutation = ['track', 'sprout'].includes(screen) ? '' : greeting(time);
  return `${localDate(time)}/${salutation}/${time.getTimezoneOffset()}`;
}

function render(resetScroll = false) {
  const time = now();
  const date = localDate(time);
  lastClock = clockKey(time);
  nextTime = Infinity;

  let content;
  if (screen === 'today' || screen === 'plan') {
    const appointments = groupAppointments(state.records, time);
    const next = appointments.upcoming.find(record => record.date === date && record.time);
    if (next) nextTime = clockMilliseconds(next.time);
    content = screen === 'today' ? today(state, time, appointments.upcoming, actions)
      : plan(appointments, actions.appointment, actions.history);
  } else if (screen === 'sprout') {
    content = sproutScreen(state, time);
  } else if (screen === 'history') {
    content = historyScreen(state.records, historyQuery, actions);
  } else if (screen === 'settings') {
    content = settings(state, time, actions);
  } else if (screen === 'track') {
    content = track(state, time, actions.track.view, actions.track);
  } else if (screen === 'safe') {
    content = safeScreen(safeFilters);
  } else if (screen === 'welcome') {
    content = [welcome(actions)];
  } else {
    content = storageProblem(start);
  }

  main.dataset.screen = screen;
  main.replaceChildren(...content);
  if (resetScroll) main.scrollTop = 0;
  tabs.hidden = ['welcome', 'error'].includes(screen);
  const activeTab = screen === 'history' ? 'plan' : screen;
  for (const tab of tabs.querySelectorAll('button')) {
    if (tab.dataset.screen === activeTab) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function checkClock() {
  if (document.hidden || dialog.open || !['today', 'plan', 'settings', 'track', 'sprout'].includes(screen)
    || main.querySelector('[aria-busy="true"], [data-dirty="true"]')) return;
  const time = now();
  if (lastClock !== clockKey(time) || localClockMilliseconds(time) > nextTime) render();
}

async function start() {
  try {
    if (screen === 'error') {
      store?.close();
      store = undefined;
    }
    store ??= await openBloomStore();
    await sync('today', { resetScroll: true });
  } catch {
    screen = 'error';
    render(true);
  }
}

document.addEventListener('visibilitychange', checkClock);
window.addEventListener('pageshow', checkClock);
window.addEventListener('focus', checkClock);
setInterval(checkClock, 1000);

enableOffline({
  banner: document.querySelector('#update'),
  refresh: document.querySelector('#refresh-app'),
  canReload: () => !dialog.open && !main.querySelector('[aria-busy="true"], [data-dirty="true"]'),
  lock: locked => { main.inert = locked; tabs.inert = locked; },
  notify,
});
start();
