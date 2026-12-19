import { groupAppointments } from './appointments.js';
import { icon } from './art.js';
import { backupDialog, restoreDialog } from './backup-dialogs.js';
import { bumpDialog } from './bump-dialogs.js';
import { checklistDetailsDialog, ownItemDialog } from './checklist-dialogs.js';
import { checklistScreen } from './checklist-screen.js';
import { checklistView, hideRecord, ownItemRecord, showRecord, toggleRecord } from './checklists.js';
import { contractionDetailsDialog, contractionRuleDialog, endContractionSessionDialog } from './contraction-dialogs.js';
import { contractionScreen } from './contraction-screen.js';
import { endSession } from './contractions.js';
import { clockMilliseconds, gestationalDays, greeting, localClockMilliseconds, localDate } from './dates.js';
import { appointmentDialog, dueDateDialog, eraseDialog } from './entry-dialogs.js';
import { historyScreen, noteDialog } from './history-screen.js';
import { historyQueryAfterSave, isHistoryNote } from './history.js';
import { kickDetailsDialog } from './kick-dialogs.js';
import { kickScreen } from './kick-screen.js';
import { startCount } from './kicks.js';
import { doseSlot } from './medicines.js';
import { enableOffline } from './offline.js';
import { isContractionInProgress, isKickInProgress } from './records.js';
import { safeScreen } from './safe-screen.js';
import { plan, settings, storageProblem, today, welcome } from './screens.js';
import { sproutScreen } from './sprout-screen.js';
import { EntryChangedError, openBloomStore, requestPersistentStorage } from './store.js';
import { trackActions } from './track-actions.js';
import { track } from './track.js';
import { dialogController, element, showFeedback } from './ui.js';

const main = document.querySelector('#screen');
const tabs = document.querySelector('#tabs');
const notice = document.querySelector('#notice');
const dialog = document.querySelector('#modal');
const modal = dialogController(dialog, focusHeading);
const quickAnnouncement = element('p', 'visually-hidden');
quickAnnouncement.setAttribute('role', 'status');
document.body.append(quickAnnouncement);

const override = location.hostname === 'localhost' ? new URLSearchParams(location.search).get('now') : null;
const fixedTime = override ? Date.parse(override) : NaN;
const now = () => Number.isFinite(fixedTime) ? new Date(fixedTime) : new Date();

let store;
let state;
let screen = 'loading';
let historyQuery = '';
const checklistSelection = { list: 'safe', hiddenOpen: false };
const safeFilters = { query: '', category: 'All' };
const kickSelection = { resultId: null, showAll: false, sourcesOpen: false };
const contractionSelection = { recentAll: false, pastAll: false, sourcesOpen: false };
let lastClock;
let nextTime = Infinity;
let noticeTimer;
let syncRevision = 0;
let bumpController;
let kickController;
let contractionController;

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
  await kickController?.waitForSave?.();
  await contractionController?.waitForSave();
  if (await sync(destination, { resetScroll: true })) focusHeading();
}

function displayedKick(records) {
  return records.find(record => record.id === kickSelection.resultId && record.type === 'kicks')
    ?? records.find(isKickInProgress);
}

