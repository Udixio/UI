// Behaviour of the blind comparison page: the dark toggle, the enlarged shots and the rankings.
// The rankings live in localStorage under the seed's key and are exported as JSON. This is a plain
// browser script (no modules, no network), so the page works opened from disk.
(() => {
  'use strict';

  const LETTERS = ['A', 'B', 'C', 'D'];
  const CRITERIA = ['fit', 'quality'];
  const SLOT_COUNT = LETTERS.length;
  const EXPORT_FILE = 'design-review-rankings.json';

  const root = document.documentElement;
  const storageKey = `udixio-design-review:${document.body.dataset.reviewId}`;
  const darkToggle = document.getElementById('dark-toggle');
  const downloadButton = document.getElementById('download');
  const progress = document.getElementById('progress');
  const downloadNote = document.getElementById('download-note');
  const lightbox = document.getElementById('lightbox');
  const lightboxImage = lightbox.querySelector('img');
  const shotImages = [...document.querySelectorAll('img[data-dark-src]')];
  const selects = [...document.querySelectorAll('select[data-key]')];
  const keys = [...new Set(selects.map((select) => select.dataset.key))];

  function emptyRankings() {
    return Object.fromEntries(
      keys.map((key) => [
        key,
        Object.fromEntries(
          CRITERIA.map((criterion) => [
            criterion,
            Array(SLOT_COUNT).fill(null),
          ]),
        ),
      ]),
    );
  }

  // Stored rankings are kept only when they have the expected shape; anything else starts empty.
  function loadRankings() {
    const rankings = emptyRankings();
    let stored = null;
    try {
      stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
    } catch {
      return rankings;
    }
    if (!stored || typeof stored !== 'object') return rankings;
    for (const key of keys) {
      for (const criterion of CRITERIA) {
        const slots = stored[key]?.[criterion];
        const valid =
          Array.isArray(slots) &&
          slots.length === SLOT_COUNT &&
          slots.every((slot) => slot === null || LETTERS.includes(slot));
        if (valid) rankings[key][criterion] = slots.slice();
      }
    }
    return rankings;
  }

  function saveRankings() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(rankings));
    } catch {
      // Storage unavailable: the rankings still work for this page view and can be downloaded.
    }
  }

  // Each letter appears in at most one slot. Choosing a letter already used elsewhere in the same
  // ranking moves it here and gives its old slot the letter this slot held.
  function chooseLetter(key, criterion, index, letter) {
    const slots = rankings[key][criterion];
    const previous = slots[index];
    const elsewhere = letter === null ? -1 : slots.indexOf(letter);
    if (elsewhere !== -1 && elsewhere !== index) slots[elsewhere] = previous;
    slots[index] = letter;
  }

  function isComplete(key, criterion) {
    return rankings[key][criterion].every((slot) => slot !== null);
  }

  function render() {
    for (const select of selects) {
      const { key, criterion, slot } = select.dataset;
      select.value = rankings[key][criterion][Number(slot)] ?? '';
    }
    const complete = keys.flatMap((key) =>
      CRITERIA.filter((criterion) => isComplete(key, criterion)),
    );
    progress.textContent = `${complete.length} of ${keys.length * CRITERIA.length} rankings complete`;
    downloadNote.hidden = complete.length === keys.length * CRITERIA.length;
  }

  // The export lists only complete rankings, each best first, so a partial ranking is never sent.
  function exportRankings() {
    const exported = {};
    for (const key of keys) {
      const entry = {};
      for (const criterion of CRITERIA) {
        if (isComplete(key, criterion))
          entry[criterion] = rankings[key][criterion].slice();
      }
      if (Object.keys(entry).length > 0) exported[key] = entry;
    }
    return exported;
  }

  function downloadRankings() {
    const json = `${JSON.stringify(exportRankings(), null, 2)}\n`;
    const url = URL.createObjectURL(
      new Blob([json], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = EXPORT_FILE;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function setDark(dark) {
    root.classList.toggle('dark', dark);
    darkToggle.setAttribute('aria-pressed', String(dark));
    for (const image of shotImages) {
      image.src = dark ? image.dataset.darkSrc : image.dataset.lightSrc;
    }
  }

  for (const button of document.querySelectorAll('button.shot')) {
    button.addEventListener('click', () => {
      const image = button.querySelector('img');
      lightboxImage.src = image.getAttribute('src');
      lightboxImage.alt = image.alt;
      lightbox.showModal();
    });
  }

  for (const select of selects) {
    select.addEventListener('change', () => {
      const { key, criterion, slot } = select.dataset;
      chooseLetter(
        key,
        criterion,
        Number(slot),
        select.value === '' ? null : select.value,
      );
      saveRankings();
      render();
    });
  }

  darkToggle.addEventListener('click', () =>
    setDark(!root.classList.contains('dark')),
  );
  downloadButton.addEventListener('click', downloadRankings);

  const rankings = loadRankings();
  setDark(false);
  render();
})();
