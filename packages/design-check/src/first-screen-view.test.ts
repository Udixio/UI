// The largest view or picture of the first screen, over shapes built by hand: no browser.
import { describe, expect, it } from 'vitest';
import type { ScreenShape } from './composition-checks';
import { formatFinding } from './finding';
import {
  FIRST_SCREEN_VIEW_MIN_SHARE,
  firstScreenViewFinding,
  firstScreenViewFindings,
  judgesFirstScreenView,
} from './first-screen-view';

// A screen of 1000 by 800 pixels: 15% of it is 120 000 square pixels.
const SCREEN = { width: 1000, height: 800 };

// A shape from its top-left corner and its size, in page pixels.
const shape = (
  selector: string,
  left: number,
  top: number,
  width: number,
  height: number,
  section: number | null = 1,
): ScreenShape => ({
  selector,
  section,
  left,
  top,
  right: left + width,
  bottom: top + height,
});

// The line of the finding of these shapes on the screen, or undefined when there is none.
const lineOf = (shapes: ScreenShape[], screen = SCREEN): string | undefined => {
  const finding = firstScreenViewFinding(shapes, screen);
  return finding === null ? undefined : formatFinding(finding);
};

describe('firstScreenViewFinding: the largest view or picture of the first screen', () => {
  it('raises a WARN first-screen-view-small under 15% of the screen, and names the largest with its share rounded down', () => {
    expect(lineOf([shape('div.card', 0, 0, 300, 399)])).toBe(
      'WARN first-screen-view-small first screen: the largest view or picture (div.card, section 1) takes 14% of it, under 15%',
    );
  });

  it('is silent at exactly the share: a view that takes 15% of the screen is enough', () => {
    expect(FIRST_SCREEN_VIEW_MIN_SHARE).toBe(0.15);
    expect(lineOf([shape('div.card', 0, 0, 300, 400)])).toBeUndefined();
  });

  it('names a view without a section by its selector alone', () => {
    expect(lineOf([shape('div.card', 0, 0, 200, 150, null)])).toBe(
      'WARN first-screen-view-small first screen: the largest view or picture (div.card) takes 3% of it, under 15%',
    );
  });

  it('is silent when no view or picture meets the first screen', () => {
    expect(lineOf([])).toBeUndefined();
    // Its top edge is at the bottom of the screen: nothing of it is on the screen.
    expect(lineOf([shape('div.card', 0, 800, 500, 300)])).toBeUndefined();
  });

  it('decides by the largest one, whatever the others are', () => {
    const small = shape('div.a', 0, 0, 100, 100);
    const next = shape('div.b', 0, 200, 200, 300, 2);
    expect(lineOf([small, next])).toBe(
      'WARN first-screen-view-small first screen: the largest view or picture (div.b, section 2) takes 7% of it, under 15%',
    );
    expect(
      lineOf([small, next, shape('div.c', 400, 0, 300, 400, 3)]),
    ).toBeUndefined();
  });

  it('counts only the part of a view inside the first screen, as a view partly below the fold is seen', () => {
    // 800 by 300 pixels, of which the top 100 are on the screen: 80 000 square pixels, 10% of it.
    expect(lineOf([shape('div.hero', 0, 700, 800, 300)])).toBe(
      'WARN first-screen-view-small first screen: the largest view or picture (div.hero, section 1) takes 10% of it, under 15%',
    );
  });

  it('is silent for a picture that fills the screen', () => {
    expect(lineOf([shape('img', 0, 0, 1000, 800)])).toBeUndefined();
  });
});

describe('firstScreenViewFindings: the widths that judge the first screen', () => {
  // 300 by 400 pixels: 9% of a screen of 1440 by 900 pixels.
  const card = shape('div.card', 0, 0, 300, 400);

  it('judges a desktop width that has a usual height, and no other', () => {
    expect(judgesFirstScreenView(1440)).toBe(true);
    expect(judgesFirstScreenView(1024)).toBe(true);
    // A phone has a usual height, but is not a desktop.
    expect(judgesFirstScreenView(390)).toBe(false);
    // A desktop without a usual height has no first screen of a known size.
    expect(judgesFirstScreenView(1100)).toBe(false);
  });

  it('judges the largest view or picture against the usual height of a judged width', () => {
    expect(
      firstScreenViewFindings({ shapes: [card] }, 1440).map(formatFinding),
    ).toEqual([
      'WARN first-screen-view-small first screen: the largest view or picture (div.card, section 1) takes 9% of it, under 15%',
    ]);
  });

  it('gives nothing at a width that is not judged, without shapes, or without a composition', () => {
    expect(firstScreenViewFindings({ shapes: [card] }, 390)).toEqual([]);
    expect(firstScreenViewFindings({ shapes: [card] }, 1100)).toEqual([]);
    expect(firstScreenViewFindings({ shapes: [] }, 1440)).toEqual([]);
    expect(firstScreenViewFindings(null, 1440)).toEqual([]);
  });
});
