// The figures of the step 5a fixture (spec §8, D2): their titles and sentences, their traces and their target names, shared by the React
// reading and the HTML reading of each figure, so that the two say the same thing. Not a documentation example.
import type { ElementTraceProps, TraceStart } from './ElementTrace';

/** The trigger figures of this step, in the order of spec §3: each one has a React reading and an HTML reading. */
export const STEP5_FIGURES = [
  'focus',
  'states',
  'hold-false',
  'change',
  'in-view',
  'pointer',
  'loop',
  'layout',
  'stagger',
  'split',
] as const;
export type Step5Figure = (typeof STEP5_FIGURES)[number];

/** The two readings of a figure: the React element, and the same element written in HTML. */
export type Reading = 'react' | 'html';

/** The items of the stagger list, in both readings: the first and the last are traced. */
export const STAGGER_ITEMS = [1, 2, 3, 4, 5] as const;

/** The span of the two traces of a stagger, in seconds: one time axis for the first item and the last. */
export const STAGGER_SPAN = 1.2;

/**
 * How far the pointer glide carries the tile, to the right of its place, in px: the glide of step5-motions.ts runs from its place to this
 * distance. The tile is 160 px wide (`w-40`), and its column is at least 240 px wide from 320 px up (the reflow width), so the tile stays
 * in its column at every progress: 160 + 64 fits in 240.
 */
export const GLIDE_PX = 64;

/** The period of the loop figure, in ms: one breath of step5-motions.ts, which lasts `duration.extraLong4`. The trace records one period. */
export const LOOP_PERIOD_MS = 1000;

/** The distance between two boxes of the layout figure, in px: a box is 80 px wide (`w-20`), and the row has a gap of 8 px (`gap-2`). */
export const LAYOUT_STEP = 88;

/** The two names of the layout button: the move it makes next, the middle box to the front, or back to its place. */
export const LAYOUT_BUTTON = {
  front: 'Move the middle box to the front',
  back: 'Move the middle box back',
} as const;

/** The tile every target of the figures is: a block in the theme's container colours. */
export const TILE =
  'grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container';

/** A box of the layout figure: a smaller tile, so that three of them fit in a column of the page at 375 px. */
export const BOX =
  'grid h-16 w-20 place-items-center rounded-xl bg-primary-container text-label-large text-on-primary-container';

/** A list item of the stagger figure. */
export const ITEM =
  'rounded-xl bg-primary-container px-4 py-2 text-label-large text-on-primary-container';

/** The name a target carries in `data-step5-target`: the figure, the reading, and a part of the figure when it has several targets. */
export function targetName(
  figure: Step5Figure,
  reading: Reading,
  part?: string,
): string {
  const base = figure + '-' + reading;
  return part === undefined ? base : base + '-' + part;
}

/** The selector that finds a target by its name. */
export function targetSelector(name: string): string {
  return "[data-step5-target='" + name + "']";
}

/** The selector that finds a control by its name, in `data-step5-control`. */
export function controlSelector(name: string): string {
  return "[data-step5-control='" + name + "']";
}

/** The trace of a figure: what it reads, between which values, and what it says. Both readings of the figure draw this trace. */
export type FigureTrace = Pick<
  ElementTraceProps,
  | 'start'
  | 'property'
  | 'from'
  | 'fromFirstFrame'
  | 'to'
  | 'fromLabel'
  | 'toLabel'
  | 'label'
  | 'invitation'
  | 'reducedSentence'
  | 'span'
  | 'pieceSelector'
  | 'maxMs'
  | 'holds'
> & { readonly start: TraceStart };

