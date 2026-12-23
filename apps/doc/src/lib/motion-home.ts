/**
 * The root page's "What it does": six blocks, each a question with the sentence that answers it, the cards of the pages that
 * answer it and the links to pages that have no card. The titles, sentences and cards are the model spec's (§6.1), limited to
 * the pages the code has today; a card names its page by slug (`MOTION_NEEDS`), so a page added later is one entry here.
 */

/** One card of a block: a page of `MOTION_NEEDS`, the block's own name for it, and whether its API chip shows. */
export type HomeCard = {
  slug: string;
  /** The card's name in this block; the page's subtitle (or its label) when left out. */
  title?: string;
  chip: boolean;
};

/** A link under a block's sentence, to a page of `MOTION_NEEDS`. */
export type HomeLink = {
  slug: string;
  /** The link's text. */
  label: string;
};

export type HomeBlock = {
  id: 'motion' | 'trigger' | 'target' | 'control' | 'tools' | 'system';
  title: string;
  sentence: string;
  cards: readonly HomeCard[];
  links: readonly HomeLink[];
};

/** The lead under the heading "What it does". */
export const MOTION_HOME_LEAD =
  'A motion, a trigger, a target; then how to steer it, the tools beside it, and the system.';

/** The blocks of the root page, in the order of their questions. */
export const MOTION_HOME_BLOCKS: readonly HomeBlock[] = [
  {
    id: 'motion',
    title: 'What moves? The motion',
    sentence:
      'Keyframes and a timing, written once and named; seventeen come ready-made.',
    cards: [],
    links: [{ slug: 'presets', label: 'Browse the presets' }],
  },
  {
    id: 'trigger',
    title: 'When? The trigger',
    sentence:
      'It plays when the element enters or leaves, when a value changes, when it scrolls into view, as the page scrolls, or all the time.',
    cards: [
      { slug: 'presence', title: 'Presence', chip: false },
      { slug: 'emphasis', title: 'On change', chip: false },
      { slug: 'reveal', title: 'In view', chip: false },
      { slug: 'scrub', title: 'With the scroll', chip: false },
      { slug: 'loop', title: 'Loop', chip: false },
    ],
    links: [],
  },
  {
    id: 'target',
    title: 'On what? The target',
    sentence:
      'One element, each item of a list, each piece of a text, an SVG stroke, two linked elements, or an element that changes place.',
    cards: [
      { slug: 'lists', chip: false },
      { slug: 'text', chip: false },
      { slug: 'svg', chip: false },
      { slug: 'shared-elements', chip: false },
      { slug: 'layout', chip: false },
    ],
    links: [],
  },
  {
    id: 'control',
    title: 'How to steer it?',
    sentence:
      'A handle plays, pauses and seeks one motion; a sequence does it for many.',
    cards: [{ slug: 'sequences', chip: true }],
    links: [],
  },
  {
    id: 'tools',
    title: 'The tools apart',
    sentence:
      'Animate any CSS property now, follow a number, move an element with the pointer.',
    cards: [
      { slug: 'animate', chip: true },
      { slug: 'values', chip: true },
      { slug: 'counters', chip: true },
      { slug: 'gestures', chip: true },
    ],
    links: [],
  },
  {
    id: 'system',
    title: 'The system',
    sentence:
      'Tokens give every motion the same timing; reduced motion and the screen size change what plays.',
    cards: [
      { slug: 'tokens', chip: false },
      { slug: 'accessibility', chip: false },
      { slug: 'per-breakpoint', chip: false },
    ],
    links: [],
  },
];
