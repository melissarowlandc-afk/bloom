import { groupAppointments } from './appointments.js';
import { icon } from './art.js';
import { backupDialog, restoreDialog } from './backup-dialogs.js';
import { clockMilliseconds, greeting, localClockMilliseconds, localDate } from './dates.js';
import { appointmentDialog, dueDateDialog, eraseDialog } from './entry-dialogs.js';
import { enableOffline } from './offline.js';
import { placeholder, plan, settings, storageProblem, today, welcome } from './screens.js';
import { openBloomStore, requestPersistentStorage } from './store.js';
import { dialogController, element, showFeedback } from './ui.js';

const main = document.querySelector('#screen');
const tabs = document.querySelector('#tabs');
const notice = document.querySelector('#notice');
const dialog = document.querySelector('#modal');
const modal = dialogController(dialog, focusHeading);

const override = location.hostname === 'localhost' ? new URLSearchParams(location.search).get('now') : null;
const fixedTime = override ? Date.parse(override) : NaN;
const now = () => Number.isFinite(fixedTime) ? new Date(fixedTime) : new Date();

let store;
let state;
let screen = 'loading';
let lastClock;
let nextTime = Infinity;
let noticeTimer;

function notify(message) {
  clearTimeout(noticeTimer);
  showFeedback(notice, message);
  noticeTimer = setTimeout(() => showFeedback(notice, ''), 5500);
}

function focusHeading() {
  (main.querySelector('h1') ?? main).focus({ preventScroll: true });
}

function navigate(destination) {
  screen = destination;
  render(true);
  focusHeading();
}

async function sync(preferred = screen, reset = false) {
  try {
    state = await store.snapshot();
    const ready = !['loading', 'welcome', 'error'].includes(preferred);
    screen = state.settings.dueDate ? (ready ? preferred : 'today') : 'welcome';
  } catch {
    screen = 'error';
  }
  render(reset);
}

async function finish(message, destination = screen) {
  await sync(destination, destination !== screen);
  if (dialog.open) modal.close();
  else focusHeading();
  if (message) notify(message);
}

async function setDueDate(dueDate) {
  await store.saveSettings({ dueDate }, now());
  await finish('Due date saved.', screen === 'welcome' ? 'today' : screen);
}

const actions = {
  persist: requestPersistentStorage,
  setDueDate,
  today: () => navigate('today'),
  settings: () => navigate('settings'),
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

const names = { sprout: 'Sprout', track: 'Track', safe: 'Safe?' };
for (const tab of tabs.querySelectorAll('button')) {
  const name = tab.dataset.screen;
  const symbol = element('span', 'tab-icon');
  symbol.append(icon(name));
  const label = element('span', 'tab-label', tab.textContent);
  tab.replaceChildren(symbol, label);
  tab.addEventListener('click', () => navigate(name));
}

function clockKey(time) {
  return `${localDate(time)}/${greeting(time)}/${time.getTimezoneOffset()}`;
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
    content = screen === 'today' ? today(state, time, appointments.upcoming, actions) : plan(appointments, actions.appointment);
  } else if (screen === 'settings') {
    content = settings(state, time, actions);
  } else if (screen === 'welcome') {
    content = [welcome(actions)];
  } else if (screen === 'error') {
    content = storageProblem(start);
  } else {
    content = placeholder(names[screen]);
  }

  main.dataset.screen = screen;
  main.replaceChildren(...content);
  if (resetScroll) main.scrollTop = 0;
  tabs.hidden = ['welcome', 'error'].includes(screen);
  for (const tab of tabs.querySelectorAll('button')) {
    if (tab.dataset.screen === screen) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function checkClock() {
  if (document.hidden || !['today', 'plan', 'settings'].includes(screen) || main.querySelector('[aria-busy="true"]')) return;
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
    await sync('today', true);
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
