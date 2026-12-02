// Behaviour of the blind comparison page: the dark toggle, the enlarged shots, the rankings and the
// comments. Everything the reviewer enters lives in localStorage under the seed's key and is exported
// as JSON. This is a plain browser script (no modules, no network), so the page works opened from disk.
(() => {
  'use strict';

  const LETTERS = ['A', 'B', 'C', 'D'];
  const CRITERIA = ['fit', 'quality'];
  const EXPORT_FILE = 'design-review-feedback.json';

  const root = document.documentElement;
  const reviewId = document.body.dataset.reviewId;
  const storageKey = `udixio-design-review-v2:${reviewId}`;
  // The first version of the page ranked by slot: a list of four letters, best first.
  const legacyStorageKey = `udixio-design-review:${reviewId}`;
  const darkToggle = document.getElementById('dark-toggle');
  const downloadButton = document.getElementById('download');
  const progress = document.getElementById('progress');
  const lightbox = document.getElementById('lightbox');
  const lightboxImage = lightbox.querySelector('img');
  const shotImages = [...document.querySelectorAll('img[data-dark-src]')];
  const rankSelects = [...document.querySelectorAll('select[data-key]')];
  const commentFields = [...document.querySelectorAll('textarea[data-key]')];
  const keys = [...new Set(rankSelects.map((select) => select.dataset.key))];
  // A brand section has no ranking, only a comment: its entry is just a note.
  const brandKeys = commentFields
    .filter((field) => field.dataset.scope === 'brand')
    .map((field) => field.dataset.key);

  const byLetter = (make) =>
    Object.fromEntries(LETTERS.map((letter) => [letter, make(letter)]));

  function emptyEntry() {
    return {
      fit: byLetter(() => null),
      quality: byLetter(() => null),
      comments: byLetter(() => ''),
      note: '',
    };
  }

  const readBrandEntry = (stored) => ({
    note: typeof stored?.note === 'string' ? stored.note : '',
  });

  const isRank = (value) =>
    Number.isInteger(value) && value >= 1 && value <= LETTERS.length;

  // Stored entries are kept field by field when they have the expected shape; the rest stays empty.
  function readEntry(stored) {
    const entry = emptyEntry();
    if (!stored || typeof stored !== 'object') return entry;
    for (const criterion of CRITERIA) {
      for (const letter of LETTERS) {
        const rank = stored[criterion]?.[letter];
        if (isRank(rank)) entry[criterion][letter] = rank;
      }
    }
    for (const letter of LETTERS) {
      const comment = stored.comments?.[letter];
      if (typeof comment === 'string') entry.comments[letter] = comment;
    }
    if (typeof stored.note === 'string') entry.note = stored.note;
    return entry;
  }

  // A slot list of the first version becomes ranks: the letter in slot i gets rank i + 1, and a
  // letter that was never placed stays unranked.
  function migrateLegacyEntry(stored) {
    const entry = emptyEntry();
    if (!stored || typeof stored !== 'object') return entry;
    for (const criterion of CRITERIA) {
      const slots = stored[criterion];
      if (!Array.isArray(slots)) continue;
      slots.slice(0, LETTERS.length).forEach((letter, index) => {
        if (LETTERS.includes(letter)) entry[criterion][letter] = index + 1;
      });
    }
    return entry;
  }

  function parseStored(storageName) {
    try {
      const stored = JSON.parse(localStorage.getItem(storageName) ?? 'null');
      return stored && typeof stored === 'object' ? stored : null;
    } catch {
      return null;
    }
  }

  function loadFeedback() {
    const current = parseStored(storageKey);
    const legacy = current ? null : parseStored(legacyStorageKey);
    return Object.fromEntries([
      ...brandKeys.map((key) => [key, readBrandEntry(current?.[key])]),
      ...keys.map((key) => [
        key,
        current ? readEntry(current[key]) : migrateLegacyEntry(legacy?.[key]),
      ]),
    ]);
  }

  function saveFeedback() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(feedback));
    } catch {
      // Storage unavailable: the feedback still works for this page view and can be downloaded.
    }
  }

  // A ranking is complete once each of the four options has a rank; ties are allowed.
  function isComplete(key, criterion) {
    return LETTERS.every((letter) => feedback[key][criterion][letter] !== null);
  }

  function render() {
    for (const select of rankSelects) {
      const { key, criterion, letter } = select.dataset;
      select.value = String(feedback[key][criterion][letter] ?? '');
    }
    for (const field of commentFields) {
      const { key, letter } = field.dataset;
      const text = letter ? feedback[key].comments[letter] : feedback[key].note;
      if (field.value !== text) field.value = text;
    }
    const complete = keys.flatMap((key) =>
      CRITERIA.filter((criterion) => isComplete(key, criterion)),
    );
    progress.textContent = `${complete.length} of ${keys.length * CRITERIA.length} rankings complete`;
  }

  // The export is everything entered so far, partial rankings and empty sections included.
  function downloadFeedback() {
    const json = `${JSON.stringify(feedback, null, 2)}\n`;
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

  for (const select of rankSelects) {
    select.addEventListener('change', () => {
      const { key, criterion, letter } = select.dataset;
      feedback[key][criterion][letter] =
        select.value === '' ? null : Number(select.value);
      saveFeedback();
      render();
    });
  }

  for (const field of commentFields) {
    field.addEventListener('input', () => {
      const { key, letter } = field.dataset;
      if (letter) feedback[key].comments[letter] = field.value;
      else feedback[key].note = field.value;
      saveFeedback();
      render();
    });
  }

  darkToggle.addEventListener('click', () =>
    setDark(!root.classList.contains('dark')),
  );
  downloadButton.addEventListener('click', downloadFeedback);

  const feedback = loadFeedback();
  // Saved straight away so that a migrated first-version ranking is kept under the new key.
  saveFeedback();
  setDark(false);
  render();
})();
