// The composition of beside: two pictures side by side, each labelled in a strip above it, as one PNG. The layout is
// planned by beside-layout.ts; the board is the stitcher's (filmstrip-stitch.ts), rendered in a page of a context of its own.
import type { Browser } from 'playwright-core';
import { boardHtml, renderBoard } from '../filmstrip-stitch';
import { BESIDE_GAP, planBeside, pngSize } from './beside-layout';

/** One side of a comparison: its label, and its PNG. */
export interface BesideSide {
  readonly label: string;
  readonly png: Buffer;
}

/** A comparison as one PNG, and whether the stitcher cut it to fit (planBeside). */
export interface ComposedPicture {
  readonly png: Buffer;
  readonly capped: boolean;
}

/**
 * Puts the two sides side by side, at a scale (1: their own size, 0.5: half), their tops aligned and each labelled in a
 * strip above it. A side that is not a PNG throws.
 */
export async function composeBeside(
  browser: Browser,
  left: BesideSide,
  right: BesideSide,
  scale: number,
): Promise<ComposedPicture> {
  const plan = planBeside(pngSize(left.png), pngSize(right.png), scale);
  const html = boardHtml(
    [
      { label: left.label, png: left.png, height: plan.pictureHeight },
      { label: right.label, png: right.png, height: plan.pictureHeight },
    ],
    { columnWidths: plan.columnWidths, gap: BESIDE_GAP, labels: 'above' },
  );
  const context = await browser.newContext();
  try {
    const png = await renderBoard(
      await context.newPage(),
      html,
      plan.boardWidth,
    );
    return { png, capped: plan.capped };
  } finally {
    await context.close();
  }
}
