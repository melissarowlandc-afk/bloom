import { backupName, backupSummary, parseBackup, serializeBackup } from './backup.js';
import { button, confirmAction, element, feedback, input, labelField, runAction, showFeedback } from './ui.js';

async function saveFile(file) {
  const shareData = { files: [file] };
  if (navigator.share && navigator.canShare?.(shareData)) {
    try {
      await navigator.share(shareData);
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelled';
      throw error;
    }
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  return 'download';
}

export async function backupDialog(modal, actions) {
  const panel = element('div', 'form-stack');
  const status = feedback('status');
  const error = feedback();
  const controls = element('div', 'button-row');
  controls.append(button('Cancel', 'secondary', modal.close));
  panel.append(status, error, controls);
  modal.show('Save a backup', panel);
  showFeedback(status, 'Preparing your backup…');
  try {
    const snapshot = await actions.snapshot();
    const now = actions.now();
    const json = await serializeBackup(snapshot, now);
    const file = new File([json], backupName(now), { type: 'application/json' });
    if (!modal.isShowing(panel)) return;
    showFeedback(status, 'Your backup file is ready to save.');
    controls.append(button('Save backup', 'primary', () => {
      runAction(panel, error, async () => {
        const destination = await saveFile(file);
        if (destination !== 'cancelled') await actions.saved(snapshot.backup, destination);
      }, 'Bloom couldn’t save the backup file. Please try again.');
    }));
  } catch {
    showFeedback(status, '');
    showFeedback(error, 'Bloom couldn’t prepare a backup. Please try again.');
  }
}

export function restoreDialog(modal, actions) {
  const heading = 'Restore from a backup';
  const panel = element('div', 'form-stack');
  const fileInput = input('file');
  fileInput.accept = '.json,application/json';
  const status = feedback('status');
  const error = feedback();
  const choices = element('div', 'restore-choices');
  choices.hidden = true;
  panel.append(labelField('Backup file', fileInput), status, error, choices, button('Cancel', 'secondary', modal.close));
  const failure = cause => cause?.name === 'QuotaExceededError'
    ? 'Storage is full. Bloom couldn’t restore this backup. The entries already on this device are still there.'
    : 'Bloom couldn’t restore the backup. Please try again.';
  let selection = 0;

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    const reading = ++selection;
    choices.hidden = true;
    showFeedback(error, '');
    showFeedback(status, file ? 'Checking your backup…' : '');
    if (!file) return;
    let json;
    try {
      json = await file.text();
    } catch {
      if (reading === selection && modal.isShowing(panel)) {
        showFeedback(status, '');
        showFeedback(error, 'Bloom couldn’t read this file. Choose it again or try another backup.');
      }
      return;
    }
    if (reading !== selection || !modal.isShowing(panel)) return;
    let backup;
    try {
      backup = parseBackup(json);
    } catch (cause) {
      showFeedback(status, '');
      showFeedback(error, cause.message);
      fileInput.value = '';
      return;
    }

    showFeedback(status, backupSummary(backup));
    choices.replaceChildren(
      button("Add to what's here", 'primary', () => {
        actions.persist();
        runAction(panel, error, () => actions.apply(backup, 'add'), failure);
      }),
      button('Replace everything', 'secondary danger-text', () => {
        confirmAction(modal, {
          title: 'Replace everything?',
          message: 'This replaces the settings, entries and photos on this device with this backup.',
          label: 'Replace everything',
          action: () => {
            actions.persist();
            return actions.apply(backup, 'replace');
          },
          failure,
          cancel: () => modal.show(heading, panel),
        });
      }),
    );
    choices.hidden = false;
  });
  modal.show(heading, panel);
}
