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

// The place of an element among its siblings: the number in the last step of its path (see pathOf in probe-page.ts).
const PLACE = /^(.+):nth-child\((\d+)\)$/;

/**
 * Whether an element comes after another in the document, and is not inside it. The two paths are compared at the first
 * step where they differ: the element whose place among its siblings is the later one comes after. In the flow of the
 * layout an element moves the ones after it, and leaves the ones before it where they are.
 */
export function followsInDocument(path: string, other: string): boolean {
  if (isRelated(path, other)) return false;
  const steps = path.split(SEPARATOR);
  const otherSteps = other.split(SEPARATOR);
  const differs = steps.findIndex((step, index) => step !== otherSteps[index]);
  if (differs < 0 || differs >= otherSteps.length) return false;
  const place = PLACE.exec(steps[differs]);
  const otherPlace = PLACE.exec(otherSteps[differs]);
  if (!place || !otherPlace) return false;
  return Number(place[2]) > Number(otherPlace[2]);
}
