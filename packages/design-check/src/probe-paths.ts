// The relations between the DOM paths of elements (probe-page.ts, pathOf): a path lists each element from the root down,
// as its tag and its place among its siblings, joined by ' > '. Pure functions over strings, so they are tested without a
// browser.
const SEPARATOR = ' > ';

/** The path of the parent of an element; '' for the root. */
export function parentPathOf(path: string): string {
  const cut = path.lastIndexOf(SEPARATOR);
  return cut < 0 ? '' : path.slice(0, cut);
}

/** Whether two paths are the same element, or one of them is an ancestor of the other. */
export function isRelated(a: string, b: string): boolean {
  return a === b || a.startsWith(b + SEPARATOR) || b.startsWith(a + SEPARATOR);
}

/** Whether two paths are two different elements that share their parent. */
export function areSiblings(a: string, b: string): boolean {
  const parent = parentPathOf(a);
  return a !== b && parent !== '' && parent === parentPathOf(b);
}
