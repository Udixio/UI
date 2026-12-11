import { readFile } from 'node:fs/promises';
import type { Browser } from 'playwright-core';

/** A pixel of a picture, by its column and its row, in the picture's own pixels. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * The colours of points of a PNG, as the browser decodes it: the picture is drawn on a canvas and each point is read, as
 * the probe's tests read a strip. Resolves, for each point, [red, green, blue, alpha].
 */
export async function pixelsOf(
  browser: Browser,
  file: string,
  points: readonly Point[],
): Promise<number[][]> {
  const png = await readFile(file);
  const page = await browser.newPage();
  try {
    await page.setContent('<canvas></canvas>');
    return await page.evaluate(
      async ({ src, points }) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.querySelector('canvas') as HTMLCanvasElement;
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('no 2D canvas context');
        context.drawImage(image, 0, 0);
        return points.map(({ x, y }) =>
          Array.from(context.getImageData(x, y, 1, 1).data),
        );
      },
      {
        src: 'data:image/png;base64,' + png.toString('base64'),
        points: [...points],
      },
    );
  } finally {
    await page.close();
  }
}

/** The width and the height of a PNG, read from its header. */
export function pngDimensions(png: Buffer): { width: number; height: number } {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}
