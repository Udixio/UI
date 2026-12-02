import type { VisualFrame } from './contract.js';

/** A box: centre and size, relative to its reference. */
export interface Box {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

/** The element's own individual transform (`translate`, `scale`). */
export interface OwnTransform {
  x: number;
  y: number;
  sx: number;
  sy: number;
}

const NEUTRAL: OwnTransform = { x: 0, y: 0, sx: 1, sy: 1 };
const TOLERANCE_PX = 0.5;
const TOLERANCE_RATIO = 0.01;

/** Layout box (no own transform) from a visual box: undo translate and scale (scale about the centre). */
export function toLayoutBox(visual: Box, own: OwnTransform): Box {
  return {
    cx: visual.cx - own.x,
    cy: visual.cy - own.y,
    w: own.sx === 0 ? visual.w : visual.w / own.sx,
    h: own.sy === 0 ? visual.h : visual.h / own.sy,
  };
}

/** Visual box of a layout box under an own transform. */
export function toVisualBox(layout: Box, own: OwnTransform): Box {
  return {
    cx: layout.cx + own.x,
    cy: layout.cy + own.y,
    w: layout.w * own.sx,
    h: layout.h * own.sy,
  };
}

/** Two sizes match when their ratio is within tolerance; two zeros match, one zero does not. */
function sameSize(a: number, b: number): boolean {
  if (a === 0 || b === 0) return a === b;
  return Math.abs(a / b - 1) < TOLERANCE_RATIO;
}

/** Whether two boxes are the same place and size, within tolerance. */
export function sameBox(a: Box, b: Box): boolean {
  return Math.abs(a.cx - b.cx) < TOLERANCE_PX && Math.abs(a.cy - b.cy) < TOLERANCE_PX && sameSize(a.w, b.w) && sameSize(a.h, b.h);
}

/** Frames that carry the visual box `before` to the visual box at rest `after`, or null when they match within tolerance. */
export function flipFrames(
  before: Box,
  after: Box,
  rest: OwnTransform,
): [VisualFrame, VisualFrame] | null {
  if (before.w === 0 || before.h === 0 || after.w === 0 || after.h === 0)
    return null;
  if (sameBox(before, after)) return null;
  const dx = before.cx - after.cx;
  const dy = before.cy - after.cy;
  const rw = before.w / after.w;
  const rh = before.h / after.h;
  return [
    {
      x: rest.x + dx,
      y: rest.y + dy,
      scaleX: rest.sx * rw,
      scaleY: rest.sy * rh,
    },
    { x: rest.x, y: rest.y, scaleX: rest.sx, scaleY: rest.sy },
  ];
}

/** The whitespace-separated values of a computed property; `none` and empty mean no value. */
function tokens(value: string): string[] {
  const trimmed = value.trim();
  return trimmed === '' || trimmed === 'none' ? [] : trimmed.split(/\s+/);
}

/** A translate value in px: a percentage is a share of the box's side on its axis, as the browser resolves it. */
function offset(token: string, side: number): number {
  return token.endsWith('%')
    ? (Number.parseFloat(token) / 100) * side
    : Number.parseFloat(token);
}

/**
 * Parse computed `translate` / `scale` values ('none', '10px', '10px 4px', '50%', '0.5', '0.5 2'). A percentage of `translate` is a
 * share of the border box: its width for `x`, its height for `y`. `box` is the element's border box, measured by the caller.
 */
export function parseOwnTransform(
  translate: string,
  scale: string,
  box: { width: number; height: number },
): OwnTransform {
  const [tx, ty] = tokens(translate);
  const factors = tokens(scale).map((token) => Number.parseFloat(token));
  return {
    x: tx === undefined ? NEUTRAL.x : offset(tx, box.width),
    y: ty === undefined ? NEUTRAL.y : offset(ty, box.height),
    sx: factors[0] ?? NEUTRAL.sx,
    sy: factors[1] ?? factors[0] ?? NEUTRAL.sy,
  };
}
