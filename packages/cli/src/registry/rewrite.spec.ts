import { rewriteRelativeImports } from './rewrite';

describe('rewriteRelativeImports', () => {
  it('merges every relative import into one import from the package, where the first one stood', () => {
    const source = [
      "import type { CSSProperties } from 'react';",
      "import { type ReactButtonProps, useButton } from '../hooks/useButton';",
      "import { Icon } from '../icon';",
      "import type { Tone } from './tone';",
      "import { StateLayer as Layer } from './StateLayer';",
      '',
      'export const Button = () => null;',
      '',
    ].join('\n');

    const result = rewriteRelativeImports(
      source,
      'Button.tsx',
      '@udixio/ui-react',
    );

    expect(result.code).toBe(
      [
        "import type { CSSProperties } from 'react';",
        "import { type ReactButtonProps, useButton, Icon, type Tone, StateLayer as Layer } from '@udixio/ui-react';",
        '',
        'export const Button = () => null;',
        '',
      ].join('\n'),
    );
    expect(result.importedNames).toEqual([
      'ReactButtonProps',
      'useButton',
      'Icon',
      'Tone',
      'StateLayer',
    ]);
  });

  it('leaves a file without relative imports as it is', () => {
    const source = "import { useState } from 'react';\n";
    expect(
      rewriteRelativeImports(source, 'X.tsx', '@udixio/ui-react').code,
    ).toBe(source);
  });

  it('refuses what cannot come from the package entry', () => {
    expect(() =>
      rewriteRelativeImports(
        "import Button from './Button';\n",
        'X.tsx',
        '@udixio/ui-react',
      ),
    ).toThrow(/only named imports/);
    expect(() =>
      rewriteRelativeImports(
        "export { Button } from './Button';\n",
        'X.tsx',
        '@udixio/ui-react',
      ),
    ).toThrow(/cannot re-export/);
  });
});
