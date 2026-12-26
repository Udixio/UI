/** The steps of the page, in the order of its `[data-step]` elements. */
export const STEP = {
  switch: 0,
  date: 1,
  kind: 2,
  wheel: 3,
  tones: 4,
  springs: 5,
  open: 6,
  framework: 7,
  start: 8,
} as const;

/** What the disc is in the scene of each step. The day is the button that the DatePicker marks as selected; the others are named. */
export const PLACES = Object.values(STEP).map((step) =>
  step === STEP.date ? '[aria-selected=true] button' : '[data-place]',
);

/** The disc is behind the scene when it is the surface that the scene stands on. */
export const BEHIND: readonly number[] = [STEP.open, STEP.start];

/** Where the disc has a rim: it stands on colors that can be its own. */
export const RIMMED: readonly number[] = [STEP.wheel, STEP.tones];

/** The scenes with marks that the disc passes under. The lens draws the disc there, with the marks in the colors that read on it. */
export const MARKED: readonly number[] = [STEP.date, STEP.kind];

/** The trip of the disc from one place to the next. */
export const TRIP = { duration: 850, easing: 'easing.standard' } as const;
