import { bumpEmptyArt, icon } from './art.js';
import { bumpTimeline } from './bump.js';
import { formatDate } from './dates.js';
import { button, element } from './ui.js';

function prepareImage(entry, getFile) {
  const image = element('img', 'bump-image');
  image.alt = `Bump photo, ${entry.label}, ${formatDate(entry.date)}`;
  image.draggable = false;
  let discarded = false;

  function discard() {
    discarded = true;
    image.remove();
    if (image.hasAttribute('src')) {
      URL.revokeObjectURL(image.src);
      image.removeAttribute('src');
    }
  }

  const ready = (async () => {
    try {
      const file = await getFile(entry.data.photoId);
      if (discarded || !file?.blob) return false;
      image.src = URL.createObjectURL(file.blob);
      await image.decode();
      return !discarded;
    } catch {
      discard();
      return false;
    }
  })();
  return { image, ready, discard };
}

function photoViewer(entries, journal, signal) {
  const last = entries.length - 1;
  const remembered = entries.findIndex(entry => entry.id === journal.selectedId);
  let index = remembered < 0 ? last : remembered;
  let playing = false;
  let pending;
  let visible;
  let fade;
  let pointer;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const frame = element('figure', 'card bump-portrait');
  frame.tabIndex = 0;
  frame.setAttribute('aria-label', 'Bump photo viewer');
  const missing = element('p', 'bump-missing', 'This photo is missing.');
  missing.hidden = true;
  const caption = element('figcaption', 'bump-caption');
  caption.setAttribute('aria-live', 'polite');
  caption.setAttribute('aria-atomic', 'true');
  const label = element('span', 'bump-week-label');
  const date = element('time');
  caption.append(label, date);
  frame.append(missing, caption);

  const controls = element('div', 'bump-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Photo controls');
  const previous = button('', 'secondary bump-arrow', () => move(index - 1), icon('left'));
  previous.setAttribute('aria-label', 'Previous photo');
  const next = button('', 'secondary bump-arrow', () => move(index + 1), icon('right'));
  next.setAttribute('aria-label', 'Next photo');
  const count = element('span', 'bump-count');
  const steps = element('div', 'bump-steps');
  steps.append(previous, count, next);
  const play = button('Play', 'secondary bump-play', togglePlayback, icon('play'));
  play.disabled = last === 0;
  controls.append(steps, play);

  const weeks = element('div', 'week-strip bump-weeks');
  weeks.setAttribute('role', 'group');
  weeks.setAttribute('aria-label', 'Weeks with a photo');
  const chips = entries.map((entry, position) => {
    const chip = button(entry.chip, '', () => move(position));
    chip.setAttribute('aria-label', entry.label);
    chip.setAttribute('aria-pressed', 'false');
    return chip;
  });
  weeks.append(...chips);

  const note = element('div', 'bump-note');
  const text = element('p');
  const edit = button('', 'quiet-action bump-text-button', () => {
    stop();
    journal.open(entries[index].id);
  });
  note.append(text, edit);

  function updateSelection(target) {
    chips[index].setAttribute('aria-pressed', 'false');
    index = target;
    const entry = entries[index];
    journal.selectedId = entry.id;
    label.textContent = entry.label;
    date.dateTime = entry.date;
    date.textContent = formatDate(entry.date);
    previous.disabled = index === 0;
    next.disabled = index === last;
    count.textContent = `${index + 1} of ${entries.length}`;
    const chip = chips[index];
    chip.setAttribute('aria-pressed', 'true');
    const strip = weeks.getBoundingClientRect();
    const bounds = chip.getBoundingClientRect();
    if (bounds.right > strip.right) weeks.scrollLeft += bounds.right - strip.right;
    if (bounds.left < strip.left) weeks.scrollLeft += bounds.left - strip.left;
    text.textContent = entry.data.note ?? '';
    text.hidden = !entry.data.note;
    note.classList.toggle('card', !text.hidden);
    edit.textContent = text.hidden ? 'Add a note' : 'Edit';
  }

  function showImage(photo) {
    fade?.cancel();
    const old = visible;
    visible = photo;
    missing.hidden = Boolean(photo);
    if (photo) frame.insertBefore(photo.image, caption);
    if (old && photo && !reducedMotion.matches) {
      old.image.setAttribute('aria-hidden', 'true');
      fade = photo.image.animate([{ opacity: 0 }, { opacity: 1 }], 175);
      fade.finished.then(old.discard, old.discard);
    } else old?.discard();
  }

  function cancelPending() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.photo.discard();
    pending = undefined;
  }

  function queuePhoto(target, automatic = false, delay = 0) {
    cancelPending();
    const photo = prepareImage(entries[target], journal.getFile);
    const request = { target, automatic, photo };
    pending = request;
    async function commit() {
      const ready = await photo.ready;
      if (pending !== request) return;
      pending = undefined;
      showImage(ready ? photo : null);
      updateSelection(target);
      if (playing) continuePlayback(!automatic);
    }
    if (delay) request.timer = setTimeout(commit, delay);
    else void commit();
  }

  function setPlaying(value) {
    playing = value;
    play.replaceChildren(icon(playing ? 'pause' : 'play'), playing ? 'Pause' : 'Play');
    caption.setAttribute('aria-live', playing ? 'off' : 'polite');
  }

  function stop() {
    if (!playing) return;
    if (pending?.automatic) cancelPending();
    setPlaying(false);
  }

  function continuePlayback(restart) {
    if (index < last) queuePhoto(index + 1, true, 1000);
    else if (restart) queuePhoto(0, true);
    else stop();
  }

  function togglePlayback() {
    if (playing) return stop();
    setPlaying(true);
    if (!pending) continuePlayback(true);
  }

  function move(target) {
    stop();
    if (target < 0 || target > last || pending?.target === target) return;
    if (target === index) cancelPending();
    else queuePhoto(target);
  }

  frame.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    move(index + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  frame.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    frame.setPointerCapture(event.pointerId);
  });
  frame.addEventListener('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    const x = event.clientX - pointer.x;
    const y = event.clientY - pointer.y;
    pointer = undefined;
    if (Math.abs(x) >= 40 && Math.abs(x) > Math.abs(y)) move(index + (x < 0 ? 1 : -1));
  });
  function clearPointer(event) {
    if (pointer?.id === event.pointerId) pointer = undefined;
  }
  frame.addEventListener('pointercancel', clearPointer);
  frame.addEventListener('lostpointercapture', clearPointer);

  signal.addEventListener('abort', () => {
    cancelPending();
    fade?.cancel();
    visible?.discard();
  }, { once: true });
  updateSelection(index);
  queuePhoto(index);
  return { content: [frame, controls, weeks, note], stop };
}

export function bumpScreen(state, journal, signal) {
  const stack = element('div', 'bump-journal');
  const entries = bumpTimeline(state.records, state.settings.dueDate);
  let stopPlayback;
  if (entries.length) {
    const viewer = photoViewer(entries, journal, signal);
    stack.append(...viewer.content);
    stopPlayback = viewer.stop;
  } else {
    const empty = element('div', 'card bump-portrait bump-empty');
    empty.append(bumpEmptyArt(), element('p', '', 'No bump photos yet.'));
    stack.append(empty);
  }
  const add = element('div', 'bump-add');
  add.append(button('Add bump photo', 'primary bump-add-button', () => {
    stopPlayback?.();
    journal.open();
  }, icon('camera')), element('p', '', "Photos stay on this phone. They're included in your backups."));
  stack.append(add);
  return stack;
}
