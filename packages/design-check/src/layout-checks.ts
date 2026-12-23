// What probe looks for in the layout of a page, in the page: content hidden in a horizontal scroll area, chips
// whose text wraps, buttons whose label wraps, headings that wrap over too many lines, short texts broken over two
// lines, texts that touch, texts that touch the edge of a box beside them, texts that touch the visible edge of a
// polygon clip-path (its edge computed from the computed polygon and the element's box), and controls painted over
// content they do not belong to. inspectLayout is serialised
// and sent to the page (page.evaluate), so it is self-contained; it needs the in-page probe (probe-page.ts) for the
// scope and the section numbers. The Node side (probe.ts, analyzePage) decides what is a finding.

import type { ControlEntry, ProbeWindow, ScopeSpec } from './probe-page';

// How much a scroll area's content may exceed its box before it counts as hidden, in CSS pixels.
export const SCROLL_TOLERANCE = 2;
// The smallest corner radius of a chip, in CSS pixels, and the number of lines of text it may have.
export const CHIP_MIN_RADIUS = 8;
export const CHIP_MAX_TEXT_LENGTH = 40;
// A chip whose text is taller than this many line heights has wrapped.
export const CHIP_WRAP_RATIO = 1.6;
// A heading that wraps over more lines than this is a long heading, and a control's label that wraps over more lines
// than this is a wrapped label (a button of one line is what a label should be).
export const MAX_HEADING_LINES = 4;
export const MAX_LABEL_LINES = 1;
// A text of at most this many characters is a short token: a date, a number with its unit, a badge.
export const SHORT_TOKEN_LENGTH = 12;
// Two texts on the same line whose gap is under this many pixels touch, and the share of the shorter one's height
// they must have in common to be on the same line.
export const TOUCH_GAP = 4;
export const SAME_LINE_OVERLAP = 0.5;
// A kind of finding stops being listed after this many entries.
export const MAX_ENTRIES = 20;
// How far content may extend past an ancestor that clips it (or a tab past the box it must be in) before it counts, in
// CSS pixels; and, for a text, the share of its font size a line's glyph box may exceed a tight line box by.
export const CLIP_TOLERANCE = 2;
export const TEXT_CLIP_ALLOWANCE_EM = 0.2;

// The controls whose box is what the user sees, as the clipped-content check reads them.
export const CLIP_CONTROL_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, ' +
  '[role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"]';

// The options inspectLayout is called with, besides the scope.
export interface LayoutOptions {
  scrollTolerance: number;
  chipMinRadius: number;
  chipMaxTextLength: number;
  chipWrapRatio: number;
  maxHeadingLines: number;
  maxLabelLines: number;
  shortTokenLength: number;
  touchGap: number;
  sameLineOverlap: number;
  maxEntries: number;
  clipTolerance: number;
  textClipAllowanceEm: number;
  controlSelector: string;
}

export const LAYOUT_OPTIONS: LayoutOptions = {
  scrollTolerance: SCROLL_TOLERANCE,
  chipMinRadius: CHIP_MIN_RADIUS,
  chipMaxTextLength: CHIP_MAX_TEXT_LENGTH,
  chipWrapRatio: CHIP_WRAP_RATIO,
  maxHeadingLines: MAX_HEADING_LINES,
  maxLabelLines: MAX_LABEL_LINES,
  shortTokenLength: SHORT_TOKEN_LENGTH,
  touchGap: TOUCH_GAP,
  sameLineOverlap: SAME_LINE_OVERLAP,
  maxEntries: MAX_ENTRIES,
  clipTolerance: CLIP_TOLERANCE,
  textClipAllowanceEm: TEXT_CLIP_ALLOWANCE_EM,
  controlSelector: CLIP_CONTROL_SELECTOR,
};

/** What inspectLayout is called with: the options, and the scope (a section number, a CSS selector, or none). */
export interface LayoutInput extends LayoutOptions {
  scope?: ScopeSpec;
}

/** A side of a box: the one an ancestor cuts off, or the one a tab is outside of. */
export type ClipSide = 'right' | 'left' | 'bottom' | 'top';

/** A horizontal scroll area that hides content, with its scroll width and its client width. */
export interface InnerScrollEntry {
  selector: string;
  section: number | null;
  scrollWidth: number;
  clientWidth: number;
}

/** A chip whose text wraps; lines is how many lines it takes, at least 2. */
export interface WrappedChipEntry {
  selector: string;
  text: string;
  section: number | null;
  lines: number;
}

/** A text that takes lines: a control's label, or a heading. lines is how many lines it takes. */
export interface WrappedTextEntry {
  selector: string;
  text: string;
  section: number | null;
  lines: number;
}

/** A control painted over content it does not belong to: what it covers is a text, an image or another control. */
export interface OverlappingControlEntry extends ControlEntry {
  covers: string;
}

/** A short text broken over two lines. */
export interface ShortTokenEntry {
  selector: string;
  text: string;
  section: number | null;
}

/** Two texts that touch on a line; gap is the space between them, in pixels. */
export interface TouchingEntry {
  first: string;
  second: string;
  gap: number;
  section: number | null;
}

/** A text that touches the visible edge of a polygon clip-path of the element clipper; gap is in pixels. */
export interface ClipTouchingEntry {
  text: string;
  clipper: string;
  section: number | null;
  gap: number;
}

/** A text that touches the edge of a box beside it (the box's selector), not one it is in; gap is in pixels. */
export interface TouchingBoxEntry {
  text: string;
  box: string;
  section: number | null;
  gap: number;
}

/** Content an ancestor cuts off: the ancestor (selector), by how many pixels, and on which side. */
export interface ClippedEntry {
  excerpt: string;
  section: number | null;
  selector: string;
  by: number;
  side: ClipSide;
}

/** A tab outside the viewport (outside: 'viewport') or outside its tablist (outside: 'tablist'), by how many pixels. */
export interface OffscreenTabEntry {
  text: string;
  section: number | null;
  outside: 'viewport' | 'tablist';
  side: ClipSide;
  by: number;
}

