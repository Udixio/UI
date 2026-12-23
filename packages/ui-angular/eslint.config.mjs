import nx from '@nx/eslint-plugin';
import baseConfig from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    files: ['**/*.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          ignoredFiles: [
            '{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}',
            '{projectRoot}/src/test-setup.ts',
            '{projectRoot}/**/*.spec.ts',
            '{projectRoot}/tests/**',
          ],
        },
      ],
    },
    languageOptions: {
      parser: await import('jsonc-eslint-parser'),
    },
  },
  ...nx.configs['flat/angular'],
  ...nx.configs['flat/angular-template'],
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'udx',
          style: 'camelCase',
        },
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'udx',
          style: 'kebab-case',
        },
      ],
      // The components forward `class` and the `aria-*` attributes to their inner element, and the directives prefix their
      // inputs and outputs with their selector (`udxTooltipTitle`, `udxMotionValueChange`): the aliases are the public API.
      '@angular-eslint/no-input-rename': 'off',
      '@angular-eslint/no-output-rename': 'off',
    },
  },
  {
    // Test hosts and fixtures declare their own components.
    files: [
      '**/*.spec.ts',
      '**/*.spec.ts/*.html',
      '**/tests/**/*.ts',
      '**/tests/**/*.ts/*.html',
    ],
    rules: {
      '@angular-eslint/component-selector': 'off',
      '@angular-eslint/template/elements-content': 'off',
    },
  },
  {
    files: ['**/*.html'],
    // Override or add rules here
    rules: {},
  },
];
