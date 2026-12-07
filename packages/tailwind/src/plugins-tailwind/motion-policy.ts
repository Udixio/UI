import plugin, { PluginAPI } from 'tailwindcss/plugin';

/**
 * The reduced-motion policy of the page, as `@udixio/motion` reads it: motion
 * is reduced when `<html data-motion-policy="reduce">` is set, or else when the
 * system asks for it. Any other value, or no attribute, follows the system.
 */
const POLICY_REDUCE = 'html[data-motion-policy=reduce]';

const SYSTEM_REDUCE = '(prefers-reduced-motion: reduce)';
const SYSTEM_NO_PREFERENCE = '(prefers-reduced-motion: no-preference)';

/**
 * The element, or an element inside the page, while the policy reduces motion.
 * `:where()` adds no specificity: the branch is as specific as the utility
 * alone, as Tailwind's own variants are.
 */
const POLICY_BRANCH = `&:where(${POLICY_REDUCE}, ${POLICY_REDUCE} *)`;

/** The complement of `POLICY_BRANCH`: the policy does not reduce motion here. */
const NOT_POLICY_BRANCH = `&:not(:where(${POLICY_REDUCE}, ${POLICY_REDUCE} *))`;

/** Reduced when the system asks for it, or when the policy does. */
const reduced = () => ({
  [`@media ${SYSTEM_REDUCE}`]: '@slot',
  [POLICY_BRANCH]: '@slot',
});

/** Not reduced: the system has no preference and the policy does not reduce. */
const notReduced = () => ({
  [`@media ${SYSTEM_NO_PREFERENCE}`]: { [NOT_POLICY_BRANCH]: '@slot' },
});

/**
 * `motion-reduce` and `motion-safe`, which replace Tailwind's own variants and
 * follow the policy as well as the system. Tailwind's `not-` prefix cannot
 * negate `motion-reduce`, which has two branches (the media query and the
 * policy): `not-motion-reduce` would produce no rule at all. `not-motion-safe`
 * compiles to an equivalent but convoluted double negation. So both are
 * registered here, each as the negation of the other: a registered name is
 * tried before the `not-` prefix, and the other `not-` variants are unchanged.
 *
 * Being registered, they sort after every other variant, so they win a tie with
 * `md:` or `dark:` on the same property, the reverse of Tailwind's own `not-`
 * variants, which sort before them.
 */
export const motionPolicy = plugin(({ addVariant }: PluginAPI) => {
  addVariant('motion-reduce', reduced());
  addVariant('motion-safe', notReduced());
  addVariant('not-motion-reduce', notReduced());
  addVariant('not-motion-safe', reduced());
});
