import type { Variant } from '../variant/variant';
import { Variants } from '../variant/variants';

/**
 * Whether a value can be used as a variant. It is recognised by what the engine calls on it, not by its class: `@udixio/tailwind` holds
 * its own copy of the engine, and must accept a variant that comes from `@udixio/theme`.
 */
const isVariant = (value: unknown): value is Variant =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Partial<Variant>).init === 'function' &&
  typeof (value as Partial<Variant>).palettesFor === 'function';

/** The value of the option, as the error names it. */
const describeValue = (value: unknown): string =>
  typeof value === 'string' ? `"${value}"` : String(value);

/**
 * Refuses a configuration whose `variant` option is given but is not a variant. A misspelt name, such as `Variants.Fidelity`, reads as
 * `undefined` where nothing checks the types, and would otherwise pass for an option left out: the theme would take the colours of
 * the engine's default without a word.
 * @param config - The configuration. One with no `variant` key is accepted: it takes the default.
 */
export function assertVariantOption(config: { variant?: unknown }): void {
  if (!('variant' in config) || isVariant(config.variant)) return;
  const names = Object.keys(Variants).map((key) => `Variants.${key}`);
  throw new Error(
    `Invalid theme configuration: \`variant\` is ${describeValue(config.variant)}, which is not a variant. ` +
      `Use one of ${names.join(', ')}, or a variant made with variant(). To take the default variant, leave the option out.`,
  );
}