export const TRACES: Record<Step5Figure, FigureTrace> = {
  focus: {
    start: 'motion',
    property: 'y',
    from: 0,
    to: -8,
    fromLabel: 'Rest',
    toLabel: 'Lifted',
    label: 'Translate y of the button, frame by frame',
    invitation: 'Tab to the button: the curve of its lift is drawn here.',
    reducedSentence:
      'Reduced motion is on: the button is lifted at once while it has the focus, so there is no curve to draw.',
  },
  states: {
    start: 'motion',
    property: 'opacity',
    from: 1,
    to: 0.4,
    fromLabel: 'Shown',
    toLabel: 'Dimmed',
    label: 'Opacity of the tile, frame by frame',
    invitation: 'Turn the switch on: the curve of the dimming is drawn here.',
    reducedSentence:
      'Reduced motion is on: the tile is dimmed at once while the state holds, so there is no curve to draw.',
  },
  'hold-false': {
    start: 'motion',
    property: 'scale',
    from: 1,
    to: 1.08,
    fromLabel: 'Rest',
    toLabel: 'Peak',
    label: 'Scale of the button, frame by frame',
    invitation: 'Hover the button: the curve of one pulse is drawn here.',
    reducedSentence:
      'Reduced motion is on: the hover does nothing, so there is no curve to draw.',
  },
  change: {
    start: 'motion',
    property: 'scale',
    from: 1,
    to: 1.08,
    fromLabel: 'Rest',
    toLabel: 'Peak',
    label: 'Scale of the text, frame by frame',
    invitation: 'Change the value: the curve of the pulse is drawn here.',
    reducedSentence:
      'Reduced motion is on: a change plays nothing, so there is no curve to draw.',
  },
  'in-view': {
    start: 'motion',
    property: 'y',
    from: 24,
    to: 0,
    fromLabel: 'Start',
    toLabel: 'Rest',
    label: 'Translate y of the card, frame by frame',
    invitation:
      'Scroll the card into view: the curve of its rise is drawn here.',
    reducedSentence:
      'Reduced motion is on: the card is at rest at once, and nothing plays, so there is no curve to draw.',
  },
  pointer: {
    start: 'interaction',
    property: 'x',
    from: 0,
    to: GLIDE_PX,
    fromLabel: 'Left',
    toLabel: 'Right',
    label: 'Translate x of the tile, frame by frame',
    invitation:
      'Move the pointer across the tile: the curve of its glide is drawn here.',
    reducedSentence:
      'Reduced motion is on: the tile does not glide with the pointer, so there is no curve to draw.',
    // The recording covers a sweep from one edge of the tile to the other, and a little more.
    // The pointer stays where it was left: its leaving gives nothing back, so no mark is drawn.
    holds: false,
    maxMs: 1500,
  },
  loop: {
    start: 'interaction',
    property: 'scale',
    from: 1,
    to: 1.08,
    fromLabel: 'Rest',
    toLabel: 'Peak',
    label: 'Scale of the tile, frame by frame',
    invitation: 'Turn the pause off: the curve of one breath is drawn here.',
    reducedSentence:
      'Reduced motion is on: the loop shows nothing, so there is no curve to draw.',
    // The switch gives no state back when it is released: no mark is drawn.
    holds: false,
    maxMs: LOOP_PERIOD_MS,
  },
  layout: {
    start: 'motion',
    property: 'x',
    from: LAYOUT_STEP,
    fromFirstFrame: true,
    to: 0,
    fromLabel: 'Old place',
    toLabel: 'New place',
    label: 'Translate x of the box, frame by frame',
    invitation:
      'Move the middle box to the front or back: the curve of each flight is drawn here.',
    reducedSentence:
      'Reduced motion is on: the box is moved at once, so there is no flight to draw.',
  },
  stagger: {
    start: 'motion',
    property: 'y',
    from: 24,
    to: 0,
    fromLabel: 'Start',
    toLabel: 'Rest',
    label: 'Translate y of an item, frame by frame',
    invitation:
      'Scroll the list into view: the curves of the first and the last item are drawn here, on one time axis.',
    reducedSentence:
      'Reduced motion is on: the items are at rest at once, so there is no curve to draw.',
    span: STAGGER_SPAN,
  },
  split: {
    start: 'motion',
    property: 'y',
    from: 24,
    to: 0,
    fromLabel: 'Start',
    toLabel: 'Rest',
    label: 'Translate y of the first word, frame by frame',
    invitation: 'Change the value: the curve of the first word is drawn here.',
    reducedSentence:
      'Reduced motion is on: the words are at rest at once, so there is no curve to draw.',
    pieceSelector: '[data-udx-piece]',
  },
};

