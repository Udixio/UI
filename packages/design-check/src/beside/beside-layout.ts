// The layout of beside: two pictures side by side, each at the scale asked for, their tops aligned, and both cut at the same
// height when the board would be taller than the stitcher makes (MAX_BOARD_HEIGHT). The arithmetic is on sizes in CSS
// pixels, so that it is read without a browser. pngSize reads the size of a PNG from its header.
import { LABEL_STRIP_HEIGHT, MAX_BOARD_HEIGHT } from '../filmstrip-stitch';

/** The gap between the two pictures of a comparison, in CSS pixels. */
export const BESIDE_GAP = 8;

/** The size of a picture, in its own pixels. */
export interface PictureSize {
  readonly width: number;
  readonly height: number;
}

/**
 * How a comparison is set. columnWidths: the CSS width of each picture. pictureHeight: the height both are shown at, in
 * CSS pixels, the taller one's unless the stitcher cuts it. boardWidth and boardHeight: the board with its labels. capped:
 * whether the taller picture was cut to fit the stitcher.
 */
export interface BesidePlan {
  readonly columnWidths: readonly [number, number];
  readonly pictureHeight: number;
  readonly boardWidth: number;
  readonly boardHeight: number;
  readonly capped: boolean;
}

// A size at a scale, in whole CSS pixels.
const scaled = (pixels: number, scale: number): number =>
  Math.round(pixels * scale);

/**
 * The plan of two pictures at a scale (1: their own size, 0.5: half). Both keep the same scale, so they are read against
 * each other as they are. The board is as tall as the taller picture, under its label; a taller one than the stitcher
 * takes is cut, and the other is cut at the same height.
 */
export function planBeside(
  left: PictureSize,
  right: PictureSize,
  scale: number,
): BesidePlan {
  const columnWidths = [
    scaled(left.width, scale),
    scaled(right.width, scale),
  ] as const;
  const tallest = Math.max(
    scaled(left.height, scale),
    scaled(right.height, scale),
  );
  const room = MAX_BOARD_HEIGHT - LABEL_STRIP_HEIGHT;
  const pictureHeight = Math.min(tallest, room);
  return {
    columnWidths,
    pictureHeight,
    boardWidth: columnWidths[0] + BESIDE_GAP + columnWidths[1],
    boardHeight: LABEL_STRIP_HEIGHT + pictureHeight,
    capped: tallest > room,
  };
}

// The signature every PNG starts with, the length of the header that holds the size (signature, chunk length and type, width
// and height), and the type of the chunk that holds it.
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const PNG_HEADER_LENGTH = 24;
const PNG_HEADER_TYPE = 'IHDR';

/** The size of a PNG, from its header; throws an Error when the bytes are not a PNG. */
export function pngSize(bytes: Buffer): PictureSize {
  const signed = bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE);
  const typed = bytes.toString('latin1', 12, 16) === PNG_HEADER_TYPE;
  if (bytes.length < PNG_HEADER_LENGTH || !signed || !typed)
    throw new Error('not a PNG picture');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}
