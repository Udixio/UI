import { afterEach, beforeEach, expect, it } from 'vitest';
import { attach, type Attachment } from '../attach.js';
import { defineMotion } from '../define-motion.js';
import { driversModule } from '../feature-loader.js';

// A scroll motion follows the scroll whenever it is attached, and wherever its element stands then: attached after the page has rendered
// (its timeline already active), and on an element in view when it is attached. A native timeline binds the animation over its range.
const HAS_VIEW_TIMELINE = 'ViewTimeline' in window;
const HAS_SCROLL_TIMELINE = 'ScrollTimeline' in window;

/** From 48 px to -48 px. */
defineMotion('scroll-late-parallax', { keyframes: [{ y: 48 }, { y: -48 }] });

let page: HTMLElement;
let attachments: Attachment[];

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function frames(count: number): Promise<void> {
  for (let i = 0; i < count; i++) await nextFrame();
}

async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let i = 0; i < cap && !done(); i++) await nextFrame();
  return done();
}

beforeEach(() => {
  page = document.createElement('div');
  document.body.append(page);
  attachments = [];
  window.scrollTo(0, 0);
});

afterEach(() => {
  for (const attachment of attachments) attachment.detach();
  page.remove();
  window.scrollTo(0, 0);
});

/** A subject of `height` px, `top` px down a stage of `stageHeight` px. */
function subject(
  stageHeight: number,
  top: number,
  height: number,
): HTMLElement {
  const stage = document.createElement('div');
  stage.style.position = 'relative';
  stage.style.height = `${stageHeight}px`;
  page.append(stage);
  const el = document.createElement('article');
  Object.assign(el.style, {
    position: 'absolute',
    top: `${top}px`,
    left: '0',
    width: '100px',
    height: `${height}px`,
  });
  stage.append(el);
  return el;
}

/** The translate of an element along y, in px: `none` is 0. */
function translateY(el: Element): number {
  const text = getComputedStyle(el).translate.trim();
  if (text === 'none') return 0;
  const [, y = '0'] = text.split(/\s+/);
  return Number.parseFloat(y);
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Scrolls to each position and checks the translate against the one expected there, within 1 px. */
async function expectFollows(
  el: Element,
  along: readonly number[],
  expectedAt: (y: number) => number,
): Promise<void> {
  for (const y of [...along, ...[...along].reverse()]) {
    window.scrollTo(0, y);
    await frames(2);
    expect({ y, translate: translateY(el) }).toEqual({
      y,
      translate: expect.closeTo(expectedAt(y), 0),
    });
  }
}

it.runIf(HAS_SCROLL_TIMELINE)(
  "a container's scroll attached after the first render, below the fold, follows the scroll over a range in px",
  async () => {
    const el = subject(4000, 1600, 200);
    // The page has rendered: the document's scroll timeline is active when the motion is attached.
    await frames(3);
    attachments.push(
      attach(el, {
        scroll: {
          motion: 'scroll-late-parallax',
          track: 'container',
          container: document.documentElement,
          range: ['352px', '892px'],
        },
      }),
    );
    expect(await until(() => driversModule() !== undefined)).toBe(true);
    await frames(2);
    const expectedAt = (y: number) => 48 - 96 * clamp01((y - 352) / 540);
    await expectFollows(el, [0, 352, 487, 622, 757, 892, 1200], expectedAt);
  },
);

for (const range of [
  'exit',
  ['exit 0%', 'exit 100%'],
  ['cover 55%', 'cover 100%'],
] as const) {
  it.runIf(HAS_VIEW_TIMELINE)(
    `an element in view when it is attached follows the scroll over its own view, range ${JSON.stringify(range)}`,
    async () => {
      const view = document.documentElement.clientHeight;
      const el = subject(4000, 100, 300);
      await frames(3);
      attachments.push(
        attach(el, { scroll: { motion: 'scroll-late-parallax', range } }),
      );
      expect(await until(() => driversModule() !== undefined)).toBe(true);
      await frames(2);
      // Exit runs from the element's top at the top of the view (scroll 100) to its bottom there (scroll 400); cover runs from its top at
      // the bottom of the view (scroll 100 - view) to scroll 400, and 55 % of it is where the second range starts.
      const [from, to] =
        typeof range === 'string' || range[0] === 'exit 0%'
          ? [100, 400]
          : [100 - view + 0.55 * (view + 300), 400];
      const expectedAt = (y: number) =>
        48 - 96 * clamp01((y - from) / (to - from));
      const along = [0, 50, 100, 175, 250, 325, 400, 600].map((y) =>
        Math.round(y),
      );
      await expectFollows(el, along, expectedAt);
    },
  );
}
