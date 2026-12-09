// The largest view or picture of the first screen of a page. At a desktop width that has a usual height (USUAL_HEIGHTS in
// page-session.ts), the first screen is that height, and its largest view or picture takes a share of it: a first screen
// where that share is under FIRST_SCREEN_VIEW_MIN_SHARE shows little to look at, and is a WARN first-screen-view-small.
// The page reads the boxes of the first screen (inspectComposition, with firstScreenShapes); this module judges them.
import {
  isDesktopWidth,
  type Composition,
  type ScreenShape,
} from './composition-checks';
import { createFinding, type Finding } from './finding';
import { usualHeightOf } from './page-session';

/** The kind of the WARN finding of a first screen whose largest view or picture takes too little of it. */
export const FIRST_SCREEN_VIEW_KIND = 'first-screen-view-small';

/**
 * The share of the first screen that its largest view or picture must take: a first screen where it takes less is judged
 * small. The share is of the area of the screen, and only the part of a view or a picture inside the screen counts.
 */
export const FIRST_SCREEN_VIEW_MIN_SHARE = 0.15;

/** The size of a first screen, in CSS pixels. */
export interface FirstScreenSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Whether the first screen of a width is judged: a desktop width (isDesktopWidth) that has a usual height, so that the first
 * screen is a viewport of a known size. The page reads its shapes only at these widths, on the page pass.
 */
export const judgesFirstScreenView = (width: number): boolean =>
  isDesktopWidth(width) && usualHeightOf(width) !== null;

// The area of a shape inside the first screen, in square pixels: the part of its box from the top of the page to the bottom
// of the screen, and from its left edge to its right edge.
const visibleArea = (shape: ScreenShape, screen: FirstScreenSize): number => {
  const width = Math.min(shape.right, screen.width) - Math.max(shape.left, 0);
  const height = Math.min(shape.bottom, screen.height) - Math.max(shape.top, 0);
  return width > 0 && height > 0 ? width * height : 0;
};

/**
 * The WARN of the first screen when its largest view or picture takes less than FIRST_SCREEN_VIEW_MIN_SHARE of it, or null:
 * when it takes at least that, or when no view or picture meets the screen. The line names the largest one, with its
 * section when it has one, and its share of the screen rounded down, as in "the largest view or picture (div.card, section 1)
 * takes 9% of it, under 15%".
 */
export function firstScreenViewFinding(
  shapes: readonly ScreenShape[],
  screen: FirstScreenSize,
): Finding | null {
  let largest: { shape: ScreenShape; area: number } | null = null;
  for (const shape of shapes) {
    const area = visibleArea(shape, screen);
    if (area > 0 && (largest === null || area > largest.area))
      largest = { shape, area };
  }
  if (largest === null) return null;
  const share = largest.area / (screen.width * screen.height);
  if (share >= FIRST_SCREEN_VIEW_MIN_SHARE) return null;
  const { selector, section } = largest.shape;
  const named = section === null ? selector : selector + ', section ' + section;
  return createFinding(
    'WARN',
    FIRST_SCREEN_VIEW_KIND,
    'first screen',
    'the largest view or picture (' +
      named +
      ') takes ' +
      Math.floor(share * 100) +
      '% of it, under ' +
      Math.round(FIRST_SCREEN_VIEW_MIN_SHARE * 100) +
      '%',
  );
}

/**
 * The findings of the first screen of a page read at a width (see analyzePage): the largest view or picture of it, at a judged
 * width (judgesFirstScreenView), with the usual height of the width as the screen. None at the other widths, nor without the
 * shapes of the page pass.
 */
export function firstScreenViewFindings(
  composition: Partial<Composition> | null | undefined,
  width: number,
): Finding[] {
  const height = usualHeightOf(width);
  if (height === null || !isDesktopWidth(width)) return [];
  const finding = firstScreenViewFinding(composition?.shapes ?? [], {
    width,
    height,
  });
  return finding === null ? [] : [finding];
}
