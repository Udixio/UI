// The files beside writes into <project>/.udixio/beside/<name>/: the first screens at 1440 pixels, the full pages at 1440 and
// at 390, and one picture per section beside a block of the reference. The names of the reference's own files are ref's
// (ref/ref-width.ts): beside reads them there and writes its pictures under these names.
import { DEFAULT_WIDTH } from '../page-session';
import { blockFileName } from '../ref/ref-width';

/** The first screen of the project beside the reference's, at the desktop width. */
export const BESIDE_FIRST_SCREEN = 'first-screen-' + DEFAULT_WIDTH + '.png';

/** The picture of a section of the project beside a block of the reference: section-<n>-block-<mm>-<width>.png. */
export function sectionFileName(
  section: number,
  block: number,
  width: number,
): string {
  return 'section-' + section + '-' + blockFileName(block, width);
}
