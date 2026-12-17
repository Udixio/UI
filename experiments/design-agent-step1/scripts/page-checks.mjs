// The checks a look runs on the page once a capture is taken, and the sections of the page. The functions
// named in*, scan* and list* run in the browser (page.evaluate): each is self-contained, since it is
// serialised and sent to the page. The Node side (runPageChecks, saveSections) decides what is a failure.
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import {
  MAX_TARGETS,
  measurePixelContrast,
  MIN_TEXT_SIZE,
} from './pixel-contrast.mjs';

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
// Pause after each scroll step of the contrast scan, for the page to paint and to reveal what scrolls in.
const SCAN_PAUSE_MS = 80;
// Failures of one kind that a capture lists; the rest is counted.
const MAX_LISTED = 6;
export const SECTIONS_DIR = 'sections';

// The top-level header, section and footer elements of the page: those that have no such ancestor.
export const TOP_LEVEL_SELECTOR = 'header, section, footer';

// In the page: how far the document is wider than the viewport, and the elements that stick out.
export function inspectOverflow() {
  const root = document.documentElement;
  const width = root.clientWidth;
  const describe = (element) => {
    const id = element.id ? '#' + element.id : '';
    const classes = [...element.classList]
      .slice(0, 2)
      .map((name) => '.' + name);
    return element.tagName.toLowerCase() + id + classes.join('');
  };
  const clipped = (element) => {
    for (
      let parent = element.parentElement;
      parent && parent !== root;
      parent = parent.parentElement
    ) {
      const { overflowX, position } = getComputedStyle(parent);
      if (overflowX !== 'visible') return true;
      if (position === 'fixed') return true;
    }
    return false;
  };
  const offenders = [];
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
export function inspectHeader() {
  const headers = [...document.querySelectorAll('header, [role="banner"]')];
  const header =
    headers.find(
      (element) => !element.closest('section, article, main, aside'),
    ) ?? headers[0];
  if (!header) return null;
  const inFlow = (element) => {
    for (
      let node = element;
      node && node !== header;
      node = node.parentElement
    ) {
      const { position } = getComputedStyle(node);
      if (position === 'absolute' || position === 'fixed') return false;
    }
    return true;
  };
  const visible = (element) => {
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
  const wraps = (element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      range.selectNodeContents(node);
      const tops = [...range.getClientRects()]
        .filter((rect) => rect.width > 0)
        .map((rect) => rect.top);
      const fontSize = parseFloat(
        getComputedStyle(node.parentElement).fontSize,
      );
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
      (element) => element.matches('a, button') && element.textContent.trim(),
    )
    .filter(wraps)
    .map((element) =>
      element.textContent.trim().replace(/\s+/g, ' ').slice(0, 30),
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
// most maxTargets, are kept in window.__pixelTargets for the pixel measure (pixel-contrast.mjs). Leaves the page
// at its top.
export async function scanContrast({
  normal,
  large,
  pause,
  scope = null,
  maxTargets,
  minTextSize,
}) {
  const style = document.createElement('style');
  // elementsFromPoint skips pointer-events: none, which is what decorative backgrounds use.
  style.textContent =
    '*, *::before, *::after { pointer-events: auto !important; }';
  document.head.append(style);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const colours = new Map();
  // Any CSS colour (rgb, oklch, color-mix, ...) as [r, g, b, a], through a canvas pixel.
  const parse = (css) => {
    if (!colours.has(css)) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = '#000';
      context.fillStyle = css;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      colours.set(css, [r, g, b, a / 255]);
    }
    return colours.get(css);
  };
  const over = (top, bottom) => {
    const alpha = top[3] + bottom[3] * (1 - top[3]);
    if (alpha === 0) return [0, 0, 0, 0];
    return [0, 1, 2]
      .map(
        (i) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / alpha,
      )
      .concat(alpha);
  };
  const luminance = ([r, g, b]) => {
    const [lr, lg, lb] = [r, g, b].map((value) => {
      const channel = value / 255;
      return channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };
  const ratio = (a, b) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (high + 0.05) / (low + 0.05);
  };
  const hex = ([r, g, b]) =>
    '#' +
    [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const describe = (element) => {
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
  const isUncertain = (element, layer) =>
    layer.backgroundImage !== 'none' ||
    MEDIA.has(element.tagName) ||
    (element.namespaceURI === SVG_NAMESPACE &&
      !['svg', 'g'].includes(element.tagName.toLowerCase()) &&
      layer.fill !== 'none') ||
    layer.mixBlendMode !== 'normal' ||
    (layer.backdropFilter && layer.backdropFilter !== 'none');
  const SKIPPED = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'TEMPLATE',
    'TITLE',
    'OPTION',
  ]);

  const failures = [];
  const pixelTargets = new Map();
  const seen = new Set();
  const root = scope ? document.querySelector(scope) : document.body;
  if (!root) return { failures, pixelTargets: 0 };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || !node.textContent.trim()) continue;
    if (SKIPPED.has(parent.tagName) || parent instanceof SVGElement) continue;
    nodes.push(node);
  }
  const height = window.innerHeight;
  const width = window.innerWidth;
  const range = document.createRange();
  const check = (node) => {
    const parent = node.parentElement;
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
    for (let element = parent; element; element = element.parentElement)
      text[3] *= Number(getComputedStyle(element).opacity);
    if (text[3] < 0.01) return;
    let image = null;
    const layers = [];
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
    await new Promise((resolve) => setTimeout(resolve, pause));
    for (const node of nodes) if (!seen.has(node)) check(node);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  style.remove();
  const isHeading = (element) =>
    element.closest('h1, h2, h3, h4, h5, h6, [role="heading"]') ? 1 : 0;
  window.__pixelTargets = [...pixelTargets]
    .sort(
      ([a, infoA], [b, infoB]) =>
        isHeading(b) - isHeading(a) || infoB.fontSize - infoA.fontSize,
    )
    .slice(0, maxTargets)
    .map(([element, { node }]) => ({ element, node }));
  return { failures, pixelTargets: pixelTargets.size };
}

// In the page: the top-level header, section and footer elements that have a size, with their index among all the matches.
export function listSections(selector) {
  return [...document.querySelectorAll(selector)].flatMap((element, index) => {
    if (element.parentElement?.closest(selector)) return [];
    const box = element.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return [];
    return [{ index, tag: element.tagName.toLowerCase(), id: element.id }];
  });
}

const slug = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// The file name of the n-th section (1-based): NN-<id or tag>.png.
export function sectionFileName(number, { tag, id }) {
  return String(number).padStart(2, '0') + '-' + (slug(id) || tag) + '.png';
}

// Writes each top-level section of the page as its own PNG in outDir/sections/. Resolves the paths of the
// files relative to outDir.
export async function saveSections(page, outDir) {
  const directory = join(outDir, SECTIONS_DIR);
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  const sections = await page.evaluate(listSections, TOP_LEVEL_SELECTOR);
  const handles = await page.locator(TOP_LEVEL_SELECTOR).elementHandles();
  const names = [];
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
}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const parse = (css) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = '#000';
    context.fillStyle = css;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const luminance = ([r, g, b]) => {
    const [lr, lg, lb] = [r, g, b].map((value) => {
      const channel = value / 255;
      return channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };
  const radiusOf = (style) =>
    Math.max(
      ...[
        'borderTopLeftRadius',
        'borderTopRightRadius',
        'borderBottomLeftRadius',
        'borderBottomRightRadius',
      ].map((name) => parseFloat(style[name]) || 0),
    );
  // The background behind an element: the first ancestor with an opaque colour (a translucent one is skipped).
  const surfaceOf = (element) => {
    for (let node = element.parentElement; node; node = node.parentElement) {
      const colour = parse(getComputedStyle(node).backgroundColor);
      if (colour[3] >= 1) return colour;
    }
    return null;
  };
  const describe = (element) => {
    const id = element.id ? '#' + element.id : '';
    const classes = [...element.classList]
      .slice(0, 2)
      .map((name) => '.' + name);
    return element.tagName.toLowerCase() + id + classes.join('');
  };
  const SKIPPED = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD']);
  const hex = ([r, g, b]) =>
    '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const grouped = new Map();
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

const plural = (count, word) => count + ' ' + word + (count === 1 ? '' : 's');

// Runs the page checks for the page as it is and resolves { failures, warnings }: findings { kind, detail }.
// With a scope (a CSS selector), only the contrast of the texts inside it is checked, with the page's overflow:
// the checks of a region that has just appeared (a tab panel, an opened disclosure).
// With dark (the page is in the dark scheme), the cards that are pure black on a lighter surface are warned about.
export async function runPageChecks(page, { scope = null, dark = false } = {}) {
  const failures = [];
  const warnings = [];
  const overflow = await page.evaluate(inspectOverflow);
  if (overflow.scrollWidth > overflow.clientWidth) {
    const widest = overflow.offenders
      .map((offender) => offender.selector + ' by ' + offender.overshoot + 'px')
      .join(', ');
    failures.push({
      kind: 'overflow',
      detail:
        'the page is ' +
        overflow.scrollWidth +
        'px wide in a ' +
        overflow.clientWidth +
        'px viewport' +
        (widest ? ' (' + widest + ')' : ''),
    });
  }
  const header = scope ? null : await page.evaluate(inspectHeader);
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
    failures.push({
      kind: 'header wraps',
      detail:
        'the header is ' +
        Math.round(header.height) +
        'px tall (' +
        Math.round(header.singleLine) +
        'px on one line), its items are on ' +
        plural(header.rows, 'row') +
        wrapped,
    });
  }
  const contrast = await page.evaluate(scanContrast, {
    normal: CONTRAST_NORMAL,
    large: CONTRAST_LARGE,
    pause: SCAN_PAUSE_MS,
    scope,
    maxTargets: MAX_TARGETS,
    minTextSize: MIN_TEXT_SIZE,
  });
  const grouped = new Map();
  for (const failure of contrast.failures) {
    const key =
      failure.selector + '|' + failure.foreground + '|' + failure.background;
    const entry = grouped.get(key) ?? { ...failure, count: 0 };
    entry.count++;
    grouped.set(key, entry);
  }
  const listed = [...grouped.values()].sort((a, b) => a.ratio - b.ratio);
  for (const failure of listed.slice(0, MAX_LISTED))
    failures.push({
      kind: 'contrast',
      detail:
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
    });
  if (listed.length > MAX_LISTED)
    failures.push({
      kind: 'contrast',
      detail: listed.length - MAX_LISTED + ' more low-contrast elements',
    });
  // The headings and the large texts over an image, a gradient or any background that is not a flat colour.
  const pixels = await measurePixelContrast(page, {
    normal: CONTRAST_NORMAL,
    large: CONTRAST_LARGE,
  });
  for (const failure of pixels.slice(0, MAX_LISTED))
    failures.push({
      kind: 'pixel contrast',
      detail:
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
    });
  if (pixels.length > MAX_LISTED)
    failures.push({
      kind: 'pixel contrast',
      detail: pixels.length - MAX_LISTED + ' more texts over a background',
    });
  if (dark && !scope) {
    const cards = await page.evaluate(inspectBlackCards, {
      minRadius: CARD_MIN_RADIUS,
      minSize: CARD_MIN_SIZE,
      blackLuminance: BLACK_LUMINANCE,
      luminanceDiff: SURFACE_LUMINANCE_DIFF,
    });
    for (const card of cards.slice(0, MAX_LISTED))
      warnings.push({
        kind: 'pure black card',
        detail:
          card.selector +
          ' has a pure black background (#000000) on ' +
          card.surface +
          (card.text ? ', "' + card.text + '"' : '') +
          (card.count > 1 ? ' (+' + (card.count - 1) + ' like it)' : '') +
          ': use a surface-container role of the theme',
      });
  }
  return { failures, warnings };
}

// One line per distinct finding, naming the captures where it shows: "kind (capture, capture): detail".
// found is a list of { label, kind, detail }.
export function mergeFindings(found) {
  const merged = new Map();
  for (const { label, kind, detail } of found) {
    const key = kind + '\n' + detail;
    const entry = merged.get(key) ?? { kind, detail, labels: [] };
    entry.labels.push(label);
    merged.set(key, entry);
  }
  return [...merged.values()].map(
    ({ kind, detail, labels }) =>
      kind + ' (' + labels.join(', ') + '): ' + detail,
  );
}
