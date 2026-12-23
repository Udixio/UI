// What probe looks for in the composition of a page, in the page: a large zone of a section that holds nothing, the empty
// column of a two-column row, a figure or product view too narrow for its labels, and the views of the page with whether
// each holds a picture (for views-alike, see views-alike.ts). inspectComposition is serialised and sent to the page
// (page.evaluate), so it is self-contained; it needs the in-page probe (probe-page.ts) for the scope and the section
// numbers. The Node side (compositionFindings, viewsAlikeFinding) decides what is a finding.

import { createFinding, type Finding } from './finding';
import type { ProbeWindow } from './probe-page';

// The widths from which a page is read as a desktop (Tailwind's lg): the empty zones are looked for there only, a
// phone's single column has no side to leave empty.
export const DESKTOP_MIN_WIDTH = 1024;
// Whether a width is a desktop one: the empty zones, the views and the first screen are read at these widths only.
export const isDesktopWidth = (width: number): boolean =>
  width >= DESKTOP_MIN_WIDTH;
// The empty zones are found on a grid of squares of this many CSS pixels.
export const EMPTY_ZONE_CELL = 8;
// A zone is a finding when it is taller than this many CSS pixels and covers more than this share of the content area
// of its section (its box without its padding).
export const EMPTY_ZONE_MIN_HEIGHT = 120;
export const EMPTY_ZONE_MIN_SHARE = 0.15;
// A view is an element with a border or a shadow, a corner radius of at least this many CSS pixels and at least this
// many texts; its labels are the texts of at most LABEL_MAX_WORDS words, and the view is too narrow when more than
// VIEW_WRAP_SHARE of them, or at least VIEW_WRAP_MIN_COUNT, wrap over two lines.
export const VIEW_MIN_RADIUS = 12;
export const VIEW_MIN_TEXTS = 4;
export const LABEL_MAX_WORDS = 3;
export const VIEW_WRAP_SHARE = 0.2;
export const VIEW_WRAP_MIN_COUNT = 2;
// A kind of finding stops being listed after this many entries.
export const COMPOSITION_MAX_ENTRIES = 20;
// A framed view (a product view, a card, a framed scene) is an element of at least this many CSS pixels, with the corner
// radius of a view and a border, a shadow or a background that is not its parent's. Its empty zones are looked for in its
// content box: one is a finding when it is taller than VIEW_ZONE_MIN_HEIGHT and covers more than VIEW_ZONE_MIN_SHARE of it.
export const FRAMED_VIEW_MIN_WIDTH = 240;
export const FRAMED_VIEW_MIN_HEIGHT = 200;
export const VIEW_ZONE_MIN_HEIGHT = 100;
export const VIEW_ZONE_MIN_SHARE = 0.11;
// A column of a two-column layout (two boxes side by side, with no third box beside them) is empty when its content ends
// more than this share of the height of the row, and more than this many CSS pixels, above the content of the other one.
export const EMPTY_COLUMN_MIN_SHARE = 0.3;
export const EMPTY_COLUMN_MIN_GAP = 160;
// The title of a framed view is a heading of at most this many words; it is too narrow when it wraps.
export const TITLE_MAX_WORDS = 8;
// A picture is an image, a drawing or a chart: an element of PICTURE_SELECTOR, or an element whose box, or whose ::before or
// ::after, has a url() background image (a CSS gradient is not one). It counts for a view when it is at least PICTURE_MIN_SIDE
// CSS pixels on both sides, and covers at least PICTURE_MIN_SHARE of the view's box, both measured on the part of the picture
// inside the view: an icon or an avatar is smaller. A form field is not a picture.
export const PICTURE_SELECTOR =
  'img, picture, svg, canvas, video, iframe, object, embed';
// The overlays: a dialog, and an element that assistive technology takes for a modal one. An element inside a position: fixed
// element is an overlay too (see inspectComposition).
export const OVERLAY_SELECTOR = 'dialog, [aria-modal="true"]';
export const PICTURE_MIN_SIDE = 64;
export const PICTURE_MIN_SHARE = 0.12;
// What is content besides the texts: the media and the controls.
export const MEDIA_SELECTOR =
  'img, svg, canvas, video, picture, iframe, input:not([type="hidden"]), select, textarea';
export const CONTROL_SELECTOR =
  'a[href], button, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"]';

// What a read is scoped to: a 1-based number of a top-level section, a CSS selector, or null for the whole page.
export type CompositionScope = number | string | null;

