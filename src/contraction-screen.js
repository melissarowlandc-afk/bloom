import { endContraction, finishedSessions, formatContractions, formatRule, formatSpan, lastHour, ruleMatch,
  startContraction, startSession, undoLastTap } from './contractions.js';
import { formatTime, localTime } from './dates.js';
import { formatKickDate, formatTimer } from './kicks.js';
import { MAX_CONTRACTIONS } from './records.js';
import { scene } from './screens.js';
import { saveError } from './track-ui.js';
import { button, element, feedback, showFeedback } from './ui.js';

const RECENT_LIMIT = 10;
const HISTORY_LIMIT = 20;

function updateElapsed(clock, since, now) {
  const ms = Math.max(0, now.getTime() - Date.parse(since));
  const text = formatTimer(ms);
  if (clock.textContent === text) return;
  clock.textContent = text;
  clock.dateTime = `PT${Math.floor(ms / 1000)}S`;
}

function lastHourCard() {
  const card = element('section', 'card contraction-summary-card');
  const tiles = element('ul', 'contraction-stats');
  tiles.setAttribute('role', 'list');
  const values = ['contractions', 'apart on average', 'long on average'].map(label => {
    const tile = element('li');
    const value = element('strong');
    tile.append(value, element('span', '', label));
    tiles.append(tile);
    return value;
  });
  card.append(element('h2', '', 'Last hour'), tiles,
    element('p', 'kick-caption', 'Apart is measured from the start of one to the start of the next.'));
  const display = ms => ms === null ? '—' : formatSpan(ms);
  return {
    card,
    update(record, now) {
      const { count, avgApartMs, avgLengthMs } = lastHour(record, now);
      [String(count), display(avgApartMs), display(avgLengthMs)].forEach((value, index) => {
        if (values[index].textContent !== value) values[index].textContent = value;
      });
    },
  };
}

function callRuleCard(rule, actions) {
  const card = element('section', 'card contraction-summary-card');
  const header = element('div', 'section-top');
  const edit = button('Edit', 'quiet-action', () => actions.editRule(edit));
  const add = button('Add rule', 'secondary', () => actions.editRule(add));
  const prompt = element('p', '', 'Has your care team given you a rule for when to call? You can add it here.');
  const copy = element('p', 'contraction-rule-copy');
  const status = element('p', 'contraction-rule-status');
  header.append(element('h2', '', 'Your call rule'), edit);
  card.append(header, prompt, add, copy, status);

  function setRule(next) {
    rule = next;
    edit.hidden = copy.hidden = status.hidden = !rule;
    prompt.hidden = add.hidden = Boolean(rule);
    copy.textContent = rule ? `Your rule: ${formatRule(rule)}` : '';
    return rule ? edit : add;
  }

  setRule(rule);
  return {
    card, setRule,
    update(record, now) {
      let text = '';
      if (rule) {
        const match = ruleMatch(record, rule, now);
        if (match === 'match') text = 'Your recent timings match this rule.';
        else if (match === 'no-match') text = "Your recent timings don't match this rule yet.";
        else text = `Keep timing. Bloom needs ${formatSpan(rule.forMin * 60_000, { long: true })} of timings to compare.`;
      }
      if (status.textContent !== text) status.textContent = text;
      return text;
    },
  };
}

function recentRow(item, previous) {
  const row = element('li');
  const start = element('time', '', formatTime(localTime(new Date(item.start))));
  start.dateTime = item.start;
  row.append(start, ' · ');
  if (!item.end) {
    const clock = element('time', 'contraction-so-far');
    row.append(clock, ' so far');
  } else {
    row.append(formatSpan(Date.parse(item.end) - Date.parse(item.start)));
    if (previous) row.append(` · ${formatSpan(Date.parse(item.start) - Date.parse(previous.start))} apart`);
  }
  return row;
}

function sessionRow(record, actions) {
  const item = element('li');
  const row = button('', 'kick-history-row', () => actions.details(record, row));
  const date = element('time', '', formatKickDate(record.date));
  date.dateTime = record.date;
  const time = element('time', '', formatTime(record.time));
  time.dateTime = record.time;
  const dot = element('span', 'kick-history-separator', '·');
  dot.setAttribute('aria-hidden', 'true');
  row.append(date, dot, time, dot.cloneNode(true), element('span', '', formatContractions(record.data.items.length)));
  item.append(row);
  return item;
}

