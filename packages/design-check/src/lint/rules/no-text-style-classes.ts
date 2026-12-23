import { classRule, code } from '../rule';
import { utilityOf } from '../tailwind-class';

// What the theme's type roles (text-<role>-<size>) own: size, weight, line height, letter spacing and family. Every
// other typographic utility (numeric variants, truncation, wrapping, decoration, case, alignment, style) is a layout
// or content concern the roles do not cover, so it stays allowed.
const FONT_SIZE = /^text-(?:xs|sm|base|lg|xl|[2-9]xl)(?:\/.+)?$/;
const ARBITRARY_FONT_SIZE = /^text-\[/;
const ROLE_OWNED_PREFIXES = ['font-', 'leading-', 'tracking-'];

function isRoleOwnedClass(utility: string): boolean {
  if (FONT_SIZE.test(utility) || ARBITRARY_FONT_SIZE.test(utility)) return true;
  return ROLE_OWNED_PREFIXES.some((prefix) => utility.startsWith(prefix));
}

/** Requires the size, weight, line height, letter spacing and family of text to come from a type role. */
export const noTextStyleClasses = classRule(
  'no-text-style-classes',
  'FAIL',
  (token) => {
    if (!isRoleOwnedClass(utilityOf(token.text))) return null;
    return `${code(token.text)} sets the size, weight, line height, letter spacing or family of text directly. Use a ${code('text-<role>-<size>')} class instead (role: display, headline, title, body, label; size: large, medium, small).`;
  },
);
