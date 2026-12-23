// The checks a look runs on the page once a capture is taken, and the sections of the page. The functions
// named in*, scan* and list* run in the browser (page.evaluate): each is self-contained, since it is
// serialised and sent to the page. The Node side (runPageChecks, saveSections) decides what is a failure.
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { createFinding, type Finding } from './finding';
import {
  MAX_TARGETS,
  measurePixelContrast,
  MIN_TEXT_SIZE,
  type PixelTargetWindow,
} from './pixel-contrast';
import { timed } from './timing';

// The WCAG contrast a text needs: 4.5:1, or 3:1 when it is large (24px, or 18.66px and bold).
export const CONTRAST_NORMAL = 4.5;
export const CONTRAST_LARGE = 3;
// A header taller than this many times its single-line height has wrapped.
export const HEADER_WRAP_RATIO = 1.5;
// A card is a box of at least this corner radius and this size (in CSS pixels): a dot or a thumb is not one.
export const CARD_MIN_RADIUS = 8;
export const CARD_MIN_SIZE = 32;
// A background darker than this relative luminance is pure black, and the surface behind it is not near-black when
// it is brighter by more than the difference.
export const BLACK_LUMINANCE = 0.005;
export const SURFACE_LUMINANCE_DIFF = 0.02;
// Failures of one kind that a capture lists; the rest is counted.
const MAX_LISTED = 6;
export const SECTIONS_DIR = 'sections';
// Where the findings of the page checks are placed: the page as a whole.
const PAGE_WHERE = 'page';

// The top-level header, section and footer elements of the page: those that have no such ancestor.
export const TOP_LEVEL_SELECTOR = 'header, section, footer';

/** An element that sticks out of the viewport, and by how many pixels. */
export interface OverflowOffender {
  readonly selector: string;
  readonly overshoot: number;
}

/** The width of the document against the viewport, and the three elements that stick out the most. */
export interface OverflowInspection {
  readonly scrollWidth: number;
  readonly clientWidth: number;
  readonly offenders: OverflowOffender[];
}

/** The first header of the page: its height, its one-line height, its rows of items, and its wrapped texts. */
export interface HeaderInspection {
  readonly height: number;
  readonly singleLine: number;
  readonly rows: number;
  readonly wrapped: string[];
}

/** A text under its required contrast, with the colours it is measured on. */
export interface ContrastFailure {
  readonly selector: string;
  readonly text: string;
  readonly foreground: string;
  readonly background: string;
  readonly ratio: number;
  readonly required: number;
}

/** The result of scanContrast: the failing texts, and how many texts are measured on the pixels. */
export interface ContrastScan {
  readonly failures: ContrastFailure[];
  readonly pixelTargets: number;
}

/** The options of scanContrast: the ratios a text needs, and the scope and limits of the scan. */
export interface ContrastScanOptions {
  readonly normal: number;
  readonly large: number;
  readonly scope?: string | null;
  readonly maxTargets: number;
  readonly minTextSize: number;
}

/** A top-level section of the page: its index among all the matches, its tag and its id. */
export interface SectionInfo {
  readonly index: number;
  readonly tag: string;
  readonly id: string;
}

/** The thresholds of inspectBlackCards. */
export interface BlackCardOptions {
  readonly minRadius: number;
  readonly minSize: number;
  readonly blackLuminance: number;
  readonly luminanceDiff: number;
}

/** A card with a pure black background on a lighter surface, with how many like it there are. */
export interface BlackCard {
  readonly selector: string;
  readonly text: string;
  readonly surface: string;
  readonly count: number;
}

/** What runContrastChecks reads: the page, or a region of it. */
export interface ContrastChecksOptions {
  /** A CSS selector of the region whose texts are read; null for the whole page. */
  readonly scope?: string | null;
}

/** The options of runPageChecks: a scope (a CSS selector) and whether the page is in the dark scheme. */
export interface PageChecksOptions {
  readonly scope?: string | null;
  readonly dark?: boolean;
}

