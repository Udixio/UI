/**
 * The CSS generic font families and the CSS-wide keywords: written bare, they
 * name the user agent's fallback; quoted, they would name a font family that
 * does not exist, and the fallback would be lost.
 */
const CSS_KEYWORDS = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  'math',
  'emoji',
  'fangsong',
  'inherit',
  'initial',
  'unset',
  'revert',
  'revert-layer',
]);

/**
 * A `font-family` value from the theme's list of families: a family name is
 * quoted, while a generic family, a CSS-wide keyword, a `var()` reference or an
 * already quoted name is written as it is.
 */
export function fontFamilyValue(families: readonly string[]): string {
  return families
    .map((family) => {
      const value = family.trim();
      if (
        value.startsWith('var(') ||
        /^(["']).*\1$/.test(value) ||
        CSS_KEYWORDS.has(value.toLowerCase())
      )
        return value;
      return `"${value}"`;
    })
    .join(', ');
}
