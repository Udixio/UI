// The view and scroll ranges of the scroll driver (spec §3.2): their parsers, the progress through them, and the text of each range as
// a native timeline takes it. Pure: no DOM is read here, the layout is read in `scroll-geometry.ts`.
import type { ViewRangeName } from './attach.js';
import { clamp01 } from './scroll-progress.js';

/** One end of a view range: a range name, at a percentage of that range. */
export interface ViewOffset {
  readonly name: ViewRangeName;
  readonly percent: number;
}

/** One end of a scroll range: a percentage of the scroll, or a length in px from its start. */
export type ScrollOffset =
  { readonly percent: number } | { readonly px: number };

/** Where a subject is in its scrollport, along the axis, in px. */
export interface ViewGeometry {
  /** The subject's start edge, relative to the scrollport's start edge: positive while the subject starts below it. */
  readonly start: number;
  /** The subject's size along the axis. */
  readonly size: number;
  /** The scrollport's size along the axis. */
  readonly viewport: number;
}

const VIEW_NAMES = [
  'cover',
  'contain',
  'entry',
  'exit',
  'entry-crossing',
  'exit-crossing',
] as const satisfies readonly ViewRangeName[];
const VIEW_OFFSET = /^(\S+)\s+(-?\d+(?:\.\d+)?)%$/;
const SCROLL_OFFSET = /^(?:scroll\s+)?(-?\d+(?:\.\d+)?)(%|px)$/;

/**
 * Where `value` lies between `from` and `to`, from 0 to 1 and clamped. A range of no length is a step: 1 once `value` has reached `to`.
 * @param value - The position read.
 * @param from - Where the range starts.
 * @param to - Where it ends.
 * @returns The progress.
 */
function progressBetween(value: number, from: number, to: number): number {
  if (to === from) return value >= to ? 1 : 0;
  return clamp01((value - from) / (to - from));
}

/**
 * The start edge of a subject at the 0 % and at the 100 % of a view range, for a subject of `size` in a scrollport of `viewport`. Checked
 * against CSS Scroll-driven Animations, "3.1. View Progress Timeline Ranges" (drafts.csswg.org/scroll-animations-1/): `cover` runs from the
 * start edge at the scrollport's end to the end edge at its start; `contain` over the positions where the subject fits in the scrollport,
 * or covers it; `entry` from the 0 % of `cover` to the 0 % of `contain`; `exit` from the 100 % of `contain` to the 100 % of `cover`; the
 * crossings from the start edge at the scrollport's end (or start) to the end edge at the same edge. MDN's `animation-range` page
 * (developer.mozilla.org/en-US/docs/Web/CSS/animation-range) defers the names to its `<timeline-range-name>` reference.
 * @param name - The range name.
 * @param size - The subject's size.
 * @param viewport - The scrollport's size.
 * @returns The start edge at 0 % and at 100 %.
 */
function edgesOf(
  name: ViewRangeName,
  size: number,
  viewport: number,
): readonly [number, number] {
  switch (name) {
    case 'cover':
      return [viewport, -size];
    case 'contain':
      return [Math.max(viewport - size, 0), Math.min(viewport - size, 0)];
    case 'entry':
      return [viewport, viewport - Math.min(size, viewport)];
    case 'exit':
      return [Math.min(0, viewport - size), -size];
    case 'entry-crossing':
      return [viewport, viewport - size];
    case 'exit-crossing':
      return [0, -size];
  }
}

function isViewName(word: string): word is ViewRangeName {
  return (VIEW_NAMES as readonly string[]).includes(word);
}

function viewOffsetOf(text: string): ViewOffset {
  const match = VIEW_OFFSET.exec(text.trim());
  if (match === null || !isViewName(match[1]))
    throw new TypeError(
      `"${text}" is not a view offset: a view range name and a percentage, such as "entry 0%"`,
    );
  return { name: match[1], percent: Number(match[2]) };
}

/**
 * The two ends of a view range: a name (its 0 % and its 100 %), or a pair of offsets, each a name with a percentage (`'entry 0%'`).
 * @param range - The name, or the pair.
 * @returns The start and the end of the range.
 * @throws A `TypeError` for a word that is no view range name (`cross`, `enter` and `scroll` among them), or an offset without a percentage.
 */