/** What runPageChecks resolves: the FAIL findings and the WARN findings. */
export interface PageChecksResult {
  readonly failures: Finding[];
  readonly warnings: Finding[];
}

/** A finding and the label of the capture it comes from. */
export interface LabelledFinding {
  readonly label: string;
  readonly finding: Finding;
}

// In the page: how far the document is wider than the viewport, and the elements that stick out.
export function inspectOverflow(): OverflowInspection {
  const root = document.documentElement;
  const width = root.clientWidth;
  const describe = (element: Element): string => {
    const id = element.id ? '#' + element.id : '';
    const classes = [...element.classList]
      .slice(0, 2)
      .map((name) => '.' + name);
    return element.tagName.toLowerCase() + id + classes.join('');
  };
  const clipped = (element: Element): boolean => {
    for (
      let parent: Element | null = element.parentElement;
      parent && parent !== root;
      parent = parent.parentElement
    ) {
      const { overflowX, position } = getComputedStyle(parent);
      if (overflowX !== 'visible') return true;
      if (position === 'fixed') return true;
    }
    return false;
  };
  const offenders: OverflowOffender[] = [];
  for (const element of document.body.querySelectorAll('*')) {
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    const overshoot = Math.max(box.right - width, -box.left);
    if (overshoot <= 1) continue;
    if (getComputedStyle(element).position === 'fixed') continue;
    if (clipped(element)) continue;
    offenders.push({
      selector: describe(element),
      overshoot: Math.round(overshoot),
    });
  }
  offenders.sort((a, b) => b.overshoot - a.overshoot);
  return {
    scrollWidth: root.scrollWidth,
    clientWidth: width,
    offenders: offenders.slice(0, 3),
  };
}

// In the page: the first top-level header, its height, the height it has when no text wraps, the rows of its
// links and buttons, and the links and buttons whose own text wraps onto several lines.
export function inspectHeader(): HeaderInspection | null {
  const headers = [...document.querySelectorAll('header, [role="banner"]')];
  const header =
    headers.find(
      (element) => !element.closest('section, article, main, aside'),
    ) ?? headers[0];
  if (!header) return null;
  const inFlow = (element: Element): boolean => {
    for (
      let node: Element | null = element;
      node && node !== header;
      node = node.parentElement
    ) {
      const { position } = getComputedStyle(node);
      if (position === 'absolute' || position === 'fixed') return false;
    }
    return true;
  };
  const visible = (element: Element): boolean => {
    const box = element.getBoundingClientRect();
    return (
      box.width > 0 &&
      box.height > 0 &&
      element.checkVisibility({ checkVisibilityCSS: true }) &&
      inFlow(element)
    );
  };
  const items = [
    ...header.querySelectorAll('a, button, input, img, svg'),
  ].filter(visible);
  const boxes = items.map((element) => element.getBoundingClientRect());
  // Items whose centres are further apart than half the smallest item are on different rows.
  const smallest = boxes.length
    ? Math.min(...boxes.map((box) => box.height))
    : 0;
  const centres = boxes
    .map((box) => (box.top + box.bottom) / 2)
    .sort((x, y) => x - y);
  let rows = boxes.length ? 1 : 0;
  for (let index = 1; index < centres.length; index++)
    if (centres[index] - centres[index - 1] > smallest / 2) rows++;
  // A link or button whose text sits at more than one height wraps its text. Only its text nodes count:
  // the boxes of its other children (a touch target, a state layer) are not text.
  const range = document.createRange();
  const wraps = (element: Element): boolean => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!(node instanceof Text) || !node.textContent.trim()) continue;
      const parent = node.parentElement;
      if (!parent) continue;
      range.selectNodeContents(node);
      const tops = [...range.getClientRects()]
        .filter((rect) => rect.width > 0)
        .map((rect) => rect.top);
      const fontSize = parseFloat(getComputedStyle(parent).fontSize);
      if (
        tops.length > 1 &&
        Math.max(...tops) - Math.min(...tops) > fontSize / 2
      )
        return true;
    }
    return false;
  };
  const wrapped = items
    .filter(
      (element) =>
        element.matches('a, button') && (element.textContent ?? '').trim(),
    )
    .filter(wraps)
    .map((element) =>
      (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30),
    );
  const height = header.getBoundingClientRect().height;
  // The header with no text wrapping: what its height would be on one line.
  const style = document.createElement('style');
  style.textContent =
    'header *, [role="banner"] * { white-space: nowrap !important; }';
  document.head.append(style);
  const singleLine = header.getBoundingClientRect().height;
  style.remove();
  return { height, singleLine, rows, wrapped };
}

