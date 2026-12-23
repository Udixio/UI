import { describe, expect, it } from 'vitest';
import { defineTokens } from './tokens.js';
const milliseconds = (value: string) =>
  value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000;

it('exposes inherited initial curve values and accepts local overrides in both schemes', async () => {
  expect(
    getComputedStyle(document.documentElement)
      .getPropertyValue('--udx-motion-spring-fast-spatial-duration')
      .trim(),
  ).toBe('');
  expect(
    getComputedStyle(document.documentElement)
      .getPropertyValue('--udx-motion-duration-medium2')
      .trim(),
  ).toBe('');
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/motion.css';
  await new Promise<void>((resolve, reject) => {
    style.onload = () => resolve();
    style.onerror = () => reject(new Error('stylesheet failed'));
    document.head.append(style);
  });
  const element = document.createElement('div');
  document.body.append(element);
  try {
    for (const scheme of ['expressive', 'standard'] as const) {
      document.documentElement.dataset.motionScheme = scheme;
      const tokens = defineTokens({ scheme });
      const cssName = (name: string) =>
        name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      for (const [name, value] of Object.entries(tokens.duration)) {
        expect(
          milliseconds(
            getComputedStyle(element)
              .getPropertyValue(`--udx-motion-duration-${cssName(name)}`)
              .trim(),
          ),
        ).toBe(value);
      }
      for (const [name, value] of Object.entries(tokens.easing)) {
        expect(
          getComputedStyle(element)
            .getPropertyValue(`--udx-motion-easing-${cssName(name)}`)
            .trim(),
        ).toBe(value);
      }
      expect(
        getComputedStyle(element)
          .getPropertyValue('--udx-motion-spring-fast-spatial-duration')
          .trim(),
      ).toBe(
        `${tokens.spring.fast.spatial[CSS.supports('animation-timing-function', 'linear(0, 1)') ? 'linear' : 'fallback'].duration}ms`,
      );
      expect(
        milliseconds(
          getComputedStyle(element)
            .getPropertyValue('--udx-motion-duration-medium2')
            .trim(),
        ),
      ).toBe(tokens.duration.medium2);
      expect(
        getComputedStyle(element)
          .getPropertyValue('--udx-motion-easing-standard')
          .trim(),
      ).toBe(tokens.easing.standard);
      element.style.setProperty('--udx-motion-duration-medium2', '125ms');
      expect(
        milliseconds(
          getComputedStyle(element)
            .getPropertyValue('--udx-motion-duration-medium2')
            .trim(),
        ),
      ).toBe(125);
      element.style.removeProperty('--udx-motion-duration-medium2');
    }
  } finally {
    delete document.documentElement.dataset.motionScheme;
    element.remove();
    style.remove();
  }
});

it('runs a transition with the token duration scaled once', async () => {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/motion.css';
  await new Promise<void>((resolve, reject) => {
    style.onload = () => resolve();
    style.onerror = () => reject(new Error('stylesheet failed'));
    document.head.append(style);
  });
  const element = document.createElement('div');
  element.style.cssText =
    'opacity: 0; --udx-motion-scale: 0.5; transition-property: opacity; transition-duration: calc(var(--udx-motion-duration-medium2) * var(--udx-motion-scale)); transition-timing-function: var(--udx-motion-easing-standard)';
  document.body.append(element);
  try {
    expect(milliseconds(getComputedStyle(element).transitionDuration)).toBe(
      150,
    );
    const ended = new Promise<TransitionEvent>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('transition did not finish')),
        3000,
      );
      element.addEventListener(
        'transitionend',
        (event) => {
          clearTimeout(timer);
          resolve(event);
        },
        { once: true },
      );
    });
    element.style.opacity = '1';
    const event = await ended;
    expect(event.propertyName).toBe('opacity');
    expect(event.elapsedTime).toBeCloseTo(0.15, 2);
    expect(getComputedStyle(element).opacity).toBe('1');
  } finally {
    element.remove();
    style.remove();
  }
});

/** Every spring of the stylesheet, its generated imports left out: the text a page would load from `motion.css`. */
async function stylesheetText(): Promise<string> {
  const files = [
    '/motion-springs.generated.css',
    '/motion-curves.generated.css',
    '/motion.css',
  ];
  const texts = await Promise.all(
    files.map(async (file) => {
      const response = await fetch(file);
      if (!response.ok) throw new Error(`${file} did not load`);
      return response.text();
    }),
  );
  return texts.map((text) => text.replace(/^@import .*$/gm, '')).join('\n');
}

/** A document of its own, with `css` as its only stylesheet. */
function documentWith(css: string): HTMLIFrameElement {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write('<!doctype html><html><head></head><body></body></html>');
  doc.close();
  const style = doc.createElement('style');
  style.textContent = css;
  doc.head.append(style);
  return frame;
}

/** The computed value of a custom property on the root of a document. */
const valueOf = (frame: HTMLIFrameElement, name: string) =>
  frame
    .contentWindow!.getComputedStyle(frame.contentDocument!.documentElement)
    .getPropertyValue(name)
    .trim();

describe('without @property', () => {
  it('the tokens keep their :root values, and reduced motion still sets the scale to 0', async () => {
    const css = (await stylesheetText()).replace(
      /@property\s+[\w-]+\s*\{[^}]*\}/g,
      '',
    );
    expect(css).not.toMatch(/@property\s+--/);
    const frame = documentWith(css);
    try {
      expect(valueOf(frame, '--udx-motion-scale')).toBe('1');
      expect(valueOf(frame, '--udx-motion-distance-md')).toBe('24px');
      expect(valueOf(frame, '--udx-motion-stagger-max')).toBe('400ms');
      frame.contentDocument!.documentElement.dataset.motionPolicy = 'reduce';
      expect(valueOf(frame, '--udx-motion-scale')).toBe('0');
    } finally {
      frame.remove();
    }
  });
});