export function parseViewRange(
  range: ViewRangeName | readonly [string, string],
): readonly [ViewOffset, ViewOffset] {
  if (typeof range === 'string') {
    if (!isViewName(range))
      throw new TypeError(
        `"${range}" is not a view range: a name (${VIEW_NAMES.join(', ')}), or a pair of offsets written as an array, such as ['entry 0%', 'cover 50%']`,
      );
    return [
      { name: range, percent: 0 },
      { name: range, percent: 100 },
    ];
  }
  return [viewOffsetOf(range[0]), viewOffsetOf(range[1])];
}

function scrollOffsetOf(text: string): ScrollOffset {
  const match = SCROLL_OFFSET.exec(text.trim());
  if (match === null)
    throw new TypeError(
      `"${text}" is not a scroll offset: a percentage or a length in px, bare or after "scroll"`,
    );
  const value = Number(match[1]);
  return match[2] === '%' ? { percent: value } : { px: value };
}

/**
 * The two ends of a scroll range: `scroll` (0 % to 100 %), or a pair of offsets along the scroll, each a percentage or a length in px.
 * @param range - `'scroll'`, or the pair.
 * @returns The start and the end of the range.
 * @throws A `TypeError` for a view name, or for a word that is no offset.
 */
export function parseScrollRange(
  range: 'scroll' | readonly [string, string],
): readonly [ScrollOffset, ScrollOffset] {
  if (range === 'scroll') return [{ percent: 0 }, { percent: 100 }];
  if (typeof range === 'string')
    throw new TypeError(
      `"${range}" is not a scroll range: "scroll", or a pair of offsets written as an array, such as ['0%', '400px']`,
    );
  return [scrollOffsetOf(range[0]), scrollOffsetOf(range[1])];
}

/**
 * The progress of a scroll position through a scroll range, from 0 to 1 and clamped. A percentage is of the room.
 * @param position - The scroll offset, in px along the axis.
 * @param room - The scrollable length, in px.
 * @param range - The start and the end of the range.
 * @returns The progress.
 */
export function scrollRangeProgress(
  position: number,
  room: number,
  range: readonly [ScrollOffset, ScrollOffset],
): number {
  const px = (offset: ScrollOffset): number =>
    'px' in offset ? offset.px : (offset.percent * room) / 100;
  return progressBetween(position, px(range[0]), px(range[1]));
}

/**
 * The progress of a subject through a view range, from 0 to 1 and clamped: 0 where the range starts and 1 where it ends. The progress
 * rises as the scroll goes on, when the subject's start edge moves from the scrollport's end towards its start.
 * @param geometry - Where the subject is, in px along the axis.
 * @param range - The start and the end of the range.
 * @returns The progress.
 */
export function viewProgress(
  geometry: ViewGeometry,
  range: readonly [ViewOffset, ViewOffset],
): number {
  const edgeAt = ({ name, percent }: ViewOffset): number => {
    const [from, to] = edgesOf(name, geometry.size, geometry.viewport);
    return from + ((to - from) * percent) / 100;
  };
  // Each edge is negated, so that the progress grows as the start edge moves towards the start of the scrollport.
  return progressBetween(-geometry.start, -edgeAt(range[0]), -edgeAt(range[1]));
}

/**
 * The two ends of a view range as the animation range of a native view timeline takes them: a name with its percentage (`cover 0%`).
 * @param range - The start and the end of the range.
 * @returns The start and the end, as text.
 */
export function viewRangeText(
  range: readonly [ViewOffset, ViewOffset],
): readonly [string, string] {
  const textOf = ({ name, percent }: ViewOffset): string =>
    `${name} ${percent}%`;
  return [textOf(range[0]), textOf(range[1])];
}

/**
 * The two ends of a scroll range as the animation range of a native scroll timeline takes them: a percentage of the scroll, or a length.
 * @param range - The start and the end of the range.
 * @returns The start and the end, as text.
 */
export function scrollRangeText(
  range: readonly [ScrollOffset, ScrollOffset],
): readonly [string, string] {
  const textOf = (offset: ScrollOffset): string =>
    'px' in offset ? `${offset.px}px` : `${offset.percent}%`;
  return [textOf(range[0]), textOf(range[1])];
}