/** What inspectLayout resolves with: one list per kind of finding. */
export interface LayoutFindings {
  innerScroll: InnerScrollEntry[];
  wrappedChips: WrappedChipEntry[];
  wrappedLabels: WrappedTextEntry[];
  longHeadings: WrappedTextEntry[];
  overlappingControls: OverlappingControlEntry[];
  shortTokens: ShortTokenEntry[];
  touching: TouchingEntry[];
  clipTouching: ClipTouchingEntry[];
  touchingBox: TouchingBoxEntry[];
  clipped: ClippedEntry[];
  truncated: ClippedEntry[];
  offscreenTabs: OffscreenTabEntry[];
}

interface Point {
  x: number;
  y: number;
}

interface Segment {
  a: Point;
  b: Point;
}

/** A cut edge of a polygon clip-path, with the unit normal pointing to the inside of the polygon. */
interface Cut extends Segment {
  normal: Point;
}

interface CutEdge extends Cut {
  element: Element;
}

/** The edges of a box. */
interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A box given by its left and top edges and its size. */
interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface TextEntry {
  node: Node;
  parent: Element;
}

interface TextLine extends Bounds {
  container: Element;
  parent: Element;
  text: string;
}

/** What an ancestor cuts off of a box: see clippedAt. */
interface ClipInfo {
  clipper: Element;
  by: number;
  side: ClipSide;
  truncating: boolean;
}

