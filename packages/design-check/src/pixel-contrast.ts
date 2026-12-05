// The contrast of a text over an image, a gradient or a background the page checks cannot read, measured on the
// pixels: the text is hidden (its colour made transparent), its box is screenshotted, and the contrast of the text's
// colour is computed against the worst of the pixels behind it. scanContrast (page-checks.ts) lists the texts to
// measure in window.__pixelTargets; the functions named in* run in the page (page.evaluate), each self-contained.
import type { Page } from 'playwright-core';
import { timed } from './timing';

// The share of the pixels, from the worst contrast up, that decides the ratio: the contrast of the pixel that
// 10% of the pixels are worse than.
export const WORST_SHARE = 0.1;
// The most texts measured in one scan, the headings first.
export const MAX_TARGETS = 40;
// A text under this size, in CSS pixels, that is not a heading is not measured.
export const MIN_TEXT_SIZE = 16;
const HIDE_ATTRIBUTE = 'data-pixel-hide';
const HIDE_STYLE_ID = 'data-pixel-hide-style';

/** A text that scanContrast kept for the pixel measure: its element, and the text node that is measured. */
export interface PixelTarget {
  readonly element: HTMLElement;
  readonly node: Text;
}

/** The window once scanContrast has run: the texts the pixel measure checks, in window.__pixelTargets. */
export interface PixelTargetWindow extends Window {
  __pixelTargets?: PixelTarget[];
}

/** The attribute and the style that hide a text during its measure. */
export interface PixelHideIds {
  readonly attribute: string;
  readonly styleId: string;
}

/** The request of preparePixelTarget: the n-th target of the scan, and the hiding ids. */
export interface PixelTargetRequest extends PixelHideIds {
  readonly index: number;
}

/** A box in CSS pixels. */
export interface PixelClip {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A line of the text, relative to the clip it is in. */
export interface PixelRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** What preparePixelTarget resolves: the box to screenshot, the lines of the text in it, and what the Node side needs. */
export interface PixelTargetPreparation {
  readonly clip: PixelClip;
  readonly rects: PixelRect[];
  readonly colour: number[];
  readonly fontSize: number;
  readonly bold: boolean;
  readonly selector: string;
  readonly text: string;
}

/** The request of analysePixels: the screenshot, the box and lines of the text, its colour, and the share measured. */
export interface PixelAnalysisRequest {
  readonly dataUrl: string;
  readonly clip: PixelClip;
  readonly rects: PixelRect[];
  readonly colour: number[];
  readonly share: number;
}

/** The contrast analysePixels resolves: the ratio at the share, the pixel it is measured on, and how many pixels there are. */
export interface PixelAnalysis {
  readonly ratio: number;
  readonly pixel: string;
  readonly pixels: number;
}

/** A text whose pixels are under the ratio it needs. */
export interface PixelFailure {
  readonly ratio: number;
  readonly required: number;
  readonly text: string;
  readonly selector: string;
  readonly pixel: string;
  readonly colour: string;
  readonly count: number;
}

// In the page: scrolls the n-th target of the scan into the middle of the viewport, hides its text and resolves
// what the Node side needs to screenshot it, or null when the text cannot be measured (gone, covered by another
// element, off screen).
export async function preparePixelTarget({
  index,
  attribute,
  styleId,
}: PixelTargetRequest): Promise<PixelTargetPreparation | null> {
  const target = (window as PixelTargetWindow).__pixelTargets?.[index];
  if (!target || !target.element.isConnected) return null;
  const { element, node } = target;
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent =
      '[' +
      attribute +
      '], [' +
      attribute +
      '] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; }' +
      ' *, *::before, *::after { pointer-events: auto !important; }';
    document.head.append(style);
  }
  element.scrollIntoView({
    block: 'center',
    inline: 'center',
    behavior: 'instant',
  });
  const range = document.createRange();
  range.selectNodeContents(node);
  const rects = [...range.getClientRects()].filter(
    (rect) => rect.width >= 1 && rect.height >= 1,
  );
  if (rects.length === 0) return null;
  const first = rects[0];
  const stack = document.elementsFromPoint(
    first.left + first.width / 2,
    first.top + first.height / 2,
  );
  // Text under another element would be screenshotted with that element on it.
  if (stack[0] !== element && !element.contains(stack[0])) return null;
  const left = Math.max(
    0,
    Math.floor(Math.min(...rects.map((rect) => rect.left))),
  );
  const top = Math.max(
    0,
    Math.floor(Math.min(...rects.map((rect) => rect.top))),
  );
  const right = Math.min(
    window.innerWidth,
    Math.ceil(Math.max(...rects.map((rect) => rect.right))),
  );
  const bottom = Math.min(
    window.innerHeight,
    Math.ceil(Math.max(...rects.map((rect) => rect.bottom))),
  );
  if (right - left < 1 || bottom - top < 1) return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no 2D canvas context');
  const computed = getComputedStyle(element);
  context.fillStyle = '#000';
  context.fillStyle =
    computed.getPropertyValue('-webkit-text-fill-color') || computed.color;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
  let alpha = a / 255;
  for (let node: HTMLElement | null = element; node; node = node.parentElement)
    alpha *= Number(getComputedStyle(node).opacity);
  element.setAttribute(attribute, '');
  // Two frames, for the hidden text to be gone from the next screenshot.
  await new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)),
  );
  const describe = (el: Element): string => {
    const id = el.id ? '#' + el.id : '';
    const classes = [...el.classList].slice(0, 2).map((name) => '.' + name);
    return el.tagName.toLowerCase() + id + classes.join('');
  };
  return {
    clip: { x: left, y: top, width: right - left, height: bottom - top },
    rects: rects.map((rect) => ({
      left: Math.max(rect.left, left) - left,
      top: Math.max(rect.top, top) - top,
      right: Math.min(rect.right, right) - left,
      bottom: Math.min(rect.bottom, bottom) - top,
    })),
    colour: [r, g, b, alpha],
    fontSize: parseFloat(computed.fontSize),
    bold: parseInt(computed.fontWeight, 10) >= 700,
    selector: describe(element),
    text: node.textContent.trim().replace(/\s+/g, ' ').slice(0, 40),
  };
}