// The thresholds of a read (COMPOSITION_OPTIONS): sizes in CSS pixels, shares and counts.
export interface CompositionOptions {
  cell: number;
  minHeight: number;
  minShare: number;
  viewMinRadius: number;
  viewMinTexts: number;
  labelMaxWords: number;
  wrapShare: number;
  wrapMinCount: number;
  maxEntries: number;
  framedViewMinWidth: number;
  framedViewMinHeight: number;
  viewZoneMinHeight: number;
  viewZoneMinShare: number;
  emptyColumnMinShare: number;
  emptyColumnMinGap: number;
  titleMaxWords: number;
  mediaSelector: string;
  pictureSelector: string;
  pictureMinSide: number;
  pictureMinShare: number;
  controlSelector: string;
  overlaySelector: string;
}

// The arguments of inspectComposition: the thresholds, the scope, and whether the empty zones are looked for.
export interface InspectCompositionOptions extends CompositionOptions {
  scope?: CompositionScope;
  emptyZones: boolean;
  // Whether the views are read for views-alike, which is judged on the page pass at a desktop width only.
  viewsAlike: boolean;
  // Whether the shapes of the first screen are read, for first-screen-view: on the page pass, at the widths that judge it.
  firstScreenShapes: boolean;
}

export const COMPOSITION_OPTIONS: CompositionOptions = {
  cell: EMPTY_ZONE_CELL,
  minHeight: EMPTY_ZONE_MIN_HEIGHT,
  minShare: EMPTY_ZONE_MIN_SHARE,
  viewMinRadius: VIEW_MIN_RADIUS,
  viewMinTexts: VIEW_MIN_TEXTS,
  labelMaxWords: LABEL_MAX_WORDS,
  wrapShare: VIEW_WRAP_SHARE,
  wrapMinCount: VIEW_WRAP_MIN_COUNT,
  maxEntries: COMPOSITION_MAX_ENTRIES,
  framedViewMinWidth: FRAMED_VIEW_MIN_WIDTH,
  framedViewMinHeight: FRAMED_VIEW_MIN_HEIGHT,
  viewZoneMinHeight: VIEW_ZONE_MIN_HEIGHT,
  viewZoneMinShare: VIEW_ZONE_MIN_SHARE,
  emptyColumnMinShare: EMPTY_COLUMN_MIN_SHARE,
  emptyColumnMinGap: EMPTY_COLUMN_MIN_GAP,
  titleMaxWords: TITLE_MAX_WORDS,
  mediaSelector: MEDIA_SELECTOR,
  pictureSelector: PICTURE_SELECTOR,
  pictureMinSide: PICTURE_MIN_SIDE,
  pictureMinShare: PICTURE_MIN_SHARE,
  controlSelector: CONTROL_SELECTOR,
  overlaySelector: OVERLAY_SELECTOR,
};

// The largest empty zone of a section that has one: x and y are page coordinates, nearest is the content beside it.
export interface EmptyZone {
  section: number;
  width: number;
  height: number;
  x: number;
  y: number;
  nearest: string | null;
}

// The largest empty zone of a framed view that has one, with the section that holds the view.
export interface ViewZone {
  view: string;
  section: number | null;
  width: number;
  height: number;
  x: number;
  y: number;
  nearest: string | null;
}

// The empty column of a two-column row: its height is the gap to the content of the other column.
export interface ColumnZone {
  section: number | null;
  column: string;
  width: number;
  height: number;
  x: number;
  y: number;
  nearest: string;
}

// A view too narrow for its labels: labels are its short texts, wrapped those of them that wrap over two lines.
export interface CompressedViewByLabels {
  selector: string;
  section: number | null;
  labels: number;
  wrapped: number;
  examples: string[];
}

// A view too narrow for its title: a heading of at most TITLE_MAX_WORDS words, or the largest text of its top bar, that wraps.
export interface CompressedViewByTitle {
  selector: string;
  section: number | null;
  title: string;
}

export type CompressedView = CompressedViewByLabels | CompressedViewByTitle;

// A view of the page, as views-alike reads it: its label (as compressed-view labels a view), its section, and whether it
// holds a picture (see PICTURE_SELECTOR).
export interface ViewReading {
  selector: string;
  section: number | null;
  picture: boolean;
}

