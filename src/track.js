import { bumpScreen } from './bump-screen.js';
import { localDate } from './dates.js';
import { medicineScreen } from './medicine-screen.js';
import { resultScreen } from './result-screen.js';
import { scene } from './screens.js';
import { symptomScreen } from './symptom-screen.js';
import { segments } from './track-ui.js';
import { element } from './ui.js';

export function track(state, now, actions, journal, signal) {
  const { view } = actions;
  const stack = element('div', 'screen-stack track-stack');
  const today = localDate(now);
  const date = view.checkinDate && view.checkinDate <= today ? view.checkinDate : today;
  const controls = segments([['symptoms', 'Symptoms'], ['medicines', 'Medicines'], ['results', 'Results'], ['photos', 'Photos']],
    view.segment, actions.segment, 'Track section');
  controls.classList.add('track-segments');
  stack.append(controls);
  if (view.segment === 'photos') stack.append(bumpScreen(state, journal, signal));
  else if (view.segment === 'medicines') stack.append(...medicineScreen(state, now, view, actions));
  else if (view.segment === 'results') stack.append(...resultScreen(state, today, view, actions));
  else stack.append(...symptomScreen(state, date, today, view, actions));
  return [scene('Track'), stack];
}