async function sync(preferred = screen, { resetScroll = false, preserveScroll = false } = {}) {
  const revision = ++syncRevision;
  try {
    const latest = await store.snapshot();
    if (revision !== syncRevision) return false;
    state = latest;
    const ready = !['loading', 'welcome', 'error'].includes(preferred);
    const timerToday = preferred === 'today' && (['today', 'kicks', 'contractions'].includes(screen)
      || state.records.some(record => isKickInProgress(record) || isContractionInProgress(record)));
    if (preferred === 'kicks') screen = displayedKick(state.records) ? 'kicks' : 'today';
    else if (preferred === 'contractions') screen = 'contractions';
    else screen = state.settings.dueDate || timerToday ? (ready ? preferred : 'today') : 'welcome';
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
  quickAnnouncement.textContent = `${data.name} recorded`;
}

function checklistControl(kind, id) {
  return main.querySelector(`[data-checklist-${kind}="${CSS.escape(id)}"]`);
}

const checklistActions = {
  open() {
    checklistSelection.hiddenOpen = false;
    return navigate('checklists');
  },
  back: () => navigate('plan'),
  async select(list) {
    if (checklistSelection.list === list) return;
    checklistSelection.list = list;
    checklistSelection.hiddenOpen = false;
    if (await sync('checklists', { resetScroll: true })) {
      main.querySelector('.checklist-stack .segment[aria-pressed="true"]')?.focus({ preventScroll: true });
    }
  },
  setHiddenOpen(open) { checklistSelection.hiddenOpen = open; },
  async toggle(item) {
    const list = checklistSelection.list;
    const time = now();
    const saved = await store.saveChecklist(item.record, toggleRecord(item.record, item.id, time), time);
    if (screen !== 'checklists' || list !== checklistSelection.list) return;
    if (await sync('checklists', { preserveScroll: true }) && !dialog.open) {
      checklistControl('check', saved.id)?.focus({ preventScroll: true });
      quickAnnouncement.textContent = `${item.title} ${saved.data.done ? 'done' : 'not done'}`;
    }
  },
  details(item) {
    if (item.record?.data.list) {
      ownItemDialog(modal, item.record, item.record.data.list, checklistActions);
    } else {
      checklistDetailsDialog(modal, item, async () => {
        const time = now();
        await store.saveChecklist(item.record, hideRecord(item.record, item.id, time), time);
        await finish('', 'checklists');
      });
    }
  },
  add() { ownItemDialog(modal, undefined, checklistSelection.list, checklistActions); },
  async saveOwn(previous, list, title) {
    const time = now();
    const id = previous?.id ?? crypto.randomUUID();
    const saved = await store.saveChecklist(previous, ownItemRecord(previous, { id, list, title }, time), time);
    if (list !== checklistSelection.list) checklistSelection.hiddenOpen = false;
    checklistSelection.list = list;
    await finish('', 'checklists', () => checklistControl(previous ? 'details' : 'check', saved.id));
  },
  async removeOwn(previous) {
    await store.deleteRecord(previous, now());
    await finish('', 'checklists', () => main.querySelector('.checklist-add'));
  },
  async show(item) {
    const list = checklistSelection.list;
    const time = now();
    await store.saveChecklist(item.record, showRecord(item.record, item.id, time), time);
    if (screen === 'checklists' && list === checklistSelection.list && await sync('checklists', { preserveScroll: true })) {
      main.querySelector('.checklist-hidden-toggle')?.focus({ preventScroll: true });
    }
  },
};

async function setDueDate(dueDate) {
  await store.saveSettings({ dueDate }, now());
  await finish('Due date saved.', screen === 'welcome' ? 'today' : screen);
}

function headingAfterSize() {
  const heading = main.querySelector('.size-card + section h2');
  if (heading) heading.tabIndex = -1;
  return heading;
}

const bumpActions = {
  selectedId: null,
  getFile: id => store.getFile(id),
  async open(id, reminderWeek) {
    const destination = screen;
    let record;
    if (id) {
      try {
        const latest = await store.snapshot();
        if (screen !== 'track' || actions.track.view.segment !== 'photos' || dialog.open) return;
        record = latest.records.find(entry => entry.id === id && entry.type === 'bump');
      } catch {
        notify('Bloom couldn’t read the latest entries. Please try again.');
        return;
      }
      if (!record) {
        if (await sync()) focusHeading();
        notify('This entry was removed in another window.');
        return;
      }
    }
    bumpDialog(modal, record, localDate(now()), {
      now,
      async save(previous, fields, photos) {
        const saved = await store.saveRecord(previous, fields, now(), { photos, reminderWeek });
        bumpActions.selectedId = saved.id;
        await finish('', destination, () => destination === 'today' ? headingAfterSize()
          : main.querySelector(previous ? '.bump-note .bump-text-button' : '.bump-portrait'));
        quickAnnouncement.textContent = 'Bump photo saved';
      },
      async remove(previous) {
        await store.deleteRecord(previous, now());
        await finish('Bump photo deleted.', destination, () => main.querySelector('.bump-add-button'));
      },
    });
  },
  async skip(week) {
    await store.saveSettings({ bumpReminderSkippedWeek: week }, now());
    if (screen === 'today' && await sync('today', { preserveScroll: true }) && !dialog.open) {
      headingAfterSize()?.focus({ preventScroll: true });
    }
  },
};

const kickActions = {
  now,
  back: () => navigate('today'),
  resume() {
    Object.assign(kickSelection, { resultId: null, showAll: false, sourcesOpen: false });
    return navigate('kicks');
  },
  async start() {
    const time = now();
    const revision = syncRevision;
    try {
      await store.saveRecord(null, startCount(time), time);
    } catch (cause) {
      // Another window may have started a count since Today was rendered.
      if (!(cause instanceof EntryChangedError)) throw cause;
    }
    if (revision === syncRevision) await kickActions.resume();
  },
  async save(previous, next, time) {
    let saved;
    try {
      if (next) saved = await store.saveRecord(previous, next, time);
      else await store.deleteRecord(previous, time);
    } catch (cause) {
      if (!(cause instanceof EntryChangedError)) throw cause;
      if (screen === 'kicks' && await sync('kicks', { preserveScroll: true }) && !dialog.open) {
        const flower = main.querySelector('.kick-flower-button');
        if (flower) flower.focus({ preventScroll: true });
        else focusHeading();
        notify(cause.message);
      }
      return;
    }
    if (screen !== 'kicks') return;
    if (!saved) {
      if (await sync('today', { resetScroll: true })) focusHeading();
    } else if (isKickInProgress(saved)) {
      state.records = state.records.map(record => record.id === saved.id ? saved : record);
    } else {
      kickSelection.resultId = saved.id;
      if (await sync('kicks', { preserveScroll: true }) && !dialog.open) {
        (main.querySelector('.kick-result-card h2') ?? main.querySelector('h1')).focus({ preventScroll: true });
      }
    }
    return saved;
  },
  announce(message) { quickAnnouncement.textContent = message; },
  async details(record, row) {
    await kickController?.waitForSave?.();
    if (!row.isConnected || dialog.open) return;
    row.focus({ preventScroll: true });
    kickDetailsDialog(modal, record, async () => {
      await store.deleteRecord(record, now());
      if (kickSelection.resultId === record.id) kickSelection.resultId = null;
      await finish('', 'kicks', () => main.querySelector('.kick-history-card h2'));
    });
  },
};

async function openContractionDialog(control, show) {
  await contractionController?.waitForSave();
  if (!control.isConnected || control.disabled || dialog.open) return;
  control.focus({ preventScroll: true });
  show();
}

const contractionActions = {
  now,
  back: () => navigate('today'),
  open() {
    Object.assign(contractionSelection, { recentAll: false, pastAll: false, sourcesOpen: false });
    return navigate('contractions');
  },
  async save(previous, next, time) {
    let saved = null;
    try {
      if (next) saved = await store.saveRecord(previous, next, time);
      else await store.deleteRecord(previous, time);
    } catch (cause) {
      if (!(cause instanceof EntryChangedError)) throw cause;
      if (screen === 'contractions' && await sync('contractions', { preserveScroll: true })) {
        const control = main.querySelector('.contraction-button');
        if (dialog.open) modal.close({ returnFocus: control });
        else if (control) control.focus({ preventScroll: true });
        else focusHeading();
        notify(cause.message);
      }
      return;
    }
    state.records = state.records.filter(record => record.id !== previous?.id);
    if (saved) state.records.push(saved);
    return saved;
  },
  announce: kickActions.announce,
  canAnnounce: () => !dialog.open,
  editRule(control) {
    return openContractionDialog(control, () => {
      contractionRuleDialog(modal, state.settings.contractionRule, async rule => {
        await store.saveSettings({ contractionRule: rule }, now());
        state.settings.contractionRule = rule;
        modal.close({ returnFocus: contractionController.setRule(rule) });
        contractionController.updateTimer(now());
      });
    });
  },
  end(control) {
    return openContractionDialog(control, () => {
      const record = state.records.find(isContractionInProgress);
      if (!record) return;
      endContractionSessionDialog(modal, async () => {
        const time = now();
        const saved = await contractionActions.save(record, endSession(record, time), time);
        if (!saved) return;
        const returnFocus = contractionController.setSession(null, now());
        contractionController.updateHistory(state.records);
        modal.close({ returnFocus });
        contractionController.updateTimer(now());
      });
    });
  },
  details(record, control) {
    return openContractionDialog(control, () => {
      contractionDetailsDialog(modal, record, async () => {
        const saved = await contractionActions.save(record, null, now());
        if (saved !== null) return;
        modal.close({ returnFocus: contractionController.updateHistory(state.records) });
      });
    });
  },
};

const actions = {
  bump: bumpActions,
  checklists: checklistActions,
  contractions: contractionActions,
  kicks: kickActions,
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
  const salutation = ['track', 'sprout', 'checklists'].includes(screen) ? '' : greeting(time);
  return `${localDate(time)}/${salutation}/${time.getTimezoneOffset()}`;
}

function render(resetScroll = false) {
  bumpController?.abort();
  bumpController = undefined;
  kickController = undefined;
  contractionController = undefined;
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
      : plan(appointments, state.records, actions);
  } else if (screen === 'checklists') {
    const week = Math.floor(gestationalDays(state.settings.dueDate, date) / 7);
    content = checklistScreen(checklistView(checklistSelection.list, state.records, week), checklistSelection, actions.checklists);
  } else if (screen === 'sprout') {
    content = sproutScreen(state, time);
  } else if (screen === 'history') {
    content = historyScreen(state.records, historyQuery, actions);
  } else if (screen === 'kicks') {
    kickController = kickScreen(displayedKick(state.records), state.records, time, kickSelection, actions.kicks);
    content = kickController.content;
  } else if (screen === 'contractions') {
    contractionController = contractionScreen(state.records.find(isContractionInProgress), state.records,
      state.settings.contractionRule, time, contractionSelection, actions.contractions);
    content = contractionController.content;
  } else if (screen === 'settings') {
    content = settings(state, time, actions);
  } else if (screen === 'track') {
    bumpController = new AbortController();
    content = track(state, time, actions.track, actions.bump, bumpController.signal);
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
  const activeTab = ['kicks', 'contractions'].includes(screen) ? 'today' : ['history', 'checklists'].includes(screen) ? 'plan' : screen;
  for (const tab of tabs.querySelectorAll('button')) {
    if (tab.dataset.screen === activeTab) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

function checkClock() {
  if (document.hidden) return;
  if (screen === 'kicks') {
    kickController?.updateTimer?.(now());
    return;
  }
  if (screen === 'contractions') {
    contractionController?.updateTimer(now());
    return;
  }
  if (dialog.open || !['today', 'plan', 'checklists', 'settings', 'track', 'sprout'].includes(screen)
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