// A view or a picture of the first screen, with its box in pixels from the top of the page (see firstScreenViewFinding).
export interface ScreenShape {
  selector: string;
  section: number | null;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

// What inspectComposition reads in the page: one list per kind of finding, the views of the page (see ViewReading), and the
// shapes of the first screen (see ScreenShape).
export interface Composition {
  emptyZones: EmptyZone[];
  viewZones: ViewZone[];
  compressedViews: CompressedView[];
  columnZones: ColumnZone[];
  views: ViewReading[];
  shapes: ScreenShape[];
}

// A text of the page: its text node, and the element that holds it.
interface TextEntry {
  node: Text;
  parent: Element;
}

// A piece of the content of the page: its box, the name it has in a finding, and the element that holds it.
interface ContentItem {
  rect: DOMRect;
  name: string;
  element: Element;
}

// The options of emptiestZone: the height and the share a zone must reach, and whether the section is a framed view.
interface ZoneSearch {
  minHeight: number;
  minShare: number;
  isView: boolean;
}

// A piece of the content that a zone keeps off, clipped to the content box of the section.
interface Obstacle {
  left: number;
  right: number;
  top: number;
  bottom: number;
  name: string;
}

// A rectangle of free squares: its height and width in squares, its first column and its top row.
interface ZoneCandidate {
  height: number;
  width: number;
  first: number;
  top: number;
}

// The largest empty zone of a box, in page pixels, and the content nearest to it.
interface EmptiestZone {
  zone: { left: number; top: number; width: number; height: number };
  nearest: string | null;
}

// The end of the content of a column: its bottom edge, and the name of the content that ends there.
interface ColumnEnd {
  bottom: number;
  nearest: string;
}

// A column of a two-column row: its element, its box, and where its content ends.
interface RowColumn {
  element: Element;
  box: DOMRect;
  content: ColumnEnd | null;
}

// A title candidate: its text, and the text nodes that make it.
interface TitleCandidate {
  text: string;
  nodes: TextEntry[];
}

// The box of a zone reported in the page, for the overlap of two zones.
type PlacedZone = Pick<EmptyZone, 'x' | 'y' | 'width' | 'height'>;

// In the page: the composition findings of the scope (a --section value, or a CSS selector; the whole page by
// default). emptyZones tells whether to look for empty zones, and viewsAlike whether to read the views. Resolves
// { emptyZones: [{ section, width, height, x, y, nearest }], viewZones: [{ view, section, width, height, x, y, nearest }],
//   columnZones: [{ section, column, width, height, x, y, nearest }],
//   compressedViews: [{ selector, section, labels, wrapped, examples } or { selector, section, title }],
//   views: [{ selector, section, picture }],
//   shapes: [{ selector, section, left, top, right, bottom }] }:
// the largest empty zone of each section that has one (x and y are page coordinates), the largest one of each framed
// view that has one, the empty column of each two-column row that has one, the views too narrow (by their labels, or by
// their title), the views of the page with whether each holds a picture (none unless viewsAlike), and the shapes of the first
// screen (none unless firstScreenShapes).
export function inspectComposition({
  scope: scopeSpec = null,
  emptyZones,
  viewsAlike,
  firstScreenShapes,
  cell,
  minHeight,
  minShare,
  viewMinRadius,
  viewMinTexts,
  labelMaxWords,
  wrapShare,
  wrapMinCount,
  maxEntries,
  framedViewMinWidth,
  framedViewMinHeight,
  viewZoneMinHeight,
  viewZoneMinShare,
  emptyColumnMinShare,
  emptyColumnMinGap,
  titleMaxWords,
  mediaSelector,
  pictureSelector,
  pictureMinSide,
  pictureMinShare,
  controlSelector,
  overlaySelector,
}: InspectCompositionOptions): Composition {
  const probe = (window as ProbeWindow).__probe;
  if (!probe) throw new Error('window.__probe is not installed');
  const root = probe.scopeRoot(scopeSpec) ?? document.body;
  const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();
  const px = (value: string): number => parseFloat(value) || 0;
  const SKIPPED = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
  const visible = (element: Element): boolean =>
    element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const insideSvg = (element: Element): boolean =>
    element.closest('svg') !== null && element.closest('svg') !== element;
  const found: Composition = {
    emptyZones: [],
    viewZones: [],
    compressedViews: [],
    columnZones: [],
    views: [],
    shapes: [],
  };

  // The visible texts of an element, and the boxes of the lines of a text, its spaces around left out.
  const range = document.createRange();
  const lineRects = (node: Text): DOMRect[] => {
    const text = node.textContent ?? '';
    const start = text.search(/\S/);
    if (start < 0) return [];
    range.setStart(node, start);
    range.setEnd(node, text.search(/\s*$/));
    return [...range.getClientRects()].filter(
      (rect) => rect.width >= 1 && rect.height >= 1,
    );
  };
  const textsOf = (element: Element): TextEntry[] => {
    const texts: TextEntry[] = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (
      let node = walker.nextNode();
      node instanceof Text;
      node = walker.nextNode()
    ) {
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
    return texts;
  };

  // ----- The content of the page: its texts line by line, its media and controls, and the elements with a
  // background image or gradient (a decorative field counts as content), each with the name it has in a finding.
  // Read on the whole page, once: a decoration may be drawn under a section by an element outside it.
  let content: ContentItem[] | null = null;
  const pageContent = (): ContentItem[] => {
    if (content) return content;
    content = [];
    for (const { node, parent } of textsOf(document.body)) {
      const name = '"' + clean(node.textContent ?? '').slice(0, 40) + '"';
      for (const rect of lineRects(node))
        content.push({ rect, name, element: parent });
    }
    for (const element of document.body.querySelectorAll('*')) {
      if (SKIPPED.has(element.tagName) || insideSvg(element)) continue;
      const decorated = getComputedStyle(element).backgroundImage !== 'none';
      if (
        !decorated &&
        !element.matches(mediaSelector + ', ' + controlSelector)
      )
        continue;
      if (!visible(element)) continue;
      const text = clean(
        element instanceof HTMLElement ? element.innerText : '',
      ).slice(0, 40);
      const name = text ? '"' + text + '"' : probe.describe(element);
      for (const rect of element.getClientRects())
        if (rect.width > 0 && rect.height > 0)
          content.push({ rect, name, element });
    }
    return content;
  };

  // ----- The largest empty zone of an element (a section, or a framed view), in its content box. The content that
  // contains the element (its own background, its ancestors') is not content of it.
  const emptiestZone = (
    section: Element,
    { minHeight, minShare, isView }: ZoneSearch,
  ): EmptiestZone | null => {
    const box = section.getBoundingClientRect();
    const style = getComputedStyle(section);
    const left = box.left + px(style.borderLeftWidth) + px(style.paddingLeft);
    const right =
      box.right - px(style.borderRightWidth) - px(style.paddingRight);
    const top = box.top + px(style.borderTopWidth) + px(style.paddingTop);
    const bottom =
      box.bottom - px(style.borderBottomWidth) - px(style.paddingBottom);
    const cols = Math.floor((right - left) / cell);
    const rows = Math.floor((bottom - top) / cell);
    if (cols <= 0 || rows <= 0) return null;
    // What is content, each with the name it has in a finding.
    const obstacles: Obstacle[] = [];
    for (const item of pageContent()) {
      const { rect } = item;
      if (isView && item.element.contains(section)) continue;
      if (
        rect.right <= left ||
        rect.left >= right ||
        rect.bottom <= top ||
        rect.top >= bottom
      )
        continue;
      obstacles.push({
        left: Math.max(rect.left, left),
        right: Math.min(rect.right, right),
        top: Math.max(rect.top, top),
        bottom: Math.min(rect.bottom, bottom),
        name: item.name,
      });
    }
    const blocked = new Uint8Array(cols * rows);
    for (const obstacle of obstacles) {
      const first = Math.max(0, Math.floor((obstacle.left - left) / cell));
      const last = Math.min(
        cols - 1,
        Math.ceil((obstacle.right - left) / cell) - 1,
      );
      const above = Math.max(0, Math.floor((obstacle.top - top) / cell));
      const below = Math.min(
        rows - 1,
        Math.ceil((obstacle.bottom - top) / cell) - 1,
      );
      for (let row = above; row <= below; row++)
        for (let col = first; col <= last; col++) blocked[row * cols + col] = 1;
    }
    // The largest rectangle of free squares taller than minHeight: the histogram of free squares above each row.
    const minRows = Math.floor(minHeight / cell) + 1;
    const heights = new Int32Array(cols);
    let best: ZoneCandidate | null = null;
    const consider = (
      current: ZoneCandidate | null,
      height: number,
      first: number,
      width: number,
      bottomRow: number,
    ): ZoneCandidate | null => {
      if (height < minRows || width === 0) return current;
      if (current === null || height * width > current.height * current.width)
        return { height, width, first, top: bottomRow - height + 1 };
      return current;
    };
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++)
        heights[col] = blocked[row * cols + col] ? 0 : heights[col] + 1;
      const stack: { height: number; start: number }[] = [];
      for (let col = 0; col <= cols; col++) {
        const height = col === cols ? 0 : heights[col];
        let start = col;
        let tip = stack.at(-1);
        while (tip !== undefined && tip.height >= height) {
          stack.pop();
          best = consider(best, tip.height, tip.start, col - tip.start, row);
          start = tip.start;
          tip = stack.at(-1);
        }
        stack.push({ height, start });
      }
    }
    if (best === null) return null;
    const zone = {
      left: left + best.first * cell,
      top: top + best.top * cell,
      width: best.width * cell,
      height: best.height * cell,
    };
    if (zone.width * zone.height <= minShare * (right - left) * (bottom - top))
      return null;
    // The content nearest to the zone.
    let nearest: string | null = null;
    let distance = Infinity;
    for (const obstacle of obstacles) {
      const across = Math.max(
        0,
        obstacle.left - (zone.left + zone.width),
        zone.left - obstacle.right,
      );
      const down = Math.max(
        0,
        obstacle.top - (zone.top + zone.height),
        zone.top - obstacle.bottom,
      );
      if (Math.hypot(across, down) < distance) {
        distance = Math.hypot(across, down);
        nearest = obstacle.name;
      }
    }
    return { zone, nearest };
  };
  if (emptyZones)
    for (const { index } of probe.sections(scopeSpec)) {
      if (found.emptyZones.length >= maxEntries) break;
      const section = probe.scopeRoot(index);
      if (!section || section.matches('header, footer, nav')) continue;
      const result = emptiestZone(section, {
        minHeight,
        minShare,
        isView: false,
      });
      if (!result) continue;
      found.emptyZones.push({
        section: index,
        width: Math.round(result.zone.width),
        height: Math.round(result.zone.height),
        x: Math.round(result.zone.left + scrollX),
        y: Math.round(result.zone.top + scrollY),
        nearest: result.nearest,
      });
    }

