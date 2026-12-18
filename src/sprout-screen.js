import { daisy, icon, lavenderSprig, milestoneVine, sprout } from './art.js';
import { comparisonText, sizeComparison } from './compare.js';
import { formatShortDate, gestationalDays, localDate, TERM_DAYS } from './dates.js';
import { scene } from './screens.js';
import { estimateCaption, estimateSize, formatSac, sizeForDays } from './size.js';
import { button, element } from './ui.js';
import { FIRST_WEEK, LAST_WEEK, milestoneReached, milestones, sources, sourcesCheckedDate, weekForDays, weeks } from './weeks.js';

function weekCard(week, isCurrent, currentEstimate) {
  const card = element('section', 'card week-card');
  const banner = element('header', 'week-banner');
  const title = element('div', 'week-title');
  title.append(element('h2', '', `Week ${week}`));
  if (isCurrent) title.append(element('p', 'week-label', 'This week'));
  const garden = element('div', 'week-garden');
  garden.append(lavenderSprig(), sprout(), daisy());
  banner.append(title, garden);
  card.append(banner);

  const estimate = isCurrent ? currentEstimate : sizeForDays(week * 7);
  const size = sizeComparison(estimate);
  if (size) {
    const details = element('div', 'week-size');
    const caption = isCurrent ? estimateCaption(currentEstimate.basis) : `Typical at the start of week ${week}`;
    details.append(element('p', '', comparisonText(size)));
    if (estimate.sacMm !== null) {
      const sac = element('div', 'week-sac');
      sac.append(element('p', '', `The whole sac is about ${formatSac(estimate.sacMm)} across`),
        element('p', 'estimate-caption', 'Sac size averages three measurements across the inside of the sac.'));
      details.append(sac);
    }
    details.append(element('p', 'estimate-caption', caption));
    card.append(details);
  }

  const notes = element('ul', 'week-notes');
  for (const note of weeks[week].notes) {
    const row = element('li');
    row.append(icon(note.icon), element('span', '', note.text));
    notes.append(row);
  }
  card.append(notes);
  return card;
}

function forYouCard(text) {
  const card = element('section', 'card weekly-note');
  const copy = element('div');
  copy.append(element('h2', '', 'For you this week'), element('p', '', text));
  card.append(lavenderSprig(), copy);
  return card;
}

function milestoneCard(days, dueDate) {
  const card = element('section', 'card milestone-card');
  const body = element('div', 'milestone-list');
  const list = element('ol');
  for (const { name, week } of milestones) {
    const entry = element('li');
    const label = element('span', '', `${name}, `);
    if (week * 7 === TERM_DAYS) {
      const date = element('time', '', formatShortDate(dueDate));
      date.dateTime = dueDate;
      label.append(date);
    } else {
      label.append(`week ${week}`);
    }
    entry.append(label);
    if (milestoneReached(days, week)) entry.append(element('span', 'milestone-reached', 'Reached'));
    list.append(entry);
  }
  body.append(milestoneVine(), list);
  card.append(element('h2', '', 'Milestones'), body);
  return card;
}

function sourcesCard() {
  const card = element('section', 'card sprout-sources');
  const list = element('ul');
  for (const { name, url } of sources) {
    const link = element('a', '', name);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const item = element('li');
    item.append(link);
    list.append(item);
  }
  const checked = element('time', '', `${formatShortDate(sourcesCheckedDate)}, ${sourcesCheckedDate.slice(0, 4)}`);
  checked.dateTime = sourcesCheckedDate;
  const checkedLine = element('p', '', 'Checked ');
  checkedLine.append(checked);
  card.append(element('h2', '', 'Where this comes from'), list, checkedLine,
    element('p', '', "A guide, not medical advice. Your care team's advice comes first."));
  return card;
}

export function sproutScreen(state, now) {
  const { dueDate } = state.settings;
  const date = localDate(now);
  const days = gestationalDays(dueDate, date);
  const currentWeek = Math.floor(days / 7);
  const initialWeek = weekForDays(days);
  const currentEstimate = estimateSize(dueDate, date, state.records);
  const stack = element('div', 'screen-stack sprout-stack');
  const strip = element('div', 'week-strip');
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Pregnancy weeks');
  const cards = element('div', 'weekly-cards');
  cards.id = 'sprout-week';

  function showWeek(week) {
    cards.replaceChildren(weekCard(week, week === currentWeek, currentEstimate));
    if (weeks[week].forYou) cards.append(forYouCard(weeks[week].forYou));
  }

  let selected;
  for (let week = FIRST_WEEK; week <= LAST_WEEK; week += 1) {
    const control = button(String(week), '', () => {
      if (selected === control) return;
      selected.setAttribute('aria-pressed', 'false');
      selected = control;
      selected.setAttribute('aria-pressed', 'true');
      showWeek(week);
    });
    control.setAttribute('aria-controls', cards.id);
    control.setAttribute('aria-pressed', String(week === initialWeek));
    control.setAttribute('aria-label', week === currentWeek ? `Week ${week}, this week` : `Week ${week}`);
    if (week === currentWeek) {
      const nowLabel = element('span', 'week-now', 'now');
      nowLabel.setAttribute('aria-hidden', 'true');
      control.append(nowLabel);
    }
    if (week === initialWeek) selected = control;
    strip.append(control);
  }

  stack.append(strip);
  if (currentWeek < FIRST_WEEK) stack.append(element('p', 'week-start', 'Weekly notes start at week 4.'));
  showWeek(initialWeek);
  stack.append(cards, milestoneCard(days, dueDate), sourcesCard());

  requestAnimationFrame(() => {
    if (!strip.isConnected) return;
    const track = strip.getBoundingClientRect();
    const active = selected.getBoundingClientRect();
    strip.scrollLeft += active.left + active.width / 2 - (track.left + track.width / 2);
  });
  return [scene('Sprout'), stack];
}
