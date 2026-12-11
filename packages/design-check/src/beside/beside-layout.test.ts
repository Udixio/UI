import { describe, expect, it } from 'vitest';
import { LABEL_STRIP_HEIGHT, MAX_BOARD_HEIGHT } from '../filmstrip-stitch';
import { BESIDE_GAP, pngSize, planBeside } from './beside-layout';

// The first bytes of a PNG: its signature, then its IHDR chunk, which holds the width and the height.
function pngHeader(width: number, height: number, type = 'IHDR'): Buffer {
  const header = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(header);
  header.writeUInt32BE(13, 8);
  header.write(type, 12, 'latin1');
  header.writeUInt32BE(width, 16);
  header.writeUInt32BE(height, 20);
  return header;
}

describe('planBeside', () => {
  it('sets two pictures of the same size side by side at their own size, with the gap between them', () => {
    expect(
      planBeside({ width: 1440, height: 900 }, { width: 1440, height: 900 }, 1),
    ).toEqual({
      columnWidths: [1440, 1440],
      pictureHeight: 900,
      boardWidth: 1440 * 2 + BESIDE_GAP,
      boardHeight: LABEL_STRIP_HEIGHT + 900,
      capped: false,
    });
  });

  it('scales both pictures by the same factor, and shows both as tall as the taller one', () => {
    expect(
      planBeside(
        { width: 1440, height: 3000 },
        { width: 1440, height: 900 },
        0.5,
      ),
    ).toEqual({
      columnWidths: [720, 720],
      pictureHeight: 1500,
      boardWidth: 720 * 2 + BESIDE_GAP,
      boardHeight: LABEL_STRIP_HEIGHT + 1500,
      capped: false,
    });
  });

  it('rounds each scaled size to whole pixels', () => {
    const plan = planBeside(
      { width: 391, height: 845 },
      { width: 390, height: 844 },
      0.5,
    );
    expect(plan.columnWidths).toEqual([196, 195]);
    expect(plan.pictureHeight).toBe(423);
  });

  it('cuts both pictures at the same height when the board would be taller than the stitcher makes', () => {
    const plan = planBeside(
      { width: 390, height: 17000 },
      { width: 390, height: 900 },
      1,
    );
    expect(plan).toEqual({
      columnWidths: [390, 390],
      pictureHeight: MAX_BOARD_HEIGHT - LABEL_STRIP_HEIGHT,
      boardWidth: 390 * 2 + BESIDE_GAP,
      boardHeight: MAX_BOARD_HEIGHT,
      capped: true,
    });
  });

  it('is not cut when its taller picture reaches the stitcher height exactly', () => {
    const plan = planBeside(
      { width: 390, height: MAX_BOARD_HEIGHT - LABEL_STRIP_HEIGHT },
      { width: 390, height: 10 },
      1,
    );
    expect(plan.capped).toBe(false);
    expect(plan.boardHeight).toBe(MAX_BOARD_HEIGHT);
  });
});

describe('pngSize', () => {
  it('reads the width and the height of a PNG from its header', () => {
    expect(pngSize(pngHeader(1440, 900))).toEqual({ width: 1440, height: 900 });
  });

  it('refuses bytes that are not a PNG, a PNG too short for its header, and a first chunk that is not IHDR', () => {
    expect(() => pngSize(Buffer.from('GIF89a' + '\0'.repeat(20)))).toThrow(
      'not a PNG picture',
    );
    expect(() => pngSize(pngHeader(1, 1).subarray(0, 20))).toThrow(
      'not a PNG picture',
    );
    expect(() => pngSize(pngHeader(1, 1, 'IDAT'))).toThrow('not a PNG picture');
  });
});
