import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { attach, type Attachment } from '../attach.js';
import { defineMotion } from '../define-motion.js';
import { driversModule } from '../feature-loader.js';

// The scroll trigger with neither native timeline, bound through `attach` while the drivers entry is cold: nothing in this file loads the
// entry before the attach of the test, so the first scroll binds the trigger with the measure alone (spec §7.2, S2).
defineMotion('scroll-parallax-cold', { keyframes: [{ y: 48 }, { y: -48 }] });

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
  vi.unstubAllGlobals();
  window.scrollTo(0, 0);
});

it('parallax over cover, bound through attach with neither native timeline: the translate follows the scroll at five positions, within 1 px', async () => {
  vi.stubGlobal('ViewTimeline', undefined);
  vi.stubGlobal('ScrollTimeline', undefined);
  expect(driversModule()).toBeUndefined();
  const stage = document.createElement('div');
  stage.style.position = 'relative';
  stage.style.height = '4000px';
  page.append(stage);
  const el = document.createElement('article');
  Object.assign(el.style, {
    position: 'absolute',
    top: '1000px',
    left: '0',
    width: '100px',
    height: '200px',
  });
  stage.append(el);
  const view = document.documentElement.clientHeight;
  const top = el.getBoundingClientRect().top + window.scrollY;
  const translateY = (): number => {
    const text = getComputedStyle(el).translate.trim();
    return text === 'none' ? 0 : Number.parseFloat(text.split(/\s+/)[1] ?? '0');
  };
  const expectedAt = (y: number): number =>
    48 - 96 * Math.min(1, Math.max(0, (view - (top - y)) / (view + 200)));
  attachments.push(
    attach(el, { scroll: { motion: 'scroll-parallax-cold', range: 'cover' } }),
  );
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  const from = top - view + 20;
  const to = top + 190;
  for (let k = 0; k < 5; k++) {
    const y = Math.round(from + ((to - from) * k) / 4);
    window.scrollTo(0, y);
    // The measure is read once per frame: two frames let the read land after the scroll event.
    await frames(2);
    expect(Math.abs(translateY() - expectedAt(y))).toBeLessThanOrEqual(1);
  }
});
