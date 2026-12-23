import type { NumericVisualFrame } from './contract.js';

/** A box: centre and size, relative to its reference. */
export interface Box {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

/** A width and a height, in px. */
export interface Size {
  width: number;
  height: number;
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
): [NumericVisualFrame, NumericVisualFrame] | null {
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

/** The values of a computed property split on the whitespace outside parentheses; `none` and empty mean no value. */
function tokens(value: string): string[] {
  const trimmed = value.trim();
  if (trimmed === '' || trimmed === 'none') return [];
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of trimmed) {
    if (char === '(') depth++;
    else if (char === ')') depth--;
    if (depth === 0 && /\s/.test(char)) {
      if (current !== '') parts.push(current);
      current = '';
    } else current += char;
  }
  if (current !== '') parts.push(current);
  return parts;
}

/** A length or a percentage: a number with its unit, `px` or `%`, or a unitless number. */
const LENGTH = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|%)?$/i;

/**
 * The px of one operand of a calc() sum: a length, a percentage of `side`, or a parenthesised sum. Undefined for anything else,
 * such as `min()` or a unit the browser does not compute to px.
 */
function operandOf(token: string, side: number): number | undefined {
  const group = /^(?:calc)?\((.*)\)$/s.exec(token);
  if (group !== null) return sumOf(group[1] ?? '', side);
  const length = LENGTH.exec(token);
  if (length === null) return undefined;
  const [, digits = '', unit] = length;
  if (unit === undefined) return Number(digits) === 0 ? 0 : undefined;
  return unit === '%' ? (Number(digits) / 100) * side : Number(digits);
}

/** The px of a calc() sum: operands joined by `+` or `-`, as calc() writes them. Undefined when a part is none of these. */
function sumOf(expression: string, side: number): number | undefined {
  const parts = tokens(expression);
  if (parts.length === 0 || parts.length % 2 === 0) return undefined;
  let total = 0;
  let sign = 1;
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index] ?? '';
    if (index % 2 === 1) {
      if (part !== '+' && part !== '-') return undefined;
      sign = part === '+' ? 1 : -1;
      continue;
    }
    const value = operandOf(part, side);
    if (value === undefined) return undefined;
    total += sign * value;
    sign = 1;
  }
  return total;
}

/** The translate values already reported as unreadable: each is reported once. */
const unreadable = new Set<string>();

/**
 * A translate value in px on an axis of `side`: a length, a percentage of the side, or a calc() of them. Any other value is 0, and
 * a development report says so once per value.
 */
function offset(token: string, side: number): number {
  const value = operandOf(token, side);
  if (value !== undefined) return value;
  if (__MOTION_CHECKS__ && !unreadable.has(token)) {
    unreadable.add(token);
    console.warn(`[@udixio/motion] translate "${token}" is neither a length, a percentage nor a calc() of them: the layout reads it as 0.`);
  }
  return 0;
}

/** The box that a translate in pixels needs: none. */
const NO_BOX: Size = { width: 0, height: 0 };

/**
 * Parse computed `translate` / `scale` values ('none', '10px', '10px 4px', '50%', 'calc(50% + 10px) -25%', '0.5', '0.5 2'). A percentage of
 * `translate` is a share of the border box: its width for `x`, its height for `y`. `borderBox` gives that box, and is called only when
 * a translate value is a percentage, so that a translate in pixels measures nothing.
 */
export function parseOwnTransform(translate: string, scale: string, borderBox: () => Size): OwnTransform {
  const [tx, ty] = tokens(translate);
  const percent = [tx, ty].some((token) => token !== undefined && token.includes('%'));
  const box = percent ? borderBox() : NO_BOX;
  const factors = tokens(scale).map((token) => Number.parseFloat(token));
  return {
    x: tx === undefined ? NEUTRAL.x : offset(tx, box.width),
    y: ty === undefined ? NEUTRAL.y : offset(ty, box.height),
    sx: factors[0] ?? NEUTRAL.sx,
    sy: factors[1] ?? factors[0] ?? NEUTRAL.sy,
  };
}