  // ----- A view whose labels wrap.
  const hasBorder = (style: CSSStyleDeclaration): boolean =>
    (['Top', 'Right', 'Bottom', 'Left'] as const).some(
      (side) =>
        px(style[`border${side}Width`]) > 0 &&
        style[`border${side}Style`] !== 'none' &&
        style[`border${side}Color`] !== 'rgba(0, 0, 0, 0)',
    );
  // A shadow that is painted: one layer with an offset, a blur or a spread, and a colour that is not transparent.
  const hasShadow = (style: CSSStyleDeclaration): boolean => {
    if (style.boxShadow === 'none') return false;
    return style.boxShadow.split(/,(?![^(]*\))/).some((layer) => {
      const colour = layer.match(/[a-z]+\([^)]*\)/)?.[0] ?? '';
      const transparent =
        /^rgba\(.*,\s*0\)$/.test(colour) || /\/\s*0(\.0+)?%?\)$/.test(colour);
      const lengths = layer.replace(colour, '').match(/-?\d*\.?\d+px/g) ?? [];
      return !transparent && lengths.some((length) => px(length) !== 0);
    });
  };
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
  // ----- The framed views: the largest empty zone of each, in its content box.
  const effectiveBackground = (element: Element): string | null => {
    for (let node = element.parentElement; node; node = node.parentElement) {
      const colour = getComputedStyle(node).backgroundColor;
      if (!/^rgba\(.*,\s*0\)$/.test(colour) && colour !== 'transparent')
        return colour;
    }
    return null;
  };
  const framedViews: Element[] = [];
  for (const element of root.querySelectorAll('*')) {
    if (SKIPPED.has(element.tagName) || insideSvg(element)) continue;
    if (element.closest('header, footer, nav')) continue;
    const style = getComputedStyle(element);
    const radius = style.borderTopLeftRadius;
    if (px(radius) < viewMinRadius || radius.endsWith('%')) continue;
    const box = element.getBoundingClientRect();
    if (box.width < framedViewMinWidth || box.height < framedViewMinHeight)
      continue;
    const ownBackground =
      style.backgroundImage !== 'none' ||
      (!/^rgba\(.*,\s*0\)$/.test(style.backgroundColor) &&
        style.backgroundColor !== 'transparent' &&
        style.backgroundColor !== effectiveBackground(element));
    if (!hasBorder(style) && !hasShadow(style) && !ownBackground) continue;
    if (!visible(element)) continue;
    framedViews.push(element);
  }
  if (emptyZones)
    for (const view of framedViews) {
      if (found.viewZones.length >= maxEntries) break;
      const result = emptiestZone(view, {
        minHeight: viewZoneMinHeight,
        minShare: viewZoneMinShare,
        isView: true,
      });
      if (!result) continue;
      found.viewZones.push({
        view: probe.describe(view),
        section: probe.sectionOf(view),
        width: Math.round(result.zone.width),
        height: Math.round(result.zone.height),
        x: Math.round(result.zone.left + scrollX),
        y: Math.round(result.zone.top + scrollY),
        nearest: result.nearest,
      });
    }

  // ----- A column of a two-column layout that ends well above the other one. A row is two boxes side by side in one
  // parent, with no third box beside them; the zone is the column's width, from the end of its content down to the end of
  // the other column's content. A column with no content at all is a spacer, not a column of the layout.
  if (emptyZones) {
    const contentEnd = (element: Element): ColumnEnd | null => {
      let end: ColumnEnd | null = null;
      for (const item of pageContent())
        if (
          element.contains(item.element) &&
          (end === null || item.rect.bottom > end.bottom)
        )
          end = { bottom: item.rect.bottom, nearest: item.name };
      return end;
    };
    const beside = (a: DOMRect, b: DOMRect): boolean =>
      (a.right <= b.left + 1 || b.right <= a.left + 1) &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >
        0.5 * Math.min(a.height, b.height);
    const overlapArea = (a: PlacedZone, b: PlacedZone): number =>
      Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
      Math.max(
        0,
        Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
      );
    const reported = [...found.emptyZones, ...found.viewZones];
    for (const parent of [root, ...root.querySelectorAll('*')]) {
      if (found.columnZones.length >= maxEntries) break;
      if (
        parent instanceof SVGElement ||
        SKIPPED.has(parent.tagName) ||
        parent.closest('header, footer, nav')
      )
        continue;
      const children = [...parent.children].filter((child) => {
        const box = child.getBoundingClientRect();
        // In the flow: an absolutely positioned overlay (a pin, a badge) is not a column of the layout.
        return (
          (!(child instanceof SVGElement) || child.tagName === 'svg') &&
          !SKIPPED.has(child.tagName) &&
          ['static', 'relative', 'sticky'].includes(
            getComputedStyle(child).position,
          ) &&
          box.width > 0 &&
          box.height > 0 &&
          visible(child)
        );
      });
      const boxes = children.map((child) => child.getBoundingClientRect());
      for (let i = 0; i < children.length; i++)
        for (let j = i + 1; j < children.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          if (!beside(a, b)) continue;
          // Exactly two boxes make the row: a third one beside either of them makes a row of more columns.
          const row = children.filter(
            (_, k) =>
              k === i || k === j || beside(boxes[k], a) || beside(boxes[k], b),
          );
          if (row.length !== 2) continue;
          const columns: RowColumn[] = [i, j].map((k) => ({
            element: children[k],
            box: boxes[k],
            content: contentEnd(children[k]),
          }));
          if (
            !columns.every(
              (column): column is RowColumn & { content: ColumnEnd } =>
                column.content !== null,
            )
          )
            continue;
          const rowHeight =
            Math.max(a.bottom, b.bottom) - Math.min(a.top, b.top);
          const limit = Math.max(
            emptyColumnMinShare * rowHeight,
            emptyColumnMinGap,
          );
          for (const [column, other] of [
            [columns[0], columns[1]],
            [columns[1], columns[0]],
          ]) {
            const gap = other.content.bottom - column.content.bottom;
            if (gap <= limit) continue;
            const zone = {
              section: probe.sectionOf(column.element),
              column: probe.describe(column.element),
              width: Math.round(column.box.width),
              height: Math.round(gap),
              x: Math.round(column.box.left + scrollX),
              y: Math.round(column.content.bottom + scrollY),
              nearest: column.content.nearest,
            };
            // The void of a zone already reported (of the section, or of a framed view) is not reported twice.
            const same = reported.some(
              (zoneReported) =>
                zoneReported.section === zone.section &&
                overlapArea(zone, zoneReported) >
                  0.5 * zone.width * zone.height,
            );
            if (!same && found.columnZones.length < maxEntries)
              found.columnZones.push(zone);
          }
        }
    }
  }

  // ----- The title of a framed view that wraps: a heading of the view, or the largest text of its top bar.
  const owns = (view: Element, element: Element): boolean =>
    framedViews.filter((other) => other.contains(element)).at(-1) === view;
  const titleCandidates = (view: Element): TitleCandidate[] => {
    const candidates: TitleCandidate[] = [];
    for (const heading of view.querySelectorAll(
      'h1, h2, h3, h4, h5, h6, [role="heading"]',
    ))
      if (owns(view, heading) && visible(heading)) {
        const nodes = textsOf(heading);
        if (nodes.length > 0)
          candidates.push({ text: clean(heading.textContent ?? ''), nodes });
      }
    const bar =
      view.querySelector('header, [role="toolbar"], [role="banner"]') ??
      view.firstElementChild;
    if (bar && owns(view, bar)) {
      let largest: TextEntry | null = null;
      for (const entry of textsOf(bar))
        if (
          largest === null ||
          px(getComputedStyle(entry.parent).fontSize) >
            px(getComputedStyle(largest.parent).fontSize)
        )
          largest = entry;
      if (largest)
        candidates.push({
          text: clean(largest.node.textContent ?? ''),
          nodes: [largest],
        });
    }
    return candidates;
  };
  for (const view of framedViews) {
    if (found.compressedViews.length >= maxEntries) break;
    const wrapping = titleCandidates(view).find(
      ({ text, nodes }) =>
        text.split(' ').length <= titleMaxWords &&
        countLines(nodes.flatMap(({ node }) => lineRects(node))) > 1,
    );
    if (wrapping)
      found.compressedViews.push({
        selector: probe.describe(view),
        section: probe.sectionOf(view),
        title: wrapping.text,
      });
  }

  // ----- A view: an element with a border or a shadow, a corner radius of at least viewMinRadius CSS pixels, visible, and at
  // least viewMinTexts texts. The texts it holds are returned; null for an element that is not a view.
  const viewTexts = (element: Element): TextEntry[] | null => {
    if (SKIPPED.has(element.tagName) || insideSvg(element)) return null;
    const style = getComputedStyle(element);
    const radius = style.borderTopLeftRadius;
    if (px(radius) < viewMinRadius || radius.endsWith('%')) return null;
    if (!hasBorder(style) && !hasShadow(style)) return null;
    if (!visible(element)) return null;
    const texts = textsOf(element);
    return texts.length < viewMinTexts ? null : texts;
  };
  const viewCandidates: { element: Element; texts: TextEntry[] }[] = [];
  for (const element of root.querySelectorAll('*')) {
    const texts = viewTexts(element);
    if (texts !== null) viewCandidates.push({ element, texts });
  }

  // ----- A view whose labels wrap.
  const reported: Element[] = [];
  for (const { element, texts } of viewCandidates) {
    if (found.compressedViews.length >= maxEntries) break;
    // A view inside a view that was reported is part of it.
    if (reported.some((view) => view.contains(element))) continue;
    const labels = texts.filter(
      ({ node }) =>
        clean(node.textContent ?? '').split(' ').length <= labelMaxWords,
    );
    const wrapped = labels.filter(
      ({ node }) => countLines(lineRects(node)) > 1,
    );
    if (
      labels.length === 0 ||
      (wrapped.length <= wrapShare * labels.length &&
        wrapped.length < wrapMinCount)
    )
      continue;
    reported.push(element);
    found.compressedViews.push({
      selector: probe.describe(element),
      section: probe.sectionOf(element),
      labels: labels.length,
      wrapped: wrapped.length,
      examples: wrapped
        .slice(0, 3)
        .map(({ node }) => clean(node.textContent ?? '')),
    });
  }

  // ----- The boxes that the views and the first screen read, in pixels from the top of the page. A picture is a visible element
  // of pictureSelector, or with a url() background image (a gradient is not one), that is not inside an svg, and an image that
  // failed to load is not one.
  type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;
  const area = (box: Box): number =>
    (box.right - box.left) * (box.bottom - box.top);
  // The part of a box inside another, or null when the two do not meet.
  const shared = (a: Box, b: Box): Box | null => {
    const left = Math.max(a.left, b.left);
    const right = Math.min(a.right, b.right);
    const top = Math.max(a.top, b.top);
    const bottom = Math.min(a.bottom, b.bottom);
    return right > left && bottom > top ? { left, top, right, bottom } : null;
  };
  // A url() background image on the element's own box, or on its ::before or ::after when that is generated and shown: a
  // pseudo-element with no content has no box. The names are literals: inspectComposition is serialised into the page, which
  // reads no constant of this module.
  const hasUrlBackground = (element: Element): boolean => {
    if (/url\(/.test(getComputedStyle(element).backgroundImage)) return true;
    return ['::before', '::after'].some((pseudo) => {
      const style = getComputedStyle(element, pseudo);
      return (
        style.content !== 'none' &&
        style.content !== 'normal' &&
        style.display !== 'none' &&
        /url\(/.test(style.backgroundImage)
      );
    });
  };
  const isPicture = (element: Element): boolean => {
    if (insideSvg(element) || !visible(element)) return false;
    if (!element.matches(pictureSelector) && !hasUrlBackground(element))
      return false;
    return !(
      element instanceof HTMLImageElement &&
      element.complete &&
      element.naturalWidth === 0
    );
  };
  // The views of a list that no other of them is inside.
  const outermost = (elements: Element[]): Element[] =>
    elements.filter(
      (element) =>
        !elements.some((other) => other !== element && other.contains(element)),
    );
  const viewElements = viewCandidates.map(({ element }) => element);

  // ----- The views of the page, for views-alike (see viewsAlikeFinding). The innermost views are counted, and a view that
  // holds another one is not: unless it holds a picture beside the views inside it, which makes it a picture view, counted
  // in their place. A picture is measured against the box of the view it is read in (picturesOf).
  if (viewsAlike) {
    const pictures = new Map<Element, Box[]>();
    // The boxes of the pictures inside a view, the view itself included: its pictures of at least pictureMinSide on both sides
    // of the part inside the view, covering at least pictureMinShare of the view's box.
    const picturesOf = (view: Element): Box[] => {
      const known = pictures.get(view);
      if (known) return known;
      const viewBox = view.getBoundingClientRect();
      // The box first, which is cheap, then the picture's visibility and style (isPicture).
      const boxes = [view, ...view.querySelectorAll('*')].flatMap(
        (element): Box[] => {
          const box = element.getBoundingClientRect();
          const part = shared(box, viewBox);
          if (part === null) return [];
          if (
            part.right - part.left < pictureMinSide ||
            part.bottom - part.top < pictureMinSide ||
            area(part) < pictureMinShare * area(viewBox)
          )
            return [];
          return isPicture(element) ? [box] : [];
        },
      );
      pictures.set(view, boxes);
      return boxes;
    };
    const innerViews = (view: Element): Element[] =>
      outermost(
        viewElements.filter((inner) => inner !== view && view.contains(inner)),
      );
    const readViews = (views: Element[]): void => {
      for (const view of views) {
        const inner = innerViews(view);
        const boxes = picturesOf(view);
        // A picture beside the views inside the view: it meets none of them. A picture behind one of them does not count.
        const beside = boxes.some((box) =>
          inner.every(
            (other) => shared(box, other.getBoundingClientRect()) === null,
          ),
        );
        if (inner.length === 0 || beside) {
          found.views.push({
            selector: probe.describe(view),
            section: probe.sectionOf(view),
            picture: boxes.length > 0,
          });
        } else {
          readViews(inner);
        }
      }
    };
    readViews(outermost(viewElements));
  }

  // ----- The shapes of the first screen, for first-screen-view (see firstScreenViewFinding): the outermost views of the page and
  // its pictures of at least pictureMinSide on both sides, each with its box, of those that meet the first screen, from the top
  // of the page to the bottom of the viewport. A candidate is read cheap first: its box against the screen and its size, then
  // whether it is a picture (its visibility and style), then whether the page declares it decorative, then whether it is an
  // overlay. A view is one whatever its ARIA.
  if (firstScreenShapes) {
    // A box meets the first screen when it begins above the bottom of the viewport and ends below the top of the page.
    const meetsScreen = (box: DOMRect): boolean =>
      box.top + window.scrollY < window.innerHeight &&
      box.bottom + window.scrollY > 0;
    // An overlay is what lies over the page, not what the page shows: a dialog, an element that assistive technology takes for
    // a modal one, or an element inside a position: fixed one.
    const isOverlay = (element: Element): boolean => {
      if (element.closest(overlaySelector) !== null) return true;
      for (let node: Element | null = element; node; node = node.parentElement)
        if (getComputedStyle(node).position === 'fixed') return true;
      return false;
    };
    const viewShapes = outermost(viewElements).filter(
      (element) =>
        meetsScreen(element.getBoundingClientRect()) && !isOverlay(element),
    );
    const pictureShapes = [...root.querySelectorAll('*')].filter((element) => {
      const box = element.getBoundingClientRect();
      if (
        !meetsScreen(box) ||
        box.width < pictureMinSide ||
        box.height < pictureMinSide
      )
        return false;
      return (
        isPicture(element) &&
        !probe.declaredDecorative(element) &&
        !isOverlay(element)
      );
    });
    found.shapes = [...viewShapes, ...pictureShapes].map((element) => {
      const box = element.getBoundingClientRect();
      return {
        selector: probe.describe(element),
        section: probe.sectionOf(element),
        left: box.left + window.scrollX,
        top: box.top + window.scrollY,
        right: box.right + window.scrollX,
        bottom: box.bottom + window.scrollY,
      };
    });
  }

  return found;
}

// The findings of what inspectComposition read: WARN empty-zone and WARN compressed-view.
export function compositionFindings(
  composition?: Partial<Composition> | null,
): Finding[] {
  const findings: Finding[] = [];
  for (const zone of composition?.emptyZones ?? [])
    findings.push(
      createFinding(
        'WARN',
        'empty-zone',
        'section ' + zone.section,
        'empty zone ' +
          zone.width +
          'x' +
          zone.height +
          ' at ' +
          zone.x +
          ',' +
          zone.y +
          ' beside ' +
          zone.nearest,
      ),
    );
  for (const zone of composition?.viewZones ?? [])
    findings.push(
      createFinding(
        'WARN',
        'empty-zone',
        zone.section ? 'section ' + zone.section : zone.view,
        'empty zone ' +
          zone.width +
          'x' +
          zone.height +
          ' inside ' +
          zone.view +
          (zone.section ? ' (section ' + zone.section + ')' : '') +
          ' at ' +
          zone.x +
          ',' +
          zone.y +
          ' beside ' +
          zone.nearest,
      ),
    );
  for (const zone of composition?.columnZones ?? [])
    findings.push(
      createFinding(
        'WARN',
        'empty-zone',
        zone.section ? 'section ' + zone.section : zone.column,
        'empty zone ' +
          zone.width +
          'x' +
          zone.height +
          ' at ' +
          zone.x +
          ',' +
          zone.y +
          ' beside ' +
          zone.nearest +
          ': the other column of its two-column row ends ' +
          zone.height +
          'px lower',
      ),
    );
  for (const view of composition?.compressedViews ?? [])
    findings.push(
      createFinding(
        'WARN',
        'compressed-view',
        view.selector + (view.section ? ' (section ' + view.section + ')' : ''),
        'title' in view
          ? 'view ' +
              view.selector +
              ' is too narrow: its title wraps ("' +
              view.title +
              '")'
          : 'view ' +
              view.selector +
              ' is too narrow: ' +
              view.wrapped +
              ' of ' +
              view.labels +
              ' labels wrap (' +
              view.examples.map((text) => '"' + text + '"').join(', ') +
              ')',
      ),
    );
  return findings;
}
