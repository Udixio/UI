import nx from '@nx/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    ignores: [
      '**/dist',
      '**/.svelte-kit',
      '**/.vercel',
      '**/vite.config.*.timestamp*',
      '**/vitest.config.*.timestamp*',
      '**/*.stories.tsx',
      '**/*.d.ts',
      '**/.next',
      '**/.ui-angular',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: [
            '^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$',
            // The helpers of the Vite configs, which belong to no project.
            '^.*/tools/vite/',
          ],
          depConstraints: [
            {
              sourceTag: '*',
              onlyDependOnLibsWithTags: ['*'],
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      '**/*.ts',
      '**/*.tsx',
      '**/*.cts',
      '**/*.mts',
      '**/*.js',
      '**/*.jsx',
      '**/*.cjs',
      '**/*.mjs',
    ],
    rules: {
      // A no-op callback or method (`() => {}`, `release() {}`) is how a binding says it has nothing to undo or to update.
      '@typescript-eslint/no-empty-function': [
        'error',
        { allow: ['arrowFunctions', 'methods'] },
      ],
      // A `let` declared before the callbacks that read it, and assigned once they exist (`let timer; … timer = setTimeout(…)`).
      'prefer-const': ['error', { ignoreReadBeforeAssign: true }],
    },
  },
  {
    // The React adapter and the doc's React components: their sources already silence some of these rules by name.
    files: ['packages/ui-react/**/*.{ts,tsx}', 'apps/doc/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  {
    // Tests, their fixtures and the measured pages: a stub or a listener that does nothing is the point of a test double,
    // and these files read the sources of other projects on purpose, to test them without a package dependency.
    files: [
      '**/*.spec.{ts,tsx,js,mjs}',
      '**/*.test.{ts,tsx,js,mjs}',
      '**/test-setup.ts',
      '**/tests/**',
      '**/test-support/**',
      '**/test-utils/**',
      '**/testing/**',
      '**/fixtures/**',
      'packages/motion/scripts/**',
      'packages/motion/bench/**',
    ],
    rules: {
      '@typescript-eslint/no-empty-function': 'off',
      '@nx/enforce-module-boundaries': 'off',
    },
  },
];
