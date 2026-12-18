import { kickFlower } from './art.js';
import { formatTime } from './dates.js';
import { addTap, finishCount, finishedCounts, formatKickDate, formatKickDuration, formatMovements, formatTimer,
  kickSummary, undoTap } from './kicks.js';
import { isKickInProgress, KICK_TARGET } from './records.js';
import { scene } from './screens.js';
import { saveError } from './track-ui.js';
import { button, element, feedback, runAction, showFeedback } from './ui.js';

const HISTORY_LIMIT = 20;
const SOURCES = [
  ['ACOG, Special tests for monitoring fetal well-being', 'https://www.acog.org/womens-health/faqs/special-tests-for-monitoring-fetal-well-being'],
  ["NHS, Your baby's movements", 'https://www.nhs.uk/pregnancy/keeping-well/your-babys-movements/'],
];

function countingCard(record, now, actions) {
  const card = element('section', 'card kick-count-card');
  card.setAttribute('aria-label', 'Count movements');
  const countDisplay = element('span', 'kick-flower-count');
  const number = element('strong');
  countDisplay.setAttribute('aria-hidden', 'true');
  countDisplay.append(number, element('span', '', `of ${KICK_TARGET}`));
  const flower = button('', 'kick-flower-button', () => {
    const tapAt = performance.now();
    if (tapAt - lastTapAt < 300) return;
    lastTapAt = tapAt;
    flower.focus({ preventScroll: true });
    write(addTap);
  });
  const undo = button('Undo last tap', 'secondary', () => write(undoTap));
  const finish = button('Finish', 'secondary', () => write((previous, time) =>
    previous.data.taps.length ? finishCount(previous, time) : null));
  const controls = element('div', 'kick-count-actions');
  controls.append(undo, finish);

  const clock = element('p', 'kick-timer');
  const elapsed = element('time');
  clock.append(elapsed, element('span', 'kick-caption', `since you started at ${formatTime(record.time)}`));
  const error = feedback();
  card.append(flower, element('p', '', 'Tap the flower for each movement'), clock, controls, error);
  const failure = saveError('Bloom couldn’t save the kick count. Please try again.');
  let lastTapAt = -Infinity;
  let pending;

  function updateFlower() {
    const count = record.data.taps.length;
    number.textContent = String(count);
    flower.setAttribute('aria-label', `Count a movement, ${count} of ${KICK_TARGET} so far`);
    flower.replaceChildren(kickFlower(count), countDisplay);
    if (!count && document.activeElement === undo) flower.focus({ preventScroll: true });
    undo.disabled = count === 0;
  }

  function updateTimer(time) {
    const { elapsedMs } = kickSummary(record, time);
    const text = formatTimer(elapsedMs);
    if (elapsed.textContent === text) return;
    elapsed.textContent = text;
    elapsed.dateTime = `PT${Math.floor(elapsedMs / 1000)}S`;
  }

  function write(change) {
    const time = actions.now();
    card.setAttribute('aria-busy', 'true');
    const operation = Promise.resolve(pending).then(async () => {
      if (!card.isConnected) return;
      try {
        const next = change(record, time);
        if (next === record) return;
        showFeedback(error, '');
        const saved = await actions.save(record, next, time);
        if (!saved) return;
        const previousCount = record.data.taps.length;
        record = saved;
        if (card.isConnected) updateFlower();
        if (record.data.taps.length !== previousCount) actions.announce(`${record.data.taps.length} of ${KICK_TARGET}`);
      } catch (cause) {
        showFeedback(error, failure(cause));
      }
    });
    pending = operation;
    operation.then(() => {
      if (pending !== operation) return;
      pending = undefined;
      card.removeAttribute('aria-busy');
    });
  }

  async function waitForSave() {
    while (pending) await pending;
  }

  updateFlower();
  updateTimer(now);
  return { card, updateTimer, waitForSave };
}

