// The shared part of the step 5b fixture (spec §8, D2): the scenarios of the parity table (§7.2), A1 to A10, each shown in its readings.
// The readings differ only in their syntax: the motions, the names of the cards, the figure's text and the readouts are written here,
// once, so that the four readings say the same thing. The motions are defined by the page and prefixed `step5-adapter-`. Not a
// documentation example.
import {
  attachmentsOf,
  defineMotion,
  getBinding,
  triggerNamesOf,
} from '@udixio/motion';

/** The entry and the exit of a presence: the card rises in from transparent. */
export const RISE = 'step5-adapter-rise';
/** A lift while a trigger holds: the card grows by 4 %, as on a hover or a focus. */
export const LIFT = 'step5-adapter-lift';
/** An emphasis: the card dips to 96 % and comes back, as on a change. */
export const PULSE = 'step5-adapter-pulse';
/** A breath: the loop of A1 and A7, one period of 1 s (duration.extraLong4). */
export const BREATHE = 'step5-adapter-breathe';
/** A glide: the card moves 48 px to the right of its place, as a pointer crosses it. */
export const GLIDE = 'step5-adapter-glide';

defineMotion(RISE, {
  keyframes: [
    { opacity: 0, y: 12 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion(LIFT, { keyframes: { scale: 1.04 } });
defineMotion(PULSE, {
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});
defineMotion(BREATHE, {
  keyframes: [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }],
  timing: { duration: 'duration.extraLong4', easing: 'easing.standard' },
});
defineMotion(GLIDE, {
  keyframes: [{ x: 0 }, { x: 48 }],
});

/** The four readings of a scenario; A10 is written for the three frameworks only, its host is a Udixio Card. */
export type AdapterReading = 'react' | 'angular' | 'svelte' | 'html';

/** The ten scenarios of the parity table, in order. */
export const ADAPTER_FIGURES = [
  'A1',
  'A2',
  'A3',
  'A4',
  'A5',
  'A6',
  'A7',
  'A8',
  'A9',
  'A10',
] as const;
export type AdapterFigure = (typeof ADAPTER_FIGURES)[number];

/** The readings a figure holds, in the order they show. */
export const ADAPTER_READINGS: Readonly<
  Record<AdapterFigure, readonly AdapterReading[]>
> = {
  A1: ['react', 'angular', 'svelte', 'html'],
  A2: ['react', 'angular', 'svelte', 'html'],
  A3: ['react', 'angular', 'svelte', 'html'],
  A4: ['react', 'angular', 'svelte', 'html'],
  A5: ['react', 'angular', 'svelte', 'html'],
  A6: ['react', 'angular', 'svelte', 'html'],
  A7: ['react', 'angular', 'svelte', 'html'],
  A8: ['react', 'angular', 'svelte', 'html'],
  A9: ['react', 'angular', 'svelte', 'html'],
  A10: ['react', 'angular', 'svelte'],
};

/** The scenario of each figure, in the words of the parity table, and the sentence a reader gets under reduced motion. */
export const ADAPTER_TEXT: Readonly<
  Record<AdapterFigure, { title: string; reduced: string }>
> = {
  A1: {
    title:
      'Each of the eleven triggers attaches, and detaches with the element',
    reduced: 'Reduced motion: the card is there, with its triggers listed.',
  },
  A2: {
    title: 'An input that changes updates in place: a held hover survives it',
    reduced:
      'Reduced motion: the card keeps its attachment and its hover when Change is pressed.',
  },
  A3: {
    title:
      'An element removed plays its exit before it leaves; coming back cancels it',
    reduced: 'Reduced motion: the three cards leave at once.',
  },
  A4: {
    title: 'present with hidden: hidden on the server, shown with its entry',
    reduced: 'Reduced motion: the card is shown or hidden at once.',
  },
  A5: {
    title:
      'Hydrated content plays no entry; an element inserted later plays it',
    reduced: 'Reduced motion: the late card appears at once.',
  },
  A6: {
    title: 'The first element shown by a click plays its entry',
    reduced: 'Reduced motion: the card appears at once.',
  },
  A7: {
    title: 'watch, paused and state change alone, with no new attachment',
    reduced:
      'Reduced motion: the card keeps its attachment when Change is pressed.',
  },
  A8: {
    title: "The start and end events reach the adapter's own listener, once",
    reduced: 'Reduced motion: the counts still go up by one per change.',
  },
  A9: {
    title: 'The controls: play({ trigger }) and binding(trigger)',
    reduced: 'Reduced motion: Replay still calls the change trigger.',
  },
  A10: {
    title:
      'On a Udixio component: the host carries the state, the root the pixels',
    reduced: 'Reduced motion: the card is hidden at once.',
  },
};

/** The tile of every scenario: a block in the theme's container colours. */
export const CARD_CLASS =
  'grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container';

/** The line that says what a reading reads. */
export const READOUT_CLASS = 'text-body-medium text-on-surface-variant';

/** The trigger names of an element's attachments, sorted and joined: the readout of A1. */
export function namesText(element: Element): string {
  const names = attachmentsOf(element).flatMap((attachment) =>
    triggerNamesOf(attachment),
  );
  return names.length === 0 ? 'none' : [...names].sort().join(', ');
}

/** The first attachment each element had, so that a later one can be told from it. */
const firstAttachment = new WeakMap<Element, unknown>();

/**
 * Whether an element keeps its attachment, and whether its hover still holds: the readout of A2 and A7. The first attachment is the
 * one the element had when it was first read.
 */
export function sameAttachmentText(element: Element): string {
  const [attachment] = attachmentsOf(element);
  if (attachment === undefined) return 'no attachment';
  if (!firstAttachment.has(element)) firstAttachment.set(element, attachment);
  const same = firstAttachment.get(element) === attachment;
  const held = getBinding(element, 'hover')?.active === true;
  return `${same ? 'same attachment' : 'new attachment'}, hover ${held ? 'held' : 'released'}`;
}

/** Whether the replay control's binding is the core's binding of the element: the readout of A9. */
export function bindingText(element: Element): string {
  const [attachment] = attachmentsOf(element);
  const same =
    attachment !== undefined &&
    attachment.binding('change') === getBinding(element, 'change');
  return same ? "binding is the core's" : 'binding differs from the core';
}

/** The count of the start and end events an adapter's own listener has received: the readout of A8. */
export function countsText(starts: number, ends: number): string {
  return `starts ${starts}, ends ${ends}`;
}

/**
 * Writes a readout now, and again after each pointer move and each motion event of the element. The writes wait one task, so that the
 * core has made its change first. Returns what stops the observation.
 */
export function observeReadout(
  element: Element,
  describe: (element: Element) => string,
  write: (text: string) => void,
): () => void {
  let live = true;
  const update = () => {
    setTimeout(() => {
      if (live) write(describe(element));
    }, 0);
  };
  const events = ['pointerenter', 'pointerleave', 'motion-start', 'motion-end'];
  for (const type of events) element.addEventListener(type, update);
  update();
  return () => {
    live = false;
    for (const type of events) element.removeEventListener(type, update);
  };
}

/** The record of one motion event, as the test reads it from `window.__step5Events`. */
export interface AdapterEventRecord {
  readonly type: string;
  readonly card: string | null;
  readonly phase: unknown;
  readonly trigger: unknown;
}

/**
 * Records every motion event of the page, on the page itself, in `window.__step5Events`. The listener is on the document in the capture
 * phase: the motion events do not bubble, and this sees each one on its element. Installed once.
 */
export function recordAdapterEvents(): void {
  const scope = window as Window & { __step5Events?: AdapterEventRecord[] };
  if (scope.__step5Events !== undefined) return;
  const records: AdapterEventRecord[] = [];
  scope.__step5Events = records;
  for (const type of ['motion-start', 'motion-end']) {
    document.addEventListener(
      type,
      (event) => {
        const target = event.target as HTMLElement;
        const detail = (
          event as CustomEvent<{ phase: unknown; trigger: unknown }>
        ).detail;
        records.push({
          type,
          card: target.dataset.step5Card ?? null,
          phase: detail.phase,
          trigger: detail.trigger,
        });
      },
      true,
    );
  }
}

// The server renders this module too, where there is no window: the recorder is installed only in the browser.
if (typeof window !== 'undefined') recordAdapterEvents();
