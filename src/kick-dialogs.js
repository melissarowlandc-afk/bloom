import { formatTime, localTime } from './dates.js';
import { formatKickDuration, kickSummary } from './kicks.js';
import { saveError } from './track-ui.js';
import { button, confirmAction, element } from './ui.js';

export function kickDetailsDialog(modal, record, remove) {
  const { count, elapsedMs } = kickSummary(record);
  const panel = element('div', 'form-stack');
  const details = element('dl', 'kick-details');
  for (const [label, value] of [
    ['Started', formatTime(record.time)],
    ['Ended', formatTime(localTime(new Date(record.data.endedAt)))],
    ['Movements', String(count)],
    ['Duration', formatKickDuration(elapsedMs, { long: true })],
  ]) details.append(element('dt', '', label), element('dd', '', value));

  const show = () => modal.show('Kick count', panel);
  const controls = element('div', 'button-row');
  controls.append(button('Close', 'secondary', modal.close), button('Delete this count', 'secondary danger-text', () =>
    confirmAction(modal, {
      title: 'Delete this count?', message: 'Delete this count from Past counts?', label: 'Delete this count',
      action: remove, failure: saveError('Bloom couldn’t delete this count. Please try again.'), cancel: show,
    })));
  panel.append(details, controls);
  show();
}
