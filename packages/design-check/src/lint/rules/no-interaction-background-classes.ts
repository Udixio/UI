import { classRule, code } from '../rule';
import { splitVariants } from '../tailwind-class';

const INTERACTION_VARIANT =
  /^(?:group-)?(?:hover|focus|focus-visible|active)(?:\/[\w-]+)?$/;
const ARBITRARY_INTERACTION_VARIANT =
  /(?:^|[&:])(?:hover|focus|focus-visible|active)(?:$|[^\w-])/;

function isInteractionVariant(variant: string): boolean {
  const normalized = variant.replace(/^!+/, '');
  if (normalized.startsWith('peer-')) return false;
  if (INTERACTION_VARIANT.test(normalized)) return true;
  return (
    normalized.includes('[') && ARBITRARY_INTERACTION_VARIANT.test(normalized)
  );
}

/** Requires interaction backgrounds to come from a StateLayer on the interactive element. */
export const noInteractionBackgroundClasses = classRule(
  'no-interaction-background-classes',
  'FAIL',
  (token) => {
    const parts = splitVariants(token.text);
    const utility = parts.pop()?.replace(/^!+/, '').replace(/^-/, '') ?? '';
    if (!utility.startsWith('bg-')) return null;
    if (!parts.some(isInteractionVariant)) return null;
    return `${code(token.text)} sets an interaction background directly. Use a ${code('StateLayer')} on the interactive element instead.`;
  },
);
