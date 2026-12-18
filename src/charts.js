import { formatShortDate } from './dates.js';
import { dateTicks, exactLabRuns } from './results.js';
import { statusLine } from './track-ui.js';
import { element } from './ui.js';

const SVG = 'http://www.w3.org/2000/svg';
const PLOT_WIDTH = 250;
const PLOT_HEIGHT = 112;
const numberLabel = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4, notation: 'compact' });

function graphic(tag, attributes, parent) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (parent) parent.append(node);
  return node;
}

function extent(values) {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  return [min, max];
}

function scale([min, max], low, high) {
  const magnitude = Math.max(Math.abs(min), Math.abs(max)) || 1;
  const from = min / magnitude;
  const span = max / magnitude - from;
  return value => span ? low + (high - low) * (value / magnitude - from) / span : (low + high) / 2;
}

function chart({ plot, xBounds, yBounds, xLabels, xTitle, yTitle, legends }) {
  const figure = element('figure', 'result-chart');
  const grid = element('div', 'chart-layout');
  const yLabels = element('div', 'chart-y');
  const xTicks = element('div', 'chart-x');
  const area = element('div', 'chart-plot');
  const svg = graphic('svg', { viewBox: `0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}`, preserveAspectRatio: 'none', class: 'chart-grid', 'aria-hidden': 'true' }, area);
  const markers = graphic('svg', { class: 'chart-markers', 'aria-hidden': 'true' }, area);
  const [min, max] = yBounds;
  const ticks = min === max ? [min] : [max, max / 2 + min / 2, min];
  const x = scale(xBounds, 9, 241);
  const y = scale(yBounds, 104, 8);
  for (const tick of ticks) {
    const magnitude = Math.abs(tick);
    const label = element('span', '', magnitude && (magnitude < .01 || magnitude >= 1e15) ? tick.toExponential(2) : numberLabel.format(tick));
    label.title = String(tick);
    yLabels.append(label);
    graphic('path', { d: `M9 ${y(tick)}H241`, class: 'chart-guide' }, svg);
  }
  graphic('path', { d: 'M9 8V104H241', class: 'chart-axes' }, svg);
  for (const label of xLabels) xTicks.append(element('span', '', label));
  if (xLabels.length === 1) xTicks.classList.add('chart-x-single');
  plot(svg, markers, x, y);
  grid.append(yLabels, area, xTicks);
  const legend = element('ul', 'chart-legend');
  for (const [mark, label] of legends) {
    const item = element('li');
    const sample = element('span', `chart-key ${mark}`);
    sample.setAttribute('aria-hidden', 'true');
    item.append(sample, label);
    legend.append(item);
  }
  figure.append(element('p', 'axis-title', yTitle), grid, element('p', 'axis-title x-title', xTitle), legend);
  return figure;
}

function drawLine(svg, x, y, points, lineClass) {
  const commands = points.map((point, index) => `${index ? 'L' : 'M'}${x(point.x)} ${y(point.y)}`);
  graphic('path', { d: commands.join(' '), class: lineClass }, svg);
}

function drawPoint(markers, x, y, point, variant) {
  // The marker layer has no viewBox, so the radius is in screen pixels at every aspect ratio.
  const mark = graphic('circle', { cx: `${x(point.x) / PLOT_WIDTH * 100}%`, cy: `${y(point.y) / PLOT_HEIGHT * 100}%`,
    r: 3.7, class: `chart-point ${variant}` }, markers);
  if (point.reading) graphic('title', {}, mark).textContent = `${point.reading}${point.limit ? ' (limit)' : ''}`;
}

export function lengthChart({ estimated, measured }) {
  const [start, end] = extent(estimated.map(point => point.x));
  return chart({
    xBounds: [start, end], yBounds: [0, 120], yTitle: 'CRL (mm)', xTitle: 'Pregnancy week',
    xLabels: [start, (start + end) / 2, end].map(day => String(Math.round(day / 7 * 10) / 10)),
    legends: [['exact', 'Measured'], ['estimated', 'Estimated']],
    plot(svg, markers, x, y) {
      drawLine(svg, x, y, estimated, 'chart-line estimated');
      for (const point of measured) drawPoint(markers, x, y, point, 'exact');
    },
  });
}

export function labChart({ unit, points }) {
  const content = element('div', 'lab-chart');
  const numeric = points.filter(point => point.y !== null);
  if (numeric.length) {
    const span = points.at(-1).x;
    const limits = numeric.some(point => point.limit);
    const uncertain = numeric.some(point => point.uncertain);
    content.append(chart({
      xBounds: [0, span], yBounds: extent(numeric.map(point => point.y)), yTitle: unit?.trim() ? `Value (${unit})` : 'Value', xTitle: 'Date',
      xLabels: dateTicks(points[0].record.date, span).map(tick => formatShortDate(tick.date)),
      legends: [['exact', 'Value'], ...(limits ? [['limit', 'Limit']] : []), ...(uncertain ? [['uncertain', 'See entry status']] : [])],
      plot(svg, markers, x, y) {
        for (const run of exactLabRuns(points)) drawLine(svg, x, y, run, 'chart-line');
        for (const point of numeric) drawPoint(markers, x, y, point, point.limit ? 'limit' : point.uncertain ? 'uncertain' : 'exact');
      },
    }));
  } else content.append(element('p', 'entry-muted', 'No numeric values to plot.'));
  const readings = element('ul', 'chart-readings');
  for (const point of points) {
    const item = element('li');
    item.append(element('span', '', formatShortDate(point.record.date)), element('strong', 'entry-notes', point.reading));
    if (point.limit) item.append(element('span', 'status-tag', 'Limit'));
    if (point.uncertain) item.append(statusLine(point.record));
    readings.append(item);
  }
  const details = element('details', 'chart-details');
  details.append(element('summary', '', 'Chart readings'), readings);
  content.append(details);
  return content;
}
