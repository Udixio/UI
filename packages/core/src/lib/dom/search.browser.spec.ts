import {
  authorHover,
  expectHoverPlays,
  refusalOf,
  reportsOf,
} from './testing/author-motion.js';
import { resolveWaapiTiming } from '@udixio/motion';
import { motionPolicy } from '@udixio/motion/policy';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createSearchResultsTransitionController,
  type SearchResultsTransitionController,
} from './search.js';
import {
  animationOf,
  autoSizeOf,
  finishMotions,
  freezeAt,
  keptFramesOf,
  motionsOf,
  propertiesWritten,
  writersOf,
} from './testing/animated-style.js';

/** The results surface with a 144 px listbox inside it, as the adapters render it. */
function mountResults(open: boolean, contentHeight = 144): HTMLElement {
  document.body.innerHTML = `
    <div id="results" ${open ? '' : 'hidden'}>
      <div id="content" style="height: ${contentHeight}px"></div>
    </div>`;
  return document.querySelector<HTMLElement>('#results')!;
}

const heightOf = (element: Element) =>
  parseFloat(getComputedStyle(element).height);
const opacityOf = (element: Element) =>
  parseFloat(getComputedStyle(element).opacity);

/** The duration in ms that a motion token plays with in this document (expressive scheme). */
const tokenDuration = (
  element: HTMLElement,
  timing: Parameters<typeof resolveWaapiTiming>[1],
) => resolveWaapiTiming(element, timing, 'expressive')!.duration;

/**
 * Reads while the element and its ancestors are rendered, then puts their rendering back: WebKit applies no animation to a box that
 * is not rendered, so a hidden surface is read shown.
 * @param element - The results element.
 * @param read - The reading, made while the element is rendered.
 * @returns What `read` returns.
 */
function readShown<T>(element: HTMLElement, read: () => T): T {
  const displays: [HTMLElement, string][] = [];
  for (
    let node: HTMLElement | null = element;
    node;
    node = node.parentElement
  ) {
    if (getComputedStyle(node).display !== 'none') continue;
    displays.push([node, node.style.display]);
    node.style.display = 'block';
  }
  try {
    return read();
  } finally {
    for (const [node, display] of displays) node.style.display = display;
  }
}

/**
 * The state keeps a frame on each property it names, and no motion runs (spec §6.3): each property has a writer, and nothing else is kept.
 * @param element - The results element.
 * @param properties - The properties the state keeps, sorted.
 */
function expectKeptOnly(element: HTMLElement, properties: string[]): void {
  expect(motionsOf(element)).toHaveLength(0);
  expect(propertiesWritten(keptFramesOf(element))).toEqual(properties);
  for (const property of properties)
    expect(writersOf(element, property).length).toBeGreaterThan(0);
}

/**
 * The height rests on `auto` (spec §6.3): no animation writes it, its inline value is one of `inline`, and the computed height is the
 * one `auto` gives, measured as spec §5.2 reads it. The element is shown.
 * @param element - The results element.
 * @param inline - The inline values the old assertion allowed: `['']` where it was `''`, `['', 'auto']` where it was `'auto'`.
 */
function expectAtRestOnAuto(element: HTMLElement, inline: string[]): void {
  expect(writersOf(element, 'height')).toHaveLength(0);
  expect(inline).toContain(element.style.height);
  expect(readShown(element, () => getComputedStyle(element).height)).toBe(
    readShown(element, () => autoSizeOf(element, 'height')),
  );
}

