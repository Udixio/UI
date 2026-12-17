import {
  forEachClassToken,
  reportRange,
  utilityOf,
} from '../class-sources.mjs';

// What the theme's type roles (text-<role>-<size>) own: size, weight, line height, letter spacing and
// family. Every other typographic utility (numeric variants, truncation, wrapping, decoration, case,
// alignment, style) is a layout or content concern the roles do not cover, so it stays allowed.
const FONT_SIZE = /^text-(?:xs|sm|base|lg|xl|[2-9]xl)(?:\/.+)?$/;
const ARBITRARY_FONT_SIZE = /^text-\[/;
const ROLE_OWNED_PREFIXES = ['font-', 'leading-', 'tracking-'];

/** Require the size, weight, line height, letter spacing and family of text to come from a type role. */
export function createNoTextStyleClassesRule() {
  return {
    meta: {
      type: 'problem',
      docs: {
        description:
          'require type role classes for the size, weight, line height, letter spacing and family of text',
      },
      schema: [],
      messages: {
        invalidClass:
          '`{{className}}` sets the size, weight, line height, letter spacing or family of text directly. Use a `text-<role>-<size>` class instead (role: display, headline, title, body, label; size: large, medium, small).',
      },
    },
    create(context) {
      return {
        Program() {
          forEachClassToken(context.sourceCode, (token, start, end) => {
            if (!isRoleOwnedClass(utilityOf(token))) return;
            reportRange(context, start, end, 'invalidClass', {
              className: token,
            });
          });
        },
      };
    },
  };
}

function isRoleOwnedClass(utility) {
  if (FONT_SIZE.test(utility) || ARBITRARY_FONT_SIZE.test(utility)) return true;
  return ROLE_OWNED_PREFIXES.some((prefix) => utility.startsWith(prefix));
}
