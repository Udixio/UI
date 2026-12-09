// The page-wide finding of views that are all alike: the views of a page are panels of text, none holding a picture, a
// drawing or a chart. A page of one repeated form is what a reviewer names, and the finding is a WARN like the others: a
// project may accept it (an application screen made of data cards is a legitimate case).
import type { ViewReading } from './composition-checks';
import { createFinding, type Finding, VIEWS_ALIKE_KIND } from './finding';

// A page with fewer views than this is not judged: a few cards are not a repeated form.
export const VIEWS_ALIKE_MIN_COUNT = 4;
// The finding is raised when at least this share of the views are panels of text.
export const VIEWS_ALIKE_MIN_SHARE = 0.75;

/**
 * The views-alike finding of the views of a page (see ViewReading), or null when they are not alike: fewer than
 * VIEWS_ALIKE_MIN_COUNT views, or fewer than VIEWS_ALIKE_MIN_SHARE of them panels of text. The line names the first
 * panel of text as compressed-view names a view, and counts the views that hold a picture.
 */
export function viewsAlikeFinding(
  views: readonly ViewReading[],
): Finding | null {
  const panels = views.filter((view) => !view.picture);
  const [first] = panels;
  if (
    first === undefined ||
    views.length < VIEWS_ALIKE_MIN_COUNT ||
    panels.length < VIEWS_ALIKE_MIN_SHARE * views.length
  )
    return null;
  const pictures = views.length - panels.length;
  const holding = pictures === 0 ? 'none' : String(pictures);
  const verb = pictures > 1 ? 'hold' : 'holds';
  return createFinding(
    'WARN',
    VIEWS_ALIKE_KIND,
    'page',
    panels.length +
      ' of the ' +
      views.length +
      ' views are panels of text (the first: ' +
      first.selector +
      (first.section ? ', section ' + first.section : '') +
      '), ' +
      holding +
      ' ' +
      verb +
      ' a picture, a drawing or a chart',
  );
}