describe('search results transition controller in the browser', () => {
  let controller: SearchResultsTransitionController | undefined;

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('applies the closed state at mount: hidden, collapsed and transparent, without a motion', () => {
    const element = mountResults(false);
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    expectKeptOnly(element, ['height', 'opacity']);
    expect(element.style.getPropertyValue('height')).toBe('');
    expect(element.hidden).toBe(true);
    expect(readShown(element, () => getComputedStyle(element).height)).toBe(
      '0px',
    );
    expect(readShown(element, () => getComputedStyle(element).opacity)).toBe(
      '0',
    );
  });

  it('applies the open state at mount at the content height, without a motion', () => {
    const element = mountResults(true);
    controller = createSearchResultsTransitionController({
      element,
      open: true,
    });

    expectKeptOnly(element, ['opacity']);
    expectAtRestOnAuto(element, ['']);
    expect(element.hidden).toBe(false);
    expect(heightOf(element)).toBeCloseTo(144, 0);
    expect(opacityOf(element)).toBe(1);
  });

  it('opens on the default spatial spring for the height and the default effects spring for the opacity', () => {
    const element = mountResults(false);
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    controller.setOpen(true);

    expect(element.hidden).toBe(false);
    expect(
      animationOf(element, 'height').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(element, 'spring.default.spatial'));
    expect(
      animationOf(element, 'opacity').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(element, 'spring.default.effects'));
  });

  it('ends an opening at auto height, so the results grow with content added later', async () => {
    const element = mountResults(false);
    const cssAtMount = element.style.cssText;
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    controller.setOpen(true);
    await finishMotions(element);

    expectAtRestOnAuto(element, ['']);
    expect(element.style.cssText).toBe(cssAtMount);
    expectKeptOnly(element, ['opacity']);
    expect(heightOf(element)).toBeCloseTo(144, 0);
    expect(getComputedStyle(element).opacity).toBe('1');

    element.querySelector<HTMLElement>('#content')!.style.height = '288px';
    expect(heightOf(element)).toBeCloseTo(288, 0);
  });

  it('stays shown until the closing ends, then hides at zero height and zero opacity', async () => {
    const element = mountResults(true);
    controller = createSearchResultsTransitionController({
      element,
      open: true,
    });

    controller.setOpen(false);
    expect(element.hidden).toBe(false);
    await finishMotions(element);

    expect(element.hidden).toBe(true);
    expectKeptOnly(element, ['height', 'opacity']);
    expect(readShown(element, () => getComputedStyle(element).height)).toBe(
      '0px',
    );
    expect(readShown(element, () => getComputedStyle(element).opacity)).toBe(
      '0',
    );
  });

  it('closes its height on the default effects spring, which does not overshoot the zero height', () => {
    const element = mountResults(true);
    controller = createSearchResultsTransitionController({
      element,
      open: true,
    });

    controller.setOpen(false);

    expect(
      animationOf(element, 'height').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(element, 'spring.default.effects'));
  });

  it('opens and closes with no animation inside a subtree that is not rendered, and ends at the new state', () => {
    document.body.innerHTML = `
      <div style="display: none">
        <div id="results" hidden>
          <div id="content" style="height: 144px"></div>
        </div>
      </div>`;
    const element = document.querySelector<HTMLElement>('#results')!;
    const cssAtMount = element.style.cssText;
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    controller.setOpen(true);
    expectKeptOnly(element, ['opacity']);
    expect(element.hidden).toBe(false);
    expect(element.style.height).toBe('');
    expect(element.style.cssText).toBe(cssAtMount);
    expect(readShown(element, () => getComputedStyle(element).opacity)).toBe(
      '1',
    );

    controller.setOpen(false);
    expectKeptOnly(element, ['height', 'opacity']);
    expect(element.hidden).toBe(true);
    expect(readShown(element, () => getComputedStyle(element).height)).toBe(
      '0px',
    );
    expect(readShown(element, () => getComputedStyle(element).opacity)).toBe(
      '0',
    );
  });

  it('does not animate an open surface that is not rendered, so the animations of a page stay with the visible ones', () => {
    document.body.innerHTML = `
      <div style="display: none">
        <div id="results">
          <div id="content" style="height: 144px"></div>
        </div>
      </div>`;
    const element = document.querySelector<HTMLElement>('#results')!;
    controller = createSearchResultsTransitionController({
      element,
      open: true,
    });

    controller.setOpen(false);

    expectKeptOnly(element, ['height', 'opacity']);
    expect(element.hidden).toBe(true);
  });

  it('starts a closing from the height the surface shows', () => {
    const element = mountResults(true);
    controller = createSearchResultsTransitionController({
      element,
      open: true,
    });

    controller.setOpen(false);
    freezeAt(element, 0);

    expect(heightOf(element)).toBeCloseTo(144, 0);
  });

  it('carries an interrupted opening back to closed from the height it shows, without a jump', async () => {
    const element = mountResults(false);
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    controller.setOpen(true);
    // Early in the curve: the expressive spatial spring overshoots its target, so mid-way the surface can be taller than its content.
    freezeAt(element, 0.25);
    const shown = heightOf(element);
    expect(shown).toBeGreaterThan(1);
    expect(shown).toBeLessThan(144);

    controller.setOpen(false);
    freezeAt(element, 0);
    expect(Math.abs(heightOf(element) - shown)).toBeLessThanOrEqual(1);

    // The frozen closing is resumed before waiting for it, as a paused animation never finishes.
    for (const animation of motionsOf(element)) animation.play();
    await finishMotions(element);
    expect(element.hidden).toBe(true);
  });

  it('does not hide the surface when a reversal cancels a closing', async () => {
    const element = mountResults(true);
    const cssAtMount = element.style.cssText;
    controller = createSearchResultsTransitionController({
      element,
      open: true,
    });

    controller.setOpen(false);
    freezeAt(element, 0.5);
    controller.setOpen(true);
    await finishMotions(element);

    expect(element.hidden).toBe(false);
    expectAtRestOnAuto(element, ['']);
    expect(element.style.cssText).toBe(cssAtMount);
    expect(opacityOf(element)).toBe(1);
  });

  it('applies the new state at once when the extra reduced-motion switch is on', () => {
    const element = mountResults(false);
    controller = createSearchResultsTransitionController({
      element,
      open: false,
      reducedMotion: () => true,
    });

    controller.setOpen(true);
    expectKeptOnly(element, ['opacity']);
    expect(element.hidden).toBe(false);
    expectAtRestOnAuto(element, ['', 'auto']);
    expect(readShown(element, () => getComputedStyle(element).opacity)).toBe(
      '1',
    );

    controller.setOpen(false);
    expectKeptOnly(element, ['height', 'opacity']);
    expect(element.hidden).toBe(true);
    expect(readShown(element, () => getComputedStyle(element).height)).toBe(
      '0px',
    );
  });

  it('applies the new state at once under the document reduced policy', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    expect(motionPolicy.reduced).toBe(true);
    const element = mountResults(false);
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    controller.setOpen(true);

    expectKeptOnly(element, ['opacity']);
    expect(element.hidden).toBe(false);
  });

  it('takes the timing it is given for the height and keeps the effects spring for the opacity', () => {
    const element = mountResults(false);
    const timing = {
      duration: 'duration.medium2',
      easing: 'easing.standard',
    } as const;
    controller = createSearchResultsTransitionController({
      element,
      open: false,
      timing,
    });

    controller.setOpen(true);

    expect(
      animationOf(element, 'height').effect!.getComputedTiming().duration,
    ).toBe(resolveWaapiTiming(element, timing, 'expressive')!.duration);
    expect(
      animationOf(element, 'opacity').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(element, 'spring.default.effects'));
  });

  it('cancels its running change and restores the original inline styles on destroy', () => {
    const element = mountResults(false);
    element.style.height = '7px';
    element.style.opacity = '0.5';
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    controller.setOpen(true);
    freezeAt(element, 0.5);
    controller.destroy();
    controller = undefined;

    expect(element.getAnimations()).toHaveLength(0);
    expect(element.hidden).toBe(true);
    expect(element.style.height).toBe('7px');
    expect(element.style.opacity).toBe('0.5');
  });

  it('a state set at once and then animated shows the animated value', () => {
    const element = mountResults(false);
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    controller.setOpen(true);
    freezeAt(element, 0.2);

    expect(opacityOf(element)).toBeGreaterThan(0.05);
    expect(opacityOf(element)).toBeLessThan(0.95);
  });

  it('a state animated and then set at once shows the value set at once', async () => {
    let reduced = false;
    const element = mountResults(false);
    controller = createSearchResultsTransitionController({
      element,
      open: false,
      reducedMotion: () => reduced,
    });

    controller.setOpen(true);
    await finishMotions(element);
    expectAtRestOnAuto(element, ['']);

    reduced = true;
    controller.setOpen(false);

    expectKeptOnly(element, ['height', 'opacity']);
    expect(element.hidden).toBe(true);
    expect(readShown(element, () => getComputedStyle(element).height)).toBe(
      '0px',
    );
    expect(readShown(element, () => getComputedStyle(element).opacity)).toBe(
      '0',
    );
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    const element = mountResults(false);
    const styleBefore = element.style.cssText;
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    controller.setOpen(true);
    await finishMotions(element);
    controller.destroy();
    controller = undefined;

    expect(element.getAnimations()).toHaveLength(0);
    expect(element.style.cssText).toBe(styleBefore);
  });

  it('an author inline value on an animated property survives a play and destroy', async () => {
    const element = mountResults(false);
    element.style.opacity = '0.5';
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    controller.setOpen(true);
    await finishMotions(element);

    expect(element.style.getPropertyValue('opacity')).toBe('0.5');
    expect(opacityOf(element)).toBeCloseTo(1, 2);

    controller.destroy();
    controller = undefined;

    expect(element.style.getPropertyValue('opacity')).toBe('0.5');
    expect(opacityOf(element)).toBeCloseTo(0.5, 2);
  });

  it('ignores updates after destroy', () => {
    const element = mountResults(false);
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });
    controller.destroy();

    controller.setOpen(true);

    expect(element.getAnimations()).toHaveLength(0);
    expect(element.hidden).toBe(true);
  });

  it("mounted with the adapters' inline rest, it rests on auto once expanded", async () => {
    document.body.innerHTML = `<div id="results" hidden style="height: 0; opacity: 0"><div id="content" style="height: 144px"></div></div>`;
    const element = document.querySelector<HTMLElement>('#results')!;
    controller = createSearchResultsTransitionController({
      element,
      open: false,
    });

    expect(element.style.getPropertyValue('height')).toBe('');
    expectKeptOnly(element, ['height', 'opacity']);

    controller.setOpen(true);
    await finishMotions(element);

    expectAtRestOnAuto(element, ['']);
    expect(heightOf(element)).toBeCloseTo(144, 0);
    expect(getComputedStyle(element).opacity).toBe('1');
    // The adapter's inline opacity stays under the kept frame, and the height is no longer inline: the closing sentence of the scenario.
    expect(element.style.cssText).toBe('opacity: 0;');
  });

  it("mounted with the adapters' inline rest, it rests on auto when the change is made at once", () => {
    document.body.innerHTML = `<div id="results" hidden style="height: 0; opacity: 0"><div id="content" style="height: 144px"></div></div>`;
    const element = document.querySelector<HTMLElement>('#results')!;
    controller = createSearchResultsTransitionController({
      element,
      open: false,
      reducedMotion: () => true,
    });

    expect(element.style.getPropertyValue('height')).toBe('');

    controller.setOpen(true);

    expectKeptOnly(element, ['opacity']);
    expectAtRestOnAuto(element, ['']);
    expect(element.style.cssText).toBe('opacity: 0;');
  });
});

describe('the channels of the search results are reserved from an author (spec §5.3)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mountResults(): HTMLElement {
    const results = document.createElement('div');
    results.innerHTML = '<div style="height: 100px">Results</div>';
    document.body.append(results);
    return results;
  }

  it('an author hover that writes opacity, which the results animate, is refused, and names Search', async () => {
    const results = mountResults();
    const controller = createSearchResultsTransitionController({
      element: results,
      open: true,
    });
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(results, 'author-fade');
    await vi.waitFor(() =>
      expect(reportsOf(error)).toEqual([
        refusalOf('author-fade', 'Search', 'opacity'),
      ]),
    );
    expect(attachment.binding('hover')).toBeUndefined();
    attachment.detach();
    controller.destroy();
    results.remove();
  });

  it('an author hover that writes scale, which the results do not animate, plays', async () => {
    const results = mountResults();
    const controller = createSearchResultsTransitionController({
      element: results,
      open: true,
    });
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(results, 'author-grow');
    await expectHoverPlays(results, attachment, 'scale');
    expect(error).not.toHaveBeenCalled();
    attachment.detach();
    controller.destroy();
    results.remove();
  });
});