// In the page: scrolls through the document (or through the scope, a CSS selector) and checks the contrast of every
// visible text node against its effective background. Resolves { failures, pixelTargets }: the texts under their
// required ratio, and how many texts sit over a background that is not a flat colour (an image, a gradient, a
// shape, a blend, a blurred backdrop): the headings and the texts of at least minTextSize pixels among them, at
// most maxTargets, are kept in window.__pixelTargets for the pixel measure (pixel-contrast.ts). Leaves the page
// at its top.
export async function scanContrast({
  normal,
  large,
  scope = null,
  maxTargets,
  minTextSize,
}: ContrastScanOptions): Promise<ContrastScan> {
  const style = document.createElement('style');
  // elementsFromPoint skips pointer-events: none, which is what decorative backgrounds use.
  style.textContent =
    '*, *::before, *::after { pointer-events: auto !important; }';
  document.head.append(style);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no 2D canvas context');
  const colours = new Map<string, number[]>();
  // Any CSS colour (rgb, oklch, color-mix, ...) as [r, g, b, a], through a canvas pixel.
  const parse = (css: string): number[] => {
    const known = colours.get(css);
    if (known) return known;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = '#000';
    context.fillStyle = css;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    const colour = [r, g, b, a / 255];
    colours.set(css, colour);
    return colour;
  };
  const over = (top: number[], bottom: number[]): number[] => {
    const alpha = top[3] + bottom[3] * (1 - top[3]);
    if (alpha === 0) return [0, 0, 0, 0];
    return [0, 1, 2]
      .map(
        (i) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / alpha,
      )
      .concat(alpha);
  };
  const luminance = ([r, g, b]: readonly number[]): number => {
    const [lr, lg, lb] = [r, g, b].map((value) => {
      const channel = value / 255;
      return channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };
  const ratio = (a: readonly number[], b: readonly number[]): number => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  };
  const hex = ([r, g, b]: readonly number[]): string =>
    '#' +
    [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const describe = (element: Element): string => {
    const id = element.id ? '#' + element.id : '';
    const classes = [...element.classList]
      .slice(0, 2)
      .map((name) => '.' + name);
    return element.tagName.toLowerCase() + id + classes.join('');
  };
  const MEDIA = new Set(['IMG', 'VIDEO', 'CANVAS', 'PICTURE', 'IFRAME']);
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
  // The points of a long text that are sampled: along the middle of each of its first lines.
  const SAMPLE_FRACTIONS = [0.1, 0.3, 0.5, 0.7, 0.9];
  const MAX_SAMPLED_LINES = 8;
  // A layer whose colour behind the text is not its background colour: an image, a gradient, a media element, an
  // SVG shape, a blend mode or a blurred backdrop.
  const isUncertain = (element: Element, layer: CSSStyleDeclaration): boolean =>
    layer.backgroundImage !== 'none' ||
    MEDIA.has(element.tagName) ||
    (element.namespaceURI === SVG_NAMESPACE &&
      !['svg', 'g'].includes(element.tagName.toLowerCase()) &&
      layer.fill !== 'none') ||
    layer.mixBlendMode !== 'normal' ||
    (Boolean(layer.backdropFilter) && layer.backdropFilter !== 'none');
  const SKIPPED = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'TEMPLATE',
    'TITLE',
    'OPTION',
  ]);

  const failures: ContrastFailure[] = [];
  const pixelTargets = new Map<HTMLElement, { node: Text; fontSize: number }>();
  const seen = new Set<Text>();
  const root = scope ? document.querySelector(scope) : document.body;
  if (!root) return { failures, pixelTargets: 0 };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!(node instanceof Text)) continue;
    const parent = node.parentElement;
    if (!parent || !node.textContent.trim()) continue;
    if (SKIPPED.has(parent.tagName) || parent instanceof SVGElement) continue;
    nodes.push(node);
  }
  const height = window.innerHeight;
  const width = window.innerWidth;
  const range = document.createRange();
  const check = (node: Text): void => {
    const parent = node.parentElement;
    if (!parent) return;
    if (
      !parent.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    )
      return;
    range.selectNodeContents(node);
    const rect = range.getClientRects()[0];
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const list = document.elementsFromPoint(x, y);
    const start = list.indexOf(parent);
    // Covered by something else at this scroll position: left out.
    if (start < 0) return;
    const computed = getComputedStyle(parent);
    const fill =
      computed.getPropertyValue('-webkit-text-fill-color') || computed.color;
    const text = parse(fill).slice();
    for (
      let element: HTMLElement | null = parent;
      element;
      element = element.parentElement
    )
      text[3] *= Number(getComputedStyle(element).opacity);
    if (text[3] < 0.01) return;
    let image: Element | null = null;
    const layers: number[][] = [];
    for (const element of list.slice(start)) {
      const layer = getComputedStyle(element);
      if (isUncertain(element, layer)) {
        image = element;
        break;
      }
      const background = parse(layer.backgroundColor);
      if (background[3] > 0) {
        layers.push(background);
        if (background[3] >= 0.999) break;
      }
    }
    seen.add(node);
    const fontSize = parseFloat(computed.fontSize);
    const measured =
      parent.closest('h1, h2, h3, h4, h5, h6, [role="heading"]') ||
      fontSize >= minTextSize;
    // A heading or a large text can lie over a background that is not a flat colour on only a part of its lines
    // (the end of a line over a gradient): its lines are sampled along their length.
    if (!image && measured) {
      const lines = [...range.getClientRects()]
        .filter((line) => line.width >= 1 && line.height >= 1)
        .slice(0, MAX_SAMPLED_LINES);
      sampling: for (const line of lines)
        for (const fraction of SAMPLE_FRACTIONS) {
          const sampleX = line.left + line.width * fraction;
          const sampleY = line.top + line.height / 2;
          if (
            sampleX < 0 ||
            sampleX >= width ||
            sampleY < 0 ||
            sampleY >= height
          )
            continue;
          const stack = document.elementsFromPoint(sampleX, sampleY);
          const at = stack.indexOf(parent);
          if (at < 0) continue;
          for (const element of stack.slice(at)) {
            const layer = getComputedStyle(element);
            if (isUncertain(element, layer)) {
              image = element;
              break sampling;
            }
            if (parse(layer.backgroundColor)[3] >= 0.999) break;
          }
        }
    }
    if (image) {
      if (measured && !pixelTargets.has(parent))
        pixelTargets.set(parent, { node, fontSize });
      return;
    }
    let background = [255, 255, 255, 1];
    for (const layer of layers.reverse()) background = over(layer, background);
    const effective = over(text, background);
    const bold = parseInt(computed.fontWeight, 10) >= 700;
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && bold);
    const required = isLarge ? large : normal;
    const contrast = ratio(effective, background);
    if (contrast < required)
      failures.push({
        selector: describe(parent),
        text: node.textContent.trim().slice(0, 40),
        foreground: hex(effective),
        background: hex(background),
        ratio: Math.round(contrast * 100) / 100,
        required,
      });
  };

  const box = root.getBoundingClientRect();
  const first = scope ? Math.max(0, Math.floor(box.top + window.scrollY)) : 0;
  const total = scope
    ? Math.ceil(box.bottom + window.scrollY)
    : document.documentElement.scrollHeight;
  for (let top = first; top < total; top += height) {
    window.scrollTo({ top, behavior: 'instant' });
    await new Promise((resolve) =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => resolve(undefined)),
      ),
    );
    for (const node of nodes) if (!seen.has(node)) check(node);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  style.remove();
  const isHeading = (element: Element): number =>
    element.closest('h1, h2, h3, h4, h5, h6, [role="heading"]') ? 1 : 0;
  (window as PixelTargetWindow).__pixelTargets = [...pixelTargets]
    .sort(
      ([a, infoA], [b, infoB]) =>
        isHeading(b) - isHeading(a) || infoB.fontSize - infoA.fontSize,
    )
    .slice(0, maxTargets)
    .map(([element, { node }]) => ({ element, node }));
  return { failures, pixelTargets: pixelTargets.size };
}

