export const LABELS = {
  'Generally OK': 'Usually fine in pregnancy, per the sources. Read the note for any conditions.',
  Limit: 'OK in limited amounts or with care. The note says how.',
  'Ask first': 'Check with your care team before using.',
  'Skip for now': 'Sources suggest leaving it until after pregnancy, if you can.',
  Avoid: 'Sources advise against it in pregnancy.',
};

function words(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function filterSafe(entries, { query = '', category = 'All' } = {}) {
  const queryWords = words(query);
  return entries.filter(entry => {
    if (category !== 'All' && entry.category !== category) return false;
    if (!queryWords.length) return true;
    const entryWords = words([entry.name, ...entry.search].join(' '));
    return queryWords.every(term => entryWords.some(word => word.startsWith(term)));
  }).sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}