// In the page: the layout findings of the scope (a --section value, or a CSS selector; the whole page by default).
// Resolves { innerScroll, wrappedChips, shortTokens, touching, clipTouching, clipped, truncated, offscreenTabs }.
export function inspectLayout({
  scope: scopeSpec = null,
  scrollTolerance,
  chipMinRadius,
  chipMaxTextLength,
  chipWrapRatio,
  maxHeadingLines,
  maxLabelLines,
  shortTokenLength,
  touchGap,
  sameLineOverlap,
  maxEntries,
  clipTolerance,
  textClipAllowanceEm,
  controlSelector,
}: LayoutInput): LayoutFindings {
  const probe = (window as ProbeWindow).__probe;
  if (!probe) throw new Error('The probe is not installed in this page.');
  const root = probe.scopeRoot(scopeSpec) ?? document.body;
  const clean = (text: string | null): string =>
    (text ?? '').replace(/\s+/g, ' ').trim();
  const where = (element: Element) => probe.sectionOf(element);
  const SKIPPED = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
  const visible = (element: Element) =>
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const px = (value: string) => parseFloat(value) || 0;
  const found: LayoutFindings = {
    innerScroll: [],
    wrappedChips: [],
    wrappedLabels: [],
    longHeadings: [],
    overlappingControls: [],
    shortTokens: [],
    touching: [],
    clipped: [],
    truncated: [],
    offscreenTabs: [],
    clipTouching: [],
    touchingBox: [],
  };
  // The sides a box can be cut on, in the order the checks read them.
  const CLIP_SIDES = ['right', 'left', 'bottom', 'top'] as const;

  // A scrollable Udixio tab row says on the element that carries the tabs (or an ancestor of the scrolling area) that tabs
  // are hidden on a side: `data-overflow-start` or `data-overflow-end`, shown to the user as a fade and scroll buttons.
  const AFFORDANCE = '[data-overflow-start], [data-overflow-end]';
  const TABLIST = '[role="tablist"]';
  const SELECTED_TAB = '[role="tab"][aria-selected="true"]';
  const viewportWidth = document.documentElement.clientWidth;
  // Whether every selected tab of the tab lists in area (the area itself being one) is entirely in the area and in the
  // viewport: the user must see where they are, the rest is reached by the affordance.
  const selectedTabsVisible = (area: Element, lists: Element[]): boolean => {
    const areaBox = area.getBoundingClientRect();
    return lists.every((list) =>
      [...list.querySelectorAll(SELECTED_TAB)].every((tab) => {
        const box = tab.getBoundingClientRect();
        return (
          box.left >= Math.max(areaBox.left, 0) - clipTolerance &&
          box.right <= Math.min(areaBox.right, viewportWidth) + clipTolerance
        );
      }),
    );
  };

  // ----- A horizontal scroll area that hides content.
  for (const element of root.querySelectorAll('*')) {
    if (element === document.body || element === document.documentElement)
      continue;
    const style = getComputedStyle(element);
    if (style.overflowX !== 'auto' && style.overflowX !== 'scroll') continue;
    if (element.scrollWidth <= element.clientWidth + scrollTolerance) continue;
    if (!visible(element) || element.clientWidth === 0) continue;
    // A tab row with its affordance: the user is told there is more, as long as the selected tab is in view.
    const tabLists: Element[] = element.matches(TABLIST)
      ? [element]
      : [...element.querySelectorAll(TABLIST)];
    if (
      tabLists.length > 0 &&
      element.closest(AFFORDANCE) &&
      selectedTabsVisible(element, tabLists)
    )
      continue;
    found.innerScroll.push({
      selector: probe.describe(element),
      section: where(element),
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    });
  }

  // ----- The visible texts, line by line.
  const range = document.createRange();
  // The first and the last non-space characters of a text node, so that the spaces around do not count.
  const trimmedRange = (node: Node): Range | null => {
    const text = node.textContent ?? '';
    const start = text.search(/\S/);
    if (start < 0) return null;
    const end = text.search(/\s*$/);
    range.setStart(node, start);
    range.setEnd(node, end);
    return range;
  };
  const lineRects = (node: Node): DOMRect[] => {
    const trimmed = trimmedRange(node);
    if (!trimmed) return [];
    return [...trimmed.getClientRects()].filter(
      (rect) => rect.width >= 1 && rect.height >= 1,
    );
  };
  // The number of lines in a list of rects: those whose tops differ by more than a third of their height.
  const countLines = (rects: DOMRect[]): number => {
    const tops = rects
      .map((rect) => [rect.top, rect.height])
      .sort((a, b) => a[0] - b[0]);
    let lines = 0;
    let last: number | null = null;
    for (const [top, height] of tops) {
      if (last === null || top - last > height / 3) lines++;
      last = top;
    }
    return lines;
  };
  const texts: TextEntry[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (
      !parent ||
      SKIPPED.has(parent.tagName) ||
      !(node.textContent ?? '').trim()
    )
      continue;
    if (parent instanceof SVGElement || !visible(parent)) continue;
    texts.push({ node, parent });
  }

  // ----- A chip whose text wraps.
  const hasBackground = (style: CSSStyleDeclaration): boolean => {
    const colour = style.backgroundColor;
    return colour !== 'rgba(0, 0, 0, 0)' && colour !== 'transparent';
  };
  const hasBorder = (style: CSSStyleDeclaration): boolean =>
    (['Top', 'Right', 'Bottom', 'Left'] as const).some(
      (side) =>
        px(style[`border${side}Width` as const]) > 0 &&
        style[`border${side}Style` as const] !== 'none' &&
        style[`border${side}Color` as const] !== 'rgba(0, 0, 0, 0)',
    );
  const inlineLevel = (display: string): boolean =>
    display.startsWith('inline');
  const flexItem = (element: Element): boolean => {
    const display = element.parentElement
      ? getComputedStyle(element.parentElement).display
      : '';
    return /flex|grid/.test(display);
  };
  // Whether an element is shaped as a chip: inline-level (or a flex item, whose display the container turned
  // into a block one) with a short text and no block content, rounded, filled or outlined.
  const isChip = (element: Element, style: CSSStyleDeclaration): boolean => {
    if (!inlineLevel(style.display) && !flexItem(element)) return false;
    if (clean(element.textContent).length > chipMaxTextLength) return false;
    if (
      px(style.borderTopLeftRadius) < chipMinRadius &&
      !style.borderTopLeftRadius.endsWith('%')
    )
      return false;
    if (!hasBackground(style) && !hasBorder(style)) return false;
    for (const child of element.querySelectorAll('*')) {
      if (child instanceof SVGElement) continue;
      const display = getComputedStyle(child).display;
      if (/^(block|flex|grid|table|list-item|flow-root)/.test(display))
        return false;
    }
    return true;
  };
  // The rects of the lines of the texts an element holds, at any depth.
  const textLines = (element: Element): DOMRect[] => {
    const rects: DOMRect[] = [];
    const inner = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = inner.nextNode(); node; node = inner.nextNode())
      if ((node.textContent ?? '').trim()) rects.push(...lineRects(node));
    return rects;
  };
  const lineHeightOf = (style: CSSStyleDeclaration): number =>
    style.lineHeight === 'normal'
      ? px(style.fontSize) * 1.2
      : px(style.lineHeight);
  const chips = new Set<Element>();
  const chipCandidates = new Set<Element>();
  for (const { parent } of texts) {
    for (
      let element: Element | null = parent;
      element && element !== root.parentElement;
      element = element.parentElement
    )
      if (!chipCandidates.has(element)) chipCandidates.add(element);
  }
  for (const element of chipCandidates) {
    const style = getComputedStyle(element);
    if (!isChip(element, style)) continue;
    const rects = textLines(element);
    if (rects.length === 0) continue;
    const lines = countLines(rects);
    const textHeight =
      Math.max(...rects.map((rect) => rect.bottom)) -
      Math.min(...rects.map((rect) => rect.top));
    const inlineRects =
      style.display === 'inline' ? element.getClientRects().length : 1;
    const wrapped =
      lines > 1 ||
      inlineRects > 1 ||
      textHeight > chipWrapRatio * lineHeightOf(style);
    if (!wrapped) continue;
    chips.add(element);
    if (found.wrappedChips.length < maxEntries)
      found.wrappedChips.push({
        selector: probe.describe(element),
        text: clean(element.textContent).slice(0, 40),
        section: where(element),
        lines: Math.max(lines, inlineRects, 2),
      });
  }

  // ----- A short text broken over two lines.
  for (const { node, parent } of texts) {
    if (found.shortTokens.length >= maxEntries) break;
    const text = clean(node.textContent);
    if (text.length > shortTokenLength) continue;
    if ([...chips].some((chip) => chip.contains(parent))) continue;
    if (countLines(lineRects(node)) < 2) continue;
    found.shortTokens.push({
      selector: probe.describe(parent),
      text,
      section: where(parent),
    });
  }

  // ----- Texts that touch on a line.
  // The box a text is in: the nearest ancestor that is not inline-level. Texts in the same one are one flow of
  // text, where the space between words is the text's own.
  const containerOf = (element: Element): Element => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      const display = getComputedStyle(node).display;
      if (!inlineLevel(display) && display !== 'contents') return node;
    }
    return document.body;
  };
  const clippedBy = (rect: DOMRect, element: Element): boolean => {
    let { left, right, top, bottom } = rect;
    for (
      let node: Element | null = element.parentElement;
      node;
      node = node.parentElement
    ) {
      const style = getComputedStyle(node);
      if (style.overflowX === 'visible' && style.overflowY === 'visible')
        continue;
      const box = node.getBoundingClientRect();
      if (style.overflowX !== 'visible') {
        left = Math.max(left, box.left);
        right = Math.min(right, box.right);
      }
      if (style.overflowY !== 'visible') {
        top = Math.max(top, box.top);
        bottom = Math.min(bottom, box.bottom);
      }
    }
    return right - left >= 1 && bottom - top >= 1;
  };
  const lines: TextLine[] = [];
  for (const { node, parent } of texts) {
    if (parent.closest('[aria-hidden="true"], [inert]')) continue;
    const container = containerOf(parent);
    for (const rect of lineRects(node))
      if (clippedBy(rect, parent))
        lines.push({
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          container,
          parent,
          text: clean(node.textContent).slice(0, 30),
        });
  }
  lines.sort((a, b) => a.top - b.top);
  const reported = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i];
      const b = lines[j];
      if (b.top >= a.bottom) break;
      const smaller = Math.min(a.bottom - a.top, b.bottom - b.top);
      const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (overlap <= smaller * sameLineOverlap) continue;
      if (a.container === b.container) continue;
      const gap = Math.max(b.left - a.right, a.left - b.right);
      if (gap >= touchGap) continue;
      const key = a.parent.isSameNode(b.parent) ? null : a.text + '|' + b.text;
      if (key === null || reported.has(key)) continue;
      reported.add(key);
      if (found.touching.length < maxEntries)
        found.touching.push({
          first: a.text,
          second: b.text,
          gap: Math.round(gap * 10) / 10,
          section: where(a.parent),
        });
    }
  }

  // ----- Texts that touch the visible edge of an element clipped by a polygon (clip-path). The edges are the sides of
  // the polygon that are not along the element's own box (a side along the box is where the element ends, not a cut),
  // in the viewport. A line is measured against the nearest edge; a gap under touchGap is a touch, when the edge is
  // seen there: an opaque element painted above the clipped one (a card over a field) hides it. An element with a
  // transform is not read: its polygon would need its matrix.
  const transform = (style: CSSStyleDeclaration): boolean =>
    style.transform !== 'none' ||
    style.translate !== 'none' ||
    style.rotate !== 'none' ||
    style.scale !== 'none';
  const transparent = (colour: string): boolean =>
    colour === 'transparent' || /^rgba\(.*,\s*0\)$/.test(colour);
  // The parts of a text split at the separators that are outside its parentheses.
  const splitTop = (text: string, separator: RegExp): string[] => {
    const parts: string[] = [];
    let depth = 0;
    let current = '';
    for (const char of text) {
      if (char === '(') depth++;
      else if (char === ')') depth--;
      if (depth === 0 && separator.test(char)) {
        if (current.trim()) parts.push(current.trim());
        current = '';
      } else current += char;
    }
    if (current.trim()) parts.push(current.trim());
    return parts;
  };
  // A coordinate in pixels: a length, a percentage of the side it is taken on, or a calc() of those (sums only).
  const lengthOf = (token: string, side: number): number => {
    const inner = token.replace(/^calc\((.*)\)$/, '$1').replace(/\s+/g, '');
    const terms: string[] =
      inner.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:px|%)?/g) ?? [];
    if (terms.length === 0 || terms.join('') !== inner) return NaN;
    return terms.reduce((total, term) => {
      const value = parseFloat(term);
      return total + (term.endsWith('%') ? (value / 100) * side : value);
    }, 0);
  };
  // The box a clip-path is taken in: the border box, unless its computed value names another one.
  const referenceBox = (
    element: Element,
    style: CSSStyleDeclaration,
    keyword: string,
  ): Box => {
    const rect = element.getBoundingClientRect();
    const edge = { Left: 0, Top: 0, Right: 0, Bottom: 0 };
    for (const side of ['Left', 'Top', 'Right', 'Bottom'] as const) {
      if (keyword === 'margin-box')
        edge[side] = -px(style[`margin${side}` as const]);
      if (keyword === 'padding-box' || keyword === 'content-box')
        edge[side] = px(style[`border${side}Width` as const]);
      if (keyword === 'content-box')
        edge[side] += px(style[`padding${side}` as const]);
    }
    return {
      left: rect.left + edge.Left,
      top: rect.top + edge.Top,
      width: rect.width - edge.Left - edge.Right,
      height: rect.height - edge.Top - edge.Bottom,
    };
  };
  // The part of a segment inside a box, or null when none is (Liang-Barsky).
  const clipSegment = (a: Point, b: Point, box: Box): Segment | null => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const limits = [
      [-dx, a.x - box.left],
      [dx, box.left + box.width - a.x],
      [-dy, a.y - box.top],
      [dy, box.top + box.height - a.y],
    ];
    let enter = 0;
    let leave = 1;
    for (const [p, q] of limits) {
      if (p === 0) {
        if (q < 0) return null;
        continue;
      }
      const r = q / p;
      if (p < 0) {
        if (r > leave) return null;
        enter = Math.max(enter, r);
      } else {
        if (r < enter) return null;
        leave = Math.min(leave, r);
      }
    }
    return {
      a: { x: a.x + enter * dx, y: a.y + enter * dy },
      b: { x: a.x + leave * dx, y: a.y + leave * dy },
    };
  };
  // The cut edges of a polygon clip-path, each with the side of the polygon inside it (its centre is there), or null
  // when the clip-path is not a polygon this check reads.
  const POLYGON =
    /^polygon\((.*)\)(?:\s+(border-box|padding-box|content-box|margin-box))?$/;
  const cutEdgesOf = (
    element: Element,
    style: CSSStyleDeclaration,
  ): { cuts: Cut[] } | null => {
    const match = style.clipPath.match(POLYGON);
    if (!match) return null;
    const box = referenceBox(element, style, match[2] ?? 'border-box');
    let args = splitTop(match[1], /,/);
    if (/^(evenodd|nonzero)$/.test(args[0] ?? '')) args = args.slice(1);
    const points: Point[] = [];
    for (const pair of args) {
      const coords = splitTop(pair, /\s/);
      if (coords.length !== 2) return null;
      const x = lengthOf(coords[0], box.width);
      const y = lengthOf(coords[1], box.height);
      if (Number.isNaN(x) || Number.isNaN(y)) return null;
      points.push({ x: box.left + x, y: box.top + y });
    }
    if (points.length < 3) return null;
    const centre = {
      x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
      y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
    };
    const onSide = (c1: number, c2: number, side: number): boolean =>
      Math.abs(c1 - side) < 0.5 && Math.abs(c2 - side) < 0.5;
    const alongBox = (a: Point, b: Point): boolean =>
      onSide(a.x, b.x, box.left) ||
      onSide(a.x, b.x, box.left + box.width) ||
      onSide(a.y, b.y, box.top) ||
      onSide(a.y, b.y, box.top + box.height);
    const cuts: Cut[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      if (alongBox(a, b)) continue;
      const clipped = clipSegment(a, b, box);
      if (!clipped) continue;
      const length = Math.hypot(
        clipped.b.x - clipped.a.x,
        clipped.b.y - clipped.a.y,
      );
      if (length === 0) continue;
      // The unit normal of the edge, pointing to the inside of the polygon.
      let normal: Point = {
        x: -(clipped.b.y - clipped.a.y) / length,
        y: (clipped.b.x - clipped.a.x) / length,
      };
      if (
        normal.x * (centre.x - clipped.a.x) +
          normal.y * (centre.y - clipped.a.y) <
        0
      )
        normal = { x: -normal.x, y: -normal.y };
      cuts.push({ ...clipped, normal });
    }
    return { cuts };
  };
  const orientation = (p: Point, q: Point, r: Point): number =>
    Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const crosses = (p1: Point, p2: Point, p3: Point, p4: Point): boolean =>
    orientation(p1, p2, p3) !== orientation(p1, p2, p4) &&
    orientation(p3, p4, p1) !== orientation(p3, p4, p2);
  const pointToSegment = (p: Point, a: Point, b: Point): number => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = dx * dx + dy * dy;
    const t =
      length === 0
        ? 0
        : Math.max(
            0,
            Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length),
          );
    return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
  };
  const pointToRect = (p: Point, rect: Bounds): number =>
    Math.hypot(
      Math.max(rect.left - p.x, 0, p.x - rect.right),
      Math.max(rect.top - p.y, 0, p.y - rect.bottom),
    );
  // The distance from a line box to a cut edge, 0 where the two meet.
  const edgeGap = (cut: Cut, rect: Bounds): number => {
    const corners: Point[] = [
      { x: rect.left, y: rect.top },
      { x: rect.right, y: rect.top },
      { x: rect.right, y: rect.bottom },
      { x: rect.left, y: rect.bottom },
    ];
    const inside = (p: Point): boolean =>
      p.x >= rect.left &&
      p.x <= rect.right &&
      p.y >= rect.top &&
      p.y <= rect.bottom;
    if (inside(cut.a) || inside(cut.b)) return 0;
    if (
      corners.some((corner, i) =>
        crosses(cut.a, cut.b, corner, corners[(i + 1) % 4]),
      )
    )
      return 0;
    return Math.min(
      pointToRect(cut.a, rect),
      pointToRect(cut.b, rect),
      ...corners.map((corner) => pointToSegment(corner, cut.a, cut.b)),
    );
  };
  // The point of a cut edge nearest to a line box.
  const EDGE_SAMPLES = 100;
  const nearestPoint = (cut: Cut, rect: Bounds): Point => {
    // The point at the fraction i / EDGE_SAMPLES of the edge, with its distance to the line box.
    const sample = (i: number): { p: Point; distance: number } => {
      const t = i / EDGE_SAMPLES;
      const p = {
        x: cut.a.x + t * (cut.b.x - cut.a.x),
        y: cut.a.y + t * (cut.b.y - cut.a.y),
      };
      return { p, distance: pointToRect(p, rect) };
    };
    let best = sample(0);
    for (let i = 1; i <= EDGE_SAMPLES; i++) {
      const candidate = sample(i);
      if (candidate.distance < best.distance) best = candidate;
    }
    return best.p;
  };
  // Whether an element paints a surface that hides what is under it: an image, a background that is not transparent,
  // an SVG shape with a fill. A decorative gradient (aria-hidden, or letting the pointer through) does not.
  const REPLACED = /^(IMG|VIDEO|CANVAS|IFRAME|OBJECT|EMBED|PICTURE)$/;
  const paintsSurface = (element: Element): boolean => {
    if (REPLACED.test(element.tagName)) return true;
    const style = getComputedStyle(element);
    if (element instanceof SVGElement)
      return !['svg', 'g'].includes(element.tagName) && style.fill !== 'none';
    if (style.backgroundImage.includes('url(')) return true;
    if (style.backgroundImage !== 'none')
      return (
        style.pointerEvents !== 'none' &&
        !element.closest('[aria-hidden="true"]')
      );
    return !transparent(style.backgroundColor);
  };
  // Whether a cut edge is seen at a point of it: the clipped element is hit just inside it and no element above that
  // paints a surface there. Off the viewport, or where the element is not hit at all, the edge is taken as seen.
  const INSIDE_OFFSET = 1.5;
  const edgeSeenAt = (point: Point, cut: CutEdge): boolean => {
    const x = point.x + cut.normal.x * INSIDE_OFFSET;
    const y = point.y + cut.normal.y * INSIDE_OFFSET;
    if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight)
      return true;
    const stack = document.elementsFromPoint(x, y);
    const index = stack.indexOf(cut.element);
    if (index < 0) return true;
    // The clipped element's own content is clipped by the same polygon: it does not hide the edge.
    return !stack
      .slice(0, index)
      .some((hit) => !cut.element.contains(hit) && paintsSurface(hit));
  };
  const cutEdges: CutEdge[] = [];
  for (const element of [root, ...root.querySelectorAll('*')]) {
    if (element instanceof SVGElement || SKIPPED.has(element.tagName)) continue;
    const style = getComputedStyle(element);
    if (!style.clipPath.startsWith('polygon(') || transform(style)) continue;
    if (!visible(element)) continue;
    const shape = cutEdgesOf(element, style);
    if (shape) for (const cut of shape.cuts) cutEdges.push({ ...cut, element });
  }
  const touchingClip = new Map<string, ClipTouchingEntry>();
  for (const line of lines)
    for (const cut of cutEdges) {
      const gap = edgeGap(cut, line);
      if (gap >= touchGap || !edgeSeenAt(nearestPoint(cut, line), cut))
        continue;
      const clipper = probe.describe(cut.element);
      const key = line.text + '|' + clipper;
      const previous = touchingClip.get(key);
      if (!previous || gap < previous.gap)
        touchingClip.set(key, {
          text: line.text,
          clipper,
          section: where(line.parent),
          gap,
        });
    }
  found.clipTouching = [...touchingClip.values()]
    .slice(0, maxEntries)
    .map((entry) => ({ ...entry, gap: Math.round(entry.gap) }));

  // ----- Texts that touch the edge of a box beside them: a painted or bordered box they are not in, on the same row or
  // the same column, with a gap under touchGap. A text in a box, or a box in a text, is not compared: the box is what
  // the text is laid out in.
  const bordered = (style: CSSStyleDeclaration): boolean =>
    [
      [style.borderTopWidth, style.borderTopStyle, style.borderTopColor],
      [style.borderRightWidth, style.borderRightStyle, style.borderRightColor],
      [
        style.borderBottomWidth,
        style.borderBottomStyle,
        style.borderBottomColor,
      ],
      [style.borderLeftWidth, style.borderLeftStyle, style.borderLeftColor],
    ].some(
      ([width, lineStyle, colour]) =>
        px(width) > 0 && lineStyle !== 'none' && !transparent(colour),
    );
  // The gap between a text line and a box beside it: horizontal when they share a row (over half the shorter one's
  // height), vertical when they share a column (over half the narrower one's width). Null when they are not side by side.
  const sideGap = (line: Bounds, box: Bounds): number | null => {
    const horizontal = Math.max(box.left - line.right, line.left - box.right);
    const vertical = Math.max(box.top - line.bottom, line.top - box.bottom);
    const overlapY =
      Math.min(line.bottom, box.bottom) - Math.max(line.top, box.top);
    const overlapX =
      Math.min(line.right, box.right) - Math.max(line.left, box.left);
    if (
      horizontal >= 0 &&
      overlapY >
        sameLineOverlap * Math.min(line.bottom - line.top, box.bottom - box.top)
    )
      return horizontal;
    if (
      vertical >= 0 &&
      overlapX >
        sameLineOverlap * Math.min(line.right - line.left, box.right - box.left)
    )
      return vertical;
    return null;
  };
  const boxes: { element: Element; rect: DOMRect }[] = [];
  for (const element of root.querySelectorAll('*')) {
    if (element instanceof SVGElement || SKIPPED.has(element.tagName)) continue;
    if (!visible(element)) continue;
    if (!paintsSurface(element) && !bordered(getComputedStyle(element)))
      continue;
    const rect = element.getBoundingClientRect();
    if (rect.width >= 1 && rect.height >= 1) boxes.push({ element, rect });
  }
  const touchingBox = new Map<string, TouchingBoxEntry>();
  for (const line of lines)
    for (const box of boxes) {
      const gap = sideGap(line, box.rect);
      if (gap === null || gap >= touchGap) continue;
      if (
        box.element.contains(line.parent) ||
        line.parent.contains(box.element)
      )
        continue;
      const selector = probe.describe(box.element);
      const key = line.text + '|' + selector;
      const previous = touchingBox.get(key);
      if (!previous || gap < previous.gap)
        touchingBox.set(key, {
          text: line.text,
          box: selector,
          section: where(line.parent),
          gap,
        });
    }
  found.touchingBox = [...touchingBox.values()]
    .slice(0, maxEntries)
    .map((entry) => ({ ...entry, gap: Math.round(entry.gap) }));

  // ----- A control styled as a button whose label wraps over more lines than maxLabelLines: a button, or a link or a
  // role of button that paints a surface or a border. A chip is a wrapped chip (above), not a label.
  const paints = (element: Element): boolean =>
    paintsSurface(element) || bordered(getComputedStyle(element));
  for (const element of root.querySelectorAll(controlSelector)) {
    if (found.wrappedLabels.length >= maxEntries) break;
    if (chips.has(element) || element.closest('[inert]')) continue;
    const styled =
      element.matches('button, [role="button"]') ||
      (element.matches('a[href], [role="link"]') && paints(element));
    if (!styled || !visible(element)) continue;
    const lines = countLines(textLines(element));
    if (lines <= maxLabelLines) continue;
    found.wrappedLabels.push({
      selector: probe.describe(element),
      text: clean(element.textContent).slice(0, 40),
      section: where(element),
      lines,
    });
  }

  // ----- A heading that wraps over more lines than maxHeadingLines.
  for (const element of root.querySelectorAll<HTMLElement>(
    'h1, h2, h3, h4, h5, h6, [role="heading"]',
  )) {
    if (found.longHeadings.length >= maxEntries) break;
    if (element.closest('[inert]') || !visible(element)) continue;
    const lines = countLines(textLines(element));
    if (lines <= maxHeadingLines) continue;
    found.longHeadings.push({
      selector: probe.describe(element),
      text: clean(element.textContent).slice(0, 40),
      section: where(element),
      lines,
    });
  }

  // ----- Controls painted over visible content they do not belong to: a text, an image or another control, the overlap
  // being more than touchGap in both directions. What is visible is content whatever its role: a decorative image or
  // an aria-hidden chart is covered too, and an accepted finding (design.json) says when that is meant. A graphic that
  // holds the whole control is its backdrop (a menu on a signature field, a button on a photo): the control sits on it,
  // it does not cover it. A control that paints nothing (a link stretched over a card) covers nothing; a fixed or
  // sticky control floats over the page by design, so it is neither compared nor compared with.
  const holds = (outer: DOMRect, inner: DOMRect): boolean =>
    outer.left <= inner.left + touchGap &&
    outer.top <= inner.top + touchGap &&
    outer.right >= inner.right - touchGap &&
    outer.bottom >= inner.bottom - touchGap;
  const overlaps = (a: Bounds, b: Bounds): boolean =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > touchGap &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > touchGap;
  const labelOf = (element: Element): string =>
    clean(
      element.getAttribute('aria-label') ||
        element.textContent ||
        ('value' in element ? String(element.value) : '') ||
        '',
    ).slice(0, 40);
  const floats = (style: CSSStyleDeclaration): boolean =>
    style.position === 'fixed' || style.position === 'sticky';
  const controls: { element: Element; box: DOMRect; painted: boolean }[] = [];
  for (const element of root.querySelectorAll(controlSelector)) {
    if (element.closest('[inert]') || !visible(element)) continue;
    if (floats(getComputedStyle(element))) continue;
    const box = element.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) continue;
    controls.push({ element, box, painted: paints(element) });
  }
  const media = [
    ...root.querySelectorAll('img, video, canvas, iframe, object, embed, svg'),
  ].filter(
    (element) =>
      !element.parentElement?.closest('svg') &&
      !element.closest('[inert]') &&
      visible(element),
  );
  for (const [index, { element, box, painted }] of controls.entries()) {
    if (!painted) continue;
    const covered = new Set<string>();
    const cover = (what: string): void => {
      if (covered.has(what) || found.overlappingControls.length >= maxEntries)
        return;
      covered.add(what);
      found.overlappingControls.push({
        selector: probe.describe(element),
        label: labelOf(element),
        section: where(element),
        covers: what,
      });
    };
    for (const { node, parent } of texts) {
      if (element.contains(parent)) continue;
      // The text of another control is compared as that control, below.
      const owner = parent.closest(controlSelector);
      if (owner && !owner.contains(element)) continue;
      if (lineRects(node).some((rect) => overlaps(box, rect)))
        cover('text "' + clean(node.textContent).slice(0, 30) + '"');
    }
    for (const item of media) {
      const graphic = item.getBoundingClientRect();
      if (
        element.contains(item) ||
        holds(graphic, box) ||
        !overlaps(box, graphic)
      )
        continue;
      const name = clean(
        item.getAttribute('alt') ||
          item.getAttribute('aria-label') ||
          item.tagName.toLowerCase(),
      ).slice(0, 30);
      cover('image "' + name + '"');
    }
    controls.forEach((other, otherIndex) => {
      if (
        other.element === element ||
        element.contains(other.element) ||
        other.element.contains(element)
      )
        return;
      // Two painted controls over each other are one overlap: the first of them reports it.
      if (other.painted && otherIndex < index) return;
      if (overlaps(box, other.box))
        cover('control "' + labelOf(other.element) + '"');
    });
  }

  // ----- Content clipped by an ancestor with overflow hidden or clip.
  const CONTROL_SELECTOR = controlSelector;
  const clipsAxis = (value: string): boolean =>
    value === 'hidden' || value === 'clip';
  const scrollsAxis = (value: string): boolean =>
    value === 'auto' || value === 'scroll';
  const establishesBlock = (style: CSSStyleDeclaration): boolean =>
    style.position !== 'static' ||
    style.transform !== 'none' ||
    style.filter !== 'none' ||
    /paint|layout|strict|content/.test(style.contain);
  const hasOwnText = (element: Element): boolean =>
    [...element.childNodes].some(
      (node) =>
        node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim(),
    );
  const unionOf = (rects: DOMRect[]): Bounds => ({
    left: Math.min(...rects.map((rect) => rect.left)),
    right: Math.max(...rects.map((rect) => rect.right)),
    top: Math.min(...rects.map((rect) => rect.top)),
    bottom: Math.max(...rects.map((rect) => rect.bottom)),
  });
  const ownTextBox = (element: Element): Bounds | null => {
    const rects: DOMRect[] = [];
    for (const node of element.childNodes)
      if (node.nodeType === Node.TEXT_NODE) rects.push(...lineRects(node));
    return rects.length ? unionOf(rects) : null;
  };
  // A table is read by its own box: its cells hold padding and a right-aligned text that stop short of the
  // box, so a cut that takes the last column's padding leaves every text line inside the clip.
  const tableName = (table: HTMLTableElement): string =>
    clean(
      table.caption?.textContent ||
        table.querySelector('th')?.textContent ||
        '',
    );
  const excerptOf = (element: Element, text: boolean): string => {
    const name =
      element.getAttribute('aria-label') ||
      (element instanceof HTMLTableElement ? tableName(element) : '') ||
      (text ? clean(element.textContent) : '') ||
      element.getAttribute('alt') ||
      element.getAttribute('title') ||
      ('value' in element ? element.value : '') ||
      '';
    return (
      clean(String(name)).slice(0, 30) ||
      element.getAttribute('role') ||
      element.tagName.toLowerCase()
    );
  };
  // The padding box of an ancestor, where its overflow cuts.
  const paddingBox = (element: Element, style: CSSStyleDeclaration): Bounds => {
    const rect = element.getBoundingClientRect();
    return {
      left: rect.left + px(style.borderLeftWidth),
      right: rect.right - px(style.borderRightWidth),
      top: rect.top + px(style.borderTopWidth),
      bottom: rect.bottom - px(style.borderBottomWidth),
    };
  };
  const viewportBox: Bounds = {
    left: 0,
    right: document.documentElement.clientWidth,
    top: -Infinity,
    bottom: Infinity,
  };
  // What of a box an ancestor cuts off: { clipper, truncating, by, side } for the first ancestor that clips it by
  // more than the tolerance, null when nothing is lost (or it is reachable by scrolling, or collapsed on purpose).
  const clippedAt = (
    start: Element | null,
    box: Bounds,
    style: CSSStyleDeclaration,
    isText: boolean,
  ): ClipInfo | null => {
    const verticalTolerance = isText
      ? Math.max(clipTolerance, px(style.fontSize) * textClipAllowanceEm)
      : clipTolerance;
    const current: Bounds = { ...box };
    // An absolutely positioned element is cut only by the ancestors from its containing block up.
    let awaiting = style.position === 'absolute';
    if (style.position === 'fixed') return null;
    for (let node: Element | null = start; node; node = node.parentElement) {
      const nodeStyle = getComputedStyle(node);
      // The page's own overflow is the viewport's: only its horizontal clip is a loss (the page scrolls vertically).
      const isRoot =
        node === document.body || node === document.documentElement;
      const xClips = clipsAxis(nodeStyle.overflowX);
      const yClips = clipsAxis(nodeStyle.overflowY) && !isRoot;
      const xScrolls = scrollsAxis(nodeStyle.overflowX) && !isRoot;
      const yScrolls = scrollsAxis(nodeStyle.overflowY) && !isRoot;
      const applies = !awaiting || establishesBlock(nodeStyle);
      if (applies && (xClips || yClips || xScrolls || yScrolls)) {
        const area = isRoot ? viewportBox : paddingBox(node, nodeStyle);
        const width = area.right - area.left;
        const height = area.bottom - area.top;
        // Collapsed on purpose (an accordion at zero height) or visually hidden (sr-only): not clipped content.
        if (!isRoot && (width <= 1 || height <= 1)) return null;
        const over: Record<ClipSide, number> = {
          right: xClips ? current.right - area.right : 0,
          left: xClips ? area.left - current.left : 0,
          bottom: yClips ? current.bottom - area.bottom : 0,
          top: yClips ? area.top - current.top : 0,
        };
        let side: ClipSide | null = null;
        for (const name of CLIP_SIDES) {
          const tolerance =
            name === 'right' || name === 'left'
              ? clipTolerance
              : verticalTolerance;
          if (
            over[name] > tolerance &&
            (side === null || over[name] > over[side])
          )
            side = name;
        }
        if (side !== null) {
          const clamp = nodeStyle.getPropertyValue('-webkit-line-clamp');
          return {
            clipper: node,
            by: Math.round(over[side]),
            side,
            truncating:
              isText &&
              (nodeStyle.textOverflow === 'ellipsis' ||
                (clamp !== 'none' && clamp !== '')),
          };
        }
        // Reachable by scrolling, or cut by less than the tolerance: what is seen is within the area.
        if (xClips || xScrolls) {
          current.left = Math.max(current.left, area.left);
          current.right = Math.min(current.right, area.right);
        }
        if (yClips || yScrolls) {
          current.top = Math.max(current.top, area.top);
          current.bottom = Math.min(current.bottom, area.bottom);
        }
        if (current.right < current.left || current.bottom < current.top)
          return null;
      }
      if (awaiting && establishesBlock(nodeStyle)) awaiting = false;
      if (nodeStyle.position === 'absolute') awaiting = true;
      if (nodeStyle.position === 'fixed') return null;
    }
    return null;
  };
  const reportedClips: { clipper: Element; element: Element }[] = [];
  for (const element of root.querySelectorAll('*')) {
    if (
      found.clipped.length >= maxEntries &&
      found.truncated.length >= maxEntries
    )
      break;
    if (SKIPPED.has(element.tagName)) continue;
    const insideSvg = element.closest('svg');
    if (insideSvg && insideSvg !== element) continue;
    const isMedia =
      element instanceof SVGSVGElement ||
      /^(IMG|CANVAS|VIDEO)$/.test(element.tagName);
    const isTable = element instanceof HTMLTableElement;
    const isControl = element.matches(CONTROL_SELECTOR);
    const isText = !isControl && !isMedia && !isTable && hasOwnText(element);
    if (!isMedia && !isTable && !isControl && !isText) continue;
    if (element.closest('[aria-hidden="true"], [inert]')) continue;
    if (
      isMedia &&
      (element.getAttribute('alt') === '' ||
        /^(presentation|none)$/.test(element.getAttribute('role') ?? ''))
    )
      continue;
    if (!visible(element)) continue;
    const own = element.getBoundingClientRect();
    // Visually hidden (sr-only): a box of a pixel is not painted on purpose.
    if (own.width <= 1 || own.height <= 1) continue;
    const box = isText
      ? ownTextBox(element)
      : { left: own.left, right: own.right, top: own.top, bottom: own.bottom };
    if (!box) continue;
    const style = getComputedStyle(element);
    const clip = clippedAt(
      isText ? element : element.parentElement,
      box,
      style,
      isText,
    );
    if (!clip) continue;
    if (
      reportedClips.some(
        (entry) =>
          entry.clipper === clip.clipper && entry.element.contains(element),
      )
    )
      continue;
    reportedClips.push({ clipper: clip.clipper, element });
    const entry: ClippedEntry = {
      excerpt: excerptOf(element, isText || isControl),
      section: where(element),
      selector: probe.describe(clip.clipper),
      by: clip.by,
      side: clip.side,
    };
    const list = clip.truncating ? found.truncated : found.clipped;
    if (list.length < maxEntries) list.push(entry);
  }

  // ----- A tab outside the viewport or outside its tablist, where the tablist does not scroll.
  for (const tab of root.querySelectorAll('[role="tab"]')) {
    if (found.offscreenTabs.length >= maxEntries) break;
    if (!visible(tab) || tab.closest('[aria-hidden="true"], [inert]')) continue;
    const box = tab.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) continue;
    const list = tab.closest(TABLIST);
    // The element that scrolls the tabs sideways: the tab list or the nearest ancestor that does.
    let scroller: Element | null = null;
    for (
      let node: Element | null = list;
      node && node !== root.parentElement;
    ) {
      if (
        scrollsAxis(getComputedStyle(node).overflowX) &&
        node.scrollWidth > node.clientWidth + clipTolerance
      ) {
        scroller = node;
        break;
      }
      node = node.parentElement;
    }
    // A scroll area that tells the user there is more (the fade and the buttons of a Udixio tab row) hides the other tabs
    // on purpose: only the selected tab must be where it is seen, inside the area.
    const affordance = Boolean(scroller?.closest(AFFORDANCE));
    if (list && scroller === list && !affordance) continue;
    if (affordance && !tab.matches(SELECTED_TAB)) continue;
    const outside = (
      area: Bounds,
      name: 'viewport' | 'tablist',
    ): {
      outside: 'viewport' | 'tablist';
      side: ClipSide;
      by: number;
    } | null => {
      const over: Record<ClipSide, number> = {
        right: box.right - area.right,
        left: area.left - box.left,
        bottom: box.bottom - area.bottom,
        top: area.top - box.top,
      };
      const side = CLIP_SIDES.reduce((best, key) =>
        over[key] > over[best] ? key : best,
      );
      return over[side] > clipTolerance
        ? { outside: name, side, by: Math.round(over[side]) }
        : null;
    };
    const horizontalArea: Bounds = {
      left: 0,
      right: viewportWidth,
      top: -Infinity,
      bottom: Infinity,
    };
    const listBox =
      (affordance ? scroller : list)?.getBoundingClientRect() ?? null;
    const result =
      outside(horizontalArea, 'viewport') ??
      (listBox ? outside(listBox, 'tablist') : null);
    if (!result) continue;
    found.offscreenTabs.push({
      text: excerptOf(tab, true),
      section: where(tab),
      ...result,
    });
  }
  return found;
}
