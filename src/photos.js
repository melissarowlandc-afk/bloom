import { button, element, feedback, input, labelField, runAction } from './ui.js';

export class PhotoError extends Error {}

function loadImage(blob, image = new Image()) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new PhotoError('Bloom couldn’t open this image. Choose another photo.')); };
    image.src = url;
  });
}

export async function makePhoto(file, now) {
  const image = await loadImage(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new PhotoError('Bloom couldn’t prepare this photo.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob || blob.type !== 'image/jpeg') throw new PhotoError('Bloom couldn’t make a JPEG from this photo.');
  return { id: crypto.randomUUID(), name: 'Photo.jpg', mime: blob.type, blob, updatedAt: now.toISOString() };
}

export function photoFields(ids, { multiple = false, files }) {
  const fieldset = element('fieldset', 'form-group');
  const list = element('ul', 'photo-picks');
  const picks = ids.map(id => ({ id }));
  const choices = ['Choose a photo', 'Take a photo'].map((label, index) => {
    const picker = input('file');
    picker.accept = 'image/*';
    if (index) picker.setAttribute('capture', 'environment');
    else picker.multiple = multiple;
    picker.addEventListener('change', () => {
      const added = Array.from(picker.files, file => ({ file }));
      if (added.length) {
        if (multiple) picks.push(...added);
        else picks.splice(0, picks.length, added[0]);
        render();
      }
      picker.value = '';
    });
    return labelField(label, picker);
  });

  function render() {
    list.replaceChildren(...picks.map((pick, index) => {
      const row = element('li', 'button-row');
      row.append(element('span', '', pick.file ? pick.file.name : `Saved photo ${index + 1}`),
        button('Remove', 'secondary', () => {
          picks.splice(index, 1);
          render();
          (list.querySelector('button') ?? choices[0].querySelector('input')).focus();
        }));
      return row;
    }));
    list.hidden = !picks.length;
  }

  fieldset.append(element('legend', '', multiple ? 'Photos' : 'Photo'), ...choices, list);
  render();
  return {
    field: fieldset,
    async read() {
      const items = [];
      for (const pick of picks) items.push(pick.file ? await makePhoto(pick.file, files.now()) : pick);
      return { ids: items.map(item => item.id), photos: items.filter(item => item.blob) };
    },
  };
}

function showPhoto(modal, file, image, title, back) {
  const panel = element('div', 'form-stack');
  const frame = element('div', 'photo-frame');
  frame.tabIndex = 0;
  frame.setAttribute('aria-label', 'Photo viewing area');
  frame.append(image);
  const size = button('Actual size', 'secondary', () => {
    const enlarged = frame.classList.toggle('photo-actual');
    size.textContent = enlarged ? 'Fit to screen' : 'Actual size';
    frame.scrollTo(0, 0);
  });
  const actions = element('div', 'button-row');
  const error = feedback();
  actions.append(size, button(back ? 'Back' : 'Close', 'secondary', back ?? modal.close));
  panel.append(frame, error, actions);
  modal.show(title, panel);
  loadImage(file.blob, image).catch(cause => { error.textContent = cause.message; error.hidden = false; });
}

export function photoGallery(ids, files, back) {
  const gallery = element('div', 'photo-gallery');
  for (const [index, id] of ids.entries()) {
    const label = `Photo ${index + 1}`;
    const panel = element('div', 'photo-item');
    const error = feedback();
    const thumb = element('img');
    thumb.alt = '';
    const open = button(label, 'photo-button', () => runAction(panel, error, async () => {
      const file = await files.getFile(id);
      if (!file) throw new PhotoError('This photo is missing.');
      const full = element('img');
      full.alt = label;
      showPhoto(files.modal, file, full, label, back);
    }, cause => cause instanceof PhotoError ? cause.message : 'Bloom couldn’t open this photo.'), thumb);
    panel.append(open, error);
    gallery.append(panel);
    files.getFile(id).then(async file => {
      if (!file || !thumb.isConnected) return;
      await loadImage(file.blob, thumb);
      thumb.hidden = false;
    }).catch(() => { thumb.hidden = true; });
    thumb.hidden = true;
  }
  return gallery;
}