function safetyCard(view) {
  const card = element('aside', 'card kick-safety');
  card.setAttribute('aria-label', 'Labor guidance');
  const guidance = element('p', '', "Think you're in labor, or not sure? ");
  guidance.append(element('strong', '', 'Call your care team.'));
  const sources = element('div', 'kick-sources');
  sources.id = 'contraction-sources';
  sources.hidden = !view.sourcesOpen;
  const toggle = button('Sources', 'quiet-action', () => {
    view.sourcesOpen = !view.sourcesOpen;
    sources.hidden = !view.sourcesOpen;
    toggle.setAttribute('aria-expanded', String(view.sourcesOpen));
  });
  toggle.setAttribute('aria-controls', sources.id);
  toggle.setAttribute('aria-expanded', String(view.sourcesOpen));
  const link = element('a', '', 'ACOG, How to tell when labor begins');
  link.href = 'https://www.acog.org/womens-health/faqs/how-to-tell-when-labor-begins';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const checked = element('time', 'kick-caption', 'Checked Dec 18, 2026');
  checked.dateTime = '2026-12-18';
  sources.append(link, checked);
  card.append(guidance, element('p', 'kick-caption', "ACOG says to go to the hospital if your water has broken and you're not having contractions, you're bleeding heavily, you have constant severe pain with no relief between contractions, or the baby is moving less often."), toggle, sources);
  return card;
}

