// Behaviour of the reference review page: the dark toggle, the enlarged shots, the ratings and the
// comments. The options, the criteria and the storage prefix come from the page's own data attributes
// (letters, criteria, storage, rating-min, rating-max), so the script holds no experiment. Everything the reviewer enters lives in
// localStorage under the page's id and is exported as JSON. This is a plain browser script (no modules, no
// network), so the page works opened from disk.
(() => {
  'use strict';

  const EXPORT_FILE = 'design-review-feedback.json';

  const root = document.documentElement;
  const { reviewId, letters, criteria, storage, ratingMin, ratingMax } =
    document.body.dataset;
  const RATING_MIN = Number(ratingMin);
  const RATING_MAX = Number(ratingMax);
  const LETTERS = letters.split(',');
  const CRITERIA = criteria.split(',');
  const storageKey = `${storage}:${reviewId}`;
  const darkToggle = document.getElementById('dark-toggle');
  const downloadButton = document.getElementById('download');
  const progress = document.getElementById('progress');
  const lightbox = document.getElementById('lightbox');
  const lightboxImage = lightbox.querySelector('img');
  const shotImages = [...document.querySelectorAll('img[data-dark-src]')];
  const ratingSelects = [...document.querySelectorAll('select[data-key]')];
  const commentFields = [...document.querySelectorAll('textarea[data-key]')];
  const keys = [...new Set(ratingSelects.map((select) => select.dataset.key))];
  // A brand section has no rating, only a comment: its entry is just a note.
  const brandKeys = commentFields
    .filter((field) => field.dataset.scope === 'brand')
    .map((field) => field.dataset.key);

  const byLetter = (make) =>
    Object.fromEntries(LETTERS.map((letter) => [letter, make(letter)]));

  function emptyEntry() {
    return {
      ...Object.fromEntries(
        CRITERIA.map((criterion) => [criterion, byLetter(() => null)]),
      ),
      comments: byLetter(() => ''),
      note: '',
    };
  }

  const readBrandEntry = (stored) => ({
    note: typeof stored?.note === 'string' ? stored.note : '',
  });

  // A rating is a whole number from RATING_MIN to RATING_MAX; 0 is a rating, an unset one is null.
  const isRating = (value) =>
    Number.isInteger(value) && value >= RATING_MIN && value <= RATING_MAX;

  // Stored entries are kept field by field when they have the expected shape; the rest stays empty.
  function readEntry(stored) {
    const entry = emptyEntry();
    if (!stored || typeof stored !== 'object') return entry;
    for (const criterion of CRITERIA) {
      for (const letter of LETTERS) {
        const rating = stored[criterion]?.[letter];
        if (isRating(rating)) entry[criterion][letter] = rating;
      }
    }
    for (const letter of LETTERS) {
      const comment = stored.comments?.[letter];
      if (typeof comment === 'string') entry.comments[letter] = comment;
    }
    if (typeof stored.note === 'string') entry.note = stored.note;
    return entry;
  }

  function parseStored() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      return stored && typeof stored === 'object' ? stored : null;
    } catch {
      return null;
    }
  }

  function loadFeedback() {
    const stored = parseStored();
    return Object.fromEntries([
      ...brandKeys.map((key) => [key, readBrandEntry(stored?.[key])]),
      ...keys.map((key) => [key, readEntry(stored?.[key])]),
    ]);
  }

  function saveFeedback() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(feedback));
    } catch {
      // Storage unavailable: the feedback still works for this page view and can be downloaded.
    }
  }

  // A rating is complete once each option has a rating.
  function isComplete(key, criterion) {
    return LETTERS.every((letter) => feedback[key][criterion][letter] !== null);
  }

  function render() {
    for (const select of ratingSelects) {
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
    progress.textContent = `${complete.length} of ${keys.length * CRITERIA.length} ratings complete`;
  }

  // The export is everything entered so far, partial ratings and empty sections included.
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

  // The reference captures are light only: they have no dark source and stay as they are.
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

  for (const select of ratingSelects) {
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
  setDark(false);
  render();
})();