// In the page: puts the text back and removes the style of the measure.
export function finishPixelTargets({ attribute, styleId }: PixelHideIds): void {
  for (const element of document.querySelectorAll('[' + attribute + ']'))
    element.removeAttribute(attribute);
  document.getElementById(styleId)?.remove();
}

// In the page: the contrast of the text colour against the pixels of the screenshot that lie in the text's lines,
// at the given share of the pixels from the worst up. Resolves { ratio, pixel, pixels }.
export async function analysePixels({
  dataUrl,
  clip,
  rects,
  colour,
  share,
}: PixelAnalysisRequest): Promise<PixelAnalysis | null> {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no 2D canvas context');
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const scale = canvas.width / clip.width;
  const luminance = (r: number, g: number, b: number): number => {
    const [lr, lg, lb] = [r, g, b].map((value) => {
      const channel = value / 255;
      return channel <= 0.03928
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
  };
  const [tr, tg, tb, ta] = colour;
  const measured: { ratio: number; at: number }[] = [];
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const inside = rects.some(
        (rect) =>
          x + 0.5 >= rect.left * scale &&
          x + 0.5 <= rect.right * scale &&
          y + 0.5 >= rect.top * scale &&
          y + 0.5 <= rect.bottom * scale,
      );
      if (!inside) continue;
      const at = (y * canvas.width + x) * 4;
      const [pr, pg, pb] = [data[at], data[at + 1], data[at + 2]];
      const mix = (text: number, back: number) => text * ta + back * (1 - ta);
      const lt = luminance(mix(tr, pr), mix(tg, pg), mix(tb, pb));
      const lp = luminance(pr, pg, pb);
      const [high, low] = lt > lp ? [lt, lp] : [lp, lt];
      measured.push({ ratio: (high + 0.05) / (low + 0.05), at });
    }
  }
  if (measured.length === 0) return null;
  measured.sort((a, b) => a.ratio - b.ratio);
  const picked =
    measured[
      Math.min(measured.length - 1, Math.floor(measured.length * share))
    ];
  const hex = (at: number): string =>
    '#' +
    [data[at], data[at + 1], data[at + 2]]
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('');
  return {
    ratio: Math.round(picked.ratio * 100) / 100,
    pixel: hex(picked.at),
    pixels: measured.length,
  };
}

const toHex = ([r, g, b]: readonly number[]): string =>
  '#' +
  [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

// Measures the texts listed by the last scanContrast on the page. normal and large are the ratios a text needs.
// Resolves the failures [{ ratio, required, text, selector, pixel, colour, count }], the worst first.
export async function measurePixelContrast(
  page: Page,
  { normal, large }: { normal: number; large: number },
): Promise<PixelFailure[]> {
  const count = await page.evaluate(
    () => (window as PixelTargetWindow).__pixelTargets?.length ?? 0,
  );
  const failures = new Map<string, PixelFailure & { count: number }>();
  const ids: PixelHideIds = {
    attribute: HIDE_ATTRIBUTE,
    styleId: HIDE_STYLE_ID,
  };
  try {
    for (let index = 0; index < count; index++) {
      const target = await timed('pixel prepare', () =>
        page.evaluate(preparePixelTarget, { index, ...ids }),
      );
      if (!target) continue;
      const png = await timed('pixel screenshot', () =>
        page.screenshot({ clip: target.clip, type: 'png' }),
      );
      await page.evaluate(finishPixelTargets, ids);
      const result = await timed('pixel analyse', () =>
        page.evaluate(analysePixels, {
          dataUrl: 'data:image/png;base64,' + png.toString('base64'),
          clip: target.clip,
          rects: target.rects,
          colour: target.colour,
          share: WORST_SHARE,
        }),
      );
      if (!result) continue;
      const isLarge =
        target.fontSize >= 24 || (target.fontSize >= 18.66 && target.bold);
      const required = isLarge ? large : normal;
      if (result.ratio >= required) continue;
      const key =
        target.selector + '|' + result.pixel + '|' + target.colour.join();
      const entry = failures.get(key) ?? {
        ratio: result.ratio,
        required,
        text: target.text,
        selector: target.selector,
        pixel: result.pixel,
        colour: toHex(target.colour),
        count: 0,
      };
      entry.count++;
      failures.set(key, entry);
    }
  } finally {
    await page.evaluate(finishPixelTargets, ids);
  }
  return [...failures.values()].sort((a, b) => a.ratio - b.ratio);
}
