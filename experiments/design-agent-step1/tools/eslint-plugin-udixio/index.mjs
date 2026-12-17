/*
 * eslint-plugin-udixio: the Udixio design system as lint rules, for a React + Tailwind project that
 * uses @udixio/theme. What the design agent must not do, it is told by the linter instead of by prose.
 *
 *   import { createConfig, loadThemeColorKeys } from './eslint-plugin-udixio/index.mjs';
 *   export default createConfig(await loadThemeColorKeys(projectDir));
 *
 * Rules (severity in createConfig):
 *   no-tailwind-classes (error)              colours are the theme's tokens, no palette, no arbitrary value, no opacity suffix
 *   no-text-style-classes (error)            text uses text-<role>-<size> and theme text colours, no raw font utilities
 *   no-interaction-background-classes (error) hover/focus/active backgrounds go through StateLayer
 *   no-side-stripe (error)                   no thick one-side border on a rounded or filled card
 *   no-important-tailwind-classes (warn)     no `!` modifier
 *   no-native-buttons (warn)                 Button / IconButton instead of <button>
 *   prefer-flex (warn)                       a grid with one row or one column is a flex
 *   no-repeated-eyebrow (warn)               at most two uppercase tracked labels per file
 */
import { createNoImportantTailwindClassesRule } from './rules/no-important-tailwind-classes.mjs';
import { createNoInteractionBackgroundClassesRule } from './rules/no-interaction-background-classes.mjs';
import { createNoNativeButtonsRule } from './rules/no-native-buttons.mjs';
import { createNoRepeatedEyebrowRule } from './rules/no-repeated-eyebrow.mjs';
import { createNoSideStripeRule } from './rules/no-side-stripe.mjs';
import { createNoTailwindClassesRule } from './rules/no-tailwind-classes.mjs';
import { createNoTextStyleClassesRule } from './rules/no-text-style-classes.mjs';
import { createPreferFlexRule } from './rules/prefer-flex.mjs';

export { loadThemeColorKeys } from './theme-color-keys.mjs';

export const PLUGIN_NAME = 'udixio';

export const SEVERITIES = {
  'no-tailwind-classes': 'error',
  'no-text-style-classes': 'error',
  'no-interaction-background-classes': 'error',
  'no-side-stripe': 'error',
  'no-important-tailwind-classes': 'warn',
  'no-native-buttons': 'warn',
  'prefer-flex': 'warn',
  'no-repeated-eyebrow': 'warn',
};

/** The plugin object, its colour rules bound to the theme's colour keys (a Set of kebab-case names). */
export function createPlugin(themeColorKeys) {
  return {
    rules: {
      'no-tailwind-classes': createNoTailwindClassesRule(themeColorKeys),
      'no-text-style-classes': createNoTextStyleClassesRule(),
      'no-interaction-background-classes':
        createNoInteractionBackgroundClassesRule(),
      'no-side-stripe': createNoSideStripeRule(),
      'no-important-tailwind-classes': createNoImportantTailwindClassesRule(),
      'no-native-buttons': createNoNativeButtonsRule(),
      'prefer-flex': createPreferFlexRule(),
      'no-repeated-eyebrow': createNoRepeatedEyebrowRule(),
    },
  };
}

/**
 * A flat config enabling every rule on the project's TSX/JSX files. `parser` is a TypeScript-aware parser
 * (typescript-eslint's); the caller owns it so the plugin does not pin a version.
 */
export function createConfig(themeColorKeys, { parser } = {}) {
  return [
    {
      files: ['**/*.{ts,tsx,js,jsx,mjs}'],
      ...(parser && {
        languageOptions: {
          parser,
          parserOptions: { ecmaFeatures: { jsx: true }, sourceType: 'module' },
        },
      }),
      plugins: { [PLUGIN_NAME]: createPlugin(themeColorKeys) },
      rules: Object.fromEntries(
        Object.entries(SEVERITIES).map(([name, severity]) => [
          `${PLUGIN_NAME}/${name}`,
          severity,
        ]),
      ),
    },
  ];
}