// In the page: the top-level header, section and footer elements that have a size, with their index among all the matches.
export function listSections(selector: string): SectionInfo[] {
  return [...document.querySelectorAll(selector)].flatMap((element, index) => {
    if (element.parentElement?.closest(selector)) return [];
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return [];
    return [{ index, tag: element.tagName.toLowerCase(), id: element.id }];
  });
}

const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// The file name of the n-th section (1-based): NN-<id or tag>.png.
export function sectionFileName(
  number: number,
  { tag, id }: { tag: string; id: string },
): string {
  return String(number).padStart(2, '0') + '-' + (slug(id) || tag) + '.png';
}

// Writes each top-level section of the page as its own PNG in outDir/sections/. Resolves the paths of the
// files relative to outDir.
export async function saveSections(
  page: Page,
  outDir: string,
): Promise<string[]> {
  const directory = join(outDir, SECTIONS_DIR);
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  const sections = await page.evaluate(listSections, TOP_LEVEL_SELECTOR);
  const handles = await page.locator(TOP_LEVEL_SELECTOR).elementHandles();
  const names: string[] = [];
  for (const section of sections) {
    const handle = handles[section.index];
    const name = sectionFileName(names.length + 1, section);
    await handle.screenshot({ path: join(directory, name) });
    names.push(join(SECTIONS_DIR, name));
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  return names;
}

// In the page: the cards (a corner radius of at least minRadius, a size of at least minSize) whose background is an
// opaque pure black on a parent surface that is not near-black. Resolves [{ selector, text, surface, count }].
export function inspectBlackCards({
  minRadius,
  minSize,
  blackLuminance,
  luminanceDiff,
}: BlackCardOptions): BlackCard[] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no 2D canvas context');
  const parse = (css: string): number[] => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = '#000';
    context.fillStyle = css;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const luminance = ([r, g, b]: readonly number[]): number => {
    const [lr, lg, lb] = [r, g, b].map((value) => {
      const channel = value / 255;
      return channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };
  const CORNERS = [
    'borderTopLeftRadius',
    'borderTopRightRadius',
    'borderBottomLeftRadius',
    'borderBottomRightRadius',
  ] as const;
  const radiusOf = (style: CSSStyleDeclaration): number =>
    Math.max(...CORNERS.map((name) => parseFloat(style[name]) || 0));
  // The background behind an element: the first ancestor with an opaque colour (a translucent one is skipped).
  const surfaceOf = (element: Element): number[] | null => {
    for (let node = element.parentElement; node; node = node.parentElement) {
      const colour = parse(getComputedStyle(node).backgroundColor);
      if (colour[3] >= 1) return colour;
    }
    return null;
  };
  const describe = (element: Element): string => {
    const id = element.id ? '#' + element.id : '';
    const classes = [...element.classList]
      .slice(0, 2)
      .map((name) => '.' + name);
    return element.tagName.toLowerCase() + id + classes.join('');
  };
  const SKIPPED = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD']);
  const hex = ([r, g, b]: readonly number[]): string =>
    '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const grouped = new Map<string, BlackCard & { count: number }>();
  for (const element of document.body.querySelectorAll('*')) {
    if (SKIPPED.has(element.tagName)) continue;
    const style = getComputedStyle(element);
    if (style.backgroundImage !== 'none') continue;
    if (radiusOf(style) < minRadius) continue;
    const colour = parse(style.backgroundColor);
    if (colour[3] < 1 || luminance(colour) >= blackLuminance) continue;
    if (
      !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    )
      continue;
    const box = element.getBoundingClientRect();
    if (box.width < minSize || box.height < minSize) continue;
    const surface = surfaceOf(element);
    if (!surface || luminance(surface) - luminance(colour) <= luminanceDiff)
      continue;
    const selector = describe(element);
    const key = selector + '|' + hex(surface);
    const entry = grouped.get(key) ?? {
      selector,
      text: (element.textContent ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 30),
      surface: hex(surface),
      count: 0,
    };
    entry.count++;
    grouped.set(key, entry);
  }
  return [...grouped.values()];
}

const plural = (count: number, word: string): string =>
  count + ' ' + word + (count === 1 ? '' : 's');

/**
 * The contrast of the texts of the page, or of the scope (a CSS selector: the texts inside it only), read in the page as
 * it is: the texts under their ratio, then the texts over a background that is not a flat colour, measured on the pixels
 * behind them (pixel-contrast.ts). The findings are FAIL, and their place is the page.
 */
export async function runContrastChecks(
  page: Page,
  { scope = null }: ContrastChecksOptions = {},
): Promise<Finding[]> {
  const failures: Finding[] = [];
  const contrast = await timed('contrast scan', () =>
    page.evaluate(scanContrast, {
      normal: CONTRAST_NORMAL,
      large: CONTRAST_LARGE,
      scope,
      maxTargets: MAX_TARGETS,
      minTextSize: MIN_TEXT_SIZE,
    }),
  );
  const grouped = new Map<string, ContrastFailure & { count: number }>();
  for (const failure of contrast.failures) {
    const key =
      failure.selector + '|' + failure.foreground + '|' + failure.background;
    const entry = grouped.get(key) ?? { ...failure, count: 0 };
    entry.count++;
    grouped.set(key, entry);
  }
  const listed = [...grouped.values()].sort((a, b) => a.ratio - b.ratio);
  for (const failure of listed.slice(0, MAX_LISTED))
    failures.push(
      createFinding(
        'FAIL',
        'contrast',
        PAGE_WHERE,
        failure.ratio +
          ':1 (needs ' +
          failure.required +
          ') ' +
          failure.foreground +
          ' on ' +
          failure.background +
          ', "' +
          failure.text +
          '" in ' +
          failure.selector +
          (failure.count > 1 ? ' (+' + (failure.count - 1) + ' like it)' : ''),
      ),
    );
  if (listed.length > MAX_LISTED)
    failures.push(
      createFinding(
        'FAIL',
        'contrast',
        PAGE_WHERE,
        listed.length - MAX_LISTED + ' more low-contrast elements',
      ),
    );
  // The headings and the large texts over an image, a gradient or any background that is not a flat colour.
  const pixels = await timed('pixel contrast', () =>
    measurePixelContrast(page, {
      normal: CONTRAST_NORMAL,
      large: CONTRAST_LARGE,
    }),
  );
  for (const failure of pixels.slice(0, MAX_LISTED))
    failures.push(
      createFinding(
        'FAIL',
        'pixel-contrast',
        PAGE_WHERE,
        failure.ratio +
          ':1 (needs ' +
          failure.required +
          ') ' +
          failure.colour +
          ' against the worst 10% of the pixels behind it (' +
          failure.pixel +
          '), "' +
          failure.text +
          '" in ' +
          failure.selector +
          (failure.count > 1 ? ' (+' + (failure.count - 1) + ' like it)' : ''),
      ),
    );
  if (pixels.length > MAX_LISTED)
    failures.push(
      createFinding(
        'FAIL',
        'pixel-contrast',
        PAGE_WHERE,
        pixels.length - MAX_LISTED + ' more texts over a background',
      ),
    );
  return failures;
}

// Runs the page checks for the page as it is and resolves { failures, warnings }: FAIL and WARN findings.
// With a scope (a CSS selector), only the contrast of the texts inside it is checked, with the page's overflow:
// the checks of a region that has just appeared (a tab panel, an opened disclosure).
// With dark (the page is in the dark scheme), the cards that are pure black on a lighter surface are warned about.
export async function runPageChecks(
  page: Page,
  { scope = null, dark = false }: PageChecksOptions = {},
): Promise<PageChecksResult> {
  const failures: Finding[] = [];
  const warnings: Finding[] = [];
  const overflow = await timed('overflow', () =>
    page.evaluate(inspectOverflow),
  );
  if (overflow.scrollWidth > overflow.clientWidth) {
    const widest = overflow.offenders
      .map((offender) => offender.selector + ' by ' + offender.overshoot + 'px')
      .join(', ');
    failures.push(
      createFinding(
        'FAIL',
        'overflow',
        PAGE_WHERE,
        'the page is ' +
          overflow.scrollWidth +
          'px wide in a ' +
          overflow.clientWidth +
          'px viewport' +
          (widest ? ' (' + widest + ')' : ''),
      ),
    );
  }
  const header = scope
    ? null
    : await timed('header', () => page.evaluate(inspectHeader));
  if (
    header &&
    (header.rows > 1 ||
      header.wrapped.length > 0 ||
      header.height > header.singleLine * HEADER_WRAP_RATIO)
  ) {
    const wrapped = header.wrapped.length
      ? '; text wraps in ' +
        header.wrapped.map((text) => '"' + text + '"').join(', ')
      : '';
    failures.push(
      createFinding(
        'FAIL',
        'header-wraps',
        PAGE_WHERE,
        'the header is ' +
          Math.round(header.height) +
          'px tall (' +
          Math.round(header.singleLine) +
          'px on one line), its items are on ' +
          plural(header.rows, 'row') +
          wrapped,
      ),
    );
  }
  failures.push(...(await runContrastChecks(page, { scope })));
  if (dark && !scope) {
    const cards = await timed('black cards', () =>
      page.evaluate(inspectBlackCards, {
        minRadius: CARD_MIN_RADIUS,
        minSize: CARD_MIN_SIZE,
        blackLuminance: BLACK_LUMINANCE,
        luminanceDiff: SURFACE_LUMINANCE_DIFF,
      }),
    );
    for (const card of cards.slice(0, MAX_LISTED))
      warnings.push(
        createFinding(
          'WARN',
          'pure-black-card',
          PAGE_WHERE,
          card.selector +
            ' has a pure black background (#000000) on ' +
            card.surface +
            (card.text ? ', "' + card.text + '"' : '') +
            (card.count > 1 ? ' (+' + (card.count - 1) + ' like it)' : '') +
            ': use a surface-container role of the theme',
        ),
      );
  }
  return { failures, warnings };
}

// One line per distinct finding, naming the captures where it shows: the finding with "(capture, capture)" after its
// message. Findings with the same kind and message are merged, and the first level is kept.
export function mergeFindings(found: readonly LabelledFinding[]): Finding[] {
  const merged = new Map<string, { finding: Finding; labels: string[] }>();
  for (const { label, finding } of found) {
    const key = finding.kind + '\n' + finding.message;
    const entry = merged.get(key) ?? { finding, labels: [] };
    entry.labels.push(label);
    merged.set(key, entry);
  }
  return [...merged.values()].map(({ finding, labels }) => ({
    level: finding.level,
    kind: finding.kind,
    message: finding.message + ' (' + labels.join(', ') + ')',
  }));
}