export function contractionScreen(record, records, rule, now, view, actions) {
  const main = element('section', 'card contraction-count-card');
  const label = element('strong');
  const number = element('span');
  const prompt = element('p', 'kick-caption', 'Tap Start when a contraction begins.');
  const timer = element('p', 'kick-timer');
  const elapsed = element('time');
  const since = element('span', 'kick-caption');
  const error = feedback();
  const failure = saveError('Bloom couldn’t save the contraction session. Please try again.');
  let pending;
  let lastTapAt = -Infinity;
  let announcedRule = '';
  let recentClock;
  const tap = button('', 'contraction-button', () => {
    const tapAt = performance.now();
    if (tapAt - lastTapAt < 400 || tap.getAttribute('aria-disabled') === 'true') return;
    lastTapAt = tapAt;
    tap.focus({ preventScroll: true });
    write((previous, time) => {
      if (!previous) return startSession(time);
      return previous.data.items.at(-1).end ? startContraction(previous, time) : endContraction(previous, time);
    }, true);
  });
  tap.append(label, number);
  timer.append(elapsed, since);
  main.append(tap, prompt, timer, error);

  const stats = lastHourCard();
  const callRule = callRuleCard(rule, actions);

  const recent = element('section', 'card contraction-summary-card');
  const items = element('ol', 'kick-history-list contraction-recent');
  items.setAttribute('role', 'list');
  const empty = element('p', 'kick-caption', 'Your timings will show here.');
  const showRecent = button('Show all', 'quiet-action', () => {
    view.recentAll = true;
    updateRecent();
    updateTimer(actions.now());
    const firstAdded = items.children[RECENT_LIMIT];
    firstAdded.tabIndex = -1;
    firstAdded.focus({ preventScroll: true });
  });
  const controls = element('div', 'contraction-actions');
  const undo = button('Undo last tap', 'secondary', () => write(undoLastTap));
  const end = button('End session', 'quiet-action', () => actions.end(end));
  controls.append(undo, end);
  recent.append(element('h2', '', 'Recent'), items, empty, showRecent, controls);

  const history = element('section', 'card kick-history-card');
  const pastHeading = element('h2', '', 'Past sessions');
  pastHeading.tabIndex = -1;
  const pastList = element('ol', 'kick-history-list');
  pastList.setAttribute('role', 'list');
  const stack = element('div', 'screen-stack kick-stack');
  stack.append(main, stats.card, callRule.card, recent, history, safetyCard(view));

  function updateRecent() {
    const contractions = record?.data.items ?? [];
    const first = view.recentAll ? 0 : Math.max(0, contractions.length - RECENT_LIMIT);
    const rows = contractions.slice(first).map((item, index) => recentRow(item, contractions[first + index - 1])).reverse();
    items.replaceChildren(...rows);
    recentClock = items.querySelector('.contraction-so-far');
    empty.hidden = Boolean(record);
    items.hidden = !record;
    showRecent.hidden = view.recentAll || contractions.length <= RECENT_LIMIT;
  }

  function updateHistory(entries) {
    const sessions = finishedSessions(entries);
    history.hidden = !sessions.length;
    const visible = view.pastAll ? sessions : sessions.slice(0, HISTORY_LIMIT);
    pastList.replaceChildren(...visible.map(record => sessionRow(record, actions)));
    history.replaceChildren(pastHeading, pastList);
    if (!view.pastAll && sessions.length > HISTORY_LIMIT) {
      const show = button('Show all', 'quiet-action', () => {
        view.pastAll = true;
        pastList.append(...sessions.slice(HISTORY_LIMIT).map(record => sessionRow(record, actions)));
        pastList.children[HISTORY_LIMIT].firstElementChild.focus({ preventScroll: true });
        show.remove();
      });
      history.append(show);
    }
    return sessions.length ? pastHeading : tap;
  }

  function updateTimer(time, tapMessage) {
    const last = record?.data.items.at(-1);
    if (last) {
      updateElapsed(elapsed, last.end ?? last.start, time);
      if (recentClock) updateElapsed(recentClock, last.start, time);
    }
    stats.update(record, time);
    const ruleStatus = callRule.update(record, time);
    if (!stack.isConnected) announcedRule = ruleStatus;
    else if (actions.canAnnounce()) {
      const message = [tapMessage, ruleStatus !== announcedRule && ruleStatus].filter(Boolean).join('. ');
      announcedRule = ruleStatus;
      if (message) actions.announce(message);
    }
  }

  function setSession(next, time, message) {
    if (record?.id !== next?.id) view.recentAll = false;
    record = next;
    const count = record?.data.items.length ?? 0;
    const running = Boolean(record && !record.data.items.at(-1).end);
    const n = running ? count : count + 1;
    label.textContent = running ? 'Stop' : 'Start';
    number.textContent = `Contraction ${n}`;
    tap.setAttribute('aria-label', `${running ? 'End' : 'Start'} contraction ${n}`);
    tap.classList.toggle('is-running', running);
    if (!running && count === MAX_CONTRACTIONS) tap.setAttribute('aria-disabled', 'true');
    else tap.removeAttribute('aria-disabled');
    prompt.hidden = Boolean(record);
    timer.hidden = !record;
    since.textContent = running ? 'this contraction' : 'since the last one ended';
    if (!record && document.activeElement === undo) tap.focus({ preventScroll: true });
    undo.disabled = end.disabled = !record;
    updateRecent();
    updateTimer(time, message);
    return tap;
  }

  function write(change, timingTap = false) {
    const time = actions.now();
    main.setAttribute('aria-busy', 'true');
    const operation = Promise.resolve(pending).then(async () => {
      if (!main.isConnected) return;
      showFeedback(error, '');
      try {
        const next = change(record, time);
        if (next === record) return;
        const saved = await actions.save(record, next, time);
        if (saved === undefined || !main.isConnected) return;
        let message;
        if (timingTap) {
          const count = saved.data.items.length;
          const { start, end } = saved.data.items.at(-1);
          message = end ? `Contraction ${count} ended, ${formatSpan(Date.parse(end) - Date.parse(start))}`
            : `Contraction ${count} started`;
        }
        setSession(saved, actions.now(), message);
      } catch (cause) {
        showFeedback(error, failure(cause));
      }
    });
    pending = operation;
    operation.then(() => {
      if (pending !== operation) return;
      pending = undefined;
      main.removeAttribute('aria-busy');
    });
  }

  async function waitForSave() {
    while (pending) await pending;
  }

  setSession(record, now);
  updateHistory(records);
  return { content: [scene('Contractions', actions.back, 'Today'), stack], updateTimer, waitForSave,
    setSession, updateHistory, setRule: callRule.setRule };
}
