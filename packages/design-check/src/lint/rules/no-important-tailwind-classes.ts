import { classRule, code } from '../rule';
import { lastSegment } from '../tailwind-class';

/** Warns when a Tailwind class forces precedence with its `!` modifier. */
export const noImportantTailwindClasses = classRule(
  'no-important-tailwind-classes',
  'WARN',
  (token) => {
    const utility = lastSegment(token.text);
    if (!utility.startsWith('!') && !utility.endsWith('!')) return null;
    return `${code(token.text)} uses Tailwind's ${code('!')} important modifier. Prefer resolving the conflicting styles.`;
  },
);