function resultCard(record, now, actions) {
  const { count, elapsedMs } = kickSummary(record, now);
  const card = element('section', 'card kick-result-card');
  const heading = element('h2', '', `${formatMovements(count)} in ${formatKickDuration(elapsedMs, { long: true })}`);
  heading.tabIndex = -1;
  const error = feedback();
  const controls = element('div', 'kick-result-actions');
  controls.append(button('Done', 'primary', actions.back), button('Start another count', 'quiet-action', () =>
    runAction(card, error, actions.start, 'Bloom couldn’t open the kick count. Please try again.')));
  card.append(kickFlower(count, true), heading, element('p', 'kick-caption', `Started ${formatTime(record.time)} · Saved`), controls, error);
  return card;
}

function historyRow(record, actions) {
  const { count, elapsedMs } = kickSummary(record);
  const item = element('li');
  const row = button('', 'kick-history-row', () => actions.details(record, row));
  const date = element('time', '', formatKickDate(record.date));
  date.dateTime = record.date;
  const time = element('time', '', formatTime(record.time));
  time.dateTime = record.time;
  const separators = Array.from({ length: 2 }, () => {
    const dot = element('span', 'kick-history-separator', '·');
    dot.setAttribute('aria-hidden', 'true');
    return dot;
  });
  row.append(date, separators[0], time, separators[1], element('span', '', `${count} in ${formatKickDuration(elapsedMs)}`));
  item.append(row);
  return item;
}

function historyCard(records, view, actions) {
  const card = element('section', 'card kick-history-card');
  const heading = element('h2', '', 'Past counts');
  heading.tabIndex = -1;
  card.append(heading);
  const counts = finishedCounts(records);
  if (!counts.length) {
    card.append(element('p', 'kick-caption', 'Your finished counts will show here.'));
    return card;
  }
  const list = element('ol', 'kick-history-list');
  list.setAttribute('role', 'list');
  const append = entries => {
    for (const record of entries) list.append(historyRow(record, actions));
  };
  append(view.showAll ? counts : counts.slice(0, HISTORY_LIMIT));
  card.append(list);
  if (!view.showAll && counts.length > HISTORY_LIMIT) {
    const show = button('Show all', 'quiet-action', () => {
      view.showAll = true;
      append(counts.slice(HISTORY_LIMIT));
      list.children[HISTORY_LIMIT].firstElementChild.focus({ preventScroll: true });
      show.remove();
    });
    card.append(show);
  }
  return card;
}

function safetyCard(view) {
  const card = element('aside', 'card kick-safety');
  card.setAttribute('aria-label', 'Movement guidance');
  const guidance = element('p', '', 'Fewer movements than usual, or a change in the pattern? ');
  guidance.append(element('strong', '', "Call your care team right away. Don't wait until tomorrow."));
  const sources = element('div', 'kick-sources');
  sources.id = 'kick-sources';
  sources.hidden = !view.sourcesOpen;
  const toggle = button('Sources', 'quiet-action', () => {
    view.sourcesOpen = !view.sourcesOpen;
    sources.hidden = !view.sourcesOpen;
    toggle.setAttribute('aria-expanded', String(!sources.hidden));
  });
  toggle.setAttribute('aria-controls', sources.id);
  toggle.setAttribute('aria-expanded', String(!sources.hidden));
  const list = element('ul');
  for (const [name, url] of SOURCES) {
    const row = element('li');
    const link = element('a', '', name);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    row.append(link);
    list.append(row);
  }
  const checked = element('time', 'kick-caption', 'Checked Dec 18, 2026');
  checked.dateTime = '2026-12-18';
  sources.append(list, checked);
  card.append(guidance, element('p', 'kick-caption', 'Your care team will tell you how often to count and when to call.'), toggle, sources);
  return card;
}

export function kickScreen(record, records, now, view, actions) {
  const { card, updateTimer, waitForSave } = isKickInProgress(record) ? countingCard(record, now, actions)
    : { card: resultCard(record, now, actions) };
  const stack = element('div', 'screen-stack kick-stack');
  stack.append(card, historyCard(records, view, actions), safetyCard(view));
  return { content: [scene('Kick count', actions.back, 'Today'), stack], updateTimer, waitForSave };
}