/** The title and the sentence of each figure, above its two readings. */
export const FIGURE_TEXT: Record<
  Step5Figure,
  {
    readonly title: string;
    readonly sentence: string;
    /** What the maintainer does at the gate, step by step. */
    readonly steps: readonly string[];
    /** What the maintainer should see. */
    readonly expect: string;
  }
> = {
  focus: {
    title: 'On focus',
    sentence:
      'Tab to the button: it lifts while it has the focus and comes back when the focus leaves.',
    steps: [
      'Click an empty part of the page, then press Tab until the Button of the reading has the focus.',
      'Press Tab again to move the focus on.',
    ],
    expect:
      'The button grows a little while it has the focus and shrinks back when the focus leaves; the curve rises, holds, then comes down.',
  },
  states: {
    title: 'App states',
    sentence:
      'The switch turns the state on: the tile is dimmed for as long as the state holds.',
    steps: [
      'Turn the switch on (React), or tick Busy (HTML).',
      'Turn it off again.',
    ],
    expect:
      'The tile dims while the state is on, then eases back to its full colour.',
  },
  'hold-false': {
    title: 'Hold: false',
    sentence:
      'With hold false the pulse plays once and ends at rest, even while the pointer stays on the button.',
    steps: ['Move the pointer onto the Button and keep it there.'],
    expect:
      'One pulse plays, and the button is back at rest while the pointer is still on it.',
  },
  change: {
    title: 'On change',
    sentence:
      'The text pulses each time its watched value changes. The first value plays nothing.',
    steps: ['Click Change the value a few times, slowly, then quickly.'],
    expect:
      'The text pulses on each click; nothing played when the page loaded.',
  },
  'in-view': {
    title: 'In view',
    sentence:
      'The card rises when it enters the view. Scroll it out of the view and back to play it again.',
    steps: [
      'Scroll down until the card has left the screen.',
      'Scroll back until it is in view again.',
    ],
    expect: 'The card rises into its place each time it comes back into view.',
  },
  pointer: {
    title: 'Pointer',
    sentence:
      'The place of the pointer across the tile drives its glide: move the pointer from the left edge to the right one, and the tile follows it.',
    steps: [
      'Move the pointer across the tile, from its left edge to its right edge, and back.',
    ],
    expect:
      'The tile slides to the right as the pointer goes right and follows it back, without leaving its column.',
  },
  loop: {
    title: 'Loop',
    sentence:
      'A loop repeats for as long as it runs. The switch pauses it, and turning the pause off plays one breath.',
    steps: [
      'Turn the pause off: the React switch, or untick Pause the loop (HTML).',
      'Turn the pause back on.',
    ],
    expect:
      'The tile breathes, growing and shrinking over and over, and stops when it is paused.',
  },
  layout: {
    title: 'Layout',
    sentence:
      'When the order of the boxes changes, each box flies from the place it had to its new one: the middle box is traced here.',
    steps: [
      'Click Move the middle box to the front.',
      'Click Move the middle box back.',
    ],
    expect: 'Box B flies from its place to the front, then back, with no jump.',
  },
  stagger: {
    title: 'Stagger',
    sentence:
      'The items of a list rise one after another: the elements that start together form one cascade.',
    steps: ['Scroll until the list has left the screen, then back.'],
    expect: 'The items rise one after another, from the first to the last.',
  },
  split: {
    title: 'Split',
    sentence:
      'The words of the heading rise one after another: the motion plays on its pieces, not on the element.',
    steps: ['Click Change the value.'],
    expect: 'The words of the heading rise one by one.',
  },
};
