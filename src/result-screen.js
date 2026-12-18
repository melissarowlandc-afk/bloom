import { icon, illustratedScan } from './art.js';
import { labChart, lengthChart } from './charts.js';
import { formatDate, formatTime } from './dates.js';
import { photoGallery } from './photos.js';
import { labRowDetail, labSeries, lengthSeries, resultSections } from './results.js';
import { estimateCaption } from './size.js';
import { compactRowButton, entryDate, recordFields, segments, selectInput, statusLine, trackCard } from './track-ui.js';
import { button, element, labelField } from './ui.js';

const measurement = (value, unit) => value === undefined ? 'Not recorded' : `${value} ${unit}`;

function scanCard(record, actions) {
  const data = record.data;
  const heading = element('header', 'result-heading');
  const measured = [data.crlMm, data.heartRateBpm, data.sacSizeMm, data.weightG].some(value => value !== undefined);
  heading.append(element('h2', '', 'Ultrasound'), statusLine(record, { measured }));
  const age = [data.gestationalWeeks === undefined ? '' : `${data.gestationalWeeks}w`,
    data.gestationalDays === undefined ? '' : `${data.gestationalDays}d`].filter(Boolean).join(' ');
  const date = element('p', 'entry-muted', [entryDate(record), age && `${age} reported`].filter(Boolean).join(' · '));
  const card = trackCard('', heading, date);
  card.classList.add('scan-card');
  const open = button('', 'scan-card-open', () => actions.scan(record));
  open.setAttribute('aria-label', `Edit ultrasound from ${entryDate(record)}`);
  card.prepend(open);
  if (data.photoIds?.length) card.append(photoGallery(data.photoIds, actions.files));
  else {
    const illustration = element('figure', 'scan-illustration');
    illustration.append(illustratedScan(), element('figcaption', '', 'Illustrated scan'));
    card.append(illustration);
  }
  const measures = element('dl', 'scan-measures');
  for (const [label, value] of [['Length (CRL)', measurement(data.crlMm, 'mm')], ['Heart rate', measurement(data.heartRateBpm, 'bpm')]]) {
    const item = element('div');
    item.append(element('dt', '', label), element('dd', value === 'Not recorded' ? 'entry-muted' : 'measured-value', value));
    measures.append(item);
  }
  const details = element('details', 'history-details');
  details.append(element('summary', '', 'Scan details'), recordFields([
    ['Time', record.time && formatTime(record.time)], ['Place', data.place],
    ['Reported weeks', data.gestationalWeeks], ['Reported days', data.gestationalDays],
    ['Sac size', measurement(data.sacSizeMm, 'mm')], ['Weight', measurement(data.weightG, 'g')],
    ['Findings', data.findings], ['Notes', data.notes],
  ]));
  card.append(measures, details);
  return card;
}

function labRow(record, actions) {
  const item = element('li');
  item.append(compactRowButton(record.data.name, labRowDetail(record), () => actions.labDetails(record),
    statusLine(record, { showSource: false })));
  return item;
}

function resultGroup(group, actions) {
  const section = element('section', 'result-day');
  const heading = element('h2', '', formatDate(group.date));
  section.append(heading);
  let labs;
  for (const record of group.records) {
    if (record.type === 'scan') {
      section.append(scanCard(record, actions));
      labs = undefined;
    } else {
      if (!labs) {
        labs = element('ul', 'card compact-list lab-list');
        section.append(labs);
      }
      labs.append(labRow(record, actions));
    }
  }
  return section;
}

function estimateCard(dueDate, scans, today) {
  const series = lengthSeries(dueDate, scans, today);
  if (!series.measured.length) return trackCard('Next to the estimate',
    element('p', 'entry-muted', 'No scan lengths in the range of the estimate yet.'));
  const caption = element('ul', 'chart-readings');
  for (const { record, y } of series.measured) {
    const item = element('li');
    item.append(element('span', '', formatDate(record.date)), element('strong', '', `${y} mm`),
      element('span', 'status-tag', 'Measured'));
    caption.append(item);
  }
  const readings = element('details', 'chart-details');
  readings.append(element('summary', '', 'Measured lengths'), caption);
  return trackCard('Next to the estimate', lengthChart(series), element('p', 'entry-muted', estimateCaption(series.basis)), readings);
}

function labChartCard(labs, view) {
  const series = labSeries(labs);
  if (!series.length) return null;
  const byKey = new Map(series.map(test => [test.key, test]));
  const selected = byKey.get(view.labSeriesKey) ?? series[0];
  const choose = selectInput(series.map(({ key, name, unit }) => [key, `${name} (${unit || 'no unit'})`]), selected.key);
  const chart = element('div');
  chart.append(labChart(selected));
  choose.addEventListener('change', () => {
    view.labSeriesKey = choose.value;
    chart.replaceChildren(labChart(byKey.get(choose.value)));
  });
  return trackCard('Lab results over time', labelField('Test', choose), chart);
}

export function resultScreen(state, today, view, actions) {
  const filter = view.resultFilter;
  const { groups, scans, newestScan } = resultSections(state.records, filter);
  const filterBar = segments([['all', 'All'], ['scan', 'Scans'], ['lab', 'Labs']], filter, actions.resultFilter, 'Result filter');
  const content = [button('Add a result', 'primary', actions.addResult, icon('plus')), filterBar];
  if (!groups.length && !newestScan) {
    content.push(trackCard('', element('p', 'entry-muted', `No ${filter === 'all' ? 'results' : filter === 'scan' ? 'scans' : 'lab results'} yet.`)));
    return content;
  }
  if (newestScan) content.push(scanCard(newestScan, actions), estimateCard(state.settings.dueDate, scans, today));
  if (filter !== 'scan') {
    const chart = labChartCard(state.records.filter(record => record.type === 'lab'), view);
    if (chart) content.push(chart);
  }
  for (const [index, group] of groups.entries()) {
    content.push(resultGroup(group, actions));
    if (filter === 'scan' && index === 0) content.push(estimateCard(state.settings.dueDate, scans, today));
  }
  return content;
}
