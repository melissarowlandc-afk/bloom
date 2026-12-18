export function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

export function button(text, className, click, decoration) {
  const node = element('button', className);
  node.type = 'button';
  if (decoration) node.append(decoration);
  if (text) node.append(document.createTextNode(text));
  if (click) node.addEventListener('click', click);
  return node;
}

export function submitButton(text, className = 'primary') {
  const node = button(text, className);
  node.type = 'submit';
  return node;
}

export function labelField(text, control) {
  const label = element('label', 'field');
  label.append(element('span', '', text), control);
  return label;
}

export function input(type, value = '') {
  const control = element('input');
  control.type = type;
  control.value = value;
  return control;
}

export function dateInput(value) {
  const control = input('date', value);
  control.min = '0001-01-01';
  control.max = '9999-12-31';
  control.required = true;
  return control;
}

export function feedback(role = 'alert') {
  const node = element('p', role === 'alert' ? 'feedback error' : 'feedback');
  node.setAttribute('role', role);
  node.hidden = true;
  return node;
}

export function showFeedback(node, text) {
  node.textContent = text;
  node.hidden = !text;
}

export async function runAction(container, error, action, failure) {
  if (container.getAttribute('aria-busy') === 'true') return;
  const active = document.activeElement;
  const controls = container.querySelectorAll('button:enabled, input:enabled, textarea:enabled, select:enabled');
  container.setAttribute('aria-busy', 'true');
  controls.forEach(control => { control.disabled = true; });
  showFeedback(error, '');
  try {
    await action();
  } catch (cause) {
    showFeedback(error, typeof failure === 'function' ? failure(cause) : failure);
  } finally {
    container.removeAttribute('aria-busy');
    controls.forEach(control => { control.disabled = false; });
    if (document.activeElement === document.body && active?.isConnected) active.focus();
  }
}

const FOCUSABLE = 'button:enabled, input:enabled, textarea:enabled, select:enabled, a[href], [tabindex="0"]';

export function dialogController(dialog, fallbackFocus) {
  let opener;
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (opener?.isConnected && !opener.disabled) opener.focus();
    else fallbackFocus();
  });
  dialog.addEventListener('cancel', event => {
    if (dialog.querySelector('[aria-busy="true"]')) event.preventDefault();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const controls = Array.from(dialog.querySelectorAll(FOCUSABLE)).filter(control => control.getClientRects().length);
    const at = controls.indexOf(document.activeElement);
    if (controls.length && at >= 0 && (event.shiftKey ? at > 0 : at < controls.length - 1)) return;
    event.preventDefault();
    const target = event.shiftKey ? controls.at(-1) : controls[0];
    (target ?? dialog.querySelector('h2')).focus();
  });
  return {
    show(title, content) {
      const heading = element('h2', 'dialog-title', title);
      heading.id = 'dialog-title';
      heading.tabIndex = -1;
      if (!dialog.open) opener = document.activeElement;
      dialog.replaceChildren(heading, content);
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      heading.focus({ preventScroll: true });
    },
    close({ returnFocus } = {}) {
      if (returnFocus) opener = returnFocus;
      dialog.close();
    },
    isShowing(content) { return dialog.open && dialog.contains(content); },
  };
}

export function confirmAction(modal, { title, message, label, action, failure, cancel }) {
  const panel = element('div', 'form-stack');
  const error = feedback();
  const controls = element('div', 'button-row');
  controls.append(
    button('Cancel', 'secondary', cancel ?? modal.close),
    button(label, 'primary danger', () => runAction(panel, error, action, failure)),
  );
  panel.append(element('p', '', message), error, controls);
  modal.show(title, panel);
}
