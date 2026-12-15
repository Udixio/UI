import type { LintRule, Violation } from '../rule';
import { utilityOf } from '../tailwind-class';

/** The eyebrow count a file may hold. */
export const MAX_EYEBROWS = 2;

const UPPERCASE = 'uppercase';
const WIDE_TRACKING = /^tracking-(?!tight|tighter|normal$)/;

/**
 * An eyebrow is the small uppercase, letter-spaced label above a heading. One or two give a page its rhythm; one above
 * every section is a template tell. The rule counts, per file, the elements whose classes mark one (`uppercase` and a
 * `tracking-*` wider than normal) and warns on each one past the limit.
 */
export const noRepeatedEyebrow: LintRule = {
  name: 'no-repeated-eyebrow',
  level: 'WARN',
  check(file) {
    const violations: Violation[] = [];
    let count = 0;
    for (const element of file.elements) {
      const utilities = element.classTokens.map((token) =>
        utilityOf(token.text),
      );
      if (
        !utilities.includes(UPPERCASE) ||
        !utilities.some((utility) => WIDE_TRACKING.test(utility))
      )
        continue;
      count += 1;
      if (count > MAX_EYEBROWS) {
        violations.push({
          position: element.position,
          message: `This is eyebrow label number ${count} in this file (uppercase with letter-spacing, usually above a heading). Keep at most ${MAX_EYEBROWS}: let the heading open the section.`,
        });
      }
    }
    return violations;
  },
};
