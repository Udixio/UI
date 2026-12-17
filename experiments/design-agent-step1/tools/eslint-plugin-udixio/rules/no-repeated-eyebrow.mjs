import { elementClassTokens, utilityOf } from '../class-sources.mjs';

/** The eyebrow count a file may hold. */
export const MAX_EYEBROWS = 2;

const UPPERCASE = 'uppercase';
const WIDE_TRACKING = /^tracking-(?!tight|tighter|normal$)/;

/**
 * An eyebrow is the small uppercase, letter-spaced label above a heading. One or two give a page its
 * rhythm; one above every section is a template tell. The rule counts, per file, the elements whose
 * classes mark one (`uppercase` and a `tracking-*` wider than normal) and warns on each one past the limit.
 */
export function createNoRepeatedEyebrowRule() {
  return {
    meta: {
      type: 'suggestion',
      docs: {
        description:
          'limit the uppercase tracked labels above headings in a file',
      },
      schema: [],
      messages: {
        repeatedEyebrow: `This is eyebrow label number {{count}} in this file (uppercase with letter-spacing, usually above a heading). Keep at most ${MAX_EYEBROWS}: let the heading open the section.`,
      },
    },
    create(context) {
      const { sourceCode } = context;
      let count = 0;

      return {
        JSXOpeningElement(node) {
          const utilities = elementClassTokens(node, sourceCode).map(utilityOf);
          if (
            !utilities.includes(UPPERCASE) ||
            !utilities.some((utility) => WIDE_TRACKING.test(utility))
          )
            return;
          count += 1;
          if (count > MAX_EYEBROWS) {
            context.report({
              node: node.name,
              messageId: 'repeatedEyebrow',
              data: { count: String(count) },
            });
          }
        },
      };
    },
  };
}
