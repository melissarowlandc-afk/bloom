import { formatSpan, sessionStats } from './contractions.js';
import { formatTime, localDate, localTime } from './dates.js';
import { formatKickDate } from './kicks.js';
import { CONTRACTION_RULE_RANGES } from './records.js';
import { saveError } from './track-ui.js';
import { button, confirmAction, element, feedback, input, labelField, runAction, submitButton } from './ui.js';

const RULE_FIELDS = [
  ['apartMin', 'Contractions this many minutes apart or less'],
  ['lengthSec', 'Each lasting at least (seconds)'],
  ['forMin', 'For at least this many minutes'],
];

export function contractionRuleDialog(modal, rule, save) {
  const form = element('form', 'form-stack contraction-rule-form');
  form.noValidate = true;
  const intro = element('p', '', "Only enter a rule your care team gave you. Bloom will show when your timings match it.");
  const fields = RULE_FIELDS.map(([key, label]) => {
    const field = element('div', 'contraction-rule-field');
    const [min, max] = CONTRACTION_RULE_RANGES[key];
    const control = input('number', rule?.[key] ?? '');
    control.name = key;
    control.inputMode = 'numeric';
    control.min = String(min);
    control.max = String(max);
    control.step = '1';
    control.required = true;
    const message = element('p', 'feedback error', `Enter a whole number from ${min} to ${max}.`);
    message.id = `contraction-rule-${key}-error`;
    message.hidden = true;
    const clearError = () => {
      message.hidden = true;
      control.removeAttribute('aria-invalid');
      control.removeAttribute('aria-describedby');
    };
    control.addEventListener('input', () => { if (control.validity.valid) clearError(); });
    field.append(labelField(label, control), message);
    return { field, control, message, clearError };
  });

  const error = feedback();
  const failure = saveError('Bloom couldn’t save the rule. Please try again.');
  const controls = element('div', 'contraction-rule-actions');
  controls.append(submitButton('Save rule'), button('Cancel', 'secondary', modal.close));
  if (rule) {
    controls.append(button('Remove rule', 'quiet-action contraction-remove-rule', () =>
      runAction(form, error, () => save(null), failure)));
  }
  form.append(intro, ...fields.map(({ field }) => field), error, controls);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const next = {};
    let firstInvalid;
    for (const { control, message, clearError } of fields) {
      if (control.validity.valid) {
        clearError();
        next[control.name] = control.valueAsNumber;
      } else {
        message.hidden = false;
        control.setAttribute('aria-invalid', 'true');
        control.setAttribute('aria-describedby', message.id);
        firstInvalid ??= control;
      }
    }
    if (firstInvalid) firstInvalid.focus();
    else runAction(form, error, () => save(next), failure);
  });
  modal.show("Your care team's rule", form);
}

export function endContractionSessionDialog(modal, end) {
  const panel = element('div', 'form-stack contraction-end-dialog');
  const error = feedback();
  const controls = element('div', 'button-row');
  controls.append(
    button('End session', 'primary', () =>
      runAction(panel, error, end, saveError('Bloom couldn’t end the session. Please try again.'))),
    button('Keep timing', 'secondary', modal.close),
  );
  panel.append(element('p', '', "You'll still see it under Past sessions."), error, controls);
  modal.show('End this session?', panel);
}

export function contractionDetailsDialog(modal, record, remove) {
  const { count, avgApartMs, avgLengthMs } = sessionStats(record);
  const ended = new Date(record.data.endedAt);
  const panel = element('div', 'form-stack');
  const details = element('dl', 'kick-details');
  for (const [label, value] of [
    ['Started', `${formatKickDate(record.date)} · ${formatTime(record.time)}`],
    ['Ended', `${formatKickDate(localDate(ended))} · ${formatTime(localTime(ended))}`],
    ['Contractions', String(count)],
    ['Average apart', avgApartMs === null ? '—' : formatSpan(avgApartMs)],
    ['Average length', avgLengthMs === null ? '—' : formatSpan(avgLengthMs)],
  ]) details.append(element('dt', '', label), element('dd', '', value));

  const show = () => modal.show('Contraction session', panel);
  const controls = element('div', 'button-row');
  controls.append(button('Close', 'secondary', modal.close), button('Delete this session', 'secondary danger-text', () =>
    confirmAction(modal, {
      title: 'Delete this session?', message: 'Delete this session from Past sessions?', label: 'Delete this session',
      action: remove, failure: saveError('Bloom couldn’t delete this session. Please try again.'), cancel: show,
    })));
  panel.append(details, controls);
  show();
}
