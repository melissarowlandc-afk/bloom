import { localDate } from './dates.js';
import { medicineScreen } from './medicine-screen.js';
import { resultScreen } from './result-screen.js';
import { scene } from './screens.js';
import { symptomScreen } from './symptom-screen.js';
import { segments } from './track-ui.js';
import { element } from './ui.js';

export function track(state, now, view, actions) {
  const stack = element('div', 'screen-stack track-stack');
  const today = localDate(now);
  const date = view.checkinDate && view.checkinDate <= today ? view.checkinDate : today;
  const controls = segments([['symptoms', 'Symptoms'], ['medicines', 'Medicines'], ['results', 'Results']],
    view.segment, actions.segment, 'Track section');
  controls.classList.add('track-segments');
  const content = view.segment === 'medicines' ? medicineScreen(state, now, view, actions)
    : view.segment === 'results' ? resultScreen(state, today, view, actions) : symptomScreen(state, date, today, view, actions);
  stack.append(controls, ...content);
  return [scene('Track'), stack];
}
